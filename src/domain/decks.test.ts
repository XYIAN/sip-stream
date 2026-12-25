import { describe, expect, it } from 'vitest';
import { customCardProblem, customDeck, MIN_CUSTOM_CARDS, starterCards } from './custom-deck';
import { kingsCupDeck, RANKS } from './kings-cup';
import { neverHaveIEverDeck } from './never-have-i-ever';
import { shuffle } from './shuffle';
import { seeded } from './test-support';

const ids = (cards: { id: string }[]) => cards.map(card => card.id);

describe('Kings Cup deck', () => {
  it('has 52 different cards, four of each rank', () => {
    const deck = kingsCupDeck();
    expect(new Set(ids(deck)).size).toBe(52);
    for (const rank of RANKS) {
      expect(deck.filter(card => card.face?.rank === rank)).toHaveLength(4);
    }
  });

  it('never asks for more than 2 sips', () => {
    expect(Math.max(...kingsCupDeck().map(card => card.sips))).toBe(2);
  });
});

describe('Never Have I Ever deck', () => {
  it('has no repeated statement', () => {
    const deck = neverHaveIEverDeck();
    expect(deck.length).toBeGreaterThanOrEqual(40);
    expect(new Set(deck.map(card => card.text)).size).toBe(deck.length);
  });
});

describe('custom deck', () => {
  it('starts with enough valid cards to play', () => {
    expect(starterCards().length).toBeGreaterThanOrEqual(MIN_CUSTOM_CARDS);
    expect(starterCards().map(customCardProblem).filter(Boolean)).toEqual([]);
  });

  it('gives no sips on a card aimed at nobody', () => {
    const [card] = customDeck([{ id: 'a', text: 'Sing', target: 'nobody', sips: 3 }]);
    expect(card.sips).toBe(0);
  });

  it.each([
    [{ text: '  ', sips: 1 }, /Write/],
    [{ text: 'x'.repeat(141), sips: 1 }, /140/],
    [{ text: 'Sing', sips: 4 }, /0 to 3/],
    [{ text: 'Sing', sips: -1 }, /0 to 3/],
    [{ text: 'Sing', sips: 1.5 }, /0 to 3/],
  ])('refuses %o', (card, message) => {
    expect(customCardProblem(card)).toMatch(message);
  });
});

describe('shuffle', () => {
  it('keeps every card exactly once and leaves the original alone', () => {
    const deck = ids(kingsCupDeck());
    const before = [...deck];
    const shuffled = shuffle(deck, seeded(3));
    expect(shuffled).not.toEqual(before);
    expect([...shuffled].sort()).toEqual([...before].sort());
    expect(deck).toEqual(before);
  });

  it('can put any card first', () => {
    const random = seeded(11);
    const firsts = new Set(Array.from({ length: 200 }, () => shuffle(['a', 'b', 'c'], random)[0]));
    expect(firsts).toEqual(new Set(['a', 'b', 'c']));
  });
});
