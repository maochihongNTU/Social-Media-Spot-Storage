import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { getRequestOrigin } from '@/utils/url';

export async function GET(request: NextRequest) {
  const origin = getRequestOrigin(request);
  const supabase = await createClient();
  
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${origin}/auth/callback`,
    },
  });

  if (error || !data.url) {
    console.error('Failed to generate OAuth URL:', error);
    return NextResponse.redirect(`${origin}/?error=oauth_init_failed`);
  }

  return NextResponse.redirect(data.url);
}
