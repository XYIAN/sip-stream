// The side-effect triggers (issue #24, review points 5a and 6), with the real trigger in
// place, against every setup in test-db.ts. Before the fix, each of these failed:
//   - creating a game: `invalid input syntax for type uuid: "alice@example.com"` (the trigger
//     cast the player emails to uuid);
//   - sending a friend request or accepting an invitation: `new row violates row-level
//     security policy for table "notifications"` (the trigger wrote the other user's
//     notification as the caller).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb, SETUPS, users, type Setup } from './test-db';

describe.each(Object.keys(SETUPS) as Setup[])('triggers (%s)', setup => {
  let t: Awaited<ReturnType<typeof createDb>>;

  beforeAll(async () => {
    t = await createDb(setup);
  }, 60_000);

  afterAll(async () => {
    await t?.db.close();
  });

  const profile = async (who: keyof typeof users) =>
    (
      await t.rows<{ status: string; current_game_id: string | null }>(
        'SELECT status, current_game_id FROM user_profiles WHERE id = $1',
        [users[who].id]
      )
    )[0];

  describe('player status (update_user_game_status)', () => {
    it('marks listed players in_game when a game is created, and joined', async () => {
      const g = await t.createGame('alice', ['alice', 'bob']);
      expect(await profile('alice')).toEqual({ status: 'in_game', current_game_id: null });
      expect(await profile('bob')).toEqual({ status: 'in_game', current_game_id: null });

      await t.as('carol', () => t.db.query('SELECT join_game($1)', [g]));
      expect((await profile('carol')).status).toBe('in_game');
    });

    it('sets a removed player back to online, and everyone when the game ends', async () => {
      const g = await t.createGame('dave', ['dave', 'bob']);
      await t.as('dave', () =>
        t.db.query('UPDATE games SET players = $2 WHERE id = $1', [g, [users.dave.email]])
      );
      // bob is still listed in alice's game from the previous test
      expect((await profile('bob')).status).toBe('in_game');

      await t.as('dave', () => t.db.query('UPDATE games SET is_active = false WHERE id = $1', [g]));
      expect((await profile('dave')).status).toBe('online');
    });

    it('never publishes a game id in a profile', async () => {
      const r = await t.rows('SELECT id FROM user_profiles WHERE current_game_id IS NOT NULL');
      expect(r).toEqual([]);
    });
  });

  describe('friend request notifications (handle_friend_request)', () => {
    it('notifies the addressee, then the requester on acceptance', async () => {
      const r = await t.as('alice', () =>
        t.db.query<{ id: string }>(
          `INSERT INTO friends (user_id, friend_id) VALUES ($1, $2) RETURNING id`,
          [users.alice.id, users.dave.id]
        )
      );
      const forDave = await t.rows<{ from: string; is_read: boolean }>(
        `SELECT data->>'from_username' AS from, is_read FROM notifications
         WHERE user_id = $1 AND type = 'friend_request'`,
        [users.dave.id]
      );
      expect(forDave).toEqual([{ from: 'alice', is_read: false }]);

      await t.as('dave', () =>
        t.db.query(`UPDATE friends SET status = 'accepted' WHERE id = $1`, [r.rows[0].id])
      );
      const forAlice = await t.rows<{ title: string }>(
        `SELECT title FROM notifications WHERE user_id = $1 AND type = 'friend_request'`,
        [users.alice.id]
      );
      expect(forAlice.map(n => n.title)).toEqual(['Friend Request Accepted']);
      const original = await t.rows<{ is_read: boolean }>(
        `SELECT is_read FROM notifications WHERE user_id = $1 AND type = 'friend_request'`,
        [users.dave.id]
      );
      expect(original).toEqual([{ is_read: true }]);
    });
  });

  describe('game invitations (handle_game_invitation, review point 6)', () => {
    it('runs the app flow: invite, accept, join_game; the invitee is in the game once', async () => {
      const g = await t.createGame('alice');
      const inv = await t.as('alice', () =>
        t.db.query<{ id: string }>(
          `INSERT INTO game_invitations (game_id, inviter_id, invitee_id)
           VALUES ($1, $2, $3) RETURNING id`,
          [g, users.alice.id, users.dave.id]
        )
      );
      const invites = await t.as('dave', () =>
        t.db.query<{ game_id: string }>(
          `SELECT data->>'game_id' AS game_id FROM notifications WHERE type = 'game_invite'`
        )
      );
      expect(invites.rows).toEqual([{ game_id: g }]);

      // NotificationsPanel: accept the invitation, then join_game()
      await t.as('dave', () =>
        t.db.query(`UPDATE game_invitations SET status = 'accepted' WHERE id = $1`, [
          inv.rows[0].id,
        ])
      );
      await t.as('dave', () => t.db.query('SELECT join_game($1)', [g]));

      const forAlice = await t.rows<{ title: string }>(
        `SELECT title FROM notifications WHERE user_id = $1 AND type = 'game_invite'`,
        [users.alice.id]
      );
      expect(forAlice.map(n => n.title)).toEqual(['Game Invitation Accepted']);
      const [game] = await t.rows<{ players: string[] }>(
        'SELECT players FROM games WHERE id = $1',
        [g]
      );
      expect(game.players).toEqual([users.alice.email, users.dave.email]);
    });
  });
});
