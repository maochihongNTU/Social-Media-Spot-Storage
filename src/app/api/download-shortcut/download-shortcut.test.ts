import { expect, it, describe, vi, beforeEach } from 'vitest';
import { GET } from './route';

const mockSupabase = {
  auth: {
    getUser: vi.fn(),
  },
};

vi.mock('@/utils/supabase/server', () => ({
  createClient: vi.fn().mockImplementation(() => Promise.resolve(mockSupabase)),
}));

vi.mock('@/lib/shortcut-token', () => ({
  rotateUserShortcutToken: vi.fn().mockResolvedValue({
    rawToken: 'albo_sc_testtoken1234567890abcdef1234567890abcdef',
    tokenPrefix: 'albo_sc_testto...',
    createdAt: '2026-12-07T15:00:00.000Z',
  }),
}));

describe('GET /api/download-shortcut Route (Issue #3 Auth, AutoSave & Dynamic Notification)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 401 with no-store when user is not logged in', async () => {
    mockSupabase.auth.getUser.mockResolvedValueOnce({ data: { user: null } });

    const req = new Request('https://app.example.com/api/download-shortcut', {
      headers: { host: 'app.example.com' },
    });

    const res = await GET(req);
    expect(res.status).toBe(401);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
  });

  it('returns authenticated .shortcut plist with Bearer token, autoSave:true, dynamic message notification, and no-store', async () => {
    mockSupabase.auth.getUser.mockResolvedValueOnce({
      data: { user: { id: 'user_123' } },
    });

    const req = new Request('https://app.example.com/api/download-shortcut', {
      headers: {
        'x-forwarded-host': 'app.example.com',
        'x-forwarded-proto': 'https',
      },
    });

    const res = await GET(req);
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('application/x-apple-shortcut');
    expect(res.headers.get('Content-Disposition')).toContain('ALBO-Spots.shortcut');
    expect(res.headers.get('Cache-Control')).toBe('no-store');

    const text = await res.text();
    expect(text).toContain('WFWorkflowActions');
    expect(text).toContain('https://app.example.com/api/quick-ingest');
    expect(text).toContain('Authorization');
    expect(text).toContain('Bearer albo_sc_testtoken1234567890abcdef1234567890abcdef');
    expect(text).toContain('<string>autoSave</string>');
    expect(text).toContain('<true/>');
    expect(text).toContain('is.workflow.actions.detect.dictionary');
    expect(text).toContain('is.workflow.actions.getvalueforkey');
    expect(text).toContain('<string>message</string>');
    // Must not hardcode static fake-success message
    expect(text).not.toContain('已成功為您分析並儲存社群景點');
  });
});
