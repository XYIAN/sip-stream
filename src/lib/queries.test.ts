import { describe, expect, it, vi } from 'vitest';
import { fetchAcceptedFriends, fetchNotifications } from './queries';

/** A chainable fake of the query builder that records calls and resolves to `result`. */
function fakeClient(result: { data: unknown; error: unknown }) {
  const calls: [string, ...unknown[]][] = [];
  const builder: Record<string, unknown> = {};
  for (const method of ['select', 'eq', 'order', 'limit']) {
    builder[method] = (...args: unknown[]) => {
      calls.push([method, ...args]);
      return builder;
    };
  }
  builder.then = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
    Promise.resolve(result).then(resolve, reject);
  const client = {
    from: vi.fn((table: string) => {
      calls.push(['from', table]);
      return builder;
    }),
  };
  return { client: client as never, calls };
}

describe('fetchNotifications', () => {
  it("returns the user's 50 newest notifications", async () => {
    const rows = [{ id: 'n1' }];
    const { client, calls } = fakeClient({ data: rows, error: null });

    await expect(fetchNotifications(client, 'u1')).resolves.toEqual(rows);
    expect(calls).toEqual([
      ['from', 'notifications'],
      ['select', '*'],
      ['eq', 'user_id', 'u1'],
      ['order', 'created_at', { ascending: false }],
      ['limit', 50],
    ]);
  });

  it('returns [] for no data and throws on a query error', async () => {
    await expect(
      fetchNotifications(fakeClient({ data: null, error: null }).client, 'u1')
    ).resolves.toEqual([]);
    const error = { message: 'denied' };
    await expect(fetchNotifications(fakeClient({ data: null, error }).client, 'u1')).rejects.toBe(
      error
    );
  });
});

describe('fetchAcceptedFriends', () => {
  function twoQueryClient(friends: unknown, profiles: unknown) {
    const calls: [string, ...unknown[]][] = [];
    const result = (r: unknown) => {
      const b: Record<string, unknown> = {};
      for (const m of ['select', 'eq', 'in']) {
        b[m] = (...args: unknown[]) => {
          calls.push([m, ...args]);
          return b;
        };
      }
      b.then = (ok: (v: unknown) => unknown, ko: (e: unknown) => unknown) =>
        Promise.resolve(r).then(ok, ko);
      return b;
    };
    const client = {
      from: (table: string) => {
        calls.push(['from', table]);
        return result(table === 'friends' ? friends : profiles);
      },
    };
    return { client: client as never, calls };
  }

  it("loads accepted friendships, then the friends' profiles", async () => {
    const { client, calls } = twoQueryClient(
      { data: [{ id: 'f1', friend_id: 'u2' }], error: null },
      { data: [{ id: 'u2', username: 'bob' }], error: null }
    );
    await expect(fetchAcceptedFriends(client, 'u1')).resolves.toEqual([
      { id: 'f1', friend_id: 'u2', friend_profile: { id: 'u2', username: 'bob' } },
    ]);
    expect(calls).toEqual([
      ['from', 'friends'],
      ['select', '*'],
      ['eq', 'user_id', 'u1'],
      ['eq', 'status', 'accepted'],
      ['from', 'user_profiles'],
      ['select', '*'],
      ['in', 'id', ['u2']],
    ]);
  });

  it('skips the profile query when there are no friends, and throws on an error', async () => {
    const empty = twoQueryClient({ data: [], error: null }, null);
    await expect(fetchAcceptedFriends(empty.client, 'u1')).resolves.toEqual([]);
    expect(empty.calls.map(c => c[0])).not.toContain('in');
    const error = { message: 'denied' };
    await expect(
      fetchAcceptedFriends(twoQueryClient({ data: null, error }, null).client, 'u1')
    ).rejects.toBe(error);
  });
});
