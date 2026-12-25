'use client';

import Link from 'next/link';
import { Button } from 'primereact/button';
import { useEffect, useRef } from 'react';
import type { Game } from '@/domain/types';
import { GAME_NAMES, wording } from '@/domain/wording';
import { useAppData } from '@/state/app-data-provider';
import { GameLog } from './game-log';
import { GameTally } from './game-tally';
import { Screen } from './screen';

export function GameOver({ game }: { game: Game }) {
  const { undo, canUndo } = useAppData();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  return (
    <Screen
      title={GAME_NAMES[game.type]}
      actions={
        <>
          {canUndo && <Button className="button" label="Undo, keep playing" onClick={undo} />}
          <Link href="/new" className="button button-primary">
            Play again
          </Link>
        </>
      }
    >
      <h2 ref={heading} tabIndex={-1} className="headline">
        Game over
      </h2>
      <p>{wording(game.alcoholFree).finished}</p>
      <GameTally game={game} />
      <details className="details">
        <summary>What happened</summary>
        <GameLog game={game} />
      </details>
      <Link href="/safety" className="text-link">
        Playing safely, and when to get help
      </Link>
    </Screen>
  );
}
