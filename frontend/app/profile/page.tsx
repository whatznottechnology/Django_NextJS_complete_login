'use client';

import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function ProfilePage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  // Show loading state while auth is initializing
  if (authLoading) {
    return (
      <div className="container mx-auto px-4 py-16">
        <div className="max-w-3xl mx-auto text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    router.push('/login');
    return null;
  }

  return (
    <div className="container mx-auto px-4 py-16">
      <div className="max-w-3xl mx-auto">
        <h1 className="text-3xl font-bold mb-8">My Profile</h1>

        <div className="bg-white rounded-lg shadow-md p-8">
          <div className="flex items-center mb-6">
            {user.profile_image_display ? (
              <img
                src={user.profile_image_display}
                alt={user.first_name || user.email}
                className="w-24 h-24 rounded-full border-4 border-blue-500 object-cover"
              />
            ) : (
              <div className="w-24 h-24 bg-blue-500 rounded-full flex items-center justify-center text-white text-3xl font-bold">
                {(user.first_name || user.email).charAt(0).toUpperCase()}
              </div>
            )}
            <div className="ml-6">
              <h2 className="text-2xl font-semibold">{user.first_name} {user.last_name}</h2>
              <p className="text-gray-600">@{user.username}</p>
              <p className="text-gray-500">{user.email}</p>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-6 mb-6">
            <div>
              <h3 className="font-semibold text-gray-700 mb-2">Contact Information</h3>
              <p className="text-gray-600">
                <strong>Email:</strong> {user.email}
              </p>
              {user.phone && (
                <p className="text-gray-600">
                  <strong>Phone:</strong> {user.phone}
                </p>
              )}
              {user.date_of_birth && (
                <p className="text-gray-600">
                  <strong>Date of Birth:</strong> {user.date_of_birth}
                </p>
              )}
            </div>

            <div>
              <h3 className="font-semibold text-gray-700 mb-2">Account Status</h3>
              <p className="text-gray-600">
                <strong>Email Verified:</strong>{' '}
                <span className={user.is_email_verified ? 'text-green-600' : 'text-red-600'}>
                  {user.is_email_verified ? '✓ Verified' : '✗ Not Verified'}
                </span>
              </p>
              <p className="text-gray-600">
                <strong>KYC Status:</strong>{' '}
                <span className={`font-medium ${
                  user.kyc_status === 'verified' ? 'text-green-600' :
                  user.kyc_status === 'pending' ? 'text-yellow-600' :
                  user.kyc_status === 'rejected' ? 'text-red-600' :
                  'text-gray-600'
                }`}>
                  {user.kyc_status.replace('_', ' ').toUpperCase()}
                </span>
              </p>
              <p className="text-gray-600">
                <strong>Member Since:</strong> {new Date(user.date_joined).toLocaleDateString()}
              </p>
            </div>
          </div>

          {user.address_line1 && (
            <div className="mb-6">
              <h3 className="font-semibold text-gray-700 mb-2">Address</h3>
              <p className="text-gray-600">{user.address_line1}</p>
              {user.address_line2 && <p className="text-gray-600">{user.address_line2}</p>}
              <p className="text-gray-600">
                {user.city && `${user.city}, `}
                {user.state && `${user.state} `}
                {user.postal_code}
              </p>
              {user.country && <p className="text-gray-600">{user.country}</p>}
            </div>
          )}

          <div className="flex space-x-4">
            <Link
              href="/account-settings"
              className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
            >
              Edit Profile
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
