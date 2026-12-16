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

/** The user's accepted friends, each with the friend's profile. Throws on a query error. */
export async function fetchAcceptedFriends(supabase: Client, userId: string) {
  const { data, error } = await supabase
    .from('friends')
    .select(
      `
      *,
      friend_profile:user_profiles!friends_friend_id_fkey(*)
    `
    )
    .eq('user_id', userId)
    .eq('status', 'accepted');

  if (error) throw error;
  return (data ?? []) as FriendWithProfile[];
}
