import type { Metadata } from 'next';
import { NewGame } from '@/components/new-game';

export const metadata: Metadata = { title: 'New game' };

export default function NewGamePage() {
  return <NewGame />;
}
