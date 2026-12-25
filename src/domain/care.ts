import type { CarePrompt } from './types';

/** The most anyone can owe. Sips past this are dropped, not saved up. */
export const MAX_OWED = 5;
export const WATER_EVERY = 5;
export const STOP_EVERY = 10;

/** Which prompt, if any, is due when a player's count goes from `before` to `after`. */
export function promptDue(before: number, after: number): CarePrompt['kind'] | null {
  const crossed = (step: number) => Math.floor(after / step) > Math.floor(before / step);
  if (crossed(STOP_EVERY)) return 'stop';
  if (crossed(WATER_EVERY)) return 'water';
  return null;
}
