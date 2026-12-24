'use client';

import { PrimeReactProvider } from 'primereact/api';
import type { ReactNode } from 'react';
import { AppDataProvider } from '@/state/app-data-provider';
import { AudienceNotice } from './audience-notice';
import { NewVersionNotice } from './new-version-notice';

/** PrimeReact supplies behaviour only; every style is ours, in globals.css. */
const prime = { unstyled: true, cssTransition: false, ripple: false };

export function Providers({ children }: { children: ReactNode }) {
  return (
    <PrimeReactProvider value={prime}>
      <AppDataProvider>
        {children}
        <AudienceNotice />
        <NewVersionNotice />
      </AppDataProvider>
    </PrimeReactProvider>
  );
}
