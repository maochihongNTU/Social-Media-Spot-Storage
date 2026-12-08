import { expect, it, describe } from 'vitest';
import { getRequestOrigin } from './url';

describe('Network & Origin Resolution', () => {
  it('resolves origin from host header when accessing via custom host', () => {
    const req = new Request('http://localhost:3000/auth/callback', {
      headers: {
        host: '192.0.2.10:3000',
      },
    });

    const origin = getRequestOrigin(req);
    expect(origin).toBe('http://192.0.2.10:3000');
  });

  it('resolves origin from x-forwarded-host and proto when proxying requests', () => {
    const req = new Request('http://localhost:3000/auth/login', {
      headers: {
        'x-forwarded-host': 'app.example.com',
        'x-forwarded-proto': 'https',
      },
    });

    const origin = getRequestOrigin(req);
    expect(origin).toBe('https://app.example.com');
  });

  it('falls back to request URL origin when headers are missing', () => {
    const req = new Request('https://app.example.com/api/quick-ingest');
    const origin = getRequestOrigin(req);
    expect(origin).toBe('https://app.example.com');
  });
});
