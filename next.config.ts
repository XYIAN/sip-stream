import type { NextConfig } from 'next';

// Security headers for every response served by the Next.js runtime (pages and static
// assets). netlify.toml `[[headers]]` is not applied to pages rendered by the Next runtime
// (issue #16), so this is the source of truth.
//
// X-XSS-Protection is intentionally absent: it is obsolete and can introduce XSS in old
// browsers. `frame-ancestors 'none'` is the modern replacement for X-Frame-Options; both are
// sent so older browsers are covered. A full Content-Security-Policy is not set here because
// Next's inline scripts need a nonce-based policy first.
export const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
];

/** Addresses from the version with accounts. Temporary, so a browser never remembers them. */
const retired: [source: string, destination: string][] = [
  ['/create', '/new'],
  ['/login', '/'],
  ['/friends', '/'],
  ['/notifications', '/'],
  ['/:gameid/dashboard', '/play'],
  ['/:gameid/history', '/past'],
];

const nextConfig: NextConfig = {
  images: { unoptimized: true },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  async redirects() {
    return retired.map(([source, destination]) => ({ source, destination, permanent: false }));
  },
};

export default nextConfig;
