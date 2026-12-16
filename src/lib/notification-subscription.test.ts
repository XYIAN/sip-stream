import { describe, expect, it, vi } from 'vitest';
import { subscribeToUserNotifications, type RealtimeClient } from './notification-subscription';

function fakeClient() {
  let handler: ((payload: { new: unknown }) => void) | undefined;
  const channelObj = {
    on: vi.fn((_type: string, _filter: unknown, cb: (payload: { new: unknown }) => void) => {
      handler = cb;
      return channelObj;
    }),
    subscribe: vi.fn(() => channelObj),
  };
  const client = {
    channel: vi.fn(() => channelObj),
    removeChannel: vi.fn(() => Promise.resolve('ok')),
  };
  return {
    client: client as unknown as RealtimeClient,
    spies: client,
    channelObj,
    emit: (row: unknown) => handler?.({ new: row }),
  };
}

describe('subscribeToUserNotifications', () => {
  it('subscribes to INSERTs for the given user only', () => {
    const { client, spies, channelObj } = fakeClient();
    subscribeToUserNotifications(client, 'user-1', () => {});

    expect(spies.channel).toHaveBeenCalledWith('notifications:user-1');
    expect(channelObj.on).toHaveBeenCalledWith(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'notifications', filter: 'user_id=eq.user-1' },
      expect.any(Function)
    );
    expect(channelObj.subscribe).toHaveBeenCalledTimes(1);
  });

  it('passes inserted rows to the callback', () => {
    const { client, emit } = fakeClient();
    const onInsert = vi.fn();
    subscribeToUserNotifications(client, 'user-1', onInsert);

    emit({ id: 'n1' });
    expect(onInsert).toHaveBeenCalledWith({ id: 'n1' });
  });

  it('removes the channel when the returned cleanup runs', () => {
    const { client, spies, channelObj } = fakeClient();
    const cleanup = subscribeToUserNotifications(client, 'user-1', () => {});

    expect(spies.removeChannel).not.toHaveBeenCalled();
    cleanup();
    expect(spies.removeChannel).toHaveBeenCalledTimes(1);
    expect(spies.removeChannel).toHaveBeenCalledWith(channelObj);
  });
});
