import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  validateIngestPayload,
  checkRateLimit,
  resetInMemoryRateLimits,
  MAX_INGEST_TEXT_LENGTH,
  MAX_INGEST_IMAGE_BYTES,
} from './rate-limit';

const { mockHasAdminConfig, mockCreateAdminClient } = vi.hoisted(() => ({
  mockHasAdminConfig: vi.fn(),
  mockCreateAdminClient: vi.fn(),
}));

vi.mock('@/utils/supabase/admin', () => ({
  hasAdminClientConfig: mockHasAdminConfig,
  createAdminClient: mockCreateAdminClient,
}));

describe('Ingest Payload Validation & Rate Limiter (Issue #1 FinOps Guard)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetInMemoryRateLimits();
    mockHasAdminConfig.mockReturnValue(false);
  });

  it('rejects empty payload with 400', () => {
    const res = validateIngestPayload('', undefined);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.status).toBe(400);
  });

  it('rejects text exceeding MAX_INGEST_TEXT_LENGTH with 413', () => {
    const res = validateIngestPayload('x'.repeat(MAX_INGEST_TEXT_LENGTH + 1));
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.status).toBe(413);
  });

  it('rejects unsupported image mime types with 400 and oversized images with 413', () => {
    const badMime = validateIngestPayload(undefined, 'aGVsbG8=', 'application/pdf');
    expect(badMime.ok).toBe(false);
    if (!badMime.ok) expect(badMime.status).toBe(400);

    const oversizedChars = Math.ceil(((MAX_INGEST_IMAGE_BYTES + 1024) * 4) / 3);
    const bigImg = validateIngestPayload(undefined, 'A'.repeat(oversizedChars), 'image/jpeg');
    expect(bigImg.ok).toBe(false);
    if (!bigImg.ok) expect(bigImg.status).toBe(413);
  });

  it('allows requests up to maxRequests and blocks subsequent calls in memory fallback', async () => {
    const r1 = await checkRateLimit('test:bucket', 2, 60);
    const r2 = await checkRateLimit('test:bucket', 2, 60);
    const r3 = await checkRateLimit('test:bucket', 2, 60);

    expect(r1.allowed).toBe(true);
    expect(r1.remaining).toBe(1);
    expect(r2.allowed).toBe(true);
    expect(r2.remaining).toBe(0);
    expect(r3.allowed).toBe(false);
    expect(r3.retryAfterSeconds).toBeGreaterThan(0);
  });

  it('uses persistent Supabase consume_rate_limit RPC when admin config is enabled', async () => {
    const mockRpc = vi.fn().mockResolvedValue({
      data: [{ allowed: false, remaining: 0, retry_after_seconds: 42 }],
      error: null,
    });
    mockHasAdminConfig.mockReturnValue(true);
    mockCreateAdminClient.mockReturnValue({ rpc: mockRpc });

    const res = await checkRateLimit('ingest:min:u1', 10, 60);
    expect(mockRpc).toHaveBeenCalledWith('consume_rate_limit', {
      p_bucket_key: 'ingest:min:u1',
      p_window_seconds: 60,
      p_max_requests: 10,
    });
    expect(res).toEqual({ allowed: false, remaining: 0, retryAfterSeconds: 42 });
  });

  it('logs warning and falls back to memory limiter when RPC returns an error object', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    mockHasAdminConfig.mockReturnValue(true);
    mockCreateAdminClient.mockReturnValue({
      rpc: vi.fn().mockResolvedValue({
        data: null,
        error: { code: '42883', message: 'function consume_rate_limit does not exist' },
      }),
    });

    const res = await checkRateLimit('ingest:fallback:u2', 5, 60);
    expect(res.allowed).toBe(true);
    expect(warnSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
  });
});
