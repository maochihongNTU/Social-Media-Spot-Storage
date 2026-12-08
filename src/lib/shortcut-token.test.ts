import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  generateRawShortcutToken,
  hashShortcutToken,
  getTokenPrefix,
  extractBearerToken,
  resolveUserFromBearerToken,
  ShortcutAuthConfigError,
  SHORTCUT_TOKEN_PREFIX,
} from './shortcut-token';

const { mockHasAdminConfig, mockCreateAdminClient } = vi.hoisted(() => ({
  mockHasAdminConfig: vi.fn(),
  mockCreateAdminClient: vi.fn(),
}));

vi.mock('@/utils/supabase/admin', () => ({
  hasAdminClientConfig: mockHasAdminConfig,
  createAdminClient: mockCreateAdminClient,
}));

describe('Shortcut Token Crypto, Parsing & Resolution', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('generates prefixed 48-hex random tokens and deterministic SHA-256 hashes', () => {
    const token1 = generateRawShortcutToken();
    const token2 = generateRawShortcutToken();

    expect(token1.startsWith(SHORTCUT_TOKEN_PREFIX)).toBe(true);
    expect(token1).toMatch(/^albo_sc_[a-f0-9]{48}$/);
    expect(token1).not.toBe(token2);

    const hash1 = hashShortcutToken(token1);
    expect(hash1).toMatch(/^[a-f0-9]{64}$/);
    expect(hash1).toBe(hashShortcutToken(token1));
    expect(hash1).not.toBe(token1);
  });

  it('masks token prefix without exposing full secret', () => {
    const token = 'albo_sc_0123456789abcdef0123456789abcdef0123456789abcdef';
    const prefix = getTokenPrefix(token);
    expect(prefix).toBe('albo_sc_012345...');
    expect(prefix.length).toBeLessThan(token.length);
  });

  it('extracts Bearer tokens case-insensitively and rejects malformed headers', () => {
    expect(extractBearerToken('Bearer albo_sc_abc123')).toBe('albo_sc_abc123');
    expect(extractBearerToken('bearer   albo_sc_abc123  ')).toBe('albo_sc_abc123');
    expect(extractBearerToken('Basic dXNlcjpwYXNz')).toBeNull();
    expect(extractBearerToken('Bearer   ')).toBeNull();
    expect(extractBearerToken(null)).toBeNull();
  });

  it('resolves active Bearer token by SHA-256 hash, filters revoked_at IS NULL, and updates last_used_at', async () => {
    const rawToken = 'albo_sc_0123456789abcdef0123456789abcdef0123456789abcdef';
    const expectedHash = hashShortcutToken(rawToken);

    const mockMaybeSingle = vi.fn().mockResolvedValue({
      data: { id: 'tok_1', user_id: 'user_abc' },
      error: null,
    });
    const mockIs = vi.fn().mockReturnValue({ maybeSingle: mockMaybeSingle });
    const mockEqHash = vi.fn().mockReturnValue({ is: mockIs });
    const mockSelect = vi.fn().mockReturnValue({ eq: mockEqHash });

    const mockUpdateEq = vi.fn().mockResolvedValue({ error: null });
    const mockUpdate = vi.fn().mockReturnValue({ eq: mockUpdateEq });

    mockHasAdminConfig.mockReturnValue(true);
    mockCreateAdminClient.mockReturnValue({
      from: vi.fn().mockReturnValue({ select: mockSelect, update: mockUpdate }),
    });

    const resolved = await resolveUserFromBearerToken(rawToken);
    expect(resolved).toEqual({ userId: 'user_abc' });
    expect(mockEqHash).toHaveBeenCalledWith('token_hash', expectedHash);
    expect(mockIs).toHaveBeenCalledWith('revoked_at', null);
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ last_used_at: expect.any(String) })
    );
    expect(mockUpdateEq).toHaveBeenCalledWith('id', 'tok_1');
  });

  it('returns null for revoked/missing token and throws ShortcutAuthConfigError when admin key missing', async () => {
    mockHasAdminConfig.mockReturnValueOnce(false);
    await expect(
      resolveUserFromBearerToken('albo_sc_0123456789abcdef0123456789abcdef0123456789abcdef')
    ).rejects.toBeInstanceOf(ShortcutAuthConfigError);

    mockHasAdminConfig.mockReturnValueOnce(true);
    mockCreateAdminClient.mockReturnValueOnce({
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            is: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
            }),
          }),
        }),
      }),
    });

    const revoked = await resolveUserFromBearerToken(
      'albo_sc_0123456789abcdef0123456789abcdef0123456789abcdef'
    );
    expect(revoked).toBeNull();
  });
});
