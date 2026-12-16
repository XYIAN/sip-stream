import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';

/** The slice of the Supabase client this module needs, so tests can pass a small fake. */
export type RealtimeClient = Pick<SupabaseClient, 'channel' | 'removeChannel'>;

/**
 * Subscribe to INSERTs on the `notifications` table for one user.
 *
 * Returns a cleanup function that removes the channel from the client. `removeChannel`
 * unsubscribes and also drops the channel from the client's list, so reopening the panel
 * does not leave the old `notifications:<user id>` channel behind.
 */
export function subscribeToUserNotifications<T>(
  supabase: RealtimeClient,
  userId: string,
  onInsert: (row: T) => void
): () => void {
  const channel: RealtimeChannel = supabase
    .channel(`notifications:${userId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${userId}`,
      },
      payload => onInsert(payload.new as T)
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}
