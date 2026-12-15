import { describe, expect, it } from 'vitest';
import {
  CARDS,
  addDrinks,
  canTakeDrink,
  drawCard,
  getNextPlayerIndex,
  takeDrink,
} from './game-logic';

describe('turn progression', () => {
  it('moves to the next player', () => {
    expect(getNextPlayerIndex(0, 3)).toBe(1);
    expect(getNextPlayerIndex(1, 3)).toBe(2);
  });

  it('wraps from the last player back to the first', () => {
    expect(getNextPlayerIndex(2, 3)).toBe(0);
  });

  it('stays on the only player in a one-player game', () => {
    expect(getNextPlayerIndex(0, 1)).toBe(0);
  });

  it('visits every player once per round, in order', () => {
    const playerCount = 4;
    const visited: number[] = [];
    let index = 0;
    for (let turn = 0; turn < playerCount * 2; turn++) {
      visited.push(index);
      index = getNextPlayerIndex(index, playerCount);
    }
    expect(visited).toEqual([0, 1, 2, 3, 0, 1, 2, 3]);
  });

  it('recovers when the stored index is past the end of the player list', () => {
    // e.g. a player list that shrank after the index was saved
    expect(getNextPlayerIndex(5, 3)).toBe(0);
  });

  it('returns NaN for an empty player list (documents current behaviour)', () => {
    expect(getNextPlayerIndex(0, 0)).toBeNaN();
  });
});

describe('drink counter', () => {
  it('allows a drink while the counter is above zero', () => {
    expect(canTakeDrink(1)).toBe(true);
    expect(canTakeDrink(12)).toBe(true);
  });

  it('refuses a drink at zero or below', () => {
    expect(canTakeDrink(0)).toBe(false);
    expect(canTakeDrink(-1)).toBe(false);
  });

  it('takes one drink at a time', () => {
    expect(takeDrink(3)).toBe(2);
    expect(takeDrink(1)).toBe(0);
  });

  it('never goes below zero when guarded by canTakeDrink', () => {
    let drinks = 2;
    for (let tap = 0; tap < 5; tap++) {
      if (canTakeDrink(drinks)) drinks = takeDrink(drinks);
    }
    expect(drinks).toBe(0);
  });

  it('adds one or two drinks, as the speed dial does', () => {
    expect(addDrinks(0, 1)).toBe(1);
    expect(addDrinks(1, 2)).toBe(3);
  });

  it('adding then taking the same number of drinks returns to the start', () => {
    const start = 4;
    expect(takeDrink(takeDrink(addDrinks(start, 2)))).toBe(start);
  });
});

describe('card draw', () => {
  it('has a non-empty deck of distinct, non-blank cards', () => {
    expect(CARDS.length).toBeGreaterThan(0);
    expect(new Set(CARDS).size).toBe(CARDS.length);
    for (const card of CARDS) expect(card.trim()).not.toBe('');
  });

  it('draws the first card when random() is 0', () => {
    expect(drawCard(CARDS, () => 0)).toBe(CARDS[0]);
  });

  it('draws the last card when random() is just under 1', () => {
    expect(drawCard(CARDS, () => 0.999999)).toBe(CARDS[CARDS.length - 1]);
  });

  it('maps equal slices of [0, 1) to each card', () => {
    const deck = ['a', 'b', 'c', 'd'];
    expect(drawCard(deck, () => 0.0)).toBe('a');
    expect(drawCard(deck, () => 0.24)).toBe('a');
    expect(drawCard(deck, () => 0.25)).toBe('b');
    expect(drawCard(deck, () => 0.5)).toBe('c');
    expect(drawCard(deck, () => 0.75)).toBe('d');
  });

  it('always returns a card from the deck with the default random source', () => {
    for (let draw = 0; draw < 200; draw++) {
      expect(CARDS).toContain(drawCard());
    }
  });

  it('can reach every card in the deck', () => {
    const drawn = new Set(CARDS.map((_, i) => drawCard(CARDS, () => i / CARDS.length)));
    expect(drawn.size).toBe(CARDS.length);
  });

  it('returns undefined for an empty deck (documents current behaviour)', () => {
    expect(drawCard([], () => 0)).toBeUndefined();
  });
});
