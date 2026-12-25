import type { Game } from '@/domain/types';
import { listNames, wording } from '@/domain/wording';

/** The things a card set up that stay true after it is gone. */
export function TableNotes({ game }: { game: Game }) {
  const name = (id: string) => game.players.find(player => player.id === id)?.name ?? '';
  const { mode, sipHint } = wording(game.alcoholFree);
  const notes = [
    ...(game.alcoholFree ? [`${mode}: ${sipHint[0].toLowerCase()}${sipHint.slice(1)}`] : []),
    ...(game.questionMasterId ? [`Question master: ${name(game.questionMasterId)}`] : []),
    ...game.mates.map(pair => `Mates: ${listNames(pair.map(name))}`),
    ...game.houseRules.map(rule => `Rule: ${rule}`),
  ];
  if (notes.length === 0) return null;
  return (
    <ul className="notes" aria-label="Still in play">
      {notes.map((note, index) => (
        <li key={index}>{note}</li>
      ))}
    </ul>
  );
}
