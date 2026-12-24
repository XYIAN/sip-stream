import Link from 'next/link';
import { Screen } from '@/components/screen';

export default function NotFound() {
  return (
    <Screen
      title="Not here"
      actions={
        <Link href="/" className="button button-primary">
          Go home
        </Link>
      }
    >
      <p>There is nothing at this address.</p>
    </Screen>
  );
}
