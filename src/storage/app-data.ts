import { starterCards } from '@/domain/custom-deck';
import { play, type NewPlayer } from '@/domain/game';
import { playing } from '@/domain/players';
import type { CustomCard, Game } from '@/domain/types';

export const MAX_PAST_GAMES = 20;
export const DATA_VERSION = 1;

/** Everything SipStream remembers, saved and loaded as one document. */
export interface AppData {
  version: typeof DATA_VERSION;
  /** The answer to the adults-only notice. Null until it is given. */
  audience: 'adults' | 'alcohol-free' | null;
  /** Who is playing, or played last, so a group does not type its names twice. */
  roster: NewPlayer[];
  customCards: CustomCard[];
  /** The game on the table. It stays here after it ends, until the next one starts. */
  game: Game | null;
  past: Game[];
}

export function emptyData(): AppData {
  return {
    version: DATA_VERSION,
    audience: null,
    roster: [],
    customCards: starterCards(),
    game: null,
    past: [],
  };
}

/** Puts a game on the table, and remembers its players as they are now. */
export function withGame(data: AppData, game: Game): AppData {
  const roster = playing(game.players).map(({ name, sipping }) => ({ name, sipping }));
  return { ...data, game, roster };
}

export function startGame(data: AppData, game: Game, at: number): AppData {
  const played =
    data.game && data.game.log.length > 0 ? [play(data.game, { type: 'finish' }, at)] : [];
  return {
    ...withGame(data, game),
    past: [...played, ...data.past].slice(0, MAX_PAST_GAMES),
  };
}

export function finishedGames(data: AppData): Game[] {
  const games = data.game?.finishedAt ? [data.game, ...data.past] : data.past;
  return games.slice(0, MAX_PAST_GAMES);
}

export function clearFinishedGames(data: AppData): AppData {
  return { ...data, past: [], game: data.game?.finishedAt ? null : data.game };
}
