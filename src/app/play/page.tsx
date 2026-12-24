'use client';

import Link from 'next/link';
import { GameOver } from '@/components/game-over';
import { Screen } from '@/components/screen';
import { Table } from '@/components/table';
import { useAppData } from '@/state/app-data-provider';

export default function PlayPage() {
  const { data } = useAppData();
  if (data?.game) {
    return data.game.finishedAt ? <GameOver game={data.game} /> : <Table game={data.game} />;
  }
  return (
    <Screen
      title="Play"
      actions={
        data && (
          <Link href="/new" className="button button-primary">
            Start a game
          </Link>
        )
      }
    >
      <p>{data ? 'No game on the table yet.' : 'Getting your game…'}</p>
    </Screen>
  );
}
