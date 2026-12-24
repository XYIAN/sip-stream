import { createGame, play, type NewGame } from './game';
import type { Card, Game, GameAction, Player } from './types';

export const AT = 1_000;

/** A repeatable random source, so a failing shuffle can be replayed. */
export function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}

export function newGame(options: Partial<NewGame> & { names?: string[] } = {}): Game {
  const { names = ['Ana', 'Ben', 'Cal', 'Dee'], ...rest } = options;
  return createGame({
    type: 'kings-cup',
    players: names.map(name => ({ name, sipping: true })),
    alcoholFree: false,
    customCards: [],
    at: AT,
    random: seeded(7),
    ...rest,
  });
}

export function run(game: Game, ...actions: GameAction[]): Game {
  return actions.reduce((state, action) => play(state, action, AT), game);
}

export function withOpenCard(game: Game, card: Partial<Card>): Game {
  return {
    ...game,
    current: { id: 'test', title: 'Test', text: 'Test', target: 'nobody', sips: 0, ...card },
  };
}

export function player(game: Game, name: string): Player {
  const found = game.players.find(candidate => candidate.name === name);
  if (!found) throw new Error(`No player called ${name}`);
  return found;
}

export function owed(game: Game): Record<string, number> {
  return Object.fromEntries(game.players.map(({ name, owed }) => [name, owed]));
}
