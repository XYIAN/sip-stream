import type { GameType, LogEntry } from './types';

export const GAME_NAMES: Readonly<Record<GameType, string>> = {
  'kings-cup': 'Kings Cup',
  'never-have-i-ever': 'Never Have I Ever',
  'custom-deck': 'Custom Deck',
};

export interface Wording {
  mode: string;
  sipHint: string;
  finished: string;
}

export function wording(alcoholFree: boolean): Wording {
  return alcoholFree
    ? {
        mode: 'Alcohol-free',
        sipHint: 'A sip is a sip of your soft drink.',
        finished: 'Good game. Top up the soft drinks and go again?',
      }
    : {
        mode: 'With drinks',
        sipHint: 'A sip is a small sip of whatever is in your glass. Water counts.',
        finished: 'Good game. A glass of water for everyone, and a safe way home.',
      };
}

export function sips(count: number): string {
  return count === 1 ? '1 sip' : `${count} sips`;
}

export function listNames(names: readonly string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

export function describeEntry({ kind, names, count = 0, text = '' }: LogEntry): string {
  const who = listNames(names);
  switch (kind) {
    case 'drew':
      return `${who} drew ${text}`;
    case 'owes':
      return `${sips(count)} for ${who}`;
    case 'took':
      return `${who} took ${sips(count)}`;
    case 'passed':
      return `${who} passed on ${sips(count)}`;
    case 'mate':
      return `${who} are mates`;
    case 'question-master':
      return `${who} is the question master`;
    case 'house-rule':
      return `${who} made a rule: ${text}`;
    case 'joined':
      return `${who} joined`;
    case 'left':
      return `${who} left the game`;
    case 'no-sips':
      return `${who} is playing without sips`;
    case 'sips-again':
      return `${who} is playing with sips`;
    case 'water':
      return `Water break for ${who}`;
    case 'alcohol-free':
      return 'The game went alcohol-free';
    case 'finished':
      return 'Game over';
  }
}
