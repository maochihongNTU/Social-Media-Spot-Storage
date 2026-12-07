'use server';

import { extractPlacesFromContent } from '../lib/gemini';
import { validatePlaceWithGoogle, GooglePlaceData } from '../lib/google-places';

export interface SavedPlaceRecord {
  id: string;
  user_id: string;
  source_url?: string | null;
  source_text?: string | null;
  place_name: string;
  formatted_address: string;
  lat: number;
  lng: number;
  google_place_id: string;
  rating?: number | null;
  opening_hours?: Record<string, unknown> | null;
  created_at: string;
}

export interface ItineraryRecord {
  id: string;
  user_id: string;
  title: string;
  start_date: string;
  end_date: string;
  created_at: string;
  items?: ItineraryItemRecord[];
}

export interface ItineraryItemRecord {
  id: string;
  itinerary_id: string;
  saved_place_id: string;
  day_number: number;
  order_index: number;
  place?: SavedPlaceRecord;
}

export async function processSocialMediaPost(
  text?: string,
  imageBase64?: string,
  mimeType: string = 'image/jpeg'
): Promise<GooglePlaceData[]> {
  try {
    // 1. Extract structured places using Gemini (Multimodal text + image)
    const extractedPlaces = await extractPlacesFromContent(text, imageBase64, mimeType);
    
    if (extractedPlaces.length === 0) {
      return [];
    }
    
    // 2. Check local database cache to save Google Maps API calls & money
    const { createClient } = await import('@/utils/supabase/server');
    const supabase = await createClient();

    const validationPromises = extractedPlaces.map(async (item) => {
      // Check cache in saved_places table first
      try {
        const { data: cached } = await supabase
          .from('saved_places')
          .select('place_name, formatted_address, lat, lng, google_place_id, rating, opening_hours')
          .eq('place_name', item.name)
          .limit(1)
          .maybeSingle();

        if (cached && cached.lat && cached.lng && cached.google_place_id) {
          return {
            place_id: cached.google_place_id,
            name: cached.place_name,
            lat: cached.lat,
            lng: cached.lng,
            formatted_address: cached.formatted_address,
            rating: cached.rating,
            opening_hours: cached.opening_hours,
            category: item.category,
            recommended_items: item.recommended_items,
          } as GooglePlaceData;
        }
      } catch (cacheErr) {
        console.warn('Cache lookup skipped:', cacheErr);
      }

      // If not cached, query Google Maps Places API with the enhanced query
      return await validatePlaceWithGoogle(
        item.query || item.name,
        item.name,
        item.category,
        item.recommended_items
      );
    });

    const validationResults = await Promise.all(validationPromises);
    
    // 3. Filter out nulls (places not found)
    const validPlaces = validationResults.filter((place): place is GooglePlaceData => place !== null);
    
    return validPlaces;
  } catch (error) {
    console.error('Failed to process social media post in Server Action:', error);
    throw new Error('Failed to parse locations');
  }
}

export async function savePlaces(places: GooglePlaceData[], sourceText: string) {
  const { createClient } = await import('@/utils/supabase/server');
  const supabase = await createClient();
  
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('請先登入後再儲存景點');

  if (!places || places.length === 0) {
    return { success: true, count: 0 };
  }

  const upsertData = places.map(place => ({
    user_id: user.id,
    source_text: sourceText || '',
    place_name: (place.name || '未知名稱').trim(),
    formatted_address: place.formatted_address || '未提供完整地址',
    lat: typeof place.lat === 'number' ? place.lat : 25.0339,
    lng: typeof place.lng === 'number' ? place.lng : 121.5644,
    google_place_id: place.place_id || `spot_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    rating: typeof place.rating === 'number' ? place.rating : null,
    opening_hours: (place.opening_hours as Record<string, unknown>) || null
  }));

  // 1. Try upsert first
  const { error: upsertError } = await supabase
    .from('saved_places')
    .upsert(upsertData, { onConflict: 'user_id,google_place_id' });
  
  if (upsertError) {
    console.warn('Upsert onConflict error, falling back to direct insert:', upsertError);
    // If unique constraint is missing in database (code 42P10), execute direct insert
    const { error: insertError } = await supabase
      .from('saved_places')
      .insert(upsertData);

    if (insertError) {
      console.error('Failed to insert places into Supabase:', insertError);
      throw new Error(`儲存地點失敗: ${insertError.message || '資料庫寫入錯誤'}`);
    }
  }
  
  return { success: true, count: places.length };
}

export async function getSavedPlaces(): Promise<SavedPlaceRecord[]> {
  const { createClient } = await import('@/utils/supabase/server');
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from('saved_places')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Failed to fetch saved places:', error);
    return [];
  }

  return (data as SavedPlaceRecord[]) || [];
}

export async function deleteSavedPlace(id: string) {
  const { createClient } = await import('@/utils/supabase/server');
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Unauthorized');

  const { error } = await supabase
    .from('saved_places')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) {
    console.error('Failed to delete place:', error);
    throw new Error('Failed to delete place');
  }

  return { success: true };
}

export async function getItineraries(): Promise<ItineraryRecord[]> {
  const { createClient } = await import('@/utils/supabase/server');
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data: itineraries, error } = await supabase
    .from('itineraries')
    .select(`
      *,
      itinerary_items (
        id,
        itinerary_id,
        saved_place_id,
        day_number,
        order_index,
        saved_places:saved_place_id (*)
      )
    `)
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Failed to fetch itineraries:', error);
    return [];
  }

  interface RawItineraryItem {
    id: string;
    itinerary_id: string;
    saved_place_id: string;
    day_number: number;
    order_index: number;
    saved_places: SavedPlaceRecord;
  }

  interface RawItinerary {
    id: string;
    user_id: string;
    title: string;
    start_date: string;
    end_date: string;
    created_at: string;
    itinerary_items?: RawItineraryItem[];
  }

  return ((itineraries as unknown as RawItinerary[]) || []).map((itinerary) => ({
    id: itinerary.id,
    user_id: itinerary.user_id,
    title: itinerary.title,
    start_date: itinerary.start_date,
    end_date: itinerary.end_date,
    created_at: itinerary.created_at,
    items: (itinerary.itinerary_items || []).map((item) => ({
      id: item.id,
      itinerary_id: item.itinerary_id,
      saved_place_id: item.saved_place_id,
      day_number: item.day_number,
      order_index: item.order_index,
      place: item.saved_places,
    })),
  }));
}

export async function createItinerary(title: string, startDate: string, endDate: string) {
  const { createClient } = await import('@/utils/supabase/server');
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Unauthorized');

  const { data, error } = await supabase
    .from('itineraries')
    .insert({
      user_id: user.id,
      title: title.trim() || '新旅程',
      start_date: startDate,
      end_date: endDate,
    })
    .select()
    .single();

  if (error) {
    console.error('Failed to create itinerary:', error);
    throw new Error('Failed to create itinerary');
  }

  return { success: true, data };
}

export async function deleteItinerary(id: string) {
  const { createClient } = await import('@/utils/supabase/server');
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Unauthorized');

  const { error } = await supabase
    .from('itineraries')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) {
    console.error('Failed to delete itinerary:', error);
    throw new Error('Failed to delete itinerary');
  }

  return { success: true };
}

export async function addPlaceToItinerary(itineraryId: string, savedPlaceId: string, dayNumber: number) {
  const { createClient } = await import('@/utils/supabase/server');
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Unauthorized');

  // Find max order_index for this day
  const { data: existingItems } = await supabase
    .from('itinerary_items')
    .select('order_index')
    .eq('itinerary_id', itineraryId)
    .eq('day_number', dayNumber)
    .order('order_index', { ascending: false })
    .limit(1);

  const nextIndex = existingItems && existingItems.length > 0 ? (existingItems[0].order_index + 1) : 1;

  const { error } = await supabase
    .from('itinerary_items')
    .insert({
      itinerary_id: itineraryId,
      saved_place_id: savedPlaceId,
      day_number: dayNumber,
      order_index: nextIndex,
    });

  if (error) {
    console.error('Failed to add place to itinerary:', error);
    throw new Error('Failed to add place to itinerary');
  }

  return { success: true };
}

export async function removePlaceFromItinerary(itineraryItemId: string) {
  const { createClient } = await import('@/utils/supabase/server');
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Unauthorized');

  const { error } = await supabase
    .from('itinerary_items')
    .delete()
    .eq('id', itineraryItemId);

  if (error) {
    console.error('Failed to remove place from itinerary:', error);
    throw new Error('Failed to remove place');
  }

  return { success: true };
}

export async function signOutAction() {
  const { createClient } = await import('@/utils/supabase/server');
  const supabase = await createClient();
  await supabase.auth.signOut();
  return { success: true };
}

export async function demoLoginAction() {
  const { createClient } = await import('@/utils/supabase/server');
  const { revalidatePath } = await import('next/cache');
  const supabase = await createClient();

  const demoEmail = 'traveler@albo.app';
  const demoPassword = 'AlboTestPassword999!';

  const signInRes = await supabase.auth.signInWithPassword({
    email: demoEmail,
    password: demoPassword,
  });

  if (signInRes.error) {
    await supabase.auth.signUp({
      email: demoEmail,
      password: demoPassword,
    });
  }

  revalidatePath('/', 'layout');
  return { success: true };
}
