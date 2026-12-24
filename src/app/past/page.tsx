'use client';

import { Button } from 'primereact/button';
import { useState } from 'react';
import { GameLog } from '@/components/game-log';
import { GameTally } from '@/components/game-tally';
import { Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { GAME_NAMES, wording } from '@/domain/wording';
import { useAppData } from '@/state/app-data-provider';
import { clearFinishedGames, finishedGames, MAX_PAST_GAMES } from '@/storage/app-data';

const when = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export default function PastPage() {
  const { data, update } = useAppData();
  const [confirming, setConfirming] = useState(false);
  const games = data ? finishedGames(data) : [];

  return (
    <Screen title="Past games">
      {data && games.length === 0 && <p>No finished games yet.</p>}
      <ul className="rows">
        {games.map(game => (
          <li key={game.id} className="past-game">
            <h2 className="legend">{GAME_NAMES[game.type]}</h2>
            <p className="muted">
              {when.format(game.startedAt)}
              {game.alcoholFree && `, ${wording(true).mode.toLowerCase()}`}
            </p>
            <GameTally game={game} />
            <details className="details">
              <summary>What happened</summary>
              <GameLog game={game} />
            </details>
          </li>
        ))}
      </ul>
      {games.length > 0 && (
        <>
          <p className="muted">The last {MAX_PAST_GAMES} games are kept, on this device only.</p>
          <Button
            className="button button-quiet"
            label="Delete past games"
            onClick={() => setConfirming(true)}
          />
        </>
      )}
      <Sheet title="Delete past games?" open={confirming} onClose={() => setConfirming(false)}>
        <p>They cannot be brought back.</p>
        <div className="stack">
          <Button
            className="button button-primary"
            label="Delete them"
            onClick={() => {
              update(clearFinishedGames);
              setConfirming(false);
            }}
          />
          <Button className="button" label="Keep them" onClick={() => setConfirming(false)} />
        </div>
      </Sheet>
    </Screen>
  );
}
