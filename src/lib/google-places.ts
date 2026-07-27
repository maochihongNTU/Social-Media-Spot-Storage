export interface GooglePlaceData {
  place_id: string;
  lat: number;
  lng: number;
  formatted_address: string;
  rating?: number;
  opening_hours?: any;
}

export async function validatePlaceWithGoogle(placeName: string): Promise<GooglePlaceData | null> {
  // TODO: Implement Google Places Text Search
  return null;
}
