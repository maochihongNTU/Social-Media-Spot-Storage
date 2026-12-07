import { createClient } from '@/utils/supabase/server';
import { NextResponse } from 'next/server';
import { getRequestOrigin } from '@/utils/url';

export async function GET(request: Request) {
  const origin = getRequestOrigin(request);
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');
  
  // URL to redirect to after sign in process completes
  const next = requestUrl.searchParams.get('next') ?? '/';
  const cleanNext = next.startsWith('/') ? next : `/${next}`;

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${cleanNext}`);
    }
  }

  // return the user to an error page with some instructions
  return NextResponse.redirect(`${origin}/?error=auth`);
}
