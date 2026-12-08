'use server';

import { type GooglePlaceData } from '../lib/google-places';
import { extractAndResolvePlaces, savePlacesForUser } from '../lib/places-service';
import { checkIngestRateLimit, validateIngestPayload } from '../lib/rate-limit';
import {
  getUserShortcutTokenStatus,
  rotateUserShortcutToken,
  type RotatedShortcutToken,
  type ShortcutTokenStatus,
} from '../lib/shortcut-token';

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

export type AnalyzePostActionResult =
  | { ok: true; places: GooglePlaceData[] }
  | { ok: false; error: string };

export type RotateShortcutTokenResult =
  | { ok: true; data: RotatedShortcutToken }
  | { ok: false; error: string };

export async function analyzeSocialMediaPostAction(
  text?: string,
  imageBase64?: string,
  mimeType: string = 'image/jpeg'
): Promise<AnalyzePostActionResult> {
  const { createClient } = await import('@/utils/supabase/server');
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, error: '請先登入後再解析景點' };
  }

  const validation = validateIngestPayload(text, imageBase64, mimeType);
  if (!validation.ok) {
    return { ok: false, error: validation.error };
  }

  const rateLimit = await checkIngestRateLimit(user.id);
  if (!rateLimit.allowed) {
    return {
      ok: false,
      error: `操作過於頻繁，請於 ${rateLimit.retryAfterSeconds} 秒後再試`,
    };
  }

  try {
    const places = await extractAndResolvePlaces(supabase, user.id, text, imageBase64, mimeType);
    return { ok: true, places };
  } catch (error) {
    console.error('Failed to process social media post in Server Action:', error);
    return { ok: false, error: '解析過程中發生錯誤，請稍後再試。' };
  }
}

export async function processSocialMediaPost(
  text?: string,
  imageBase64?: string,
  mimeType: string = 'image/jpeg'
): Promise<GooglePlaceData[]> {
  const result = await analyzeSocialMediaPostAction(text, imageBase64, mimeType);
  if (!result.ok) {
    throw new Error(result.error);
  }
  return result.places;
}

export async function savePlaces(places: GooglePlaceData[], sourceText: string) {
  const { createClient } = await import('@/utils/supabase/server');
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('請先登入後再儲存景點');

  return await savePlacesForUser(supabase, user.id, places, sourceText);
}

export async function getSavedPlaces(): Promise<SavedPlaceRecord[]> {
  const { createClient } = await import('@/utils/supabase/server');
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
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

  const {
    data: { user },
  } = await supabase.auth.getUser();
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

  const {
    data: { user },
  } = await supabase.auth.getUser();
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

  const {
    data: { user },
  } = await supabase.auth.getUser();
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

  const {
    data: { user },
  } = await supabase.auth.getUser();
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

export async function addPlaceToItinerary(
  itineraryId: string,
  savedPlaceId: string,
  dayNumber: number
) {
  const { createClient } = await import('@/utils/supabase/server');
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Unauthorized');

  const { data: existingItems } = await supabase
    .from('itinerary_items')
    .select('order_index')
    .eq('itinerary_id', itineraryId)
    .eq('day_number', dayNumber)
    .order('order_index', { ascending: false })
    .limit(1);

  const nextIndex =
    existingItems && existingItems.length > 0 ? existingItems[0].order_index + 1 : 1;

  const { error } = await supabase.from('itinerary_items').insert({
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

  const {
    data: { user },
  } = await supabase.auth.getUser();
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

export async function getShortcutTokenStatusAction(): Promise<ShortcutTokenStatus> {
  const { createClient } = await import('@/utils/supabase/server');
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    throw new Error('請先登入後再查詢捷徑金鑰狀態');
  }

  return await getUserShortcutTokenStatus(supabase, user.id);
}

export async function rotateShortcutTokenAction(): Promise<RotateShortcutTokenResult> {
  const { createClient } = await import('@/utils/supabase/server');
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, error: '請先登入後再產生個人捷徑金鑰' };
  }

  try {
    const data = await rotateUserShortcutToken(supabase, user.id);
    return { ok: true, data };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : '無法產生個人捷徑金鑰，請稍後再試';
    return { ok: false, error: message };
  }
}

export async function signOutAction() {
  const { createClient } = await import('@/utils/supabase/server');
  const supabase = await createClient();
  await supabase.auth.signOut();
  return { success: true };
}
