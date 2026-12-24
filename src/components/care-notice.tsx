import { Button } from 'primereact/button';
import type { Game } from '@/domain/types';
import { Sheet } from './sheet';

interface CareNoticeProps {
  game: Game;
  onAnswer: (stopSips: boolean) => void;
}

export function CareNotice({ game, onAnswer }: CareNoticeProps) {
  const [prompt] = game.prompts;
  const player = game.players.find(({ id }) => id === prompt?.playerId);
  if (!prompt || !player) return null;

  const stopping = prompt.kind === 'stop';
  return (
    <Sheet title={stopping ? `Time to stop, ${player.name}?` : `Water for ${player.name}`} open>
      <p>
        {stopping
          ? `That is ${player.taken} sips so far. You can stay in the game without any more.`
          : `That is ${player.taken} sips so far. Have some water before the next card.`}
      </p>
      <div className="stack">
        {stopping ? (
          <>
            <Button
              className="button button-primary"
              label="No more sips for me"
              onClick={() => onAnswer(true)}
            />
            <Button
              className="button"
              label="Water first, then carry on"
              onClick={() => onAnswer(false)}
            />
          </>
        ) : (
          <>
            <Button
              className="button button-primary"
              label="Had some water"
              onClick={() => onAnswer(false)}
            />
            <Button className="button" label="No more sips for me" onClick={() => onAnswer(true)} />
          </>
        )}
      </div>
    </Sheet>
  );
}
