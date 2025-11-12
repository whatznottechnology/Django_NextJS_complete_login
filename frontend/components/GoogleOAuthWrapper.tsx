'use client';

import { GoogleOAuthProvider } from '@react-oauth/google';
import { ReactNode, useEffect, useState } from 'react';
import { fetchOAuthConfig, getGoogleClientId } from '@/lib/config';

export function GoogleOAuthWrapper({ children }: { children: ReactNode }) {
  const [clientId, setClientId] = useState<string>('');

  useEffect(() => {
    const loadConfig = async () => {
      await fetchOAuthConfig();
      const googleId = getGoogleClientId();
      setClientId(googleId);
    };
    loadConfig();
  }, []);

  // Render with empty clientId initially, it will update when config loads
  // This prevents the "must be used within GoogleOAuthProvider" error
  return (
    <GoogleOAuthProvider clientId={clientId || 'loading'}>
      {children}
    </GoogleOAuthProvider>
  );
}
