'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { GoogleLogin, CredentialResponse } from '@react-oauth/google';
import FacebookLogin from '@greatsumini/react-facebook-login';
import { apiClient } from '@/lib/api';
import { getFacebookAppId } from '@/lib/config';
import SignupLeftSection from './components/SignupLeftSection';

type SignupStep = 'email' | 'password' | 'otp-verify';

export default function SignupPage() {
  const { user, register, loginWithGoogle, loginWithFacebook, verifyOTP, loading: authLoading } = useAuth();
  const router = useRouter();

  // State management
  const [step, setStep] = useState<SignupStep>('email');
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });
  const [otpCode, setOtpCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [checkingEmail, setCheckingEmail] = useState(false);
  const [resendCountdown, setResendCountdown] = useState(0);

  // Redirect if already logged in
  useEffect(() => {
    if (authLoading) return;
    if (user) {
      router.replace('/');
      return;
    }
  }, [user, router, authLoading]);

  // Resend OTP countdown
  useEffect(() => {
    if (resendCountdown > 0) {
      const timer = setTimeout(() => setResendCountdown(resendCountdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCountdown]);

  // Auto-hide error messages after 3 seconds
  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => {
        setError('');
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [error]);

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.email || !formData.email.includes('@')) {
      setError('Please enter a valid email address');
      return;
    }

    setError('');
    setCheckingEmail(true);

    try {
      const response = await apiClient.checkEmail(formData.email);

      if (response.exists) {
        setError('This email is already registered. Please sign in instead.');
        setCheckingEmail(false);
        return;
      }

      setStep('password');
    } catch (err: any) {
      setError('Failed to verify email. Please try again.');
    } finally {
      setCheckingEmail(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.password || formData.password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }

    setError('');
    setLoading(true);

    try {
      await register({
        email: formData.email,
        password: formData.password,
        password2: formData.password,
        first_name: '',
        last_name: '',
      });

      setStep('otp-verify');
      setResendCountdown(60);
    } catch (err: any) {
      setError(
        err.email?.[0] ||
        err.password?.[0] ||
        err.first_name?.[0] ||
        err.last_name?.[0] ||
        'Signup failed. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleOTPVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await verifyOTP({
        email: formData.email,
        otp_code: otpCode,
        purpose: 'signup'
      });
      router.replace('/');
    } catch (err: any) {
      setError(err.otp_code?.[0] || 'Invalid OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOTP = async () => {
    if (resendCountdown > 0) return;

    setError('');
    setLoading(true);

    try {
      await register({
        email: formData.email,
        password: formData.password,
        password2: formData.password,
        first_name: '',
        last_name: '',
      });

      setResendCountdown(60);
    } catch (err: any) {
      setError('Failed to resend OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse: CredentialResponse) => {
    if (!credentialResponse.credential) {
      setError('Google signup failed. Please try again.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      await loginWithGoogle(credentialResponse.credential);
      router.replace('/');
    } catch (err: any) {
      setError(err.error || 'Google signup failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleError = () => {
    setError('Google signup failed. Please try again.');
  };

  const handleFacebookSuccess = async (response: any) => {
    if (!response.accessToken) {
      setError('Facebook signup failed. Please try again.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      await loginWithFacebook(response.accessToken, response.userID);
      router.replace('/');
    } catch (err: any) {
      setError(err.error || 'Facebook signup failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleFacebookError = (error: any) => {
    console.error('Facebook signup error:', error);
    setError('Facebook signup failed. Please try again.');
  };

  const handleBack = () => {
    if (step === 'password') {
      setStep('email');
    } else if (step === 'otp-verify') {
      setStep('password');
    }
    setError('');
  };

  // Loading state
  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-gray-50">
      {/* Left Side - Informative Section */}
      <SignupLeftSection />

      {/* Right Side - Signup Form (45% width, Fixed in viewport) */}
      <div className="flex-1 lg:w-[45%] bg-gray-50">
        <div className="h-screen flex items-center justify-center p-4">
          <div className="w-full max-w-md">
            {/* Mobile Logo */}
            <div className="lg:hidden text-center mb-8">
              <div className="inline-flex items-center space-x-2">
                <div className="w-12 h-12 bg-emerald-500 rounded-lg flex items-center justify-center shadow-md">
                  <span className="text-white font-bold text-base">S</span>
                </div>
                <span className="text-base font-bold text-gray-900">
                  SignupLogin System
                </span>
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-xl p-6 sm:p-8 border border-gray-200 w-full">
              <h1 className="text-lg sm:text-xl font-bold text-center mb-2 text-gray-900">
                {step === 'email' ? 'Create Account' :
                  step === 'password' ? 'Set Password' : 'Verify Email'}
              </h1>
              <p className="text-center text-gray-600 mb-6" style={{ fontSize: '16px' }}>
                {step === 'email' ? 'Get started for free' :
                  step === 'password' ? 'Secure your account' : 'Check your inbox for the code'}
              </p>

              {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-6" style={{ fontSize: '16px' }}>
                  {error}
                </div>
              )}

              {/* STEP 1: Email and Name */}
              {step === 'email' && (
                <div className="space-y-5">
                  {/* Social Signup Buttons First */}
                  <div className="grid grid-cols-2 gap-3">
                    <GoogleLogin
                      onSuccess={handleGoogleSuccess}
                      onError={handleGoogleError}
                      theme="outline"
                      size="large"
                      shape="rectangular"
                    />

                    <FacebookLogin
                      appId={getFacebookAppId()}
                      onSuccess={handleFacebookSuccess}
                      onFail={handleFacebookError}
                      fields="name,email,picture"
                      scope="public_profile,email"
                      style={{
                        backgroundColor: '#1877f2',
                        color: '#fff',
                        fontSize: '16px',
                        padding: '10px 12px',
                        border: 'none',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        width: '100%',
                        fontWeight: '500',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        minHeight: '40px',
                      }}
                    >
                      <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                      </svg>
                      Facebook
                    </FacebookLogin>
                  </div>

                  <div className="relative my-6">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-gray-300"></div>
                    </div>
                    <div className="relative flex justify-center" style={{ fontSize: '17px' }}>
                      <span className="px-3 bg-white text-gray-500 font-medium">Or sign up with email</span>
                    </div>
                  </div>

                  <form onSubmit={handleEmailSubmit} className="space-y-4">
                    <div>
                      <label className="block text-gray-700 font-medium mb-2" style={{ fontSize: '16px' }}>Email Address</label>
                      <input
                        type="email"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-gray-900 transition-all"
                        style={{ fontSize: '17px' }}
                        placeholder="you@example.com"
                        required
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={checkingEmail || !formData.email}
                      className="w-full bg-emerald-500 text-white py-3 rounded-lg hover:bg-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed font-medium transition-all shadow-md hover:shadow-lg"
                      style={{ fontSize: '17px' }}
                    >
                      {checkingEmail ? 'Checking...' : 'Continue'}
                    </button>
                  </form>

                  <div className="text-center text-gray-600 mt-6" style={{ fontSize: '16px' }}>
                    Already have an account?{' '}
                    <Link href="/login" className="text-emerald-600 hover:text-emerald-700 font-semibold">
                      Sign In
                    </Link>
                  </div>
                </div>
              )}

              {/* STEP 2: Password */}
              {step === 'password' && (
                <div className="space-y-5">
                  <div className="bg-gray-50 p-3 rounded-lg flex items-center justify-between">
                    <span className="text-gray-700" style={{ fontSize: '16px' }}>
                      {formData.email}
                    </span>
                    <button onClick={handleBack} className="text-emerald-600 hover:text-emerald-700 font-medium" style={{ fontSize: '17px' }}>
                      Edit
                    </button>
                  </div>

                  <form onSubmit={handlePasswordSubmit} className="space-y-4">
                    <div>
                      <label className="block text-gray-700 font-medium mb-2" style={{ fontSize: '16px' }}>Create Password</label>
                      <input
                        type="password"
                        value={formData.password}
                        onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-gray-900 transition-all"
                        style={{ fontSize: '17px' }}
                        placeholder="At least 8 characters"
                        required
                        autoFocus
                      />
                      <p className="mt-2 text-gray-500" style={{ fontSize: '16px' }}>
                        Use 8 or more characters with a mix of letters, numbers & symbols
                      </p>
                    </div>

                    <button
                      type="submit"
                      disabled={loading || !formData.password || formData.password.length < 8}
                      className="w-full bg-emerald-500 text-white py-3 rounded-lg hover:bg-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed font-medium transition-all shadow-md hover:shadow-lg"
                      style={{ fontSize: '17px' }}
                    >
                      {loading ? 'Creating Account...' : 'Create Account'}
                    </button>
                  </form>
                </div>
              )}

              {/* STEP 3: OTP Verification */}
              {step === 'otp-verify' && (
                <div className="space-y-5">
                  <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-lg">
                    <div className="flex items-start space-x-3">
                      <svg className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      </svg>
                      <div>
                        <p className="text-emerald-800 font-medium" style={{ fontSize: '16px' }}>
                          Verification email sent!
                        </p>
                        <p className="text-emerald-700 mt-1" style={{ fontSize: '17px' }}>
                          We sent a 6-digit code to <strong>{formData.email}</strong>
                        </p>
                      </div>
                    </div>
                  </div>

                  <form onSubmit={handleOTPVerify} className="space-y-4">
                    <div>
                      <label className="block text-gray-700 font-medium mb-2" style={{ fontSize: '16px' }}>Verification Code</label>
                      <input
                        type="text"
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-gray-900 text-center tracking-widest transition-all"
                        style={{ fontSize: '24px' }}
                        placeholder="000000"
                        maxLength={6}
                        required
                        autoFocus
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={loading || otpCode.length !== 6}
                      className="w-full bg-emerald-500 text-white py-3 rounded-lg hover:bg-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed font-medium transition-all shadow-md hover:shadow-lg"
                      style={{ fontSize: '17px' }}
                    >
                      {loading ? 'Verifying...' : 'Verify & Continue'}
                    </button>
                  </form>

                  <div className="text-center">
                    {resendCountdown > 0 ? (
                      <p className="text-gray-500" style={{ fontSize: '17px' }}>
                        Resend code in {resendCountdown}s
                      </p>
                    ) : (
                      <button
                        onClick={handleResendOTP}
                        className="text-emerald-600 hover:text-emerald-700 font-medium"
                        style={{ fontSize: '16px' }}
                      >
                        Resend Code
                      </button>
                    )}
                  </div>

                  <button
                    onClick={handleBack}
                    className="w-full text-center text-gray-600 hover:text-emerald-600 font-medium"
                    style={{ fontSize: '16px' }}
                  >
                    ← Change email or password
                  </button>
                </div>
              )}
            </div>

            {/* Terms */}
            <p className="mt-6 text-center text-gray-500" style={{ fontSize: '16px' }}>
              By signing up, you agree to our{' '}
              <Link href="/terms" className="text-emerald-600 hover:text-emerald-700">
                Terms
              </Link>
              {' '}and{' '}
              <Link href="/privacy" className="text-emerald-600 hover:text-emerald-700">
                Privacy Policy
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

