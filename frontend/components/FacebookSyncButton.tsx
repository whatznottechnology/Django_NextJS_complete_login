'use client';

import FacebookLogin from '@greatsumini/react-facebook-login';

interface FacebookSyncButtonProps {
  onSuccess: (accessToken: string) => void;
  onError: () => void;
  disabled?: boolean;
}

export default function FacebookSyncButton({ onSuccess, onError, disabled }: FacebookSyncButtonProps) {
  const handleFacebookSuccess = (response: any) => {
    if (response.accessToken) {
      onSuccess(response.accessToken);
    } else {
      onError();
    }
  };

  if (disabled) {
    return (
      <button
        type="button"
        disabled
        className="inline-flex items-center gap-2 px-4 py-2 bg-gray-300 text-gray-500 rounded-md cursor-not-allowed font-medium"
      >
        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
        </svg>
        Loading...
      </button>
    );
  }

  return (
    <FacebookLogin
      appId={process.env.NEXT_PUBLIC_FACEBOOK_APP_ID || ''}
      onSuccess={handleFacebookSuccess}
      onFail={onError}
      fields="name,email,picture"
      scope="public_profile,email"
      style={{
        backgroundColor: '#1877f2',
        color: '#fff',
        fontSize: '14px',
        padding: '8px 16px',
        border: 'none',
        borderRadius: '6px',
        cursor: 'pointer',
        fontWeight: '500',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '8px',
      }}
    >
      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
        <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
      </svg>
      Continue with Facebook
    </FacebookLogin>
  );
}
