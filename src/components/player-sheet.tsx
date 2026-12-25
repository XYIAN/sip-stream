import { Button } from 'primereact/button';
import type { GameAction, Player } from '@/domain/types';
import { sips } from '@/domain/wording';
import { Sheet } from './sheet';

interface PlayerSheetProps {
  /** Stays set while the sheet closes, so focus can go back to the tile. */
  player: Player | undefined;
  open: boolean;
  canLeave: boolean;
  act: (action: GameAction) => void;
  onClose: () => void;
}

export function PlayerSheet({ player, open, canLeave, act, onClose }: PlayerSheetProps) {
  if (!player) return null;
  const { id: playerId, name, owed, taken, sipping } = player;
  const actAndClose = (action: GameAction) => {
    act(action);
    onClose();
  };

  return (
    <Sheet title={name} open={open} onClose={onClose}>
      <p>
        {sipping ? `Owes ${sips(owed)}. ` : 'Playing without sips. '}
        Taken so far: {taken}.
      </p>
      <div className="stack">
        {owed > 0 && (
          <Button
            className="button button-primary"
            label={`Took ${sips(owed)}`}
            onClick={() => actAndClose({ type: 'take', playerId, count: owed })}
          />
        )}
        {owed > 1 && (
          <Button
            className="button"
            label="Took 1 sip"
            onClick={() => actAndClose({ type: 'take', playerId, count: 1 })}
          />
        )}
        {owed > 0 && (
          <Button
            className="button"
            label="Pass on it"
            onClick={() => actAndClose({ type: 'pass', playerId })}
          />
        )}
        {sipping && (
          <Button
            className="button"
            label="Broke a rule: give 1 sip"
            onClick={() => actAndClose({ type: 'give', playerId })}
          />
        )}
        <Button
          className="button"
          label={sipping ? 'Play on without sips' : 'Play with sips again'}
          onClick={() => actAndClose({ type: 'set-sipping', playerId, sipping: !sipping })}
        />
        {canLeave && (
          <Button
            className="button button-quiet"
            label="Leave the game"
            onClick={() => actAndClose({ type: 'leave', playerId })}
          />
        )}
      </div>
    </Sheet>
  );
}
