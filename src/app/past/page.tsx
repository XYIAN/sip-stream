import type { Metadata } from 'next';
import { PastGames } from '@/components/past-games';

export const metadata: Metadata = { title: 'Past games' };

export default function PastPage() {
  return <PastGames />;
}
