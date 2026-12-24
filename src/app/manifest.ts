import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'SipStream',
    short_name: 'SipStream',
    description: 'Party card games for one phone in the middle of the table.',
    start_url: '/',
    display: 'standalone',
    background_color: '#161412',
    theme_color: '#161412',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
