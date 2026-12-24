'use client';

import { Screen } from '@/components/screen';
import { SetupForm } from '@/components/setup-form';
import { useAppData } from '@/state/app-data-provider';

export default function NewGamePage() {
  const { data } = useAppData();
  if (data) return <SetupForm data={data} />;
  return (
    <Screen title="New game">
      <p>Getting your players…</p>
    </Screen>
  );
}
