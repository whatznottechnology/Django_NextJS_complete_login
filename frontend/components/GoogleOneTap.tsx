'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import { loadGoogleIdentityScript, initOneTap } from '@/lib/googleOneTap';
import { getGoogleClientId, isGoogleOAuthActive } from '@/lib/config';

export default function GoogleOneTap() {
  const { user, loginWithGoogle } = useAuth();
  const router = useRouter();
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    // Don't show One-Tap if user already authenticated or already initialized
    if (user || initialized) {
      console.log('[GoogleOneTap] Skipping initialization:', { user: !!user, initialized });
      return;
    }

    // Add a small delay to avoid conflicts with GoogleOAuthProvider
    const timer = setTimeout(() => {
      const googleClientId = getGoogleClientId();
      
      console.log('[GoogleOneTap] Starting initialization with Client ID:', googleClientId);
      console.log('[GoogleOneTap] Google OAuth Active:', isGoogleOAuthActive());
      
      // Don't initialize if Google OAuth is not active or Client ID is not configured
      if (!isGoogleOAuthActive() || !googleClientId) {
        console.warn('[GoogleOneTap] Disabled: OAuth not configured or inactive');
        return;
      }

      loadGoogleIdentityScript();

      // Wait a bit more for GoogleOAuthProvider to initialize
      setTimeout(() => {
        // Initialize One-Tap with callback that uses AuthContext
        initOneTap({
          client_id: googleClientId,
          auto_select: false,
          cancel_on_tap_outside: true,
          context: 'signin',
          onSuccess: async (credential: string) => {
            try {
              // Use AuthContext helper to complete login and save tokens
              await loginWithGoogle(credential);
              router.replace('/');
            } catch (err: any) {
              console.error('One-Tap login error:', err);
            }
          },
          onError: (err: any) => {
            console.warn('One-Tap init error:', err);
          },
        });
      }, 500);

      setInitialized(true);
    }, 1000);

    return () => clearTimeout(timer);
  }, [user, loginWithGoogle, router, initialized]);

  // This component doesn't render anything visible
  return null;
}
