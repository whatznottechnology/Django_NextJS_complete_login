'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import SettingsSidebar from './components/SettingsSidebar';
import ProfileSection from './components/ProfileSection';
import AddressSection from './components/AddressSection';
import KYCSection from './components/KYCSection';
import SecuritySection from './components/SecuritySection';
import NotificationsSection from './components/NotificationsSection';
import AccountSection from './components/AccountSection';

export default function AccountSettingsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  
  const [activeSection, setActiveSection] = useState('profile');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (authLoading) return;
    if (!user) router.push('/login');
  }, [user, router, authLoading]);

  useEffect(() => {
    if (message || error) {
      const timer = setTimeout(() => {
        setMessage('');
        setError('');
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [message, error]);

  const handleSuccess = (msg: string) => {
    setMessage(msg);
    setError('');
  };

  const handleError = (err: string) => {
    setError(err);
    setMessage('');
  };

  if (authLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="font-bold text-gray-900" style={{ fontSize: '20px' }}>Account Settings</h1>
          <p className="text-gray-600 mt-2" style={{ fontSize: '14px' }}>Manage your account preferences and settings</p>
        </div>

        {message && (
          <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg flex items-start gap-3">
            <svg className="w-5 h-5 text-green-600 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="text-green-800" style={{ fontSize: '14px' }}>{message}</p>
            <button onClick={() => setMessage('')} className="ml-auto text-green-600 hover:text-green-800">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        )}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3">
            <svg className="w-5 h-5 text-red-600 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="text-red-800" style={{ fontSize: '14px' }}>{error}</p>
            <button onClick={() => setError('')} className="ml-auto text-red-600 hover:text-red-800">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        )}

        <div className="flex flex-col md:flex-row gap-6">
          <SettingsSidebar activeSection={activeSection} onSectionChange={setActiveSection} />

          <div className="flex-1">
            {activeSection === 'profile' && (
              <ProfileSection onSuccess={handleSuccess} onError={handleError} />
            )}
            {activeSection === 'address' && (
              <AddressSection onSuccess={handleSuccess} onError={handleError} />
            )}
            {activeSection === 'kyc' && (
              <KYCSection onSuccess={handleSuccess} onError={handleError} />
            )}
            {activeSection === 'security' && (
              <SecuritySection onSuccess={handleSuccess} onError={handleError} />
            )}
            {activeSection === 'notifications' && (
              <NotificationsSection />
            )}
            {activeSection === 'account' && (
              <AccountSection onSuccess={handleSuccess} onError={handleError} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}


