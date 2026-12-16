// Tests the RLS policies in database-setup.sql plus supabase/migrations/*tighten_games_rls.sql
// against a real Postgres (PGlite, in-process WASM): no network, no Supabase project.
//
// Supabase's `auth` schema and roles are stubbed below with the same contract the policies
// rely on: auth.uid() / auth.jwt() read the `request.jwt.claims` setting, and the
// `authenticated` role is what a signed-in request runs as.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const root = join(__dirname, '..', '..');
const read = (p: string) => readFileSync(join(root, p), 'utf8');

const ALICE = '00000000-0000-0000-0000-00000000000a'; // creator
const BOB = '00000000-0000-0000-0000-00000000000b'; // listed player
const CAROL = '00000000-0000-0000-0000-00000000000c'; // outsider
const users = {
  alice: { id: ALICE, email: 'alice@example.com' },
  bob: { id: BOB, email: 'bob@example.com' },
  carol: { id: CAROL, email: 'carol@example.com' },
};
type Who = keyof typeof users;

const SUPABASE_STUBS = `
  CREATE SCHEMA auth;
  CREATE TABLE auth.users (id UUID PRIMARY KEY, email TEXT);
  CREATE FUNCTION auth.jwt() RETURNS JSONB LANGUAGE sql STABLE AS
    $$ SELECT NULLIF(current_setting('request.jwt.claims', true), '')::jsonb $$;
  CREATE FUNCTION auth.uid() RETURNS UUID LANGUAGE sql STABLE AS
    $$ SELECT (auth.jwt() ->> 'sub')::uuid $$;
  CREATE FUNCTION auth.role() RETURNS TEXT LANGUAGE sql STABLE AS
    $$ SELECT auth.jwt() ->> 'role' $$;
  CREATE ROLE authenticated NOLOGIN;
  CREATE ROLE anon NOLOGIN;
  CREATE PUBLICATION supabase_realtime;
`;

let db: PGlite;
let gameId: string;

/** Run SQL as a signed-in user, the way PostgREST does: role + JWT claims. */
async function as<T>(who: Who | null, run: () => Promise<T>): Promise<T> {
  const claims = who
    ? JSON.stringify({ sub: users[who].id, email: users[who].email, role: 'authenticated' })
    : '';
  await db.query(`SELECT set_config('request.jwt.claims', $1, false)`, [claims]);
  await db.exec(who ? 'SET ROLE authenticated' : 'SET ROLE anon');
  try {
    return await run();
  } finally {
    await db.exec('RESET ROLE');
  }
}

async function players(): Promise<string[]> {
  const r = await db.query<{ players: string[] }>('SELECT players FROM games WHERE id = $1', [
    gameId,
  ]);
  return r.rows[0].players;
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(SUPABASE_STUBS);
  await db.exec(read('database-setup.sql'));
  // database-setup.sql's update_user_game_status trigger casts `players` (emails) to uuid and
  // fails on every games write. It is unrelated to the policies under test, so drop it here.
  await db.exec('DROP TRIGGER IF EXISTS trigger_update_user_game_status ON games');
  // Apply the migration twice: it must be idempotent.
  const migration = read('supabase/migrations/20261215000000_tighten_games_rls.sql');
  await db.exec(migration);
  await db.exec(migration);
  await db.exec(`
    GRANT USAGE ON SCHEMA public, auth TO authenticated, anon;
    GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated;
    GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon;
    GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated;
    GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA auth TO authenticated, anon;
  `);
  for (const u of Object.values(users)) {
    await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2)', [u.id, u.email]);
  }
}, 60_000);

afterAll(async () => {
  await db?.close();
});

describe('games', () => {
  it('lets a signed-in user create a game only as themselves', async () => {
    const insert = (createdBy: string) =>
      db.query(
        `INSERT INTO games (game_type, players, created_by) VALUES ('kings-cup', $1, $2) RETURNING id`,
        [[users.alice.email], createdBy]
      );

    await expect(as('alice', () => insert(CAROL))).rejects.toThrow(/row-level security/);
    const ok = await as('alice', () => insert(ALICE));
    gameId = (ok.rows[0] as { id: string }).id;
    expect(gameId).toBeTruthy();
  });

  it('lets everyone read a game (the id is the join code)', async () => {
    const r = await as('carol', () => db.query('SELECT id FROM games WHERE id = $1', [gameId]));
    expect(r.rows).toHaveLength(1);
  });

  it('lets the creator update the game', async () => {
    const r = await as('alice', () =>
      db.query('UPDATE games SET current_drinks = 3 WHERE id = $1', [gameId])
    );
    expect(r.affectedRows).toBe(1);
  });

  it('does not let an outsider update the game (the bug in #15)', async () => {
    const r = await as('carol', () =>
      db.query('UPDATE games SET current_drinks = 99 WHERE id = $1', [gameId])
    );
    expect(r.affectedRows).toBe(0);
    const row = await db.query<{ current_drinks: number }>(
      'SELECT current_drinks FROM games WHERE id = $1',
      [gameId]
    );
    expect(row.rows[0].current_drinks).toBe(3);
  });

  it('does not let an anonymous (signed-out) request update the game', async () => {
    await expect(
      as(null, () => db.query('UPDATE games SET current_drinks = 99 WHERE id = $1', [gameId]))
    ).rejects.toThrow(/permission denied/);
  });

  it('lets an outsider join through join_game, and only as themselves', async () => {
    const r = await as('bob', () =>
      db.query<{ join_game: string[] }>('SELECT join_game($1)', [gameId])
    );
    expect(r.rows[0].join_game).toEqual([users.alice.email, users.bob.email]);
    expect(await players()).toEqual([users.alice.email, users.bob.email]);
  });

  it('makes joining twice a no-op', async () => {
    await as('bob', () => db.query('SELECT join_game($1)', [gameId]));
    expect(await players()).toEqual([users.alice.email, users.bob.email]);
  });

  it('lets a listed player update the game', async () => {
    const r = await as('bob', () =>
      db.query('UPDATE games SET current_player_index = 1 WHERE id = $1', [gameId])
    );
    expect(r.affectedRows).toBe(1);
  });

  it('does not let an outsider add someone else, or themselves, by direct UPDATE', async () => {
    const r = await as('carol', () =>
      db.query(`UPDATE games SET players = players || ARRAY['carol@example.com'] WHERE id = $1`, [
        gameId,
      ])
    );
    expect(r.affectedRows).toBe(0);
    expect(await players()).not.toContain(users.carol.email);
  });

  it('does not let a player take over the game by changing created_by', async () => {
    await expect(
      as('bob', () => db.query('UPDATE games SET created_by = $2 WHERE id = $1', [gameId, BOB]))
    ).rejects.toThrow(/created_by cannot be changed/);
  });

  it('refuses join_game for a missing or ended game', async () => {
    await expect(
      as('carol', () => db.query('SELECT join_game($1)', ['11111111-1111-1111-1111-111111111111']))
    ).rejects.toThrow(/not found or no longer active/);
    await db.query('UPDATE games SET is_active = false WHERE id = $1', [gameId]);
    await expect(as('carol', () => db.query('SELECT join_game($1)', [gameId]))).rejects.toThrow(
      /not found or no longer active/
    );
    await db.query('UPDATE games SET is_active = true WHERE id = $1', [gameId]);
  });

  it('refuses join_game when signed out', async () => {
    await expect(as(null, () => db.query('SELECT join_game($1)', [gameId]))).rejects.toThrow(
      /permission denied/
    );
  });
});

describe('game_history', () => {
  const insert = (who: Who) =>
    as(who, () =>
      db.query(`INSERT INTO game_history (game_id, action, player) VALUES ($1, 'drink_taken', $2)`, [
        gameId,
        who,
      ])
    );

  it('lets the creator and a listed player write history', async () => {
    await expect(insert('alice')).resolves.toBeTruthy();
    await expect(insert('bob')).resolves.toBeTruthy();
  });

  it('does not let an outsider write history for the game', async () => {
    await expect(insert('carol')).rejects.toThrow(/row-level security/);
  });

  it('lets everyone read history', async () => {
    const r = await as('carol', () =>
      db.query('SELECT count(*)::int AS n FROM game_history WHERE game_id = $1', [gameId])
    );
    expect((r.rows[0] as { n: number }).n).toBe(2);
  });
});
