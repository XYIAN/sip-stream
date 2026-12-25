import type { Player } from './types';

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 12;
export const MAX_NAME = 16;

export function sameName(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

export function nameProblem(name: string, taken: readonly string[]): string | null {
  const clean = name.trim();
  if (!clean) return 'Enter a name.';
  if (clean.length > MAX_NAME) return `Keep names under ${MAX_NAME + 1} letters.`;
  if (taken.length >= MAX_PLAYERS) return `${MAX_PLAYERS} players is the most.`;
  if (taken.some(other => sameName(other, clean))) {
    return `${clean} is already playing.`;
  }
  return null;
}

export function playing(players: readonly Player[]): Player[] {
  return players.filter(player => player.playing);
}

function neighbour(players: readonly Player[], fromId: string, step: 1 | -1): Player {
  const start = players.findIndex(player => player.id === fromId);
  for (let moved = 1; moved <= players.length; moved++) {
    const index = (start + step * moved + players.length * 2) % players.length;
    if (players[index].playing) return players[index];
  }
  throw new Error('Nobody is playing');
}

export function nextPlayer(players: readonly Player[], fromId: string): Player {
  return neighbour(players, fromId, 1);
}

/** The people either side. With two players that is one person, listed once. */
export function neighboursOf(players: readonly Player[], id: string): string[] {
  const sides = [neighbour(players, id, -1).id, neighbour(players, id, 1).id];
  return [...new Set(sides)].filter(side => side !== id);
}
