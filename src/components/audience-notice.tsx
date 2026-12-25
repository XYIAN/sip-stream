'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Button } from 'primereact/button';
import type { AppData } from '@/storage/app-data';
import { useAppData } from '@/state/app-data-provider';
import { Sheet } from './sheet';

export function AudienceNotice() {
  const { data, update } = useAppData();
  const readingSafety = usePathname() === '/safety';
  const answer = (audience: AppData['audience']) => update(current => ({ ...current, audience }));

  return (
    <Sheet title="Adults only" open={data?.audience === null && !readingSafety}>
      <p>
        SipStream is a party game for adults. To play with alcohol, everyone at the table must be of
        legal drinking age where you are.
      </p>
      <p>Every game works just as well without it.</p>
      <div className="stack">
        <Button
          className="button"
          label="We are all of legal age"
          onClick={() => answer('adults')}
        />
        <Button
          className="button"
          label="Play alcohol-free"
          onClick={() => answer('alcohol-free')}
        />
      </div>
      <Link href="/safety" className="text-link">
        Playing safely, and when to get help
      </Link>
    </Sheet>
  );
}
