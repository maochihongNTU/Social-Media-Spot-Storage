import { NextRequest, NextResponse } from 'next/server';
import { processSocialMediaPost, savePlaces } from '@/app/actions';
import { createClient } from '@/utils/supabase/server';

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const body = await request.json().catch(() => ({}));
    const text = typeof body.text === 'string' ? body.text : undefined;
    const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64 : undefined;
    const autoSave = body.autoSave === true;

    if (!text && !imageBase64) {
      return NextResponse.json(
        { error: '請提供貼文文字 (text) 或截圖 Base64 (imageBase64)' },
        { status: 400 }
      );
    }

    // Process places using Gemini + Google Maps + Local DB Cache
    const places = await processSocialMediaPost(text, imageBase64);

    // If user is authenticated and autoSave is requested, automatically save to collection
    let saved = false;
    if (user && autoSave && places.length > 0) {
      await savePlaces(places, text || 'iOS 捷徑一鍵匯入');
      saved = true;
    }

    return NextResponse.json({
      success: true,
      placesCount: places.length,
      places,
      autoSaved: saved,
      authenticated: Boolean(user),
    });
  } catch (error) {
    console.error('Quick Ingest API Error:', error);
    return NextResponse.json(
      { error: '解析失敗，請確認內容或稍後再試' },
      { status: 500 }
    );
  }
}
