import { describe, it, expect } from 'vitest';
import { validatePlaceWithGoogle } from './google-places';

describe('Google Places API Validation', () => {
  it('should return normalized place data for a valid place name', async () => {
    // Mock the Google Places API call
    const result = await validatePlaceWithGoogle('安平古堡');
    
    expect(result).not.toBeNull();
    expect(result?.place_id).toBeDefined();
    expect(result?.lat).toBeTypeOf('number');
    expect(result?.lng).toBeTypeOf('number');
    expect(result?.formatted_address).toBeDefined();
  });

  it('should return null if the place cannot be found', async () => {
    const result = await validatePlaceWithGoogle('一個不存在的神奇地點');
    expect(result).toBeNull();
  });
});
