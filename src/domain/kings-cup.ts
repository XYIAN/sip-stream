import type { Card, Rank, Suit } from './types';

export const SUITS: readonly Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'];

export const RANKS: readonly Rank[] = [
  'A',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  'J',
  'Q',
  'K',
];

export const KINGS_IN_DECK = 4;

type RankRule = Pick<Card, 'title' | 'text' | 'target' | 'sips' | 'special'>;

export const KINGS_CUP_RULES: Readonly<Record<Rank, RankRule>> = {
  A: {
    title: 'Waterfall',
    text: 'Everyone takes a sip together. Stop when you like: nobody has to keep up.',
    target: 'everyone',
    sips: 1,
  },
  '2': { title: 'You', text: 'Pick someone to take 2 sips.', target: 'one-other', sips: 2 },
  '3': { title: 'Me', text: 'You take 2 sips.', target: 'drawer', sips: 2 },
  '4': {
    title: 'Floor',
    text: 'Everyone touch the floor. The last one down takes a sip.',
    target: 'one',
    sips: 1,
  },
  '5': {
    title: 'High five',
    text: 'High five someone. Whoever is left without a partner, or is slowest, takes a sip.',
    target: 'one',
    sips: 1,
  },
  '6': {
    title: 'Neighbours',
    text: 'The people on your left and right each take a sip.',
    target: 'neighbours',
    sips: 1,
  },
  '7': {
    title: 'Heaven',
    text: 'Everyone point to the sky. The last one up takes a sip.',
    target: 'one',
    sips: 1,
  },
  '8': {
    title: 'Mate',
    text: 'Pick a mate. From now on, when one of you gets sips, so does the other.',
    target: 'one-other',
    sips: 0,
    special: 'mate',
  },
  '9': {
    title: 'Rhyme',
    text: 'Say a word. Go round the table rhyming with it. The first to get stuck takes a sip.',
    target: 'one',
    sips: 1,
  },
  '10': {
    title: 'Categories',
    text: 'Name a category. Go round the table with examples. The first to get stuck takes a sip.',
    target: 'one',
    sips: 1,
  },
  J: {
    title: 'Never have I ever',
    text: 'Say something you have never done. Everyone who has done it takes a sip.',
    target: 'any',
    sips: 1,
  },
  Q: {
    title: 'Question master',
    text: 'You are the question master until the next queen. Anyone who answers a question from you gets a sip.',
    target: 'nobody',
    sips: 0,
    special: 'question-master',
  },
  K: {
    title: 'House rule',
    text: 'Make a rule for the rest of the game. Anyone who breaks it gets a sip.',
    target: 'nobody',
    sips: 0,
    special: 'house-rule',
  },
};

/** The fourth king makes no rule: there is no game left to use it in. */
export const LAST_KING: RankRule = {
  title: 'Last king',
  text: 'That is the fourth king, so the game ends here.',
  target: 'nobody',
  sips: 0,
};

export function kingsCupDeck(): Card[] {
  return SUITS.flatMap(suit =>
    RANKS.map(rank => ({ id: `${rank}-${suit}`, ...KINGS_CUP_RULES[rank], face: { rank, suit } }))
  );
}
