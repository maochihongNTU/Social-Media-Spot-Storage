import { expect, it, describe, vi, beforeEach } from 'vitest';
import {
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
  demoLoginAction,
} from './actions';

// Mock dependencies
const mockSupabase = {
  auth: {
    getUser: vi.fn(),
    signOut: vi.fn(),
    signInWithPassword: vi.fn(),
    signUp: vi.fn(),
  },
  from: vi.fn(),
};

vi.mock('@/utils/supabase/server', () => ({
  createClient: vi.fn().mockImplementation(() => Promise.resolve(mockSupabase)),
}));

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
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

describe('Server Actions Specification & Execution (Backend Seams)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'user_test_123', email: 'test@example.com' } },
    });
  });

  it('processSocialMediaPost extracts and normalizes places via Gemini and Google Places', async () => {
    const places = await processSocialMediaPost('推薦去安平古堡');
    expect(places.length).toBe(1);
    expect(places[0].name).toBe('安平古堡');
    expect(places[0].place_id).toBe('place_anping');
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
    const mockUpsert = vi.fn().mockResolvedValue({
      error: { code: '42P10', message: 'there is no unique or exclusion constraint matching the ON CONFLICT specification' },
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

  it('signOutAction calls supabase.auth.signOut', async () => {
    mockSupabase.auth.signOut.mockResolvedValueOnce({ error: null });
    const result = await signOutAction();
    expect(result.success).toBe(true);
    expect(mockSupabase.auth.signOut).toHaveBeenCalled();
  });

  it('demoLoginAction signs in or signs up traveler@albo.app demo user', async () => {
    mockSupabase.auth.signInWithPassword.mockResolvedValueOnce({
      data: { user: { id: 'demo_user' } },
      error: null,
    });

    const result = await demoLoginAction();
    expect(result.success).toBe(true);
  });
});
