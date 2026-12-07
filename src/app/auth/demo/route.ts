import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { getRequestOrigin } from '@/utils/url';

export async function GET(request: NextRequest) {
  const origin = getRequestOrigin(request);
  const supabase = await createClient();

  const demoEmail = 'traveler@albo.app';
  const demoPassword = 'AlboTestPassword999!';

  // 1. Try to sign in with demo credentials
  const signInRes = await supabase.auth.signInWithPassword({
    email: demoEmail,
    password: demoPassword,
  });

  if (signInRes.error) {
    // 2. If user does not exist, sign up automatically
    const signUpRes = await supabase.auth.signUp({
      email: demoEmail,
      password: demoPassword,
    });

    if (signUpRes.error) {
      // 3. Fallback to anonymous sign-in if enabled
      try {
        await supabase.auth.signInAnonymously();
      } catch (anonErr) {
        console.error('Demo login fallback error:', anonErr);
      }
    }
  }

  return NextResponse.redirect(`${origin}/`);
}
