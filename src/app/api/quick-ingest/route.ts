import { NextRequest, NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createClient } from '@/utils/supabase/server';
import { createAdminClient } from '@/utils/supabase/admin';
import { extractAndResolvePlaces, savePlacesForUser } from '@/lib/places-service';
import {
  checkIngestRateLimit,
  checkRateLimit,
  validateIngestPayload,
} from '@/lib/rate-limit';
import {
  extractBearerToken,
  resolveUserFromBearerToken,
  ShortcutAuthConfigError,
} from '@/lib/shortcut-token';

function getClientIpKey(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const firstIp = forwarded.split(',')[0]?.trim();
    if (firstIp) return firstIp;
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  return realIp || 'unknown';
}

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization');
    let userId: string | null = null;
    let dbClient: SupabaseClient | null = null;

    if (authHeader) {
      // Bearer token path (iPhone Shortcuts / external API callers): never fall back to anonymous
      const rawToken = extractBearerToken(authHeader);
      if (!rawToken) {
        return NextResponse.json(
          {
            success: false,
            error: 'Authorization 標頭格式錯誤，應為 Bearer <個人捷徑金鑰>',
            message: '⚠️ 捷徑金鑰格式錯誤，請重新複製個人金鑰。',
          },
          { status: 401 }
        );
      }

      try {
        const resolved = await resolveUserFromBearerToken(rawToken);
        if (!resolved) {
          const ipLimit = await checkRateLimit(`ingest:authfail:${getClientIpKey(request)}`, 20, 60);
          if (!ipLimit.allowed) {
            return NextResponse.json(
              {
                success: false,
                error: '驗證失敗次數過多，請稍後再試',
                message: `⚠️ 驗證失敗次數過多，請於 ${ipLimit.retryAfterSeconds} 秒後再試。`,
              },
              {
                status: 429,
                headers: { 'Retry-After': String(ipLimit.retryAfterSeconds) },
              }
            );
          }
          return NextResponse.json(
            {
              success: false,
              error: '捷徑金鑰無效或已撤銷，請登入 ALBO Spots 重新產生金鑰',
              message: '⚠️ 捷徑金鑰無效或已失效，請回網站重新產生金鑰。',
            },
            { status: 401 }
          );
        }
        userId = resolved.userId;
        dbClient = createAdminClient();
      } catch (authErr) {
        if (authErr instanceof ShortcutAuthConfigError) {
          return NextResponse.json(
            {
              success: false,
              error: authErr.message,
              message: '⚠️ 伺服器尚未完成捷徑金鑰環境設定，請聯繫管理員。',
            },
            { status: 503 }
          );
        }
        throw authErr;
      }
    } else {
      // Cookie session path (logged-in browser requests)
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        return NextResponse.json(
          {
            success: false,
            error: '未經授權：請先登入帳號，或於 Authorization 標頭提供個人捷徑金鑰',
            message: '⚠️ 尚未驗證身分，請先設定個人捷徑金鑰再試。',
          },
          { status: 401 }
        );
      }

      userId = user.id;
      dbClient = supabase;
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        {
          success: false,
          error: '請求內文必須為合法 JSON 格式',
          message: '⚠️ 傳送的資料格式不正確，請檢查捷徑設定。',
        },
        { status: 400 }
      );
    }

    const text = typeof body.text === 'string' ? body.text : undefined;
    const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64 : undefined;
    const mimeType = typeof body.mimeType === 'string' ? body.mimeType : 'image/jpeg';
    const autoSave = body.autoSave === true || body.autoSave === 'true';

    const validation = validateIngestPayload(text, imageBase64, mimeType);
    if (!validation.ok) {
      return NextResponse.json(
        {
          success: false,
          error: validation.error,
          message: `⚠️ ${validation.error}`,
        },
        { status: validation.status }
      );
    }

    const rateLimit = await checkIngestRateLimit(userId);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: `請求過於頻繁，請於 ${rateLimit.retryAfterSeconds} 秒後再試`,
          message: `⏳ 分析次數達上限，請於 ${rateLimit.retryAfterSeconds} 秒後再試。`,
        },
        {
          status: 429,
          headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) },
        }
      );
    }

    const places = await extractAndResolvePlaces(dbClient, userId, text, imageBase64, mimeType);

    let saved = false;
    let savedCount = 0;
    if (autoSave && places.length > 0) {
      const saveRes = await savePlacesForUser(
        dbClient,
        userId,
        places,
        text || 'iOS 捷徑一鍵匯入'
      );
      saved = saveRes.success;
      savedCount = saveRes.count;
    }

    let message: string;
    if (places.length === 0) {
      message = '找不到可辨識的真實景點，未儲存任何資料。';
    } else if (saved) {
      message = `🎉 已成功為您分析並儲存 ${savedCount} 個景點至收藏庫！`;
    } else {
      message = `✨ 已分析 ${places.length} 個景點（未開啟自動存檔，僅預覽結果）。`;
    }

    return NextResponse.json({
      success: true,
      placesCount: places.length,
      savedCount,
      places,
      autoSaved: saved,
      authenticated: true,
      message,
    });
  } catch (error) {
    console.error('Quick Ingest API Error:', error);
    return NextResponse.json(
      {
        success: false,
        error: '解析失敗，請確認內容或稍後再試',
        message: '⚠️ 景點解析或存檔失敗，請稍後再試。',
      },
      { status: 500 }
    );
  }
}
