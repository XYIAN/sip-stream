import type { Player } from '@/domain/types';
import { sips } from '@/domain/wording';
import { Cup } from './cup';

interface PlayerTileProps {
  player: Player;
  isTurn: boolean;
  /** Set while the table is choosing who a card is for. */
  pick?: { chosen: boolean; allowed: boolean };
  onPress: () => void;
}

export function PlayerTile({ player, isTurn, pick, onPress }: PlayerTileProps) {
  const { name, owed, sipping } = player;
  const status = !sipping ? 'no sips' : owed > 0 ? `owes ${sips(owed)}` : 'all clear';
  return (
    <button
      type="button"
      className="tile"
      data-turn={isTurn || undefined}
      aria-pressed={pick?.chosen}
      disabled={pick ? !pick.allowed : false}
      onClick={onPress}
    >
      <Cup owed={owed} empty={!sipping} />
      <span className="tile-name">{name}</span>
      <span className="tile-status">{status}</span>
    </button>
  );
}
