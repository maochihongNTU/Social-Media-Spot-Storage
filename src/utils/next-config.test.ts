import { expect, it, describe } from 'vitest';
import nextConfig from '../../next.config';

describe('Next.js Network & Security Configuration Validator (Config Guardrail)', () => {
  it('must allow LAN IP in allowedDevOrigins to prevent client JS hydration blocking', () => {
    const allowedDevOrigins = nextConfig.allowedDevOrigins || [];
    expect(allowedDevOrigins).toBeDefined();

    // Must include LAN IP or pattern so iPhone / external devices can load HMR & JS chunks
    const hasLanSupport = allowedDevOrigins.some(
      (origin: string) => origin.includes('192.168.') || origin.includes('0.0.0.0') || origin.includes('10.')
    );
    expect(hasLanSupport).toBe(true);
  });

  it('must allow LAN IP in serverActions.allowedOrigins to prevent 403 CSRF rejections', () => {
    const allowedOrigins = nextConfig.experimental?.serverActions?.allowedOrigins || [];
    expect(allowedOrigins).toBeDefined();

    const hasLanActionSupport = allowedOrigins.some(
      (origin: string) => origin.includes('192.168.') || origin.includes('0.0.0.0') || origin.includes('10.')
    );
    expect(hasLanActionSupport).toBe(true);
  });
});
