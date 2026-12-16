// Test harness: a real Postgres (PGlite, in-process WASM) with a stub of the parts of
// Supabase the schema relies on. No network, no Supabase project.
//
// What is mirrored from Supabase, because the policies depend on it:
// - auth.uid() / auth.jwt() / auth.role() read the `request.jwt.claims` setting, as PostgREST
//   sets it per request; auth.users exists and the API roles cannot read it.
// - Roles `anon` (signed out) and `authenticated` (signed in).
// - Supabase's DEFAULT PRIVILEGES: every table, sequence and function created in `public` is
//   granted to anon and authenticated (ALL / EXECUTE). A function is therefore callable by
//   anon unless the schema revokes it from anon explicitly; `REVOKE ... FROM PUBLIC` alone
//   does not remove that grant.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';

const root = join(__dirname, '..', '..');
export const read = (p: string) => readFileSync(join(root, p), 'utf8');

export const users = {
  alice: { id: '00000000-0000-0000-0000-00000000000a', email: 'alice@example.com' },
  bob: { id: '00000000-0000-0000-0000-00000000000b', email: 'bob@example.com' },
  carol: { id: '00000000-0000-0000-0000-00000000000c', email: 'carol@example.com' },
  dave: { id: '00000000-0000-0000-0000-00000000000d', email: 'dave@example.com' },
};
export type Who = keyof typeof users;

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
  GRANT USAGE ON SCHEMA auth TO anon, authenticated;
  GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA auth TO anon, authenticated;
  GRANT USAGE ON SCHEMA public TO anon, authenticated;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated;
  CREATE PUBLICATION supabase_realtime;
`;

export const migrations = () =>
  readdirSync(join(root, 'supabase', 'migrations'))
    .filter(f => f.endsWith('.sql'))
    .sort()
    .map(f => `supabase/migrations/${f}`);

/**
 * The ways a database reaches the current schema. Every policy test runs against each one.
 * - fresh:      database-setup.sql alone, on an empty project
 * - documented: database-setup.sql, then every migration (what QUICK-SETUP.md says)
 * - upgrade:    the 2025 schema an existing project has, then every migration
 * - rerun:      an upgraded project where someone runs database-setup.sql again
 */
export const SETUPS = {
  fresh: () => ['database-setup.sql'],
  documented: () => ['database-setup.sql', ...migrations()],
  upgrade: () => ['src/db/fixtures/database-setup-2025.sql', ...migrations()],
  rerun: () => [
    'src/db/fixtures/database-setup-2025.sql',
    ...migrations(),
    'database-setup.sql',
  ],
} as const;
export type Setup = keyof typeof SETUPS;

export async function createDb(setup: Setup) {
  const db = new PGlite();
  await db.exec(SUPABASE_STUBS);
  for (const file of SETUPS[setup]()) await db.exec(read(file));
  for (const [name, u] of Object.entries(users)) {
    await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2)', [u.id, u.email]);
    await db.query('INSERT INTO user_profiles (id, username) VALUES ($1, $2)', [u.id, name]);
  }

  /** Run as a signed-in user (or signed out, `null`), the way PostgREST does. */
  async function as<T>(who: Who | null, run: () => Promise<T>): Promise<T> {
    const claims = who
      ? JSON.stringify({ sub: users[who].id, email: users[who].email, role: 'authenticated' })
      : JSON.stringify({ role: 'anon' });
    await db.query(`SELECT set_config('request.jwt.claims', $1, false)`, [claims]);
    await db.exec(who ? 'SET ROLE authenticated' : 'SET ROLE anon');
    try {
      return await run();
    } finally {
      await db.exec('RESET ROLE');
      await db.query(`SELECT set_config('request.jwt.claims', '', false)`);
    }
  }

  /** Query as the database owner (bypasses RLS), to inspect state. */
  async function rows<T>(sql: string, params: unknown[] = []) {
    return (await db.query<T>(sql, params)).rows;
  }

  /** Create an active game as `who`, with the given player emails. Returns its id. */
  async function createGame(who: Who, players: Who[] = [who]) {
    const r = await as(who, () =>
      db.query<{ id: string }>(
        `INSERT INTO games (game_type, players, created_by)
         VALUES ('kings-cup', $1, $2) RETURNING id`,
        [players.map(p => users[p].email), users[who].id]
      )
    );
    return r.rows[0].id;
  }

  return { db, as, rows, createGame };
}
