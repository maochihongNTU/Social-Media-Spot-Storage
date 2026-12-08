import { expect, it, describe, vi, beforeEach } from 'vitest';
import * as actionsModule from './actions';
import {
  analyzeSocialMediaPostAction,
  processSocialMediaPost,
  savePlaces,
  getSavedPlaces,
  deleteSavedPlace,
  createItinerary,
  getItineraries,
  addPlaceToItinerary,
  removePlaceFromItinerary,
  deleteItinerary,
  signOutAction,
  getShortcutTokenStatusAction,
  rotateShortcutTokenAction,
} from './actions';
import { extractPlacesFromContent } from '../lib/gemini';
import { validatePlaceWithGoogle } from '../lib/google-places';
import {
  INGEST_SHORT_MAX_REQUESTS,
  MAX_INGEST_TEXT_LENGTH,
  resetInMemoryRateLimits,
} from '../lib/rate-limit';

// Mock dependencies
const mockSupabase = {
  auth: {
    getUser: vi.fn(),
    signOut: vi.fn(),
  },
  from: vi.fn(),
};

vi.mock('@/utils/supabase/server', () => ({
  createClient: vi.fn().mockImplementation(() => Promise.resolve(mockSupabase)),
}));

vi.mock('@/utils/supabase/admin', () => ({
  hasAdminClientConfig: vi.fn().mockReturnValue(false),
  createAdminClient: vi.fn(),
}));

vi.mock('../lib/gemini', () => ({
  extractPlacesFromContent: vi.fn().mockResolvedValue([
    {
      name: '安平古堡',
      query: '台南 安平古堡',
      category: '景點',
      recommended_items: ['紅毛城遺跡'],
    },
  ]),
}));

vi.mock('../lib/google-places', () => ({
  validatePlaceWithGoogle: vi.fn().mockResolvedValue({
    place_id: 'place_anping',
    name: '安平古堡',
    lat: 23.001,
    lng: 120.16,
    formatted_address: '台南市安平區國勝路82號',
    rating: 4.5,
    category: '景點',
    recommended_items: ['紅毛城遺跡'],
  }),
}));

function mockSavedPlacesCacheResult(cachedRow: Record<string, unknown> | null) {
  const mockMaybeSingle = vi.fn().mockResolvedValue({ data: cachedRow, error: null });
  const mockLimit = vi.fn().mockReturnValue({ maybeSingle: mockMaybeSingle });
  const mockEqName = vi.fn().mockReturnValue({ limit: mockLimit });
  const mockEqUser = vi.fn().mockReturnValue({ eq: mockEqName });
  const mockSelect = vi.fn().mockReturnValue({ eq: mockEqUser });
  mockSupabase.from.mockReturnValue({ select: mockSelect });
  return { mockMaybeSingle, mockEqUser, mockEqName };
}

describe('Server Actions Specification & Execution (Backend Seams)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetInMemoryRateLimits();
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'user_test_123', email: 'test@example.com' } },
    });
  });

  it('does not expose deprecated demoLoginAction (Issue #1)', () => {
    expect('demoLoginAction' in actionsModule).toBe(false);
  });

  it('processSocialMediaPost rejects unauthenticated callers without calling Gemini (Issue #1)', async () => {
    mockSupabase.auth.getUser.mockResolvedValueOnce({ data: { user: null } });

    await expect(processSocialMediaPost('推薦去安平古堡')).rejects.toThrow(
      '請先登入後再解析景點'
    );
    expect(extractPlacesFromContent).not.toHaveBeenCalled();
  });

  it('processSocialMediaPost queries Google Places cleanly on cache miss without TypeError (Issue #4)', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { mockEqUser, mockEqName } = mockSavedPlacesCacheResult(null);

    const places = await processSocialMediaPost('推薦去安平古堡');

    expect(places.length).toBe(1);
    expect(places[0].name).toBe('安平古堡');
    expect(places[0].place_id).toBe('place_anping');
    expect(mockEqUser).toHaveBeenCalledWith('user_id', 'user_test_123');
    expect(mockEqName).toHaveBeenCalledWith('place_name', '安平古堡');
    expect(validatePlaceWithGoogle).toHaveBeenCalledTimes(1);
    expect(warnSpy).not.toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it('processSocialMediaPost serves cached place from DB on cache hit and skips Google Places API (Issue #4)', async () => {
    mockSavedPlacesCacheResult({
      place_name: '安平古堡',
      formatted_address: '台南市安平區國勝路82號（快取）',
      lat: 23.001,
      lng: 120.16,
      google_place_id: 'cached_place_anping',
      rating: 4.7,
      opening_hours: null,
    });

    const places = await processSocialMediaPost('推薦去安平古堡');

    expect(places.length).toBe(1);
    expect(places[0].place_id).toBe('cached_place_anping');
    expect(places[0].formatted_address).toContain('快取');
    expect(validatePlaceWithGoogle).not.toHaveBeenCalled();
  });

  it('savePlaces upserts locations to Supabase saved_places table', async () => {
    const mockUpsert = vi.fn().mockResolvedValue({ error: null });
    mockSupabase.from.mockReturnValue({ upsert: mockUpsert });

    const result = await savePlaces(
      [
        {
          place_id: 'place_anping',
          name: '安平古堡',
          lat: 23.001,
          lng: 120.16,
          formatted_address: '台南市安平區國勝路82號',
          rating: 4.5,
        },
      ],
      '原始貼文內容'
    );

    expect(result.success).toBe(true);
    expect(mockSupabase.from).toHaveBeenCalledWith('saved_places');
    expect(mockUpsert).toHaveBeenCalled();
  });

  it('savePlaces falls back to direct insert when onConflict unique constraint is missing (code 42P10)', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const mockUpsert = vi.fn().mockResolvedValue({
      error: {
        code: '42P10',
        message: 'there is no unique or exclusion constraint matching the ON CONFLICT specification',
      },
    });
    const mockInsert = vi.fn().mockResolvedValue({ error: null });
    mockSupabase.from.mockReturnValue({ upsert: mockUpsert, insert: mockInsert });

    const result = await savePlaces(
      [
        {
          place_id: 'place_anping',
          name: '安平古堡',
          lat: 23.001,
          lng: 120.16,
          formatted_address: '台南市安平區國勝路82號',
          rating: 4.5,
        },
      ],
      '台南美食貼文'
    );

    expect(result.success).toBe(true);
    expect(mockUpsert).toHaveBeenCalled();
    expect(mockInsert).toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it('savePlaces throws descriptive error when user is not logged in', async () => {
    mockSupabase.auth.getUser.mockResolvedValueOnce({ data: { user: null } });

    await expect(
      savePlaces(
        [
          {
            place_id: 'p1',
            name: '安平古堡',
            lat: 23.0,
            lng: 120.1,
            formatted_address: '台南市',
          },
        ],
        '貼文'
      )
    ).rejects.toThrow('請先登入後再儲存景點');
  });

  it('getSavedPlaces retrieves places for the current authenticated user', async () => {
    const mockOrder = vi.fn().mockResolvedValue({
      data: [{ id: 'p1', place_name: '安平古堡', user_id: 'user_test_123' }],
      error: null,
    });
    const mockEq = vi.fn().mockReturnValue({ order: mockOrder });
    const mockSelect = vi.fn().mockReturnValue({ eq: mockEq });
    mockSupabase.from.mockReturnValue({ select: mockSelect });

    const places = await getSavedPlaces();
    expect(places.length).toBe(1);
    expect(places[0].place_name).toBe('安平古堡');
  });

  it('deleteSavedPlace removes a place by ID and user_id', async () => {
    const mockEqUser = vi.fn().mockResolvedValue({ error: null });
    const mockEqId = vi.fn().mockReturnValue({ eq: mockEqUser });
    const mockDelete = vi.fn().mockReturnValue({ eq: mockEqId });
    mockSupabase.from.mockReturnValue({ delete: mockDelete });

    const result = await deleteSavedPlace('p1');
    expect(result.success).toBe(true);
  });

  it('createItinerary inserts a new itinerary into itineraries table', async () => {
    const mockSingle = vi.fn().mockResolvedValue({
      data: { id: 'it_1', title: '台南三日遊' },
      error: null,
    });
    const mockSelect = vi.fn().mockReturnValue({ single: mockSingle });
    const mockInsert = vi.fn().mockReturnValue({ select: mockSelect });
    mockSupabase.from.mockReturnValue({ insert: mockInsert });

    const result = await createItinerary('台南三日遊', '2026-09-01', '2026-09-03');
    expect(result.success).toBe(true);
    expect(result.data.title).toBe('台南三日遊');
  });

  it('getItineraries fetches itineraries with nested itinerary_items and places', async () => {
    const mockOrder = vi.fn().mockResolvedValue({
      data: [
        {
          id: 'it_1',
          user_id: 'user_test_123',
          title: '台南三日遊',
          start_date: '2026-09-01',
          end_date: '2026-09-03',
          created_at: new Date().toISOString(),
          itinerary_items: [],
        },
      ],
      error: null,
    });
    const mockEq = vi.fn().mockReturnValue({ order: mockOrder });
    const mockSelect = vi.fn().mockReturnValue({ eq: mockEq });
    mockSupabase.from.mockReturnValue({ select: mockSelect });

    const itineraries = await getItineraries();
    expect(itineraries.length).toBe(1);
    expect(itineraries[0].title).toBe('台南三日遊');
  });

  it('addPlaceToItinerary inserts an item into itinerary_items with auto order_index', async () => {
    const mockInsert = vi.fn().mockResolvedValue({ error: null });
    const mockLimit = vi.fn().mockResolvedValue({ data: [] });
    const mockOrder = vi.fn().mockReturnValue({ limit: mockLimit });
    const mockEqDay = vi.fn().mockReturnValue({ order: mockOrder });
    const mockEqIt = vi.fn().mockReturnValue({ eq: mockEqDay });
    const mockSelect = vi.fn().mockReturnValue({ eq: mockEqIt });

    mockSupabase.from.mockImplementation((table: string) => {
      if (table === 'itinerary_items') {
        return { select: mockSelect, insert: mockInsert };
      }
      return {};
    });

    const result = await addPlaceToItinerary('it_1', 'p1', 1);
    expect(result.success).toBe(true);
    expect(mockInsert).toHaveBeenCalled();
  });

  it('removePlaceFromItinerary deletes an item from itinerary_items', async () => {
    const mockEq = vi.fn().mockResolvedValue({ error: null });
    const mockDelete = vi.fn().mockReturnValue({ eq: mockEq });
    mockSupabase.from.mockReturnValue({ delete: mockDelete });

    const result = await removePlaceFromItinerary('item_1');
    expect(result.success).toBe(true);
  });

  it('deleteItinerary deletes an itinerary by ID', async () => {
    const mockEqUser = vi.fn().mockResolvedValue({ error: null });
    const mockEqId = vi.fn().mockReturnValue({ eq: mockEqUser });
    const mockDelete = vi.fn().mockReturnValue({ eq: mockEqId });
    mockSupabase.from.mockReturnValue({ delete: mockDelete });

    const result = await deleteItinerary('it_1');
    expect(result.success).toBe(true);
  });

  it('getShortcutTokenStatusAction returns active token status for logged-in user (Issue #3)', async () => {
    const mockMaybeSingle = vi.fn().mockResolvedValue({
      data: {
        token_prefix: 'albo_sc_abcdef...',
        created_at: '2026-12-07T10:00:00.000Z',
        last_used_at: null,
      },
      error: null,
    });
    const mockLimit = vi.fn().mockReturnValue({ maybeSingle: mockMaybeSingle });
    const mockOrder = vi.fn().mockReturnValue({ limit: mockLimit });
    const mockIs = vi.fn().mockReturnValue({ order: mockOrder });
    const mockEq = vi.fn().mockReturnValue({ is: mockIs });
    const mockSelect = vi.fn().mockReturnValue({ eq: mockEq });
    mockSupabase.from.mockReturnValue({ select: mockSelect });

    const status = await getShortcutTokenStatusAction();
    expect(status.hasToken).toBe(true);
    expect(status.tokenPrefix).toBe('albo_sc_abcdef...');
  });

  it('analyzeSocialMediaPostAction returns structured error on oversized text and rate limit (Production-safe)', async () => {
    const oversized = await analyzeSocialMediaPostAction('x'.repeat(MAX_INGEST_TEXT_LENGTH + 1));
    expect(oversized.ok).toBe(false);
    if (!oversized.ok) expect(oversized.error).toContain('超過上限');
    expect(extractPlacesFromContent).not.toHaveBeenCalled();

    mockSavedPlacesCacheResult(null);
    for (let i = 0; i < INGEST_SHORT_MAX_REQUESTS; i++) {
      const res = await analyzeSocialMediaPostAction(`測試貼文 ${i}`);
      expect(res.ok).toBe(true);
    }

    const limited = await analyzeSocialMediaPostAction('超過頻率限制');
    expect(limited.ok).toBe(false);
    if (!limited.ok) expect(limited.error).toContain('操作過於頻繁');
  });

  it('savePlaces deduplicates duplicate google_place_id within the same batch before upsert', async () => {
    const mockUpsert = vi.fn().mockResolvedValue({ error: null });
    mockSupabase.from.mockReturnValue({ upsert: mockUpsert });

    const result = await savePlaces(
      [
        {
          place_id: 'dup_place_1',
          name: '安平古堡',
          lat: 23.001,
          lng: 120.16,
          formatted_address: '台南市安平區國勝路82號',
        },
        {
          place_id: 'dup_place_1',
          name: '安平古堡',
          lat: 23.001,
          lng: 120.16,
          formatted_address: '台南市安平區國勝路82號',
        },
      ],
      '重複景點貼文'
    );

    expect(result.success).toBe(true);
    expect(result.count).toBe(1);
    expect(mockUpsert).toHaveBeenCalledWith(
      expect.arrayContaining([expect.objectContaining({ google_place_id: 'dup_place_1' })]),
      { onConflict: 'user_id,google_place_id' }
    );
    const passedRows = mockUpsert.mock.calls[0][0] as unknown[];
    expect(passedRows.length).toBe(1);
  });

  it('rotateShortcutTokenAction revokes old tokens and returns structured new raw token (Issue #3)', async () => {
    const mockIs = vi.fn().mockResolvedValue({ error: null });
    const mockEq = vi.fn().mockReturnValue({ is: mockIs });
    const mockUpdate = vi.fn().mockReturnValue({ eq: mockEq });
    const mockInsert = vi.fn().mockResolvedValue({ error: null });
    mockSupabase.from.mockReturnValue({ update: mockUpdate, insert: mockInsert });

    const rotated = await rotateShortcutTokenAction();
    expect(rotated.ok).toBe(true);
    if (rotated.ok) {
      expect(rotated.data.rawToken).toMatch(/^albo_sc_[a-f0-9]{48}$/);
    }
    expect(mockUpdate).toHaveBeenCalled();
    expect(mockInsert).toHaveBeenCalled();
  });

  it('signOutAction calls supabase.auth.signOut', async () => {
    mockSupabase.auth.signOut.mockResolvedValueOnce({ error: null });
    const result = await signOutAction();
    expect(result.success).toBe(true);
    expect(mockSupabase.auth.signOut).toHaveBeenCalled();
  });
});
