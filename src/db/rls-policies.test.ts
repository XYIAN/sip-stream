// Row-level security for every table, run against each way a database reaches the current
// schema (see SETUPS in test-db.ts): a fresh database-setup.sql, the documented setup plus
// migrations, an upgraded 2025 project, and an upgraded project where database-setup.sql is
// run again. The numbers in test names refer to the review of PR #22.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb, SETUPS, users, type Setup } from './test-db';

describe.each(Object.keys(SETUPS) as Setup[])('RLS (%s)', setup => {
  let t: Awaited<ReturnType<typeof createDb>>;
  let gameId: string; // alice created it; bob joined; carol and dave are outsiders

  beforeAll(async () => {
    t = await createDb(setup);
    gameId = await t.createGame('alice');
    await t.as('bob', () => t.db.query('SELECT join_game($1)', [gameId]));
  }, 60_000);

  afterAll(async () => {
    await t?.db.close();
  });

  const players = async () =>
    (await t.rows<{ players: string[] }>('SELECT players FROM games WHERE id = $1', [gameId]))[0]
      .players;

  describe('games: who can see a game (point 1)', () => {
    it('shows a game to its creator and its listed players', async () => {
      for (const who of ['alice', 'bob'] as const) {
        const r = await t.as(who, () => t.db.query('SELECT id FROM games WHERE id = $1', [gameId]));
        expect(r.rows, who).toHaveLength(1);
      }
    });

    it('does not let an outsider list games or read their player emails', async () => {
      const r = await t.as('carol', () => t.db.query('SELECT id, players FROM games'));
      expect(r.rows).toEqual([]);
    });

    it('returns no rows (not an error) to a signed-out request, so the connection test works', async () => {
      const r = await t.as(null, () => t.db.query('SELECT count(*)::int AS n FROM games'));
      expect(r.rows).toEqual([{ n: 0 }]);
    });

    it('does not reveal game ids through user_profiles.current_game_id', async () => {
      const r = await t.as('carol', () =>
        t.db.query('SELECT current_game_id FROM user_profiles WHERE current_game_id IS NOT NULL')
      );
      expect(r.rows).toEqual([]);
    });

    it('does not let an outsider read the game history', async () => {
      await t.as('alice', () =>
        t.db.query(
          `INSERT INTO game_history (game_id, action, player) VALUES ($1, 'drink_taken', 'x')`,
          [gameId]
        )
      );
      const r = await t.as('carol', () => t.db.query('SELECT id FROM game_history'));
      expect(r.rows).toEqual([]);
      const own = await t.as('bob', () =>
        t.db.query('SELECT id FROM game_history WHERE game_id = $1', [gameId])
      );
      expect(own.rows.length).toBeGreaterThan(0);
    });
  });

  describe('games: creating and joining', () => {
    it('lets a user create a game only as themselves', async () => {
      await expect(
        t.as('carol', () =>
          t.db.query(
            `INSERT INTO games (game_type, players, created_by) VALUES ('kings-cup', $1, $2)`,
            [[users.carol.email], users.alice.id]
          )
        )
      ).rejects.toThrow(/row-level security/);
    });

    it('lets someone who has the game id join, as themselves, once', async () => {
      const g = await t.createGame('alice');
      await t.as('dave', () => t.db.query('SELECT join_game($1)', [g]));
      await t.as('dave', () => t.db.query('SELECT join_game($1)', [g]));
      const [row] = await t.rows<{ players: string[] }>('SELECT players FROM games WHERE id = $1', [
        g,
      ]);
      expect(row.players).toEqual([users.alice.email, users.dave.email]);
    });

    it('refuses join_game for a missing or ended game', async () => {
      await expect(
        t.as('carol', () => t.db.query('SELECT join_game($1)', ['11111111-1111-1111-1111-111111111111']))
      ).rejects.toThrow(/not found or no longer active/);
      const g = await t.createGame('alice');
      await t.as('alice', () => t.db.query('UPDATE games SET is_active = false WHERE id = $1', [g]));
      await expect(t.as('carol', () => t.db.query('SELECT join_game($1)', [g]))).rejects.toThrow(
        /not found or no longer active/
      );
    });

    it('does not let a signed-out request call join_game (point 5b)', async () => {
      await expect(t.as(null, () => t.db.query('SELECT join_game($1)', [gameId]))).rejects.toThrow(
        /permission denied for function join_game/
      );
    });
  });

  describe('games: who can change what (point 3)', () => {
    it('lets the creator and a listed player change the game state', async () => {
      for (const who of ['alice', 'bob'] as const) {
        const r = await t.as(who, () =>
          t.db.query(
            'UPDATE games SET current_drinks = current_drinks + 1, current_player_index = 1 WHERE id = $1',
            [gameId]
          )
        );
        expect(r.affectedRows, who).toBe(1);
      }
    });

    it('does not let an outsider or a signed-out request update the game', async () => {
      for (const who of ['carol', null] as const) {
        const r = await t.as(who, () =>
          t.db.query('UPDATE games SET current_drinks = 99 WHERE id = $1', [gameId])
        );
        expect(r.affectedRows, String(who)).toBe(0);
      }
    });

    it('does not let a listed player rewrite the player list', async () => {
      await expect(
        t.as('bob', () =>
          t.db.query('UPDATE games SET players = $2 WHERE id = $1', [
            gameId,
            [users.bob.email, users.carol.email],
          ])
        )
      ).rejects.toThrow(/only the creator/);
      expect(await players()).toEqual([users.alice.email, users.bob.email]);
    });

    it('does not let a listed player end the game or change its type', async () => {
      await expect(
        t.as('bob', () => t.db.query('UPDATE games SET is_active = false WHERE id = $1', [gameId]))
      ).rejects.toThrow(/only the creator/);
      await expect(
        t.as('bob', () =>
          t.db.query(`UPDATE games SET game_type = 'custom-deck' WHERE id = $1`, [gameId])
        )
      ).rejects.toThrow(/cannot be changed/);
    });

    it('does not let anyone take over a game by changing created_by', async () => {
      await expect(
        t.as('bob', () =>
          t.db.query('UPDATE games SET created_by = $2 WHERE id = $1', [gameId, users.bob.id])
        )
      ).rejects.toThrow(/cannot be changed/);
    });

    it('lets the creator remove a player', async () => {
      const g = await t.createGame('alice', ['alice', 'dave']);
      await t.as('alice', () =>
        t.db.query('UPDATE games SET players = $2 WHERE id = $1', [g, [users.alice.email]])
      );
      const [row] = await t.rows<{ players: string[] }>('SELECT players FROM games WHERE id = $1', [
        g,
      ]);
      expect(row.players).toEqual([users.alice.email]);
    });
  });

  describe('game_history', () => {
    it('lets participants write history and stops outsiders', async () => {
      const insert = (who: 'alice' | 'bob' | 'carol') =>
        t.as(who, () =>
          t.db.query(
            `INSERT INTO game_history (game_id, action, player) VALUES ($1, 'card_drawn', $2)`,
            [gameId, users[who].email]
          )
        );
      await expect(insert('alice')).resolves.toBeTruthy();
      await expect(insert('bob')).resolves.toBeTruthy();
      await expect(insert('carol')).rejects.toThrow(/row-level security/);
    });

    // Point 4, not fixed here: `player` records whose turn it was (the app writes the current
    // player's email, or 'Player'), not who wrote the row, so any participant can attribute an
    // entry to another player. Tracked in #27.
    it.fails('ties game_history.player to the caller', async () => {
      await expect(
        t.as('bob', () =>
          t.db.query(
            `INSERT INTO game_history (game_id, action, player) VALUES ($1, 'drink_taken', $2)`,
            [gameId, users.alice.email]
          )
        )
      ).rejects.toThrow();
    });
  });

  describe('friends (point 4)', () => {
    it('only lets a user send a pending request as themselves', async () => {
      const send = (status: string, from = users.carol.id) =>
        t.as('carol', () =>
          t.db.query(`INSERT INTO friends (user_id, friend_id, status) VALUES ($1, $2, $3)`, [
            from,
            users.dave.id,
            status,
          ])
        );
      await expect(send('accepted')).rejects.toThrow(/row-level security/);
      await expect(send('pending', users.alice.id)).rejects.toThrow(/row-level security/);
      await expect(send('pending')).resolves.toBeTruthy();
    });

    it('does not let the requester accept their own request', async () => {
      await expect(
        t.as('carol', () =>
          t.db.query(
            `UPDATE friends SET status = 'accepted' WHERE user_id = $1 AND friend_id = $2`,
            [users.carol.id, users.dave.id]
          )
        )
      ).rejects.toThrow(/only the person the request was sent to/);
    });

    it('does not let either side repoint a friendship', async () => {
      await expect(
        t.as('carol', () =>
          t.db.query(`UPDATE friends SET friend_id = $3 WHERE user_id = $1 AND friend_id = $2`, [
            users.carol.id,
            users.dave.id,
            users.alice.id,
          ])
        )
      ).rejects.toThrow(/cannot be changed/);
    });

    it('lets the addressee accept', async () => {
      const r = await t.as('dave', () =>
        t.db.query(
          `UPDATE friends SET status = 'accepted' WHERE user_id = $1 AND friend_id = $2`,
          [users.carol.id, users.dave.id]
        )
      );
      expect(r.affectedRows).toBe(1);
    });
  });

  describe('game_invitations (point 4)', () => {
    const invite = (who: 'alice' | 'carol', invitee: 'carol' | 'dave', status = 'pending') =>
      t.as(who, () =>
        t.db.query<{ id: string }>(
          `INSERT INTO game_invitations (game_id, inviter_id, invitee_id, status)
           VALUES ($1, $2, $3, $4) RETURNING id`,
          [gameId, users[who].id, users[invitee].id, status]
        )
      );

    it('does not let an outsider invite people to a game they are not in', async () => {
      await expect(invite('carol', 'dave')).rejects.toThrow(/row-level security/);
    });

    it('does not let an invitation be created already accepted', async () => {
      await expect(invite('alice', 'dave', 'accepted')).rejects.toThrow(/row-level security/);
    });

    it('does not let the inviter accept on the invitee’s behalf', async () => {
      const { rows } = await invite('alice', 'carol');
      const r = await t.as('alice', () =>
        t.db.query(`UPDATE game_invitations SET status = 'accepted' WHERE id = $1`, [rows[0].id])
      );
      expect(r.affectedRows).toBe(0);
    });

    it('lets the invitee accept or decline, and change nothing else', async () => {
      const a = (await invite('alice', 'dave')).rows[0].id;
      await expect(
        t.as('dave', () =>
          t.db.query(`UPDATE game_invitations SET game_id = $2 WHERE id = $1`, [
            a,
            '11111111-1111-1111-1111-111111111111',
          ])
        )
      ).rejects.toThrow(/cannot be changed/);
      const r = await t.as('dave', () =>
        t.db.query(`UPDATE game_invitations SET status = 'declined' WHERE id = $1`, [a])
      );
      expect(r.affectedRows).toBe(1);
    });
  });
});

describe('database-setup.sql and the migration stay in step (point 2)', () => {
  it('database-setup.sql contains the migration verbatim', async () => {
    const { read, migrations } = await import('./test-db');
    const setupSql = read('database-setup.sql');
    for (const file of migrations()) {
      expect(setupSql, file).toContain(read(file).trim());
    }
  });
});
