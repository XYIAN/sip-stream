import { describe, expect, it } from 'vitest';
import { parseLook } from './look';

describe('saved look', () => {
  it('follows the system until something is chosen', () => {
    expect(parseLook(null)).toEqual({ theme: 'auto', motion: 'auto' });
  });

  it('keeps what was chosen', () => {
    expect(parseLook('{"theme":"light","motion":"off"}')).toEqual({
      theme: 'light',
      motion: 'off',
    });
  });

  it.each(['{oops', 'null', '"text"', '{"theme":"neon","motion":7}'])('ignores %s', raw => {
    expect(parseLook(raw)).toEqual({ theme: 'auto', motion: 'auto' });
  });
});
