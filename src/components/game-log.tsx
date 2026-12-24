import type { Game } from '@/domain/types';
import { describeEntry } from '@/domain/wording';

export function GameLog({ game }: { game: Game }) {
  if (game.log.length === 0) return <p className="muted">Nothing yet.</p>;
  return (
    <ol className="log">
      {[...game.log].reverse().map((entry, index) => (
        <li key={game.log.length - index}>{describeEntry(entry)}</li>
      ))}
    </ol>
  );
}
