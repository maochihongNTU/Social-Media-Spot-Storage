import { expect, it, describe, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from './route';
import { extractAndResolvePlaces, savePlacesForUser } from '@/lib/places-service';
import {
  resolveUserFromBearerToken,
  ShortcutAuthConfigError,
} from '@/lib/shortcut-token';
import {
  INGEST_SHORT_MAX_REQUESTS,
  MAX_INGEST_TEXT_LENGTH,
  resetInMemoryRateLimits,
} from '@/lib/rate-limit';

const mockCookieSupabase = {
  auth: {
    getUser: vi.fn(),
  },
};

const mockAdminSupabase = { from: vi.fn() };

vi.mock('@/utils/supabase/server', () => ({
  createClient: vi.fn().mockImplementation(() => Promise.resolve(mockCookieSupabase)),
}));

vi.mock('@/utils/supabase/admin', () => ({
  hasAdminClientConfig: vi.fn().mockReturnValue(false),
  createAdminClient: vi.fn().mockImplementation(() => mockAdminSupabase),
}));

vi.mock('@/lib/places-service', () => ({
  extractAndResolvePlaces: vi.fn(),
  savePlacesForUser: vi.fn(),
}));

vi.mock('@/lib/shortcut-token', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/shortcut-token')>();
  return {
    ...actual,
    resolveUserFromBearerToken: vi.fn(),
  };
});

function buildRequest(body: unknown, headers: Record<string, string> = {}) {
  return new NextRequest('https://app.example.com/api/quick-ingest', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

describe('POST /api/quick-ingest (Issues #1 & #3 Security, Rate Limit & Honest AutoSave)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetInMemoryRateLimits();
    mockCookieSupabase.auth.getUser.mockResolvedValue({ data: { user: null } });
  });

  it('rejects unauthenticated requests with 401 and never invokes Gemini/Places', async () => {
    const res = await POST(buildRequest({ text: '推薦去文章牛肉湯', autoSave: true }));
    expect(res.status).toBe(401);

    const json = await res.json();
    expect(json.success).toBe(false);
    expect(json.message).toBeTruthy();
    expect(extractAndResolvePlaces).not.toHaveBeenCalled();
  });

  it('rejects invalid Bearer tokens with 401 and never falls back to anonymous', async () => {
    vi.mocked(resolveUserFromBearerToken).mockResolvedValueOnce(null);

    const res = await POST(
      buildRequest(
        { text: '推薦去文章牛肉湯', autoSave: true },
        { authorization: 'Bearer albo_sc_invalidtoken1234567890' }
      )
    );
    expect(res.status).toBe(401);
    expect(extractAndResolvePlaces).not.toHaveBeenCalled();
  });

  it('returns 503 when server is missing SUPABASE_SERVICE_ROLE_KEY for Bearer token auth', async () => {
    vi.mocked(resolveUserFromBearerToken).mockRejectedValueOnce(new ShortcutAuthConfigError());

    const res = await POST(
      buildRequest(
        { text: '推薦去文章牛肉湯', autoSave: true },
        { authorization: 'Bearer albo_sc_validformat123456789012345' }
      )
    );
    expect(res.status).toBe(503);
    expect(extractAndResolvePlaces).not.toHaveBeenCalled();
  });

  it('authenticates valid Bearer token, auto-saves places to DB, and returns honest savedCount message', async () => {
    vi.mocked(resolveUserFromBearerToken).mockResolvedValueOnce({ userId: 'user_shortcut_1' });
    vi.mocked(extractAndResolvePlaces).mockResolvedValueOnce([
      {
        place_id: 'g_123',
        name: '文章牛肉湯',
        lat: 22.99,
        lng: 120.17,
        formatted_address: '台南市安平區安平路300號',
        rating: 4.5,
      },
    ]);
    vi.mocked(savePlacesForUser).mockResolvedValueOnce({ success: true, count: 1 });

    const res = await POST(
      buildRequest(
        { text: '台南必吃文章牛肉湯', autoSave: true },
        { authorization: 'Bearer albo_sc_validtoken12345678901234567890' }
      )
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.authenticated).toBe(true);
    expect(json.autoSaved).toBe(true);
    expect(json.savedCount).toBe(1);
    expect(json.message).toContain('1 個景點');
    expect(extractAndResolvePlaces).toHaveBeenCalledWith(
      mockAdminSupabase,
      'user_shortcut_1',
      '台南必吃文章牛肉湯',
      undefined,
      'image/jpeg'
    );
    expect(savePlacesForUser).toHaveBeenCalledWith(
      mockAdminSupabase,
      'user_shortcut_1',
      expect.any(Array),
      '台南必吃文章牛肉湯'
    );
  });

  it('supports Cookie session auth with autoSave: false (preview only) without saving to DB', async () => {
    mockCookieSupabase.auth.getUser.mockResolvedValueOnce({
      data: { user: { id: 'user_cookie_preview' } },
    });
    vi.mocked(extractAndResolvePlaces).mockResolvedValueOnce([
      {
        place_id: 'g_preview',
        name: '安平古堡',
        lat: 23.001,
        lng: 120.16,
        formatted_address: '台南市安平區',
      },
    ]);

    const res = await POST(buildRequest({ text: '安平古堡', autoSave: false }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.autoSaved).toBe(false);
    expect(json.savedCount).toBe(0);
    expect(json.message).toContain('僅預覽結果');
    expect(savePlacesForUser).not.toHaveBeenCalled();
  });

  it('rate-limits repeated failed Bearer token attempts by IP with 429', async () => {
    vi.mocked(resolveUserFromBearerToken).mockResolvedValue(null);

    for (let i = 0; i < 20; i++) {
      const r = await POST(
        buildRequest(
          { text: 'probe' },
          {
            authorization: 'Bearer albo_sc_badtoken1234567890123456',
            'x-forwarded-for': '203.0.113.55',
          }
        )
      );
      expect(r.status).toBe(401);
    }

    const throttled = await POST(
      buildRequest(
        { text: 'probe' },
        {
          authorization: 'Bearer albo_sc_badtoken1234567890123456',
          'x-forwarded-for': '203.0.113.55',
        }
      )
    );
    expect(throttled.status).toBe(429);
    expect(Number(throttled.headers.get('Retry-After'))).toBeGreaterThan(0);
  });

  it('honestly reports 0 saved places when no real locations are detected (no fake success)', async () => {
    vi.mocked(resolveUserFromBearerToken).mockResolvedValueOnce({ userId: 'user_shortcut_2' });
    vi.mocked(extractAndResolvePlaces).mockResolvedValueOnce([]);

    const res = await POST(
      buildRequest(
        { text: '今天好累想睡覺', autoSave: true },
        { authorization: 'Bearer albo_sc_validtoken12345678901234567890' }
      )
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.autoSaved).toBe(false);
    expect(json.savedCount).toBe(0);
    expect(json.message).toContain('找不到可辨識的真實景點');
    expect(savePlacesForUser).not.toHaveBeenCalled();
  });

  it('rejects oversized text payload with 413 before invoking Gemini', async () => {
    mockCookieSupabase.auth.getUser.mockResolvedValueOnce({
      data: { user: { id: 'user_cookie_1' } },
    });

    const hugeText = 'a'.repeat(MAX_INGEST_TEXT_LENGTH + 1);
    const res = await POST(buildRequest({ text: hugeText }));

    expect(res.status).toBe(413);
    expect(extractAndResolvePlaces).not.toHaveBeenCalled();
  });

  it('enforces per-user rate limit and returns 429 with Retry-After header', async () => {
    mockCookieSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'user_rate_limited' } },
    });
    vi.mocked(extractAndResolvePlaces).mockResolvedValue([]);

    for (let i = 0; i < INGEST_SHORT_MAX_REQUESTS; i++) {
      const okRes = await POST(buildRequest({ text: `貼文測試 ${i}` }));
      expect(okRes.status).toBe(200);
    }

    const blockedRes = await POST(buildRequest({ text: '超過上限的請求' }));
    expect(blockedRes.status).toBe(429);
    expect(Number(blockedRes.headers.get('Retry-After'))).toBeGreaterThan(0);
  });
});
