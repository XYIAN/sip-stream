'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { useAppData } from '@/state/app-data-provider';

interface ScreenProps {
  title: string;
  children: ReactNode;
  /** Pinned to the bottom of the screen, within reach of a thumb. */
  actions?: ReactNode;
  tools?: ReactNode;
  /** The table splits into two columns when there is room. */
  layout?: 'column' | 'table';
}

export function Screen({ title, children, actions, tools, layout = 'column' }: ScreenProps) {
  const { saveFailed } = useAppData();
  return (
    <div className="screen" data-layout={layout}>
      <header className="screen-header">
        <Link href="/" className="icon-button" aria-label="Home">
          <i className="pi pi-arrow-left" aria-hidden="true" />
        </Link>
        <h1 className="screen-title">{title}</h1>
        <div className="screen-tools">
          {tools ?? (
            <Link href="/safety" className="icon-button" aria-label="Playing safely">
              <i className="pi pi-heart" aria-hidden="true" />
            </Link>
          )}
        </div>
      </header>
      {saveFailed && (
        <p className="notice" role="status">
          This browser will not let SipStream save. You can play, but the game is lost if you close
          this tab.
        </p>
      )}
      <main className="screen-main">
        <div className="screen-body">{children}</div>
        {actions && <div className="action-bar">{actions}</div>}
      </main>
    </div>
  );
}
