-- SipStream database setup for Supabase
--
-- New project: paste this whole file into the SQL Editor and run it once. It is idempotent,
-- so running it again is safe.
--
-- Existing project created from the 2025 version of this file: run the files in
-- supabase/migrations/ instead (today: 20261215000000_tighten_rls.sql). The policy and
-- function block at the end of this file is a verbatim copy of that migration; a test
-- (src/db/rls-policies.test.ts) fails if the two drift apart.

-- Create games table first (no dependencies)
CREATE TABLE IF NOT EXISTS games (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  game_type TEXT NOT NULL CHECK (game_type IN ('kings-cup', 'never-have-i-ever', 'custom-deck')),
  players TEXT[] NOT NULL,
  current_drinks INTEGER DEFAULT 0 NOT NULL,
  current_player_index INTEGER DEFAULT 0 NOT NULL,
  is_active BOOLEAN DEFAULT true NOT NULL,
  created_by UUID REFERENCES auth.users(id) NOT NULL
);

-- Create user_profiles table (now can reference games)
CREATE TABLE IF NOT EXISTS user_profiles (
  id UUID REFERENCES auth.users(id) PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  display_name TEXT,
  avatar_url TEXT,
  status TEXT DEFAULT 'offline' CHECK (status IN ('online', 'offline', 'in_game', 'away')),
  current_game_id UUID REFERENCES games(id),
  last_seen TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Create friends table
CREATE TABLE IF NOT EXISTS friends (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) NOT NULL,
  friend_id UUID REFERENCES auth.users(id) NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'blocked')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE(user_id, friend_id)
);

-- Create notifications table
CREATE TABLE IF NOT EXISTS notifications (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('friend_request', 'game_invite', 'game_update', 'friend_joined_game')),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  data JSONB,
  is_read BOOLEAN DEFAULT false,
  requires_action BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Create game_invitations table
CREATE TABLE IF NOT EXISTS game_invitations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  game_id UUID REFERENCES games(id) NOT NULL,
  inviter_id UUID REFERENCES auth.users(id) NOT NULL,
  invitee_id UUID REFERENCES auth.users(id) NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'expired')),
  expires_at TIMESTAMP WITH TIME ZONE DEFAULT (timezone('utc'::text, now()) + interval '1 hour'),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Create game_history table
CREATE TABLE IF NOT EXISTS game_history (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  game_id UUID REFERENCES games(id) ON DELETE CASCADE NOT NULL,
  action TEXT NOT NULL,
  player TEXT NOT NULL,
  details JSONB
);

-- Indexes and realtime

-- Enable realtime for all tables (only if not already enabled)
DO $$
BEGIN
    -- Check if user_profiles is already in realtime publication
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE pubname = 'supabase_realtime' AND tablename = 'user_profiles'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE user_profiles;
    END IF;
    
    -- Check if friends is already in realtime publication
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE pubname = 'supabase_realtime' AND tablename = 'friends'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE friends;
    END IF;
    
    -- Check if notifications is already in realtime publication
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE pubname = 'supabase_realtime' AND tablename = 'notifications'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE notifications;
    END IF;
    
    -- Check if game_invitations is already in realtime publication
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE pubname = 'supabase_realtime' AND tablename = 'game_invitations'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE game_invitations;
    END IF;
    
    -- Check if games is already in realtime publication
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE pubname = 'supabase_realtime' AND tablename = 'games'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE games;
    END IF;
    
    -- Check if game_history is already in realtime publication
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE pubname = 'supabase_realtime' AND tablename = 'game_history'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE game_history;
    END IF;
END $$;

-- Create indexes for better performance (only if they don't exist)
CREATE INDEX IF NOT EXISTS idx_user_profiles_username ON user_profiles(username);
CREATE INDEX IF NOT EXISTS idx_user_profiles_status ON user_profiles(status);
CREATE INDEX IF NOT EXISTS idx_friends_user_id ON friends(user_id);
CREATE INDEX IF NOT EXISTS idx_friends_friend_id ON friends(friend_id);
CREATE INDEX IF NOT EXISTS idx_friends_status ON friends(status);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_is_read ON notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_game_invitations_invitee_id ON game_invitations(invitee_id);
CREATE INDEX IF NOT EXISTS idx_game_invitations_status ON game_invitations(status);
CREATE INDEX IF NOT EXISTS idx_games_created_by ON games(created_by);
CREATE INDEX IF NOT EXISTS idx_games_is_active ON games(is_active);
CREATE INDEX IF NOT EXISTS idx_game_history_game_id ON game_history(game_id);
CREATE INDEX IF NOT EXISTS idx_game_history_created_at ON game_history(created_at DESC);

-- ============================================================================================
-- SipStream: row-level security, helper functions and triggers (issues #15 and #24)
--
-- This block is the single definition of every policy, function and trigger in the schema.
-- It is idempotent, and database-setup.sql contains it verbatim (a test checks that), so:
--   * a new project runs database-setup.sql once;
--   * an existing project created from the 2025 database-setup.sql runs this file once;
--   * running either file again changes nothing.
--
-- ACCESS MODEL
-- `games.players` holds sign-in emails, not user ids, so membership is the email claim of the
-- caller's JWT: (auth.jwt() ->> 'email') = ANY (players). A game's random UUID is its join
-- code: whoever has it can join through join_game(), but no policy lets anyone list games,
-- so ids are not discoverable. All policies apply to `authenticated` only, except reading
-- user profiles; signed-out requests see no games and change nothing.
--
--   user_profiles     read: everyone (friend search). insert/update: own row.
--   friends           read: either side. insert: you, to someone else, status 'pending'.
--                     update: either side; ids never change; only the addressee accepts.
--   notifications     read/update: owner. insert: owner (triggers write others' rows).
--   game_invitations  read: inviter or invitee. insert: a participant of the game, to someone
--                     else, status 'pending'. update: invitee only, status pending ->
--                     accepted/declined, nothing else.
--   games             read/update: creator or listed player. insert: as yourself.
--                     A listed player may change game state (drinks, turn) only; the creator
--                     also controls the player list and is_active. id, created_by, created_at
--                     and game_type never change. Joining is join_game().
--   game_history      read/insert: creator or listed player of that game.
--
-- KNOWN LIMIT (#27): game_history.player is the player whose turn it was, written by
-- any participant, so it is not tied to the caller.
-- ============================================================================================

-- --------------------------------------------------------------------------------------------
-- Helper functions
-- --------------------------------------------------------------------------------------------

-- Is the caller the creator or a listed player of this game? SECURITY DEFINER so policies on
-- other tables can ask without the caller being able to read games; it only answers about the
-- caller's own membership.
CREATE OR REPLACE FUNCTION public.is_game_participant(p_game_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.games g
    WHERE g.id = p_game_id
      AND (
        g.created_by = auth.uid()
        OR (auth.jwt() ->> 'email') = ANY (g.players)
      )
  );
$$;

-- Join a game by its id. The caller is appended to players (once). SECURITY DEFINER because a
-- non-member can neither read nor update the game; the guard trigger below still checks that
-- the only change is the caller adding themselves.
CREATE OR REPLACE FUNCTION public.join_game(p_game_id UUID)
RETURNS TEXT[]
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_email TEXT := auth.jwt() ->> 'email';
  v_players TEXT[];
BEGIN
  IF auth.uid() IS NULL OR v_email IS NULL OR v_email = '' THEN
    RAISE EXCEPTION 'Sign in with an email account to join a game'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.games
  SET players = CASE
    WHEN v_email = ANY (players) THEN players
    ELSE array_append(players, v_email)
  END
  WHERE id = p_game_id
    AND is_active
  RETURNING players INTO v_players;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Game not found or no longer active'
      USING ERRCODE = 'P0002';
  END IF;

  RETURN v_players;
END;
$$;

-- Supabase grants EXECUTE on every new public function to anon and authenticated by default
-- privileges; REVOKE FROM PUBLIC does not remove those grants, so revoke from anon explicitly.
REVOKE ALL ON FUNCTION public.is_game_participant(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.join_game(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_game_participant(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_game(UUID) TO authenticated;

-- --------------------------------------------------------------------------------------------
-- Guard triggers: rules about which columns may change, which WITH CHECK cannot express
-- because it cannot compare the old row with the new one. They do nothing when there is no
-- signed-in user (the SQL editor, the service role); RLS already keeps signed-out API
-- requests away from these tables.
-- --------------------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.guard_game_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id
    OR NEW.created_by IS DISTINCT FROM OLD.created_by
    OR NEW.created_at IS DISTINCT FROM OLD.created_at
    OR NEW.game_type IS DISTINCT FROM OLD.game_type THEN
    RAISE EXCEPTION 'games.id, created_by, created_at and game_type cannot be changed'
      USING ERRCODE = '42501';
  END IF;

  IF auth.uid() = OLD.created_by THEN
    RETURN NEW;
  END IF;

  IF NEW.is_active IS DISTINCT FROM OLD.is_active THEN
    RAISE EXCEPTION 'only the creator can end or reopen a game'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.players IS DISTINCT FROM OLD.players
    AND NEW.players IS DISTINCT FROM array_append(OLD.players, auth.jwt() ->> 'email') THEN
    RAISE EXCEPTION 'only the creator can change the player list; players can only add themselves, with join_game()'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_friend_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id
    OR NEW.user_id IS DISTINCT FROM OLD.user_id
    OR NEW.friend_id IS DISTINCT FROM OLD.friend_id
    OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'friends.id, user_id, friend_id and created_at cannot be changed'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status = 'accepted'
      AND NOT (OLD.status = 'pending' AND auth.uid() = OLD.friend_id) THEN
      RAISE EXCEPTION 'only the person the request was sent to can accept it'
        USING ERRCODE = '42501';
    END IF;
    IF NEW.status = 'pending' THEN
      RAISE EXCEPTION 'a friendship cannot go back to pending'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_invitation_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id
    OR NEW.game_id IS DISTINCT FROM OLD.game_id
    OR NEW.inviter_id IS DISTINCT FROM OLD.inviter_id
    OR NEW.invitee_id IS DISTINCT FROM OLD.invitee_id
    OR NEW.expires_at IS DISTINCT FROM OLD.expires_at
    OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'only the status of an invitation can be changed; its other columns cannot be changed'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status
    AND NOT (OLD.status = 'pending' AND NEW.status IN ('accepted', 'declined')) THEN
    RAISE EXCEPTION 'an invitation can only go from pending to accepted or declined'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_prevent_game_creator_change ON public.games;
DROP FUNCTION IF EXISTS public.prevent_game_creator_change();

DROP TRIGGER IF EXISTS trigger_guard_game_update ON public.games;
CREATE TRIGGER trigger_guard_game_update
  BEFORE UPDATE ON public.games
  FOR EACH ROW EXECUTE FUNCTION public.guard_game_update();

DROP TRIGGER IF EXISTS trigger_guard_friend_update ON public.friends;
CREATE TRIGGER trigger_guard_friend_update
  BEFORE UPDATE ON public.friends
  FOR EACH ROW EXECUTE FUNCTION public.guard_friend_update();

DROP TRIGGER IF EXISTS trigger_guard_invitation_update ON public.game_invitations;
CREATE TRIGGER trigger_guard_invitation_update
  BEFORE UPDATE ON public.game_invitations
  FOR EACH ROW EXECUTE FUNCTION public.guard_invitation_update();

-- --------------------------------------------------------------------------------------------
-- Side-effect triggers (issue #24)
--
-- They write rows for users other than the caller (another user's profile status, a
-- notification for the other side), which RLS forbids the caller, so they are SECURITY
-- DEFINER with a fixed search_path. Each only writes rows derived from the row that fired it.
-- --------------------------------------------------------------------------------------------

-- Keep user_profiles.status in step with game membership. The 2025 version cast the player
-- emails to uuid, which made every games INSERT/UPDATE fail. It also published each player's
-- current game id in their (world-readable) profile, which would leak join codes, so
-- current_game_id is no longer written and is cleared below.
CREATE OR REPLACE FUNCTION public.update_user_game_status()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP IN ('INSERT', 'UPDATE') AND NEW.is_active THEN
    UPDATE user_profiles p
    SET status = 'in_game', updated_at = NOW()
    FROM auth.users u
    WHERE u.id = p.id
      AND u.email = ANY (NEW.players)
      AND (TG_OP = 'INSERT' OR NOT (u.email = ANY (OLD.players)) OR NOT OLD.is_active);
  END IF;

  -- Users who left this game (removed, game ended or deleted) go back online, unless they are
  -- still listed in another active game.
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    UPDATE user_profiles p
    SET status = 'online', updated_at = NOW()
    FROM auth.users u
    WHERE u.id = p.id
      AND p.status = 'in_game'
      AND u.email = ANY (OLD.players)
      AND (TG_OP = 'DELETE' OR NOT NEW.is_active OR NOT (u.email = ANY (NEW.players)))
      AND NOT EXISTS (
        SELECT 1 FROM games g
        WHERE g.id <> OLD.id AND g.is_active AND u.email = ANY (g.players)
      );
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

-- Notify the addressee of a friend request, and the requester when it is accepted.
CREATE OR REPLACE FUNCTION public.handle_friend_request()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.status = 'pending' THEN
    INSERT INTO notifications (user_id, type, title, message, data, requires_action)
    VALUES (
      NEW.friend_id,
      'friend_request',
      'New Friend Request',
      'You have a new friend request',
      jsonb_build_object(
        'request_id', NEW.id,
        'from_user_id', NEW.user_id,
        'from_username', (SELECT username FROM user_profiles WHERE id = NEW.user_id)
      ),
      true
    );
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.status = 'pending' AND NEW.status = 'accepted' THEN
    INSERT INTO notifications (user_id, type, title, message, data)
    VALUES (
      NEW.user_id,
      'friend_request',
      'Friend Request Accepted',
      'Your friend request was accepted!',
      jsonb_build_object(
        'friend_id', NEW.friend_id,
        'friend_username', (SELECT username FROM user_profiles WHERE id = NEW.friend_id)
      )
    );

    UPDATE notifications
    SET is_read = true
    WHERE user_id = NEW.friend_id
      AND type = 'friend_request'
      AND data->>'request_id' = NEW.id::text;
  END IF;

  RETURN NEW;
END;
$$;

-- Notify the invitee of a game invitation, and the inviter when it is accepted. It does not
-- add the invitee to the game: the app calls join_game() when they press Join. (The 2025
-- version did, which as SECURITY DEFINER would let an inviter put someone into a game.)
CREATE OR REPLACE FUNCTION public.handle_game_invitation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.status = 'pending' THEN
    INSERT INTO notifications (user_id, type, title, message, data, requires_action)
    VALUES (
      NEW.invitee_id,
      'game_invite',
      'Game Invitation',
      'You have been invited to join a game',
      jsonb_build_object(
        'invitation_id', NEW.id,
        'game_id', NEW.game_id,
        'inviter_id', NEW.inviter_id,
        'inviter_username', (SELECT username FROM user_profiles WHERE id = NEW.inviter_id)
      ),
      true
    );
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.status = 'pending' AND NEW.status = 'accepted' THEN
    INSERT INTO notifications (user_id, type, title, message, data)
    VALUES (
      NEW.inviter_id,
      'game_invite',
      'Game Invitation Accepted',
      'Your game invitation was accepted!',
      jsonb_build_object(
        'game_id', NEW.game_id,
        'invitee_id', NEW.invitee_id,
        'invitee_username', (SELECT username FROM user_profiles WHERE id = NEW.invitee_id)
      )
    );

    UPDATE notifications
    SET is_read = true
    WHERE user_id = NEW.invitee_id
      AND type = 'game_invite'
      AND data->>'invitation_id' = NEW.id::text;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_update_user_game_status ON public.games;
CREATE TRIGGER trigger_update_user_game_status
  AFTER INSERT OR UPDATE OR DELETE ON public.games
  FOR EACH ROW EXECUTE FUNCTION public.update_user_game_status();

DROP TRIGGER IF EXISTS trigger_handle_friend_request ON public.friends;
CREATE TRIGGER trigger_handle_friend_request
  AFTER INSERT OR UPDATE ON public.friends
  FOR EACH ROW EXECUTE FUNCTION public.handle_friend_request();

DROP TRIGGER IF EXISTS trigger_handle_game_invitation ON public.game_invitations;
CREATE TRIGGER trigger_handle_game_invitation
  AFTER INSERT OR UPDATE ON public.game_invitations
  FOR EACH ROW EXECUTE FUNCTION public.handle_game_invitation();

-- Stop publishing join codes in profiles (see update_user_game_status).
UPDATE public.user_profiles SET current_game_id = NULL WHERE current_game_id IS NOT NULL;

-- --------------------------------------------------------------------------------------------
-- Policies. Every name this schema has ever used is dropped first, so the result is the same
-- whatever state the database was in.
-- --------------------------------------------------------------------------------------------

ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.friends ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.games ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "User profiles are viewable by everyone" ON public.user_profiles;
DROP POLICY IF EXISTS "User profiles can be updated by owner" ON public.user_profiles;
DROP POLICY IF EXISTS "User profiles can be created by authenticated users" ON public.user_profiles;
DROP POLICY IF EXISTS "User profiles can be created by their owner" ON public.user_profiles;

DROP POLICY IF EXISTS "Friends are viewable by participants" ON public.friends;
DROP POLICY IF EXISTS "Friends can be created by authenticated users" ON public.friends;
DROP POLICY IF EXISTS "Friend requests can be sent by the requester" ON public.friends;
DROP POLICY IF EXISTS "Friends can be updated by participants" ON public.friends;

DROP POLICY IF EXISTS "Notifications are viewable by owner" ON public.notifications;
DROP POLICY IF EXISTS "Notifications can be created by authenticated users" ON public.notifications;
DROP POLICY IF EXISTS "Notifications can be created by owner" ON public.notifications;
DROP POLICY IF EXISTS "Notifications can be updated by owner" ON public.notifications;

DROP POLICY IF EXISTS "Game invitations are viewable by participants" ON public.game_invitations;
DROP POLICY IF EXISTS "Game invitations can be created by authenticated users" ON public.game_invitations;
DROP POLICY IF EXISTS "Game invitations can be created by game participants" ON public.game_invitations;
DROP POLICY IF EXISTS "Game invitations can be updated by participants" ON public.game_invitations;
DROP POLICY IF EXISTS "Game invitations can be answered by the invitee" ON public.game_invitations;

DROP POLICY IF EXISTS "Games are viewable by everyone" ON public.games;
DROP POLICY IF EXISTS "Games are viewable by participants" ON public.games;
DROP POLICY IF EXISTS "Games can be created by authenticated users" ON public.games;
DROP POLICY IF EXISTS "Games can be created by their creator" ON public.games;
DROP POLICY IF EXISTS "Games can be updated by authenticated users" ON public.games;
DROP POLICY IF EXISTS "Games can be updated by participants" ON public.games;

DROP POLICY IF EXISTS "History is viewable by everyone" ON public.game_history;
DROP POLICY IF EXISTS "History is viewable by game participants" ON public.game_history;
DROP POLICY IF EXISTS "History can be created by authenticated users" ON public.game_history;
DROP POLICY IF EXISTS "History can be created by game participants" ON public.game_history;

-- user_profiles
CREATE POLICY "User profiles are viewable by everyone" ON public.user_profiles
  FOR SELECT USING (true);
CREATE POLICY "User profiles can be created by their owner" ON public.user_profiles
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "User profiles can be updated by owner" ON public.user_profiles
  FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- friends
CREATE POLICY "Friends are viewable by participants" ON public.friends
  FOR SELECT TO authenticated USING (auth.uid() = user_id OR auth.uid() = friend_id);
CREATE POLICY "Friend requests can be sent by the requester" ON public.friends
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND friend_id <> user_id AND status = 'pending');
CREATE POLICY "Friends can be updated by participants" ON public.friends
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id OR auth.uid() = friend_id)
  WITH CHECK (auth.uid() = user_id OR auth.uid() = friend_id);

-- notifications
CREATE POLICY "Notifications are viewable by owner" ON public.notifications
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Notifications can be created by owner" ON public.notifications
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Notifications can be updated by owner" ON public.notifications
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- game_invitations
CREATE POLICY "Game invitations are viewable by participants" ON public.game_invitations
  FOR SELECT TO authenticated USING (auth.uid() = inviter_id OR auth.uid() = invitee_id);
CREATE POLICY "Game invitations can be created by game participants" ON public.game_invitations
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = inviter_id
    AND invitee_id <> inviter_id
    AND status = 'pending'
    AND public.is_game_participant(game_id)
  );
CREATE POLICY "Game invitations can be answered by the invitee" ON public.game_invitations
  FOR UPDATE TO authenticated
  USING (auth.uid() = invitee_id)
  WITH CHECK (auth.uid() = invitee_id);

-- games: the checks use the row's own columns, so USING tests the row before the change and
-- WITH CHECK tests it after.
CREATE POLICY "Games are viewable by participants" ON public.games
  FOR SELECT TO authenticated
  USING (created_by = auth.uid() OR (auth.jwt() ->> 'email') = ANY (players));
CREATE POLICY "Games can be created by their creator" ON public.games
  FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid());
CREATE POLICY "Games can be updated by participants" ON public.games
  FOR UPDATE TO authenticated
  USING (created_by = auth.uid() OR (auth.jwt() ->> 'email') = ANY (players))
  WITH CHECK (created_by = auth.uid() OR (auth.jwt() ->> 'email') = ANY (players));

-- game_history
CREATE POLICY "History is viewable by game participants" ON public.game_history
  FOR SELECT TO authenticated USING (public.is_game_participant(game_id));
CREATE POLICY "History can be created by game participants" ON public.game_history
  FOR INSERT TO authenticated WITH CHECK (public.is_game_participant(game_id));
