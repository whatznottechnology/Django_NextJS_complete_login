'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { GoogleLogin, CredentialResponse } from '@react-oauth/google';
import FacebookLogin from '@greatsumini/react-facebook-login';
import { apiClient } from '@/lib/api';
import { getFacebookAppId } from '@/lib/config';
import LoginLeftSection from './components/LoginLeftSection';

type LoginStep = 'email' | 'password' | 'otp-verify' | 'choose-method';
type LoginMethod = 'password' | 'google' | 'facebook' | 'otp';
type LoginTab = 'password' | 'otp';

export default function LoginPage() {
  const { user, login, loginWithOTP, verifyOTP, loginWithGoogle, loginWithFacebook, loading: authLoading } = useAuth();
  const router = useRouter();

  // State management
  const [step, setStep] = useState<LoginStep>('email');
  const [loginTab, setLoginTab] = useState<LoginTab>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [availableMethods, setAvailableMethods] = useState<LoginMethod[]>([]);
  const [checkingEmail, setCheckingEmail] = useState(false);
  const [resendCountdown, setResendCountdown] = useState(0);
  
  // Refs for hidden social login buttons (used in choose-method step)
  const googleButtonRef = React.useRef<HTMLDivElement>(null);
  const facebookButtonRef = React.useRef<HTMLDivElement>(null);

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

  // Check email instantly
  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !email.includes('@')) {
      setError('Please enter a valid email address');
      return;
    }

    setError('');
    setCheckingEmail(true);

    try {
      const response = await apiClient.checkEmail(email);

      if (response.exists) {
        let methods = response.login_methods || [];
        
        // Filter out 'otp' from backend response (we'll handle it separately in UI)
        methods = methods.filter((m: string) => m !== 'otp');
        
        setAvailableMethods(methods as LoginMethod[]);

        // Determine next step based on available methods
        const hasPassword = methods.includes('password');
        const hasSocial = methods.includes('google') || methods.includes('facebook');
        
        // If has multiple methods OR has social login, show choose screen
        if (methods.length > 1 || hasSocial) {
          setStep('choose-method');
        } else if (hasPassword) {
          // Only password available, go directly to password step
          setStep('password');
        } else {
          // No methods available - send OTP as fallback
          await sendOTP();
        }
      } else {
        setError('No account found. Please sign up instead.');
      }
    } catch (err: any) {
      setError('Failed to check email. Please try again.');
    } finally {
      setCheckingEmail(false);
    }
  };

  const sendOTP = async () => {
    setError('');
    setLoading(true);

    try {
      await loginWithOTP({ email });
      setStep('otp-verify');
      setResendCountdown(60);
    } catch (err: any) {
      setError(err.email?.[0] || 'Failed to send OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOTP = async () => {
    if (resendCountdown > 0) return;
    await sendOTP();
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login({ email, password });
      router.replace('/');
    } catch (err: any) {
      setError(err.email?.[0] || err.password?.[0] || err.non_field_errors?.[0] || 'Invalid password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleOTPVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await verifyOTP({ email, otp_code: otpCode, purpose: 'login' });
      router.replace('/');
    } catch (err: any) {
      setError(err.otp_code?.[0] || 'Invalid OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse: CredentialResponse) => {
    if (!credentialResponse.credential) {
      setError('Google login failed. Please try again.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      await loginWithGoogle(credentialResponse.credential);
      router.replace('/');
    } catch (err: any) {
      setError(err.error || 'Google login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleError = () => {
    setError('Google login failed. Please try again.');
  };

  const handleFacebookSuccess = async (response: any) => {
    if (!response.accessToken) {
      setError('Facebook login failed. Please try again.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      await loginWithFacebook(response.accessToken, response.userID);
      router.replace('/');
    } catch (err: any) {
      setError(err.error || 'Facebook login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleFacebookError = (error: any) => {
    // Suppress HTTPS requirement error in development
    if (error?.message?.includes('http pages') || error?.message?.includes('HTTPS')) {
      return;
    }
    // Suppress empty error objects
    if (!error || Object.keys(error).length === 0) {
      return;
    }
    console.error('Facebook login error:', error);
    setError('Facebook login failed. Please try again.');
  };

  const handleBack = () => {
    setStep('email');
    setPassword('');
    setOtpCode('');
    setError('');
    setAvailableMethods([]);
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
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Left Side - Informative Section */}
      <LoginLeftSection />

      {/* Right Side - Login Form (45% width, Fixed in viewport) */}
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
                {step === 'email' ? 'Sign In' :
                  step === 'choose-method' ? 'Choose Sign In Method' :
                    step === 'otp-verify' ? 'Enter Code' : 'Welcome Back'}
              </h1>
              <p className="text-center text-gray-600 mb-6" style={{ fontSize: '16px' }}>
                {step === 'email' ? 'Continue to your account' :
                  step === 'choose-method' ? 'Select how you want to sign in' :
                    step === 'otp-verify' ? 'Check your email for the code' : 'Enter your password'}
              </p>

              {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-6" style={{ fontSize: '16px' }}>
                  {error}
                </div>
              )}

            {/* STEP 1: Email Input */}
            {step === 'email' && (
              <div className="space-y-6">
                {/* Social Login Buttons First */}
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
                    <span className="px-3 bg-white text-gray-500 font-medium">Or continue with email</span>
                  </div>
                </div>

                {/* Tab Navigation */}
                <div className="flex border-b border-gray-200">
                  <button
                    type="button"
                    onClick={() => setLoginTab('password')}
                    className={`flex-1 py-3 px-4 font-medium transition-all ${
                      loginTab === 'password'
                        ? 'border-b-2 border-emerald-500 text-emerald-600'
                        : 'text-gray-500 hover:text-gray-700'
                    }`}
                    style={{ fontSize: '16px' }}
                  >
                    Password
                  </button>
                  <button
                    type="button"
                    onClick={() => setLoginTab('otp')}
                    className={`flex-1 py-3 px-4 font-medium transition-all ${
                      loginTab === 'otp'
                        ? 'border-b-2 border-emerald-500 text-emerald-600'
                        : 'text-gray-500 hover:text-gray-700'
                    }`}
                    style={{ fontSize: '16px' }}
                  >
                    OTP
                  </button>
                </div>

                {/* Password Tab Content */}
                {loginTab === 'password' && (
                  <form onSubmit={handleEmailSubmit} className="space-y-4">
                    <div>
                      <label className="block text-gray-700 font-medium mb-2" style={{ fontSize: '16px' }}>Email Address</label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-gray-900 transition-all"
                        style={{ fontSize: '17px' }}
                        placeholder="you@example.com"
                        required
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={checkingEmail || !email}
                      className="w-full bg-emerald-500 text-white py-3 rounded-lg hover:bg-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed font-medium transition-all shadow-md hover:shadow-lg"
                      style={{ fontSize: '17px' }}
                    >
                      {checkingEmail ? 'Checking...' : 'Continue'}
                    </button>
                  </form>
                )}

                {/* OTP Tab Content */}
                {loginTab === 'otp' && (
                  <form onSubmit={async (e) => {
                    e.preventDefault();
                    if (!email || !email.includes('@')) {
                      setError('Please enter a valid email address');
                      return;
                    }
                    await sendOTP();
                  }} className="space-y-4">
                    <div>
                      <label className="block text-gray-700 font-medium mb-2" style={{ fontSize: '16px' }}>Email Address</label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-gray-900 transition-all"
                        style={{ fontSize: '17px' }}
                        placeholder="you@example.com"
                        required
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={loading || !email}
                      className="w-full bg-emerald-500 text-white py-3 rounded-lg hover:bg-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed font-medium transition-all shadow-md hover:shadow-lg"
                      style={{ fontSize: '17px' }}
                    >
                      {loading ? 'Sending OTP...' : 'Send OTP'}
                    </button>

                    <p className="text-gray-500 text-center" style={{ fontSize: '17px' }}>
                      We'll send a verification code to your email
                    </p>
                  </form>
                )}

                <div className="text-center text-gray-600 mt-6" style={{ fontSize: '16px' }}>
                  Don't have an account?{' '}
                  <Link href="/signup" className="text-emerald-600 hover:text-emerald-700 font-semibold">
                    Sign Up
                  </Link>
                </div>
              </div>
            )}

            {/* STEP 2: Choose Login Method */}
            {step === 'choose-method' && (
                <div className="space-y-4">
                  <div className="bg-gray-50 p-3 rounded-lg flex items-center justify-between mb-6">
                    <span className="text-gray-700" style={{ fontSize: '16px' }}>{email}</span>
                    <button onClick={handleBack} className="text-emerald-600 hover:text-emerald-700 font-medium" style={{ fontSize: '17px' }}>
                      Change
                    </button>
                  </div>

                  <p className="text-gray-600 mb-4" style={{ fontSize: '16px' }}>Choose your preferred sign-in method:</p>

                  {/* Google Sign In Button */}
                  {availableMethods.includes('google') && (
                    <button
                      onClick={() => {
                        // Try multiple ways to trigger Google login
                        let googleBtn = googleButtonRef.current?.querySelector('[aria-labelledby="button-label"]') as HTMLElement;
                        if (!googleBtn) {
                          googleBtn = googleButtonRef.current?.querySelector('div[role="button"]') as HTMLElement;
                        }
                        if (!googleBtn) {
                          googleBtn = document.querySelector('[aria-labelledby="button-label"]') as HTMLElement;
                        }
                        
                        if (googleBtn) {
                          googleBtn.click();
                        } else {
                          setError('Google login not available. Please try again.');
                          console.error('Google button not found in DOM');
                        }
                      }}
                      className="w-full flex items-center justify-between p-4 border-2 border-gray-300 rounded-xl hover:border-emerald-500 hover:bg-emerald-50 transition-all group"
                    >
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center shadow-sm">
                          <svg className="w-6 h-6" viewBox="0 0 24 24">
                            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                          </svg>
                        </div>
                        <div className="text-left">
                          <p className="font-semibold text-gray-900" style={{ fontSize: '17px' }}>Sign in with Google</p>
                          <p className="text-gray-500" style={{ fontSize: '12px' }}>Continue with your Google account</p>
                        </div>
                      </div>
                      <svg className="w-5 h-5 text-gray-400 group-hover:text-emerald-600 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </button>
                  )}

                  {/* Facebook Sign In Button */}
                  {availableMethods.includes('facebook') && (
                    <button
                      onClick={() => {
                        // Try multiple selectors to find the Facebook button
                        let fbBtn = facebookButtonRef.current?.querySelector('.kep-login-facebook') as HTMLElement;
                        if (!fbBtn) {
                          fbBtn = facebookButtonRef.current?.querySelector('button') as HTMLElement;
                        }
                        if (!fbBtn) {
                          fbBtn = document.querySelector('.kep-login-facebook') as HTMLElement;
                        }
                        
                        if (fbBtn) {
                          fbBtn.click();
                        } else {
                          // Fallback: directly call Facebook handler
                          setError('Facebook login not available. Please try again.');
                          console.error('Facebook button not found in DOM');
                        }
                      }}
                      className="w-full flex items-center justify-between p-4 border-2 border-gray-300 rounded-xl hover:border-emerald-500 hover:bg-emerald-50 transition-all group"
                    >
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 bg-[#1877f2] rounded-lg flex items-center justify-center shadow-sm">
                          <svg className="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                          </svg>
                        </div>
                        <div className="text-left">
                          <p className="font-semibold text-gray-900" style={{ fontSize: '17px' }}>Sign in with Facebook</p>
                          <p className="text-gray-500" style={{ fontSize: '12px' }}>Continue with your Facebook account</p>
                        </div>
                      </div>
                      <svg className="w-5 h-5 text-gray-400 group-hover:text-emerald-600 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </button>
                  )}

                  {/* Password Sign In Button */}
                  {availableMethods.includes('password') && (
                    <button
                      onClick={() => setStep('password')}
                      className="w-full flex items-center justify-between p-4 border-2 border-gray-300 rounded-xl hover:border-emerald-500 hover:bg-emerald-50 transition-all group"
                    >
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 bg-emerald-500 rounded-lg flex items-center justify-center shadow-sm">
                          <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                          </svg>
                        </div>
                        <div className="text-left">
                          <p className="font-semibold text-gray-900" style={{ fontSize: '17px' }}>Sign in with Password</p>
                          <p className="text-gray-500" style={{ fontSize: '12px' }}>Use your email and password</p>
                        </div>
                      </div>
                      <svg className="w-5 h-5 text-gray-400 group-hover:text-emerald-600 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </button>
                  )}

                  {/* OTP Sign In Button - Always available */}
                  <button
                    onClick={sendOTP}
                    disabled={loading}
                    className="w-full flex items-center justify-between p-4 border-2 border-gray-300 rounded-xl hover:border-emerald-500 hover:bg-emerald-50 transition-all group disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 bg-yellow-400 rounded-lg flex items-center justify-center shadow-sm">
                        <svg className="w-6 h-6 text-gray-900" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                        </svg>
                      </div>
                      <div className="text-left">
                        <p className="font-semibold text-gray-900" style={{ fontSize: '17px' }}>Sign in with OTP</p>
                        <p className="text-gray-500" style={{ fontSize: '12px' }}>Receive a code via email</p>
                      </div>
                    </div>
                    <svg className="w-5 h-5 text-gray-400 group-hover:text-emerald-600 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </button>

                  {/* Hidden social login buttons for triggering in choose-method step */}
                  <div className="fixed -left-[9999px] top-0 opacity-0">
                    <div ref={googleButtonRef} className="pointer-events-auto">
                      <GoogleLogin
                        onSuccess={handleGoogleSuccess}
                        onError={handleGoogleError}
                        auto_select={false}
                        context="signin"
                      />
                    </div>
                    <div ref={facebookButtonRef} className="pointer-events-auto">
                      <FacebookLogin
                        appId={getFacebookAppId()}
                        onSuccess={handleFacebookSuccess}
                        onFail={handleFacebookError}
                        fields="name,email,picture"
                        scope="public_profile,email"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 3: Password Input */}
              {step === 'password' && (
                <div className="space-y-6">
                  <div className="bg-gray-50 p-3 rounded-lg flex items-center justify-between">
                    <span className="text-gray-700" style={{ fontSize: '16px' }}>{email}</span>
                    <button onClick={handleBack} className="text-emerald-600 hover:text-emerald-700 font-medium" style={{ fontSize: '17px' }}>
                      Change
                    </button>
                  </div>

                  <form onSubmit={handlePasswordLogin} className="space-y-4">
                    <div>
                      <label className="block text-gray-700 font-medium mb-2" style={{ fontSize: '16px' }}>Password</label>
                      <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-gray-900 transition-all"
                        style={{ fontSize: '17px' }}
                        placeholder="Enter your password"
                        required
                        autoFocus
                      />
                    </div>

                    <div className="text-right">
                      <Link href="/forgot-password" className="text-emerald-600 hover:text-emerald-700 font-medium" style={{ fontSize: '17px' }}>
                        Forgot password?
                      </Link>
                    </div>

                    <button
                      type="submit"
                      disabled={loading || !password}
                      className="w-full bg-emerald-500 text-white py-3 rounded-lg hover:bg-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed font-medium transition-all shadow-md hover:shadow-lg"
                      style={{ fontSize: '17px' }}
                    >
                      {loading ? 'Signing in...' : 'Sign In'}
                    </button>
                  </form>

                  {availableMethods.length > 1 && (
                    <button
                      onClick={() => setStep('choose-method')}
                      className="w-full text-center text-gray-600 hover:text-emerald-600 font-medium"
                      style={{ fontSize: '16px' }}
                    >
                      ← Use a different method
                    </button>
                  )}
                </div>
              )}

              {/* STEP 4: OTP Verification */}
              {step === 'otp-verify' && (
                <div className="space-y-6">
                  <div className="bg-gray-50 p-3 rounded-lg flex items-center justify-between">
                    <span className="text-gray-700" style={{ fontSize: '16px' }}>{email}</span>
                    <button onClick={handleBack} className="text-emerald-600 hover:text-emerald-700 font-medium" style={{ fontSize: '17px' }}>
                      Change
                    </button>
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
                      {loading ? 'Verifying...' : 'Verify & Sign In'}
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
                </div>
              )}
            </div>

            {/* Mobile Info */}
            <div className="lg:hidden mt-8 text-center text-gray-600" style={{ fontSize: '17px' }}>
              <p>Secure freelance marketplace with milestone payments</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}


