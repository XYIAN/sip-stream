import { describe, expect, it } from 'vitest';
import nextConfig from '../../next.config';

describe('security headers', () => {
  it('applies the security headers to every path', async () => {
    const rules = await nextConfig.headers!();
    expect(rules).toHaveLength(1);
    expect(rules[0].source).toBe('/:path*');

    const headers = Object.fromEntries(rules[0].headers.map(h => [h.key, h.value]));
    expect(headers['X-Frame-Options']).toBe('DENY');
    expect(headers['Content-Security-Policy']).toBe("frame-ancestors 'none'");
    expect(headers['X-Content-Type-Options']).toBe('nosniff');
    expect(headers['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
  });

  it('does not send the obsolete X-XSS-Protection header', async () => {
    const rules = await nextConfig.headers!();
    expect(rules[0].headers.map(h => h.key)).not.toContain('X-XSS-Protection');
  });
});
