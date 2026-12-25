import type { Metadata, Viewport } from 'next';
import { Archivo } from 'next/font/google';
import type { ReactNode } from 'react';
import 'primeicons/primeicons.css';
import { Providers } from '@/components/providers';
import { paintScript } from '@/state/look-paint';
import './globals.css';

/** One variable font in two voices: condensed and heavy for display, normal for reading. */
const archivo = Archivo({ subsets: ['latin'], axes: ['wdth'] });

export const metadata: Metadata = {
  title: { default: 'SipStream', template: '%s | SipStream' },
  description:
    'Party card games for one phone in the middle of the table. Kings Cup, Never Have I Ever and your own deck, with or without alcohol.',
};

export const viewport: Viewport = {
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#e8e6e2' },
    { media: '(prefers-color-scheme: dark)', color: '#161412' },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="dark" data-motion="auto" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: paintScript }} />
      </head>
      <body className={archivo.className}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
