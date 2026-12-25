import { MAX_OWED, promptDue } from './care';
import { customDeck, MIN_CUSTOM_CARDS } from './custom-deck';
import { kingsCupDeck, KINGS_IN_DECK, LAST_KING } from './kings-cup';
import { neverHaveIEverDeck } from './never-have-i-ever';
import { MIN_PLAYERS, nameProblem, neighboursOf, nextPlayer, playing, sameName } from './players';
import { shuffle } from './shuffle';
import type {
  Card,
  CustomCard,
  Game,
  GameAction,
  GameType,
  LogEntry,
  Player,
  Special,
} from './types';

const MAX_LOG = 500;
export const MAX_RULE = 80;

export interface NewPlayer {
  name: string;
  sipping: boolean;
}

export interface NewGame {
  type: GameType;
  players: NewPlayer[];
  alcoholFree: boolean;
  customCards: readonly CustomCard[];
  at: number;
  random: () => number;
}

const DECKS: Record<GameType, (custom: readonly CustomCard[]) => Card[]> = {
  'kings-cup': kingsCupDeck,
  'never-have-i-ever': neverHaveIEverDeck,
  'custom-deck': customDeck,
};

export function createGame(options: NewGame): Game {
  const { type, players, alcoholFree, customCards, at, random } = options;
  if (players.length < MIN_PLAYERS) throw new Error(`A game needs ${MIN_PLAYERS} players`);
  if (type === 'custom-deck' && customCards.length < MIN_CUSTOM_CARDS) {
    throw new Error(`A custom deck needs ${MIN_CUSTOM_CARDS} cards`);
  }
  const seated = players.map((player, index) => seat(player, index));
  return {
    id: `game-${at}`,
    type,
    alcoholFree,
    players: seated,
    turnId: seated[0].id,
    deck: shuffle(DECKS[type](customCards), random),
    current: null,
    kings: 0,
    mates: [],
    questionMasterId: null,
    houseRules: [],
    prompts: [],
    log: [],
    startedAt: at,
    finishedAt: null,
  };
}

function seat({ name, sipping }: NewPlayer, index: number): Player {
  return { id: `p${index + 1}`, name: name.trim(), sipping, playing: true, owed: 0, taken: 0 };
}

/** Applies one action. An action that makes no sense right now returns the same game. */
export function play(game: Game, action: GameAction, at: number): Game {
  if (game.finishedAt !== null) return game;
  const note = (entry: Omit<LogEntry, 'at'>, to: Game): Game => ({
    ...to,
    log: [...to.log, { at, ...entry }].slice(-MAX_LOG),
  });

  switch (action.type) {
    case 'draw': {
      const [top, ...deck] = game.deck;
      if (game.current || !top) return game;
      const kings = game.kings + (top.face?.rank === 'K' ? 1 : 0);
      const { id, face } = top;
      const card = kings >= KINGS_IN_DECK ? { id, face, ...LAST_KING } : top;
      return note(
        { kind: 'drew', names: [nameOf(game, game.turnId)], text: cardLabel(card) },
        { ...game, deck, kings, current: card }
      );
    }

    case 'resolve': {
      if (!game.current) return game;
      const card = game.current;
      const chosen = validPicks(game, action.picks);
      const sent = giveSips(game, sipTargets(game, card, chosen), card.sips, note);
      return endTurn(applySpecial(sent, card.special, chosen, action.rule, note), at, note);
    }

    case 'take': {
      const player = find(game, action.playerId);
      if (!player || player.owed === 0 || action.count < 1) return game;
      return takeSips(game, player, Math.min(player.owed, Math.floor(action.count)), note);
    }

    case 'take-all':
      return game.players
        .filter(player => player.owed > 0)
        .reduce((soFar, player) => takeSips(soFar, player, player.owed, note), game);

    case 'pass': {
      const player = find(game, action.playerId);
      if (!player || player.owed === 0) return game;
      return note(
        { kind: 'passed', names: [player.name], count: player.owed },
        change(game, player.id, { owed: 0 })
      );
    }

    case 'give':
      return giveSips(game, [action.playerId], 1, note);

    case 'set-sipping': {
      const player = find(game, action.playerId);
      if (!player || player.sipping === action.sipping) return game;
      return setSipping(game, player, action.sipping, note);
    }

    case 'join': {
      const names = playing(game.players).map(player => player.name);
      if (nameProblem(action.name, names)) return game;
      const newcomer = seat(action, game.players.length);
      const before = game.players.find(({ name }) => sameName(name, newcomer.name));
      // Someone who left gets their seat back, with their count, so water and stopping still come up.
      const joined = before
        ? change(game, before.id, { playing: true, sipping: before.sipping && action.sipping })
        : { ...game, players: [...game.players, newcomer] };
      return note({ kind: 'joined', names: [before?.name ?? newcomer.name] }, joined);
    }

    case 'leave': {
      const player = find(game, action.playerId);
      if (!player || playing(game.players).length <= MIN_PLAYERS) return game;
      const without = note({ kind: 'left', names: [player.name] }, removePlayer(game, player.id));
      return player.id === game.turnId ? endTurn(without, at, note) : without;
    }

    case 'answer-prompt': {
      const [prompt, ...prompts] = game.prompts;
      if (!prompt) return game;
      const answered = { ...game, prompts };
      const player = find(game, prompt.playerId);
      if (!player) return answered;
      if (action.stopSips) return setSipping(answered, player, false, note);
      return prompt.kind === 'water'
        ? note({ kind: 'water', names: [player.name] }, answered)
        : answered;
    }

    case 'go-alcohol-free':
      if (game.alcoholFree) return game;
      return note({ kind: 'alcohol-free', names: [] }, { ...game, alcoholFree: true, prompts: [] });

    case 'finish':
      return finish(game, at, note);
  }
}

type Note = (entry: Omit<LogEntry, 'at'>, to: Game) => Game;

/** Everyone who may be picked for the open card. Empty when it asks for no choice. */
export function candidates(game: Game): Player[] {
  switch (game.current?.target) {
    case 'one':
    case 'any':
      return playing(game.players);
    case 'one-other':
      return playing(game.players).filter(player => player.id !== game.turnId);
    default:
      return [];
  }
}

export function picksMany(card: Card): boolean {
  return card.target === 'any';
}

/** Whether the game ends when the open card is done. */
export function isLastTurn(game: Game): boolean {
  return game.kings >= KINGS_IN_DECK || game.deck.length === 0;
}

export function cardLabel(card: Card): string {
  return card.face ? `${card.face.rank}: ${card.title}` : card.text;
}

/** Who would get the open card's sips right now, mates included. */
export function receivers(game: Game, picks: readonly string[]): Player[] {
  if (!game.current || game.current.sips < 1) return [];
  return ableToReceive(game, sipTargets(game, game.current, picks));
}

/** Who a card sends sips to, before mates are added. */
function sipTargets(game: Game, card: Card, picks: readonly string[]): string[] {
  switch (card.target) {
    case 'nobody':
      return [];
    case 'drawer':
      return [game.turnId];
    case 'everyone':
      return playing(game.players).map(player => player.id);
    case 'neighbours':
      return neighboursOf(game.players, game.turnId);
    default:
      return [...picks];
  }
}

function validPicks(game: Game, picks: readonly string[]): string[] {
  const allowed = new Set(candidates(game).map(player => player.id));
  const valid = [...new Set(picks)].filter(id => allowed.has(id));
  return game.current && picksMany(game.current) ? valid : valid.slice(0, 1);
}

function find(game: Game, id: string): Player | undefined {
  return game.players.find(player => player.id === id && player.playing);
}

function nameOf(game: Game, id: string): string {
  return game.players.find(player => player.id === id)?.name ?? 'Someone';
}

function change(game: Game, id: string, changes: Partial<Player>): Game {
  return {
    ...game,
    players: game.players.map(player => (player.id === id ? { ...player, ...changes } : player)),
  };
}

function withMates(game: Game, ids: readonly string[]): Set<string> {
  const all = new Set(ids);
  for (const [a, b] of game.mates) {
    if (ids.includes(a)) all.add(b);
    if (ids.includes(b)) all.add(a);
  }
  return all;
}

/** The people named and their mates, without anyone who has left, stopped, or owes the most. */
function ableToReceive(game: Game, ids: readonly string[]): Player[] {
  const targets = withMates(game, ids);
  return game.players.filter(
    ({ id, playing, sipping, owed }) => targets.has(id) && playing && sipping && owed < MAX_OWED
  );
}

function giveSips(game: Game, ids: readonly string[], count: number, note: Note): Game {
  if (count < 1) return game;
  const able = ableToReceive(game, ids);
  if (able.length === 0) return game;
  const given = able.reduce(
    (soFar, { id, owed }) => change(soFar, id, { owed: Math.min(MAX_OWED, owed + count) }),
    game
  );
  return note({ kind: 'owes', names: able.map(({ name }) => name), count }, given);
}

function takeSips(game: Game, player: Player, count: number, note: Note): Game {
  const taken = player.taken + count;
  const due = game.alcoholFree ? null : promptDue(player.taken, taken);
  const counted = change(game, player.id, { owed: player.owed - count, taken });
  const others = game.prompts.filter(prompt => prompt.playerId !== player.id);
  return note(
    { kind: 'took', names: [player.name], count },
    due ? { ...counted, prompts: [...others, { playerId: player.id, kind: due }] } : counted
  );
}

function setSipping(game: Game, player: Player, sipping: boolean, note: Note): Game {
  const changed = change(game, player.id, sipping ? { sipping } : { sipping, owed: 0 });
  const prompts = changed.prompts.filter(prompt => prompt.playerId !== player.id);
  return note(
    { kind: sipping ? 'sips-again' : 'no-sips', names: [player.name] },
    { ...changed, prompts }
  );
}

function applySpecial(
  game: Game,
  special: Special | undefined,
  picks: readonly string[],
  rule: string | undefined,
  note: Note
): Game {
  const drawer = game.turnId;
  switch (special) {
    case 'mate': {
      const [mate] = picks;
      if (!mate || withMates(game, [drawer]).has(mate)) return game;
      return note(
        { kind: 'mate', names: [nameOf(game, drawer), nameOf(game, mate)] },
        { ...game, mates: [...game.mates, [drawer, mate]] }
      );
    }
    case 'question-master':
      return note(
        { kind: 'question-master', names: [nameOf(game, drawer)] },
        { ...game, questionMasterId: drawer }
      );
    case 'house-rule': {
      const text = rule?.trim().slice(0, MAX_RULE);
      if (!text) return game;
      return note(
        { kind: 'house-rule', names: [nameOf(game, drawer)], text },
        { ...game, houseRules: [...game.houseRules, text] }
      );
    }
    default:
      return game;
  }
}

function removePlayer(game: Game, id: string): Game {
  return {
    ...change(game, id, { playing: false, owed: 0 }),
    mates: game.mates.filter(pair => !pair.includes(id)),
    questionMasterId: game.questionMasterId === id ? null : game.questionMasterId,
    prompts: game.prompts.filter(prompt => prompt.playerId !== id),
  };
}

function endTurn(game: Game, at: number, note: Note): Game {
  const passed = {
    ...game,
    current: null,
    turnId: nextPlayer(game.players, game.turnId).id,
  };
  return isLastTurn(passed) ? finish(passed, at, note) : passed;
}

/** Nothing owed carries over: the end of the game clears it. */
function finish(game: Game, at: number, note: Note): Game {
  return note(
    { kind: 'finished', names: [] },
    {
      ...game,
      current: null,
      deck: [],
      prompts: [],
      players: game.players.map(player => ({ ...player, owed: 0 })),
      finishedAt: at,
    }
  );
}
