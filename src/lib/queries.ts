import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../types/supabase';
import type { Friend, Notification, UserProfile } from './types/database';

type Client = SupabaseClient<Database>;

export interface FriendWithProfile extends Friend {
  friend_profile: UserProfile;
}

/** The user's 50 most recent notifications, newest first. Throws on a query error. */
export async function fetchNotifications(supabase: Client, userId: string) {
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) throw error;
  return (data ?? []) as Notification[];
}

/**
 * The user's accepted friends, each with the friend's profile. Throws on a query error.
 * Two queries, not an embed: friends.user_id / friend_id reference auth.users, not
 * user_profiles, so PostgREST has no relationship to embed user_profiles through.
 */
export async function fetchAcceptedFriends(supabase: Client, userId: string) {
  const { data: rows, error } = await supabase
    .from('friends')
    .select('*')
    .eq('user_id', userId)
    .eq('status', 'accepted');

  if (error) throw error;
  if (!rows?.length) return [];

  const { data: profiles, error: profilesError } = await supabase
    .from('user_profiles')
    .select('*')
    .in(
      'id',
      rows.map(r => r.friend_id)
    );

  if (profilesError) throw profilesError;
  const profileById = new Map((profiles ?? []).map(p => [p.id, p]));
  return rows.flatMap(r => {
    const friend_profile = profileById.get(r.friend_id);
    return friend_profile ? [{ ...r, friend_profile }] : [];
  });
}
