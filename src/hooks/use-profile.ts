'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import type { Profile } from '@/types';

export function useProfile() {
  const { data: session, status } = useSession();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (status === 'loading') return;
    if (!session?.user?.id) {
      setLoading(false);
      return;
    }

    fetch('/api/profile')
      .then((r) => r.json())
      .then((data) => {
        setProfile(data.profile || null);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [session, status]);

  return { profile, loading };
}
