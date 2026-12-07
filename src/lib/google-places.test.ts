import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockTextSearch } = vi.hoisted(() => {
  process.env.GOOGLE_MAPS_API_KEY = 'test-maps-key';
  const mockTextSearch = vi.fn();
  return { mockTextSearch };
});

vi.mock('@googlemaps/google-maps-services-js', () => {
  return {
    Client: class {
      textSearch = mockTextSearch;
    },
    Language: {
      zh_TW: 'zh-TW',
    },
  };
});

import { validatePlaceWithGoogle } from './google-places';

describe('Google Places API Validation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.GOOGLE_MAPS_API_KEY = 'test-maps-key';
  });

  it('should return normalized place data for a valid place name', async () => {
    mockTextSearch.mockResolvedValueOnce({
      data: {
        results: [
          {
            place_id: 'ChIJz2x_s95x2jERbF202bX-o-M',
            name: '安平古堡',
            geometry: {
              location: { lat: 23.001552, lng: 120.160621 },
            },
            formatted_address: '708台灣台南市安平區國勝路82號',
            rating: 4.5,
          },
        ],
      },
    });

    const result = await validatePlaceWithGoogle('安平古堡');
    
    expect(result).not.toBeNull();
    expect(result?.place_id).toBe('ChIJz2x_s95x2jERbF202bX-o-M');
    expect(result?.name).toBe('安平古堡');
    expect(result?.lat).toBe(23.001552);
    expect(result?.lng).toBe(120.160621);
    expect(result?.formatted_address).toBe('708台灣台南市安平區國勝路82號');
    expect(result?.rating).toBe(4.5);
  });

  it('should return null if the place cannot be found', async () => {
    mockTextSearch.mockResolvedValueOnce({
      data: {
        results: [],
      },
    });

    const result = await validatePlaceWithGoogle('一個不存在的神奇地點');
    expect(result).toBeNull();
  });

  it('should return null on empty place name', async () => {
    const result = await validatePlaceWithGoogle('');
    expect(result).toBeNull();
  });
});
