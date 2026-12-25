import type { Game } from '@/domain/types';
import { sips } from '@/domain/wording';

/** In seat order on purpose: this is a record, not a ranking. */
export function GameTally({ game }: { game: Game }) {
  return (
    <ul className="tally">
      {game.players.map(player => (
        <li key={player.id}>
          <span>{player.name}</span>
          <span className="muted">
            {player.taken === 0 && !player.sipping ? 'played without sips' : sips(player.taken)}
          </span>
        </li>
      ))}
    </ul>
  );
}
