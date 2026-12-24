'use client';

import Link from 'next/link';
import { GAME_NAMES } from '@/domain/wording';
import { useAppData } from '@/state/app-data-provider';

export default function HomePage() {
  const { data } = useAppData();
  const running = data?.game && !data.game.finishedAt ? data.game : null;

  return (
    <main className="home">
      <h1 className="home-title">SipStream</h1>
      <p className="home-lead">Party card games for one phone in the middle of the table.</p>
      <nav className="stack" aria-label="Main">
        {running && (
          <Link href="/play" className="button button-primary">
            Back to {GAME_NAMES[running.type]}
          </Link>
        )}
        <Link href="/new" className={running ? 'button' : 'button button-primary'}>
          New game
        </Link>
        <Link href="/deck" className="button">
          Your cards
        </Link>
        <Link href="/past" className="button">
          Past games
        </Link>
        <Link href="/safety" className="button button-quiet">
          Playing safely
        </Link>
      </nav>
      <p className="muted">
        For adults. No account, no signal needed: everything stays on this phone.
      </p>
    </main>
  );
}
