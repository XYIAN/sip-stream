import { starterCards } from '@/domain/custom-deck';
import { play, type NewPlayer } from '@/domain/game';
import type { CustomCard, Game } from '@/domain/types';

export const MAX_PAST_GAMES = 20;

/** Everything SipStream remembers, saved and loaded as one document. */
export interface AppData {
  version: 1;
  /** The answer to the adults-only notice. Null until it is given. */
  audience: 'adults' | 'alcohol-free' | null;
  /** Who played last, so a group does not type its names twice. */
  roster: NewPlayer[];
  customCards: CustomCard[];
  /** The game on the table. It stays here after it ends, until the next one starts. */
  game: Game | null;
  past: Game[];
}

export function emptyData(): AppData {
  return {
    version: 1,
    audience: null,
    roster: [],
    customCards: starterCards(),
    game: null,
    past: [],
  };
}

export function startGame(data: AppData, game: Game, at: number): AppData {
  const played =
    data.game && data.game.log.length > 0 ? [play(data.game, { type: 'finish' }, at)] : [];
  return {
    ...data,
    game,
    past: [...played, ...data.past].slice(0, MAX_PAST_GAMES),
    roster: game.players.map(({ name, sipping }) => ({ name, sipping })),
  };
}

export function finishedGames(data: AppData): Game[] {
  return data.game?.finishedAt ? [data.game, ...data.past] : data.past;
}

export function clearFinishedGames(data: AppData): AppData {
  return { ...data, past: [], game: data.game?.finishedAt ? null : data.game };
}
