'use client';

import Link from 'next/link';
import { LookControls } from '@/components/look-controls';
import { GAME_NAMES } from '@/domain/wording';
import { useAppData } from '@/state/app-data-provider';

export default function HomePage() {
  const { data } = useAppData();
  const running = data?.game && !data.game.finishedAt ? data.game : null;

  return (
    <main className="home">
      <div className="poster">
        {/* eslint-disable-next-line @next/next/no-img-element -- already sized, and served as is */}
        <img src="/cup.webp" alt="" width={800} height={800} className="poster-cup" />
        <h1 className="poster-title">SipStream</h1>
      </div>
      <div className="home-body">
        <p className="home-lead">Card games for one phone in the middle of the table.</p>
        <nav className="stack" aria-label="Main">
          {running && (
            <Link href="/play" className="button button-primary">
              Back to {GAME_NAMES[running.type]}
            </Link>
          )}
          <Link href="/new" className={running ? 'button' : 'button button-primary'}>
            New game
          </Link>
          <div className="pair">
            <Link href="/deck" className="button">
              Your cards
            </Link>
            <Link href="/past" className="button">
              Past games
            </Link>
          </div>
          <Link href="/safety" className="button button-quiet">
            Playing safely
          </Link>
        </nav>
        <LookControls />
        <p className="muted">
          For adults. No account and no signal needed: everything stays on this device.
        </p>
      </div>
    </main>
  );
}
