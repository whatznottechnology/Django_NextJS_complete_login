'use client';

import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { apiClient } from '@/lib/api';

interface SecuritySectionProps {
  onSuccess: (message: string) => void;
  onError: (error: string) => void;
}

export default function SecuritySection({ onSuccess, onError }: SecuritySectionProps) {
  const { user, refreshUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);

  const [passwordData, setPasswordData] = useState({
    new_password: '',
    new_password2: '',
  });

  if (!user) return null;

  // LOGIC:
  // 1. User without password (social login only) → "Set Password" (OTP verification)
  // 2. User with password → "Change Password" (OTP verification, no old password needed)
  // OTP verification replaces the need for old password - more secure and user-friendly
  
  const isSettingPassword = !user.has_password; // Users without password
  const showPasswordSection = true; // Always show for all users

  const handleSendOtp = async () => {
    setLoading(true);
    try {
      await apiClient.resendOTP(user.email, 'password_change');
      setOtpSent(true);
      onSuccess('OTP sent to your email address');
    } catch (err: any) {
      onError(err.message || 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate passwords match
    if (passwordData.new_password !== passwordData.new_password2) {
      onError('Passwords do not match');
      return;
    }

    // Validate password strength
    if (passwordData.new_password.length < 8) {
      onError('Password must be at least 8 characters long');
      return;
    }

    // Show OTP modal for identity verification
    setShowOtpModal(true);
  };

  const handleVerifyAndChangePassword = async () => {
    if (!otp || otp.length !== 6) {
      onError('Please enter a valid 6-digit OTP');
      return;
    }

    setLoading(true);
    try {
      // Step 1: Verify OTP (use 'password_change' to match what was sent)
      await apiClient.verifyOTP({
        email: user.email,
        otp_code: otp,
        purpose: 'password_change'  // Must match the purpose used when sending OTP
      });

      // Step 2: Set/Change Password (no old password needed - OTP verified identity)
      await apiClient.setPassword(passwordData.new_password, passwordData.new_password2);
      
      if (isSettingPassword) {
        onSuccess('Password set successfully! You can now login with email and password.');
      } else {
        onSuccess('Password changed successfully!');
      }

      // Refresh user data to update has_password status
      await refreshUser();

      // Reset form and close modal
      setPasswordData({ new_password: '', new_password2: '' });
      setOtp('');
      setOtpSent(false);
      setShowOtpModal(false);
    } catch (err: any) {
      console.error('Password change error:', err);
      if (err.otp_code) {
        onError(err.otp_code[0] || 'Invalid OTP');
      } else if (err.otp) {
        onError(err.otp[0] || 'Invalid OTP');
      } else if (err.error) {
        onError(err.error);
      } else {
        onError(err.new_password?.[0] || err.new_password2?.[0] || 'Failed to change password');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="space-y-5">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Password & Security</h2>
          <p className="text-xs text-gray-600 mt-1">Manage your account security and password</p>
        </div>

        {/* Connected Social Accounts Card */}
        {(user.google_id || user.facebook_id) && (
          <div className="bg-white rounded-xl shadow-sm p-4 border border-emerald-200">
            <div className="flex items-start gap-3">
              <div className="shrink-0 w-10 h-10 bg-emerald-100 rounded-full flex items-center justify-center">
                <svg className="w-5 h-5 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="flex-1">
                <h3 className="text-sm font-semibold text-gray-900 mb-2">Connected Social Accounts</h3>
                <div className="flex flex-wrap gap-2 mb-2">
                  {user.google_id && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white border-2 border-emerald-200 rounded-lg text-xs font-medium text-gray-700">
                      <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                        <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                        <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                        <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                      </svg>
                      Google
                    </span>
                  )}
                  {user.facebook_id && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white border-2 border-emerald-200 rounded-lg text-xs font-medium text-gray-700">
                      <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                      </svg>
                      Facebook
                    </span>
                  )}
                </div>
                <p className="text-xs text-gray-600">
                  {isSettingPassword 
                    ? 'Set a password to login with email/password along with social login'
                    : 'You can login using social accounts or your password'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Identity Verification Card */}
        <div className="bg-white rounded-xl shadow-sm p-4 border border-green-200">
          <div className="flex items-start gap-3">
            <div className="shrink-0 w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
              <svg className="w-5 h-5 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
            </div>
            <div className="flex-1">
              <h3 className="text-sm font-semibold text-gray-900 mb-1">Identity Verification</h3>
              <p className="text-xs text-gray-600 mb-2">
                Your identity is verified and secured with industry-standard encryption.
              </p>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2 py-1 bg-green-50 border border-green-200 rounded-lg text-xs font-semibold text-green-700">
                  <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                  Verified Account
                </span>
                <span className="text-xs text-gray-500">
                  Since {new Date(user.date_joined || Date.now()).toLocaleDateString()}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Password Form */}
        {showPasswordSection && (
          <form onSubmit={handlePasswordSubmit} className="bg-white rounded-xl shadow-sm p-4 border border-gray-200">
            <h3 className="text-sm font-semibold text-gray-900 mb-3">
              {isSettingPassword ? 'Set Password' : 'Change Password'}
            </h3>
            
            {isSettingPassword && (
              <div className="mb-3 p-3 bg-emerald-50 border border-emerald-200 rounded-lg">
                <div className="flex items-start gap-2">
                  <svg className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <div>
                    <p className="text-xs font-semibold text-emerald-900 mb-1">Set Your Password</p>
                    <p className="text-xs text-emerald-800">
                      After setting a password, you can login using:
                    </p>
                    <ul className="text-xs text-emerald-800 list-disc ml-4 mt-1">
                      <li>Email & Password</li>
                      <li>Email & OTP</li>
                      <li>Google/Facebook (existing method)</li>
                    </ul>
                  </div>
                </div>
              </div>
            )}
            
            <div className="space-y-3 max-w-lg">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1.5">
                  {isSettingPassword ? 'New Password' : 'New Password'} <span className="text-red-500">*</span>
                </label>
                <input
                  type="password"
                  value={passwordData.new_password}
                  onChange={(e) => setPasswordData({ ...passwordData, new_password: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-gray-900"
                  required
                  placeholder="Enter new password"
                  minLength={8}
                />
                <p className="text-xs text-gray-500 mt-1">Minimum 8 characters</p>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1.5">
                  Confirm Password <span className="text-red-500">*</span>
                </label>
                <input
                  type="password"
                  value={passwordData.new_password2}
                  onChange={(e) => setPasswordData({ ...passwordData, new_password2: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-gray-900"
                  required
                  placeholder="Confirm new password"
                  minLength={8}
                />
              </div>

              <div className="pt-2 flex items-center gap-2 flex-wrap">
                <button
                  type="submit"
                  disabled={loading}
                  className="px-4 py-2 text-xs bg-emerald-600 text-white font-semibold rounded-lg hover:bg-emerald-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-all shadow-md hover:shadow-lg"
                >
                  {loading ? 'Processing...' : (isSettingPassword ? 'Set Password' : 'Change Password')}
                </button>
                <p className="text-xs text-gray-500">
                  <svg className="w-3 h-3 inline mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                  OTP verification required
                </p>
              </div>
            </div>
          </form>
        )}
      </div>

      {/* OTP Verification Modal */}
      {showOtpModal && (
        <div className="fixed inset-0 backdrop-blur-md bg-black/30 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-5">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-emerald-100 rounded-full flex items-center justify-center">
                <svg className="w-5 h-5 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">Verify Your Identity</h3>
                <p className="text-xs text-gray-500">OTP verification required for security</p>
              </div>
            </div>

            {!otpSent ? (
              <div>
                <p className="text-xs text-gray-700 mb-3">
                  For your security, we'll send a verification code to <strong className="text-gray-900">{user.email}</strong>
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      setShowOtpModal(false);
                      setOtp('');
                    }}
                    disabled={loading}
                    className="flex-1 px-3 py-2 text-xs bg-gray-200 text-gray-700 font-semibold rounded-lg hover:bg-gray-300 disabled:opacity-50 transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSendOtp}
                    disabled={loading}
                    className="flex-1 px-3 py-2 text-xs bg-emerald-600 text-white font-semibold rounded-lg hover:bg-emerald-700 disabled:bg-gray-400 transition-all"
                  >
                    {loading ? 'Sending...' : 'Send OTP'}
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <p className="text-xs text-gray-700 mb-3">
                  Enter the 6-digit code sent to <strong className="text-gray-900">{user.email}</strong>
                </p>
                <input
                  type="text"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="w-full px-3 py-2 text-center text-xl tracking-widest border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-gray-900 mb-3 font-mono"
                  placeholder="000000"
                  maxLength={6}
                  autoFocus
                />
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      setShowOtpModal(false);
                      setOtp('');
                      setOtpSent(false);
                    }}
                    disabled={loading}
                    className="flex-1 px-3 py-2 text-xs bg-gray-200 text-gray-700 font-semibold rounded-lg hover:bg-gray-300 disabled:opacity-50 transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleVerifyAndChangePassword}
                    disabled={loading || otp.length !== 6}
                    className="flex-1 px-3 py-2 text-xs bg-emerald-600 text-white font-semibold rounded-lg hover:bg-emerald-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-all"
                  >
                    {loading ? 'Verifying...' : `Verify & ${isSettingPassword ? 'Set' : 'Change'}`}
                  </button>
                </div>
                <button
                  onClick={handleSendOtp}
                  disabled={loading}
                  className="w-full mt-2 text-xs text-emerald-600 hover:text-emerald-700 font-medium disabled:opacity-50"
                >
                  Resend OTP
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}


