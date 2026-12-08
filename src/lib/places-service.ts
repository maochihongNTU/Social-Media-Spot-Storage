import type { SupabaseClient } from '@supabase/supabase-js';
import { extractPlacesFromContent } from './gemini';
import { validatePlaceWithGoogle, type GooglePlaceData } from './google-places';

export async function extractAndResolvePlaces(
  supabase: SupabaseClient,
  userId: string,
  text?: string,
  imageBase64?: string,
  mimeType: string = 'image/jpeg'
): Promise<GooglePlaceData[]> {
  // 1. Extract structured places using Gemini (Multimodal text + image)
  const extractedPlaces = await extractPlacesFromContent(text, imageBase64, mimeType);

  if (extractedPlaces.length === 0) {
    return [];
  }

  // 2. Check tenant-scoped local database cache to save Google Maps API calls
  const validationPromises = extractedPlaces.map(async (item) => {
    try {
      const { data: cached, error: cacheError } = await supabase
        .from('saved_places')
        .select('place_name, formatted_address, lat, lng, google_place_id, rating, opening_hours')
        .eq('user_id', userId)
        .eq('place_name', item.name)
        .limit(1)
        .maybeSingle();

      if (
        !cacheError &&
        cached &&
        typeof cached.lat === 'number' &&
        typeof cached.lng === 'number' &&
        Boolean(cached.google_place_id)
      ) {
        return {
          place_id: cached.google_place_id as string,
          name: cached.place_name as string,
          lat: cached.lat,
          lng: cached.lng,
          formatted_address: cached.formatted_address as string,
          rating: (cached.rating as number | null) ?? undefined,
          opening_hours: (cached.opening_hours as Record<string, unknown> | null) ?? null,
          category: item.category,
          recommended_items: item.recommended_items,
        } as GooglePlaceData;
      }
    } catch (cacheErr) {
      console.warn('Cache lookup skipped:', cacheErr);
    }

    // Cache miss -> query Google Maps Places API
    return await validatePlaceWithGoogle(
      item.query || item.name,
      item.name,
      item.category,
      item.recommended_items
    );
  });

  const validationResults = await Promise.all(validationPromises);
  return validationResults.filter((place): place is GooglePlaceData => place !== null);
}

export async function savePlacesForUser(
  supabase: SupabaseClient,
  userId: string,
  places: GooglePlaceData[],
  sourceText: string
): Promise<{ success: true; count: number }> {
  if (!places || places.length === 0) {
    return { success: true, count: 0 };
  }

  const trimmedSourceText = (sourceText || '').slice(0, 20_000);
  const rawRows = places.slice(0, 100).map((place) => ({
    user_id: userId,
    source_text: trimmedSourceText,
    place_name: (place.name || '未知名稱').trim(),
    formatted_address: place.formatted_address || '未提供完整地址',
    lat: typeof place.lat === 'number' ? place.lat : 25.0339,
    lng: typeof place.lng === 'number' ? place.lng : 121.5644,
    google_place_id:
      place.place_id || `spot_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    rating: typeof place.rating === 'number' ? place.rating : null,
    opening_hours: (place.opening_hours as Record<string, unknown>) || null,
  }));

  // Deduplicate by google_place_id within the same batch to avoid PostgreSQL error 21000
  const dedupedMap = new Map<string, (typeof rawRows)[number]>();
  for (const row of rawRows) {
    dedupedMap.set(row.google_place_id, row);
  }
  const upsertData = Array.from(dedupedMap.values());

  const { error: upsertError } = await supabase
    .from('saved_places')
    .upsert(upsertData, { onConflict: 'user_id,google_place_id' });

  if (upsertError) {
    console.warn('Upsert onConflict error, falling back to direct insert:', upsertError);
    const { error: insertError } = await supabase.from('saved_places').insert(upsertData);

    if (insertError) {
      console.error('Failed to insert places into Supabase:', insertError);
      throw new Error(`儲存地點失敗: ${insertError.message || '資料庫寫入錯誤'}`);
    }
  }

  return { success: true, count: upsertData.length };
}
