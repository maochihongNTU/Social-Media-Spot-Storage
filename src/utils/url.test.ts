import { expect, it, describe } from 'vitest';
import { getRequestOrigin } from './url';

describe('LAN Network & Origin Resolution (192.168.68.105)', () => {
  it('resolves origin from host header when accessing via LAN IP (192.168.68.105:3000)', () => {
    const req = new Request('http://localhost:3000/auth/callback', {
      headers: {
        host: '192.168.68.105:3000',
      },
    });

    const origin = getRequestOrigin(req);
    expect(origin).toBe('http://192.168.68.105:3000');
  });

  it('resolves origin from x-forwarded-host and proto when proxying requests', () => {
    const req = new Request('http://localhost:3000/auth/login', {
      headers: {
        'x-forwarded-host': '192.168.68.105:3000',
        'x-forwarded-proto': 'https',
      },
    });

    const origin = getRequestOrigin(req);
    expect(origin).toBe('https://192.168.68.105:3000');
  });

  it('falls back to request URL origin when headers are missing', () => {
    const req = new Request('http://192.168.68.105:3000/api/quick-ingest');
    const origin = getRequestOrigin(req);
    expect(origin).toBe('http://192.168.68.105:3000');
  });
});
