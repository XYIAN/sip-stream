import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import type { ReactNode } from 'react';
import 'primeicons/primeicons.css';
import { Providers } from '@/components/providers';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: { default: 'SipStream', template: '%s | SipStream' },
  description:
    'Party card games for one phone in the middle of the table. Kings Cup, Never Have I Ever and your own deck, with or without alcohol.',
  icons: { icon: '/icon-1.png', apple: '/icon-1.png' },
};

export const viewport: Viewport = { viewportFit: 'cover' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
