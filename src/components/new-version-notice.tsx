'use client';

import { usePathname } from 'next/navigation';
import { Button } from 'primereact/button';
import { useNewVersion } from '@/state/new-version';

/** Offered on the home screen only, so it never gets in the way of a game. */
export function NewVersionNotice() {
  const useIt = useNewVersion();
  const atHome = usePathname() === '/';
  if (!useIt || !atHome) return null;
  return (
    <div className="new-version" role="status">
      <p>A new version of SipStream is ready.</p>
      <Button className="button button-primary" label="Update now" onClick={useIt} />
    </div>
  );
}
