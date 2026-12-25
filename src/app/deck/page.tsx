import type { Metadata } from 'next';
import { YourCards } from '@/components/your-cards';

export const metadata: Metadata = { title: 'Your cards' };

export default function DeckPage() {
  return <YourCards />;
}
