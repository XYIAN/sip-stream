import { describe, expect, it } from 'vitest';
import { describeEntry, listNames, wording } from './wording';

describe('wording', () => {
  it('lists names the way people say them', () => {
    expect(listNames(['Ana'])).toBe('Ana');
    expect(listNames(['Ana', 'Ben', 'Cal'])).toBe('Ana, Ben and Cal');
  });

  it('counts one sip and many', () => {
    expect(describeEntry({ at: 0, kind: 'took', names: ['Ana'], count: 1 })).toBe('Ana took 1 sip');
    expect(describeEntry({ at: 0, kind: 'owes', names: ['Ana', 'Ben'], count: 2 })).toBe(
      '2 sips for Ana and Ben'
    );
  });

  it('talks about soft drinks when the game is alcohol-free', () => {
    expect(wording(true).sipHint).toMatch(/soft drink/);
    expect(wording(true).mode).toBe('Alcohol-free');
  });
});
