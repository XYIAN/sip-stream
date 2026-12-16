-- Fix the trigger functions in database-setup.sql (issue #24). Run after
-- 20261215000000_tighten_games_rls.sql. Idempotent.
--
-- Both bugs were reproduced first by src/db/trigger-functions.test.ts against PGlite:
--
-- 1. update_user_game_status cast games.players to uuid, but players holds sign-in emails,
--    so every INSERT or UPDATE of a game failed with
--    `invalid input syntax for type uuid: "alice@example.com"`.
--    It now maps emails to user ids through auth.users.
--
-- 2. handle_friend_request and handle_game_invitation insert notifications for the *other*
--    user (and mark that user's notification read). They ran as the signed-in user, so the
--    notifications INSERT policy (auth.uid() = user_id) rejected them with
--    `new row violates row-level security policy for table "notifications"`.
--    They are now SECURITY DEFINER (with a fixed search_path), the standard way for a trigger
--    to write on behalf of the system. They only ever write rows derived from the row that
--    fired them.
--
--    handle_game_invitation also no longer appends the invitee to games.players. That part
--    read auth.users and updated games as the invitee; under the tightened games policy it
--    would be a silent no-op, and as SECURITY DEFINER it would let an *inviter* put someone
--    in a game by setting the invitation to 'accepted'. The app adds the invitee itself by
--    calling join_game() when they press Join, which is the only path that should do it.

CREATE OR REPLACE FUNCTION public.update_user_game_status()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    -- Users listed in the new game are in it.
    UPDATE user_profiles
    SET status = 'in_game', current_game_id = NEW.id, updated_at = NOW()
    WHERE id IN (SELECT u.id FROM auth.users u WHERE u.email = ANY (NEW.players));

  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.players IS DISTINCT FROM NEW.players THEN
      -- Users no longer listed go back to online, unless they have already moved to another game.
      UPDATE user_profiles
      SET status = 'online', current_game_id = NULL, updated_at = NOW()
      WHERE current_game_id = NEW.id
        AND id IN (SELECT u.id FROM auth.users u WHERE u.email = ANY (OLD.players))
        AND id NOT IN (SELECT u.id FROM auth.users u WHERE u.email = ANY (NEW.players));

      -- Newly listed users are in the game.
      UPDATE user_profiles
      SET status = 'in_game', current_game_id = NEW.id, updated_at = NOW()
      WHERE id IN (SELECT u.id FROM auth.users u WHERE u.email = ANY (NEW.players))
        AND id NOT IN (SELECT u.id FROM auth.users u WHERE u.email = ANY (OLD.players));
    END IF;

  ELSIF TG_OP = 'DELETE' THEN
    -- Game ended: everyone in it goes back to online.
    UPDATE user_profiles
    SET status = 'online', current_game_id = NULL, updated_at = NOW()
    WHERE current_game_id = OLD.id;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_friend_request()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  -- Notify the friend when a request is sent.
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

  -- Notify the requester when the request is accepted, and mark the original notification read.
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

CREATE OR REPLACE FUNCTION public.handle_game_invitation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  -- Notify the invitee when an invitation is sent.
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

  -- Notify the inviter when the invitation is accepted, and mark the original notification
  -- read. Adding the invitee to games.players is done by join_game(), not here (see above).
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
