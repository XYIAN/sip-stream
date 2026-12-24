import Link from 'next/link';
import { Button } from 'primereact/button';
import { playing } from '@/domain/players';
import type { Game, GameAction } from '@/domain/types';
import { GameLog } from './game-log';
import { LookControls } from './look-controls';
import { NameForm } from './name-form';
import { Sheet } from './sheet';

interface GameMenuProps {
  game: Game;
  open: boolean;
  act: (action: GameAction) => void;
  onClose: () => void;
}

export function GameMenu({ game, open, act, onClose }: GameMenuProps) {
  return (
    <Sheet title="Game menu" open={open} onClose={onClose}>
      <NameForm
        taken={playing(game.players).map(player => player.name)}
        onAdd={name => act({ type: 'join', name, sipping: true })}
      />
      <div className="stack">
        {!game.alcoholFree && (
          <Button
            className="button"
            label="Go alcohol-free"
            onClick={() => {
              act({ type: 'go-alcohol-free' });
              onClose();
            }}
          />
        )}
        <Link href="/safety" className="button">
          Playing safely
        </Link>
        <Button
          className="button button-quiet"
          label="End the game"
          onClick={() => {
            act({ type: 'finish' });
            onClose();
          }}
        />
      </div>
      <LookControls />
      <details className="details">
        <summary>What has happened</summary>
        <GameLog game={game} />
      </details>
    </Sheet>
  );
}
