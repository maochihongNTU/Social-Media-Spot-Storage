import crypto from 'crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createAdminClient, hasAdminClientConfig } from '@/utils/supabase/admin';

export const SHORTCUT_TOKEN_PREFIX = 'albo_sc_';

export class ShortcutAuthConfigError extends Error {
  constructor(message = '伺服器尚未設定 SUPABASE_SERVICE_ROLE_KEY，暫時無法驗證捷徑金鑰') {
    super(message);
    this.name = 'ShortcutAuthConfigError';
  }
}

export interface ShortcutTokenStatus {
  hasToken: boolean;
  tokenPrefix: string | null;
  createdAt: string | null;
  lastUsedAt: string | null;
}

export interface RotatedShortcutToken {
  rawToken: string;
  tokenPrefix: string;
  createdAt: string;
}

export function generateRawShortcutToken(): string {
  return `${SHORTCUT_TOKEN_PREFIX}${crypto.randomBytes(24).toString('hex')}`;
}

export function hashShortcutToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function getTokenPrefix(rawToken: string): string {
  return `${rawToken.slice(0, 14)}...`;
}

export function extractBearerToken(authHeader: string | null): string | null {
  if (!authHeader) return null;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;
  const token = match[1].trim();
  return token.length > 0 ? token : null;
}

export async function resolveUserFromBearerToken(
  rawToken: string
): Promise<{ userId: string } | null> {
  if (!rawToken.startsWith(SHORTCUT_TOKEN_PREFIX) || rawToken.length < 24) {
    return null;
  }

  if (!hasAdminClientConfig()) {
    throw new ShortcutAuthConfigError();
  }

  const admin = createAdminClient();
  const tokenHash = hashShortcutToken(rawToken);

  const { data, error } = await admin
    .from('shortcut_tokens')
    .select('id, user_id')
    .eq('token_hash', tokenHash)
    .is('revoked_at', null)
    .maybeSingle();

  if (error || !data?.user_id) {
    return null;
  }

  // Best-effort last_used_at audit update
  try {
    await admin
      .from('shortcut_tokens')
      .update({ last_used_at: new Date().toISOString() })
      .eq('id', data.id);
  } catch (updateErr) {
    console.warn('Could not update shortcut token last_used_at:', updateErr);
  }

  return { userId: data.user_id as string };
}

export async function getUserShortcutTokenStatus(
  supabase: SupabaseClient,
  userId: string
): Promise<ShortcutTokenStatus> {
  const { data, error } = await supabase
    .from('shortcut_tokens')
    .select('token_prefix, created_at, last_used_at')
    .eq('user_id', userId)
    .is('revoked_at', null)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) {
    return {
      hasToken: false,
      tokenPrefix: null,
      createdAt: null,
      lastUsedAt: null,
    };
  }

  return {
    hasToken: true,
    tokenPrefix: (data.token_prefix as string) || null,
    createdAt: (data.created_at as string) || null,
    lastUsedAt: (data.last_used_at as string) || null,
  };
}

export async function rotateUserShortcutToken(
  supabase: SupabaseClient,
  userId: string
): Promise<RotatedShortcutToken> {
  const now = new Date().toISOString();

  // Revoke any existing active tokens for this user
  const { error: revokeError } = await supabase
    .from('shortcut_tokens')
    .update({ revoked_at: now })
    .eq('user_id', userId)
    .is('revoked_at', null);

  if (revokeError) {
    console.error('Failed to revoke previous shortcut tokens:', revokeError);
    throw new Error('無法重置舊的捷徑金鑰，請確認資料庫遷移已完成');
  }

  const rawToken = generateRawShortcutToken();
  const tokenHash = hashShortcutToken(rawToken);
  const tokenPrefix = getTokenPrefix(rawToken);

  const { error: insertError } = await supabase.from('shortcut_tokens').insert({
    user_id: userId,
    token_hash: tokenHash,
    token_prefix: tokenPrefix,
  });

  if (insertError) {
    console.error('Failed to store new shortcut token:', insertError);
    throw new Error('產生個人捷徑金鑰失敗，請稍後再試');
  }

  return {
    rawToken,
    tokenPrefix,
    createdAt: now,
  };
}
