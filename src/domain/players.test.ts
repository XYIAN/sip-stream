import { describe, expect, it } from 'vitest';
import { nameProblem, neighboursOf, nextPlayer } from './players';
import type { Player } from './types';

const seats = (...playing: boolean[]): Player[] =>
  playing.map((isPlaying, index) => ({
    id: String(index),
    name: `P${index}`,
    sipping: true,
    playing: isPlaying,
    owed: 0,
    taken: 0,
  }));

describe('names', () => {
  it('accepts a new name', () => expect(nameProblem('Ana', ['Ben'])).toBeNull());

  it.each([
    ['', [], /Enter/],
    ['   ', [], /Enter/],
    ['x'.repeat(17), [], /under/],
    [' ana ', ['Ana'], /already/],
    ['New', Array.from({ length: 12 }, (_, i) => `P${i}`), /12 players/],
  ])('refuses %j', (name, taken, message) => {
    expect(nameProblem(name, taken)).toMatch(message);
  });
});

describe('turn order', () => {
  it('goes round and back to the start', () => {
    expect(nextPlayer(seats(true, true, true), '0').id).toBe('1');
    expect(nextPlayer(seats(true, true, true), '2').id).toBe('0');
  });

  it('skips people who left', () => {
    expect(nextPlayer(seats(true, false, true), '0').id).toBe('2');
    expect(nextPlayer(seats(true, true, false), '1').id).toBe('0');
  });
});

describe('neighbours', () => {
  it('are the people either side', () => {
    expect(neighboursOf(seats(true, true, true, true), '0')).toEqual(['3', '1']);
  });

  it('skip people who left', () => {
    expect(neighboursOf(seats(true, false, true, true, false), '0')).toEqual(['3', '2']);
  });

  it('count one person once when two play', () => {
    expect(neighboursOf(seats(true, true), '0')).toEqual(['1']);
  });
});
