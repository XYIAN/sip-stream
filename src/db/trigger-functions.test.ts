// Issue #24: two suspected bugs in the trigger functions of database-setup.sql.
//
//   1. update_user_game_status casts games.players (emails) to uuid.
//   2. handle_friend_request / handle_game_invitation insert notifications for another user,
//      which the notifications INSERT policy (auth.uid() = user_id) rejects, because the
//      trigger functions run as the signed-in user.
//
// Runs database-setup.sql and then every file in supabase/migrations/ against PGlite (an
// in-process Postgres) with a stub of Supabase's auth schema. The stubs are the same as in
// rls-policies.test.ts; they are repeated so each file stands alone.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const root = join(__dirname, '..', '..');
const read = (p: string) => readFileSync(join(root, p), 'utf8');

const users = {
  alice: { id: '00000000-0000-0000-0000-00000000000a', email: 'alice@example.com' },
  bob: { id: '00000000-0000-0000-0000-00000000000b', email: 'bob@example.com' },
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

async function as<T>(who: Who, run: () => Promise<T>): Promise<T> {
  const claims = JSON.stringify({
    sub: users[who].id,
    email: users[who].email,
    role: 'authenticated',
  });
  await db.query(`SELECT set_config('request.jwt.claims', $1, false)`, [claims]);
  await db.exec('SET ROLE authenticated');
  try {
    return await run();
  } finally {
    await db.exec('RESET ROLE');
  }
}

async function rows<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await db.query<T>(sql, params)).rows;
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(SUPABASE_STUBS);
  await db.exec(read('database-setup.sql'));
  const dir = join(root, 'supabase', 'migrations');
  for (const f of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
    await db.exec(readFileSync(join(dir, f), 'utf8'));
  }
  // Supabase grants the API roles access to public tables and the functions in them, and
  // gives `authenticated` no access to auth.users.
  await db.exec(`
    GRANT USAGE ON SCHEMA public, auth TO authenticated, anon;
    GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated;
    GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated;
    GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA auth TO authenticated, anon;
  `);
  for (const [name, u] of Object.entries(users)) {
    await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2)', [u.id, u.email]);
    await db.query('INSERT INTO user_profiles (id, username) VALUES ($1, $2)', [u.id, name]);
  }
}, 60_000);

afterAll(async () => {
  await db?.close();
});

describe('update_user_game_status (players are emails)', () => {
  let gameId: string;

  it('lets a game be created with email players and marks those users in_game', async () => {
    const r = await as('alice', () =>
      db.query<{ id: string }>(
        `INSERT INTO games (game_type, players, created_by) VALUES ('kings-cup', $1, $2) RETURNING id`,
        [[users.alice.email, users.bob.email], users.alice.id]
      )
    );
    gameId = r.rows[0].id;

    const profiles = await rows<{ username: string; status: string; current_game_id: string }>(
      'SELECT username, status, current_game_id FROM user_profiles ORDER BY username'
    );
    expect(profiles).toEqual([
      { username: 'alice', status: 'in_game', current_game_id: gameId },
      { username: 'bob', status: 'in_game', current_game_id: gameId },
    ]);
  });

  it('sets a user back to online when removed from players', async () => {
    await as('alice', () =>
      db.query('UPDATE games SET players = $2 WHERE id = $1', [gameId, [users.alice.email]])
    );
    const [bob] = await rows<{ status: string; current_game_id: string | null }>(
      `SELECT status, current_game_id FROM user_profiles WHERE username = 'bob'`
    );
    expect(bob).toEqual({ status: 'online', current_game_id: null });
  });
});

describe('friend request notifications', () => {
  let requestId: string;

  it('notifies the friend when a request is sent', async () => {
    const r = await as('alice', () =>
      db.query<{ id: string }>(
        `INSERT INTO friends (user_id, friend_id) VALUES ($1, $2) RETURNING id`,
        [users.alice.id, users.bob.id]
      )
    );
    requestId = r.rows[0].id;

    const n = await rows<{ type: string; requires_action: boolean; from: string }>(
      `SELECT type, requires_action, data->>'from_username' AS from FROM notifications WHERE user_id = $1`,
      [users.bob.id]
    );
    expect(n).toEqual([{ type: 'friend_request', requires_action: true, from: 'alice' }]);
  });

  it('notifies the requester on acceptance and marks the original notification read', async () => {
    await as('bob', () =>
      db.query(`UPDATE friends SET status = 'accepted' WHERE id = $1`, [requestId])
    );

    const forAlice = await rows<{ title: string }>(
      'SELECT title FROM notifications WHERE user_id = $1',
      [users.alice.id]
    );
    expect(forAlice.map(n => n.title)).toEqual(['Friend Request Accepted']);

    const original = await rows<{ is_read: boolean }>(
      `SELECT is_read FROM notifications WHERE user_id = $1 AND requires_action`,
      [users.bob.id]
    );
    expect(original).toEqual([{ is_read: true }]);
  });
});

describe('game invitation notifications', () => {
  let gameId: string;
  let invitationId: string;

  it('notifies the invitee when an invitation is sent', async () => {
    const g = await as('alice', () =>
      db.query<{ id: string }>(
        `INSERT INTO games (game_type, players, created_by) VALUES ('kings-cup', $1, $2) RETURNING id`,
        [[users.alice.email], users.alice.id]
      )
    );
    gameId = g.rows[0].id;
    const i = await as('alice', () =>
      db.query<{ id: string }>(
        `INSERT INTO game_invitations (game_id, inviter_id, invitee_id) VALUES ($1, $2, $3) RETURNING id`,
        [gameId, users.alice.id, users.bob.id]
      )
    );
    invitationId = i.rows[0].id;

    const n = await rows<{ type: string }>(
      `SELECT type FROM notifications WHERE user_id = $1 AND type = 'game_invite'`,
      [users.bob.id]
    );
    expect(n).toHaveLength(1);
  });

  it('notifies the inviter on acceptance, and the invitee is added to the game once', async () => {
    // What the app does on "Join": accept the invitation, then call join_game().
    await as('bob', () =>
      db.query(`UPDATE game_invitations SET status = 'accepted' WHERE id = $1`, [invitationId])
    );
    await as('bob', () => db.query('SELECT join_game($1)', [gameId]));

    const forAlice = await rows<{ title: string }>(
      `SELECT title FROM notifications WHERE user_id = $1 AND type = 'game_invite'`,
      [users.alice.id]
    );
    expect(forAlice.map(n => n.title)).toEqual(['Game Invitation Accepted']);

    const [game] = await rows<{ players: string[] }>('SELECT players FROM games WHERE id = $1', [
      gameId,
    ]);
    expect(game.players).toEqual([users.alice.email, users.bob.email]);
  });
});
