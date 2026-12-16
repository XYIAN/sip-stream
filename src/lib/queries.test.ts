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
  it("returns the user's accepted friends with profiles", async () => {
    const rows = [{ id: 'f1', friend_profile: { username: 'bob' } }];
    const { client, calls } = fakeClient({ data: rows, error: null });

    await expect(fetchAcceptedFriends(client, 'u1')).resolves.toEqual(rows);
    expect(calls[0]).toEqual(['from', 'friends']);
    expect(String(calls[1][1])).toContain('friend_profile:user_profiles!friends_friend_id_fkey(*)');
    expect(calls.slice(2)).toEqual([
      ['eq', 'user_id', 'u1'],
      ['eq', 'status', 'accepted'],
    ]);
  });

  it('throws on a query error', async () => {
    const error = { message: 'denied' };
    await expect(
      fetchAcceptedFriends(fakeClient({ data: null, error }).client, 'u1')
    ).rejects.toBe(error);
  });
});
