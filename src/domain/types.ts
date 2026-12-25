export type GameType = 'kings-cup' | 'never-have-i-ever' | 'custom-deck';

export type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs';
export type Rank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K';

/** Who a card's sips go to. The last three are chosen by the table. */
export type Target = 'nobody' | 'drawer' | 'everyone' | 'neighbours' | 'one-other' | 'one' | 'any';

export type Special = 'mate' | 'question-master' | 'house-rule';

export interface Card {
  id: string;
  title: string;
  text: string;
  target: Target;
  sips: number;
  special?: Special;
  face?: { rank: Rank; suit: Suit };
}

export interface CustomCard {
  id: string;
  text: string;
  target: Target;
  sips: number;
}

export interface Player {
  id: string;
  name: string;
  /** False for anyone playing on without sips. */
  sipping: boolean;
  /** False once they have left the game. */
  playing: boolean;
  owed: number;
  taken: number;
}

export type LogKind =
  | 'drew'
  | 'owes'
  | 'took'
  | 'passed'
  | 'mate'
  | 'question-master'
  | 'house-rule'
  | 'joined'
  | 'left'
  | 'no-sips'
  | 'sips-again'
  | 'water'
  | 'alcohol-free'
  | 'finished';

export interface LogEntry {
  at: number;
  kind: LogKind;
  names: string[];
  count?: number;
  text?: string;
}

export interface CarePrompt {
  playerId: string;
  kind: 'water' | 'stop';
}

export interface Game {
  id: string;
  type: GameType;
  alcoholFree: boolean;
  players: Player[];
  turnId: string;
  deck: Card[];
  current: Card | null;
  kings: number;
  mates: [string, string][];
  questionMasterId: string | null;
  houseRules: string[];
  prompts: CarePrompt[];
  log: LogEntry[];
  startedAt: number;
  finishedAt: number | null;
}

export type GameAction =
  | { type: 'draw' }
  | { type: 'resolve'; picks: readonly string[]; rule?: string }
  | { type: 'take'; playerId: string; count: number }
  | { type: 'take-all' }
  | { type: 'pass'; playerId: string }
  | { type: 'give'; playerId: string }
  | { type: 'set-sipping'; playerId: string; sipping: boolean }
  | { type: 'join'; name: string; sipping: boolean }
  | { type: 'leave'; playerId: string }
  | { type: 'answer-prompt'; stopSips: boolean }
  | { type: 'go-alcohol-free' }
  | { type: 'finish' };
