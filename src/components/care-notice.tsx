import { Button } from 'primereact/button';
import { useEffect, useState } from 'react';
import type { CarePrompt, Game, Player } from '@/domain/types';
import { Sheet } from './sheet';

/** Two prompts can follow each other. Without this pause a double tap would answer both. */
const PAUSE_MS = 400;

interface CareNoticeProps {
  game: Game;
  onAnswer: (stopSips: boolean) => void;
}

export function CareNotice({ game, onAnswer }: CareNoticeProps) {
  const [prompt] = game.prompts;
  const player = game.players.find(({ id }) => id === prompt?.playerId);
  if (!prompt || !player) return null;
  return <CareSheet key={player.id} kind={prompt.kind} player={player} onAnswer={onAnswer} />;
}

interface CareSheetProps {
  kind: CarePrompt['kind'];
  player: Player;
  onAnswer: (stopSips: boolean) => void;
}

function CareSheet({ kind, player, onAnswer }: CareSheetProps) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), PAUSE_MS);
    return () => clearTimeout(timer);
  }, []);

  const stopping = kind === 'stop';
  const stop = { label: 'No more sips for me', stopSips: true };
  const carryOn = {
    label: stopping ? 'Water first, then carry on' : 'Had some water',
    stopSips: false,
  };
  const [first, second] = stopping ? [stop, carryOn] : [carryOn, stop];
  const answer = (stopSips: boolean) => {
    if (ready) onAnswer(stopSips);
  };

  return (
    <Sheet title={stopping ? `Time to stop, ${player.name}?` : `Water for ${player.name}`} open>
      <p>
        That is {player.taken} sips so far.{' '}
        {stopping
          ? 'You can stay in the game without any more.'
          : 'Have some water before the next card.'}
      </p>
      <div className={ready ? 'stack' : 'stack pointer-events-none'}>
        <Button
          className="button button-primary"
          label={first.label}
          onClick={() => answer(first.stopSips)}
        />
        <Button className="button" label={second.label} onClick={() => answer(second.stopSips)} />
      </div>
    </Sheet>
  );
}
