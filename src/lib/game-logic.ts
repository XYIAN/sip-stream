/**
 * Pure game rules, kept free of React and Supabase so they can be unit tested.
 * `useGame` and the dashboard page call these; they hold no state of their own.
 */

/** The cards the dashboard draws from. */
export const CARDS: readonly string[] = [
  '2 drinks to Sarah!',
  'Everyone drinks!',
  'Make a rule',
  'Waterfall - everyone drinks until the person to your right stops',
  'Pick someone to drink',
  'You drink!',
];

/** Index of the player whose turn comes next; wraps to the first player after the last. */
export function getNextPlayerIndex(currentPlayerIndex: number, playerCount: number): number {
  return (currentPlayerIndex + 1) % playerCount;
}

/** A drink cannot be taken once the counter is at zero (or below). */
export function canTakeDrink(currentDrinks: number): boolean {
  return !(currentDrinks <= 0);
}

/** Counter value after one drink is taken. Check `canTakeDrink` first. */
export function takeDrink(currentDrinks: number): number {
  return currentDrinks - 1;
}

/** Counter value after `count` drinks are added. */
export function addDrinks(currentDrinks: number, count: number): number {
  return currentDrinks + count;
}

/**
 * Picks one card uniformly at random.
 * `random` must return a number in [0, 1); it is a parameter so tests can control it.
 */
export function drawCard(
  cards: readonly string[] = CARDS,
  random: () => number = Math.random
): string {
  return cards[Math.floor(random() * cards.length)];
}
