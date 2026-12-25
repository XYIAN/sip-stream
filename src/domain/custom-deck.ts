import type { Card, CustomCard, Target } from './types';

export const MIN_CUSTOM_CARDS = 5;
export const MAX_CUSTOM_CARDS = 100;
export const MAX_CARD_TEXT = 140;
export const MAX_CARD_SIPS = 3;

export const TARGET_LABELS: Readonly<Record<Target, string>> = {
  nobody: 'Nobody, just for fun',
  drawer: 'Whoever draws it',
  everyone: 'Everyone',
  neighbours: 'The two neighbours',
  'one-other': 'Someone the drawer picks',
  one: 'One person, whoever loses',
  any: 'Everyone it applies to',
};

const STARTERS: readonly [text: string, target: Target, sips: number][] = [
  ['Everyone takes a sip.', 'everyone', 1],
  ['Take a sip.', 'drawer', 1],
  ['Pick someone to take a sip.', 'one-other', 1],
  ['Your neighbours take a sip.', 'neighbours', 1],
  ['Everyone wearing black takes a sip.', 'any', 1],
  ['Everyone with a phone in their hand takes a sip.', 'any', 1],
  ['Thumb war with someone. The loser takes a sip.', 'one', 1],
  ['Rock, paper, scissors with someone. The loser takes a sip.', 'one', 1],
  ['Do an impression. If nobody guesses it, take a sip.', 'any', 1],
  ['Tell a joke. Anyone who laughs takes a sip.', 'any', 1],
  ['Swap seats with someone.', 'nobody', 0],
  ['Everyone drinks a glass of water.', 'nobody', 0],
  ['Give everyone at the table a compliment.', 'nobody', 0],
  ['Pick the next song.', 'nobody', 0],
];

export function starterCards(): CustomCard[] {
  return STARTERS.map(([text, target, sips], index) => ({
    id: `starter-${index}`,
    text,
    target,
    sips,
  }));
}

export function customCardProblem(card: Pick<CustomCard, 'text' | 'sips'>): string | null {
  const text = card.text.trim();
  if (!text) return 'Write what the card says.';
  if (text.length > MAX_CARD_TEXT) return `Keep it under ${MAX_CARD_TEXT} characters.`;
  if (!Number.isInteger(card.sips) || card.sips < 0 || card.sips > MAX_CARD_SIPS) {
    return `Sips go from 0 to ${MAX_CARD_SIPS}.`;
  }
  return null;
}

export function customDeck(cards: readonly CustomCard[]): Card[] {
  return cards.map(card => ({
    id: card.id,
    title: 'House card',
    text: card.text,
    target: card.target,
    sips: card.target === 'nobody' ? 0 : card.sips,
  }));
}
