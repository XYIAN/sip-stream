'use client';

import { useState, useEffect } from 'react';
import { useSupabase } from '../lib/providers/supabase-provider';
import { Game, GameHistory } from '../lib/types/database';
import { canTakeDrink, getNextPlayerIndex, takeDrink } from '../lib/game-logic';

export function useGame(gameId: string) {
  const { supabase } = useSupabase();
  const [game, setGame] = useState<Game | null>(null);
  const [history, setHistory] = useState<GameHistory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase || !gameId) return;

    // Only a game's players can read it, and the dashboard link is how a game is shared, so
    // opening the link of a game you are not in yet joins it (join_game() adds you once, and
    // fails for an unknown id or an ended game). History is fetched after that, because it is
    // only readable once you are a player.
    async function loadGame() {
      if (!supabase) return;
      try {
        const fetchGame = () => supabase.from('games').select('*').eq('id', gameId).maybeSingle();

        let { data, error } = await fetchGame();
        if (!error && !data) {
          const { error: joinError } = await supabase.rpc('join_game', { p_game_id: gameId });
          if (!joinError) ({ data, error } = await fetchGame());
        }

        if (error) throw error;
        if (!data) throw new Error('Game not found');
        setGame(data);
        await fetchHistory();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to fetch game');
      } finally {
        setIsLoading(false);
      }
    }

    async function fetchHistory() {
      if (!supabase) return;
      try {
        const { data, error } = await supabase
          .from('game_history')
          .select('*')
          .eq('game_id', gameId)
          .order('created_at', { ascending: false });

        if (error) throw error;
        setHistory(data || []);
      } catch (err) {
        console.error('Failed to fetch history:', err);
      }
    }

    loadGame();

    // Subscribe to real-time updates
    const gameSubscription = supabase
      .channel(`game:${gameId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'games',
          filter: `id=eq.${gameId}`,
        },
        payload => {
          if (payload.eventType === 'UPDATE') {
            setGame(payload.new as Game);
          }
        }
      )
      .subscribe();

    const historySubscription = supabase
      .channel(`history:${gameId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'game_history',
          filter: `game_id=eq.${gameId}`,
        },
        payload => {
          setHistory(prev => [payload.new as GameHistory, ...prev]);
        }
      )
      .subscribe();

    return () => {
      gameSubscription.unsubscribe();
      historySubscription.unsubscribe();
    };
  }, [supabase, gameId]);

  async function updateGame(updates: Partial<Game>) {
    if (!supabase || !gameId) return;

    try {
      const { error } = await supabase.from('games').update(updates).eq('id', gameId);

      if (error) throw error;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update game');
    }
  }

  async function addHistoryEntry(
    action: string,
    player: string,
    details?: Record<string, unknown>
  ) {
    if (!supabase || !gameId) return;

    try {
      const { error } = await supabase.from('game_history').insert({
        game_id: gameId,
        action,
        player,
        details,
      });

      if (error) throw error;
    } catch (err) {
      console.error('Failed to add history entry:', err);
    }
  }

  async function decrementDrinks() {
    if (!game || !canTakeDrink(game.current_drinks)) return;

    const drinksRemaining = takeDrink(game.current_drinks);
    await updateGame({ current_drinks: drinksRemaining });
    await addHistoryEntry('drink_taken', 'Player', { drinks_remaining: drinksRemaining });
  }

  async function nextTurn() {
    if (!game) return;

    const nextPlayerIndex = getNextPlayerIndex(game.current_player_index, game.players.length);
    await updateGame({ current_player_index: nextPlayerIndex });
    await addHistoryEntry('next_turn', game.players[nextPlayerIndex]);
  }

  return {
    game,
    history,
    isLoading,
    error,
    updateGame,
    addHistoryEntry,
    decrementDrinks,
    nextTurn,
  };
}
