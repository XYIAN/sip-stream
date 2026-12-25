import type { Metadata } from 'next';
import { Play } from '@/components/play';

export const metadata: Metadata = { title: 'Play' };

export default function PlayPage() {
  return <Play />;
}
