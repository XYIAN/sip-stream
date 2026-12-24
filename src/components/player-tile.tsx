import type { Player } from '@/domain/types';
import { sips } from '@/domain/wording';

interface PlayerTileProps {
  player: Player;
  isTurn: boolean;
  /** Set while the table is choosing who a card is for. */
  pick?: { chosen: boolean; allowed: boolean };
  onPress: () => void;
}

export function PlayerTile({ player, isTurn, pick, onPress }: PlayerTileProps) {
  const status = !player.sipping ? 'no sips' : player.owed > 0 ? `owes ${sips(player.owed)}` : '';
  return (
    <button
      type="button"
      className="tile"
      data-turn={isTurn || undefined}
      aria-pressed={pick?.chosen}
      disabled={pick ? !pick.allowed : false}
      onClick={onPress}
    >
      <span className="tile-name">{player.name}</span>
      <span className="tile-status">{status}</span>
    </button>
  );
}
