'use client';

import React, { useState } from 'react';
import { createClient } from '@/utils/supabase/client';
import { useRouter } from 'next/navigation';

interface UserNavProps {
  email?: string | null;
}

export default function UserNav({ email }: UserNavProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleSignOut = async () => {
    setLoading(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.refresh();
    } catch (err) {
      console.error('Failed to sign out:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center gap-3 bg-white/80 backdrop-blur-md px-4 py-2 rounded-full border border-gray-200/80 shadow-sm text-sm text-gray-700">
      <div className="flex items-center gap-2">
        <span className="relative flex h-2.5 w-2.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
        </span>
        <span className="font-medium text-gray-700 max-w-[200px] truncate">{email || '已登入用戶'}</span>
      </div>
      <span className="text-gray-300">|</span>
      <button
        onClick={handleSignOut}
        disabled={loading}
        className="text-xs font-semibold text-gray-500 hover:text-red-600 transition-colors disabled:opacity-50"
      >
        {loading ? '登出中...' : '登出'}
      </button>
    </div>
  );
}
