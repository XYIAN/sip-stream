'use client';

import { useAppData } from '@/state/app-data-provider';
import { Screen } from './screen';
import { SetupForm } from './setup-form';

export function NewGame() {
  const { data } = useAppData();
  if (data) return <SetupForm data={data} />;
  return (
    <Screen title="New game">
      <p>Getting your players…</p>
    </Screen>
  );
}
