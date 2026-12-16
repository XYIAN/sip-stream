-- Tighten row-level security on games and game_history (issue #15).
--
-- Run AFTER database-setup.sql. It is idempotent: safe to run more than once.
--
-- Before this migration, the games UPDATE policy and the game_history INSERT policy were
-- `auth.role() = 'authenticated'`, so any signed-in user could change any game and write
-- history for any game.
--
-- WHO IS "A PLAYER"?  `games.players` is a TEXT[] holding each player's sign-in email (the
-- app writes `user.email`), not a user id. So membership is checked with the email claim of
-- the caller's JWT: `auth.jwt() ->> 'email' = ANY (players)`. Supabase lower-cases emails,
-- and the app writes them as given, so they match.
--
-- POLICY SUMMARY (all six tables; only games and game_history change here)
--   user_profiles     SELECT: everyone.  INSERT/UPDATE: only your own row.            (unchanged)
--   friends           SELECT/UPDATE: either side of the friendship. INSERT: you are
--                     user_id.                                                         (unchanged)
--   notifications     SELECT/UPDATE: owner. INSERT: you are user_id.                   (unchanged)
--   game_invitations  SELECT/UPDATE: inviter or invitee. INSERT: you are inviter_id.   (unchanged)
--   games             SELECT: everyone (the game id is the join code).               (unchanged)
--                     INSERT: signed in AND created_by is you.                        (tightened)
--                     UPDATE: the creator, or a player listed in `players`.           (tightened)
--                     Joining goes through join_game(), not a direct UPDATE.            (new)
--   game_history      SELECT: everyone.                                               (unchanged)
--                     INSERT: the game's creator or a listed player.                  (tightened)
--
-- KNOWN LIMIT: a listed player may edit any column of the game, including the `players`
-- list (e.g. remove another player). Players in one game are trusted with each other; what
-- this closes is *outsiders* changing games they are not in. Restricting `players` edits to
-- the creator would need a leave-game flow the app does not have yet.

-- Helper: is the caller the creator or a listed player of this game?
-- SECURITY DEFINER so it can read games regardless of the caller's RLS; it only returns a
-- boolean about the caller's own membership. STABLE, fixed search_path.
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

REVOKE ALL ON FUNCTION public.is_game_participant(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_game_participant(UUID) TO authenticated;

-- Joining a game: the game id is the join code, so a non-member must be able to add
-- *themselves* (and only themselves) to an active game. A SECURITY DEFINER function does
-- that without leaving the UPDATE policy open to everyone. Idempotent: joining twice is a
-- no-op. Returns the player list after the call.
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

REVOKE ALL ON FUNCTION public.join_game(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.join_game(UUID) TO authenticated;

-- A game's creator never changes. WITH CHECK cannot compare OLD to NEW, so a trigger does
-- it; otherwise a listed player could set created_by to themselves and take ownership.
CREATE OR REPLACE FUNCTION public.prevent_game_creator_change()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.created_by IS DISTINCT FROM OLD.created_by THEN
    RAISE EXCEPTION 'games.created_by cannot be changed'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_prevent_game_creator_change ON public.games;
CREATE TRIGGER trigger_prevent_game_creator_change
  BEFORE UPDATE ON public.games
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_game_creator_change();

-- games policies
DROP POLICY IF EXISTS "Games can be created by authenticated users" ON public.games;
DROP POLICY IF EXISTS "Games can be updated by authenticated users" ON public.games;
DROP POLICY IF EXISTS "Games can be created by their creator" ON public.games;
DROP POLICY IF EXISTS "Games can be updated by participants" ON public.games;

CREATE POLICY "Games can be created by their creator" ON public.games
  FOR INSERT
  WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Games can be updated by participants" ON public.games
  FOR UPDATE
  USING (public.is_game_participant(id))
  WITH CHECK (public.is_game_participant(id));

-- game_history policies
DROP POLICY IF EXISTS "History can be created by authenticated users" ON public.game_history;
DROP POLICY IF EXISTS "History can be created by game participants" ON public.game_history;

CREATE POLICY "History can be created by game participants" ON public.game_history
  FOR INSERT
  WITH CHECK (public.is_game_participant(game_id));
