'use client';

import { useAuth } from '@/contexts/AuthContext';
import Link from 'next/link';

export default function Home() {
  const { user } = useAuth();

  return (
    <div className="container mx-auto px-4 py-16">
      <div className="max-w-4xl mx-auto text-center">
        <h1 className="text-5xl font-bold text-gray-900 mb-6">
          Welcome to SignupLogin System
        </h1>
        <p className="text-xl text-gray-600 mb-8">
          A production-level authentication and user management system
        </p>

        {user ? (
          <div className="bg-white rounded-lg shadow-md p-8 mb-8">
            <h2 className="text-2xl font-semibold mb-4">
              Hello, {user.first_name || user.username || user.email}!
            </h2>
            <p className="text-gray-600 mb-4">
              You are successfully logged in.
            </p>
            <div className="flex justify-center space-x-4">
              <Link
                href="/profile"
                className="px-6 py-3 bg-blue-600 text-white rounded-md hover:bg-blue-700"
              >
                View Profile
              </Link>
              <Link
                href="/account-settings"
                className="px-6 py-3 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300"
              >
                Account Settings
              </Link>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-lg shadow-md p-8 mb-8">
            <h2 className="text-2xl font-semibold mb-4">
              Get Started Today
            </h2>
            <p className="text-gray-600 mb-6">
              Sign up or login to access all features
            </p>
            <div className="flex justify-center space-x-4">
              <Link
                href="/signup"
                className="px-6 py-3 bg-blue-600 text-white rounded-md hover:bg-blue-700"
              >
                Sign Up
              </Link>
              <Link
                href="/login"
                className="px-6 py-3 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300"
              >
                Login
              </Link>
            </div>
          </div>
        )}

        <div className="grid md:grid-cols-3 gap-6 mt-12">
          <div className="bg-white p-6 rounded-lg shadow">
            <h3 className="text-lg font-semibold mb-2">Email/Password Login</h3>
            <p className="text-gray-600">Secure authentication with encrypted passwords</p>
          </div>
          <div className="bg-white p-6 rounded-lg shadow">
            <h3 className="text-lg font-semibold mb-2">OTP Login</h3>
            <p className="text-gray-600">Login with email OTP for enhanced security</p>
          </div>
          <div className="bg-white p-6 rounded-lg shadow">
            <h3 className="text-lg font-semibold mb-2">Google OAuth</h3>
            <p className="text-gray-600">Quick login with your Google account</p>
          </div>
        </div>
      </div>
    </div>
  );
}
