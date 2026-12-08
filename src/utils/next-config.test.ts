import { expect, it, describe, beforeEach, afterEach } from 'vitest';
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD } from 'next/constants';
import createNextConfig from '../../next.config';

const PRIVATE_LAN_PATTERN = /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/;

describe('Next.js Network & Security Configuration Validator (Issue #1 Guardrail)', () => {
  const originalDevOrigins = process.env.DEV_ALLOWED_ORIGINS;
  const originalProdOrigins = process.env.SERVER_ACTIONS_ALLOWED_ORIGINS;

  beforeEach(() => {
    delete process.env.DEV_ALLOWED_ORIGINS;
    delete process.env.SERVER_ACTIONS_ALLOWED_ORIGINS;
  });

  afterEach(() => {
    if (originalDevOrigins !== undefined) {
      process.env.DEV_ALLOWED_ORIGINS = originalDevOrigins;
    } else {
      delete process.env.DEV_ALLOWED_ORIGINS;
    }
    if (originalProdOrigins !== undefined) {
      process.env.SERVER_ACTIONS_ALLOWED_ORIGINS = originalProdOrigins;
    } else {
      delete process.env.SERVER_ACTIONS_ALLOWED_ORIGINS;
    }
  });

  it('must NOT contain any hardcoded private LAN IPs by default in development or production', () => {
    const devConfig = createNextConfig(PHASE_DEVELOPMENT_SERVER);
    const prodConfig = createNextConfig(PHASE_PRODUCTION_BUILD);

    const allOrigins = [
      ...(devConfig.allowedDevOrigins || []),
      ...(devConfig.experimental?.serverActions?.allowedOrigins || []),
      ...(prodConfig.allowedDevOrigins || []),
      ...(prodConfig.experimental?.serverActions?.allowedOrigins || []),
    ];

    const leakedLanOrigins = allOrigins.filter((origin) => PRIVATE_LAN_PATTERN.test(origin));
    expect(leakedLanOrigins).toEqual([]);
  });

  it('allows explicit DEV_ALLOWED_ORIGINS injection ONLY during development server phase', () => {
    process.env.DEV_ALLOWED_ORIGINS = '192.0.2.10, 192.0.2.10:3000';

    const devConfig = createNextConfig(PHASE_DEVELOPMENT_SERVER);
    expect(devConfig.allowedDevOrigins).toContain('192.0.2.10');
    expect(devConfig.allowedDevOrigins).toContain('192.0.2.10:3000');
    expect(devConfig.experimental?.serverActions?.allowedOrigins).toContain('192.0.2.10:3000');

    const prodConfig = createNextConfig(PHASE_PRODUCTION_BUILD);
    expect(prodConfig.allowedDevOrigins).toBeUndefined();
    expect(prodConfig.experimental?.serverActions?.allowedOrigins).toBeUndefined();
    expect(devConfig.experimental?.serverActions?.bodySizeLimit).toBe('8mb');
    expect(prodConfig.experimental?.serverActions?.bodySizeLimit).toBe('8mb');
  });

  it('supports SERVER_ACTIONS_ALLOWED_ORIGINS in production when configured', () => {
    process.env.SERVER_ACTIONS_ALLOWED_ORIGINS = 'albo.example.com';

    const prodConfig = createNextConfig(PHASE_PRODUCTION_BUILD);
    expect(prodConfig.experimental?.serverActions?.allowedOrigins).toEqual(['albo.example.com']);
    expect(prodConfig.experimental?.serverActions?.bodySizeLimit).toBe('8mb');
  });
});
