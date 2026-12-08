import { createAdminClient, hasAdminClientConfig } from '@/utils/supabase/admin';

export const MAX_INGEST_TEXT_LENGTH = 10_000;
export const MAX_INGEST_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
]);

export const INGEST_SHORT_WINDOW_SECONDS = 60;
export const INGEST_SHORT_MAX_REQUESTS = 10;
export const INGEST_DAILY_WINDOW_SECONDS = 86_400;
export const INGEST_DAILY_MAX_REQUESTS = 60;

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export type PayloadValidationResult =
  | { ok: true }
  | { ok: false; status: 400 | 413; error: string };

interface MemoryBucket {
  windowStartMs: number;
  count: number;
}

const MAX_MEMORY_BUCKETS = 2000;
const memoryBuckets = new Map<string, MemoryBucket>();

export function resetInMemoryRateLimits(): void {
  memoryBuckets.clear();
}

function estimateBase64Bytes(base64Input: string): number {
  const clean = base64Input.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '').trim();
  const padding = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((clean.length * 3) / 4) - padding);
}

export function validateIngestPayload(
  text?: string,
  imageBase64?: string,
  mimeType: string = 'image/jpeg'
): PayloadValidationResult {
  const hasText = Boolean(text && text.trim().length > 0);
  const hasImage = Boolean(imageBase64 && imageBase64.trim().length > 0);

  if (!hasText && !hasImage) {
    return {
      ok: false,
      status: 400,
      error: '請提供貼文文字 (text) 或截圖 Base64 (imageBase64)',
    };
  }

  if (text && text.length > MAX_INGEST_TEXT_LENGTH) {
    return {
      ok: false,
      status: 413,
      error: `貼文文字長度超過上限（最多 ${MAX_INGEST_TEXT_LENGTH} 字元）`,
    };
  }

  if (hasImage && imageBase64) {
    const normalizedMime = mimeType.toLowerCase().trim();
    if (!ALLOWED_IMAGE_MIME_TYPES.has(normalizedMime)) {
      return {
        ok: false,
        status: 400,
        error: '不支援的圖片格式，請使用 JPG、PNG、WebP 或 HEIC 截圖',
      };
    }

    const bytes = estimateBase64Bytes(imageBase64);
    if (bytes > MAX_INGEST_IMAGE_BYTES) {
      return {
        ok: false,
        status: 413,
        error: '截圖檔案過大，請壓縮至 5MB 以內再上傳',
      };
    }
  }

  return { ok: true };
}

function checkInMemoryRateLimit(
  bucketKey: string,
  maxRequests: number,
  windowSeconds: number
): RateLimitResult {
  const nowMs = Date.now();
  const windowMs = windowSeconds * 1000;

  if (memoryBuckets.size >= MAX_MEMORY_BUCKETS) {
    for (const [key, bucket] of memoryBuckets.entries()) {
      if (nowMs - bucket.windowStartMs >= windowMs) {
        memoryBuckets.delete(key);
      }
    }
    if (memoryBuckets.size >= MAX_MEMORY_BUCKETS) {
      const oldestKey = memoryBuckets.keys().next().value;
      if (oldestKey) memoryBuckets.delete(oldestKey);
    }
  }

  const existing = memoryBuckets.get(bucketKey);
  if (!existing || nowMs - existing.windowStartMs >= windowMs) {
    memoryBuckets.set(bucketKey, { windowStartMs: nowMs, count: 1 });
    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - 1),
      retryAfterSeconds: 0,
    };
  }

  existing.count += 1;
  if (existing.count <= maxRequests) {
    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - existing.count),
      retryAfterSeconds: 0,
    };
  }

  const retryAfterSeconds = Math.max(
    1,
    Math.ceil((existing.windowStartMs + windowMs - nowMs) / 1000)
  );
  return {
    allowed: false,
    remaining: 0,
    retryAfterSeconds,
  };
}

export async function checkRateLimit(
  bucketKey: string,
  maxRequests: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  if (hasAdminClientConfig()) {
    try {
      const admin = createAdminClient();
      const { data, error } = await admin.rpc('consume_rate_limit', {
        p_bucket_key: bucketKey,
        p_window_seconds: windowSeconds,
        p_max_requests: maxRequests,
      });

      if (error) {
        console.warn(
          'Persistent rate limit RPC returned error, falling back to memory limiter:',
          error
        );
      } else if (Array.isArray(data) && data.length > 0) {
        const row = data[0] as {
          allowed: boolean;
          remaining: number;
          retry_after_seconds: number;
        };
        return {
          allowed: Boolean(row.allowed),
          remaining: Number(row.remaining ?? 0),
          retryAfterSeconds: Number(row.retry_after_seconds ?? 0),
        };
      }
    } catch (rpcErr) {
      console.warn('Persistent rate limit RPC unavailable, falling back to memory limiter:', rpcErr);
    }
  }

  return checkInMemoryRateLimit(bucketKey, maxRequests, windowSeconds);
}

export async function checkIngestRateLimit(userId: string): Promise<RateLimitResult> {
  const shortLimit = await checkRateLimit(
    `ingest:min:${userId}`,
    INGEST_SHORT_MAX_REQUESTS,
    INGEST_SHORT_WINDOW_SECONDS
  );
  if (!shortLimit.allowed) {
    return shortLimit;
  }

  const dailyLimit = await checkRateLimit(
    `ingest:day:${userId}`,
    INGEST_DAILY_MAX_REQUESTS,
    INGEST_DAILY_WINDOW_SECONDS
  );
  if (!dailyLimit.allowed) {
    return dailyLimit;
  }

  return {
    allowed: true,
    remaining: Math.min(shortLimit.remaining, dailyLimit.remaining),
    retryAfterSeconds: 0,
  };
}
