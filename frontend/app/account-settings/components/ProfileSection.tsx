'use client';

import { useState, useRef, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { apiClient } from '@/lib/api';
import GoogleSyncButton from '@/components/GoogleSyncButton';
import FacebookSyncButton from '@/components/FacebookSyncButton';
import { MoreVertical, Globe, GlobeLock, Briefcase } from 'lucide-react';
import Link from 'next/link';

interface ProfileSectionProps {
  onSuccess: (message: string) => void;
  onError: (error: string) => void;
}

export default function ProfileSection({ onSuccess, onError }: ProfileSectionProps) {
  const { user, updateUser, refreshUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [showGoogleSync, setShowGoogleSync] = useState(false);
  const [showFacebookSync, setShowFacebookSync] = useState(false);
  const [showDeleteImageModal, setShowDeleteImageModal] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [togglingPublicProfile, setTogglingPublicProfile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const [profileData, setProfileData] = useState({
    username: user?.username || '',
    first_name: user?.first_name || '',
    last_name: user?.last_name || '',
    phone: user?.phone || '',
    date_of_birth: user?.date_of_birth || '',
    gender: user?.gender || '' as 'male' | 'female' | 'other' | 'prefer_not_to_say' | '',
  });

  // Refresh user data on component mount to ensure we have the latest profile image
  useEffect(() => {
    const loadLatestProfile = async () => {
      await refreshUser();
    };
    loadLatestProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Close menu on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowProfileMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const dataToUpdate = {
        ...profileData,
        gender: profileData.gender || null
      };
      const response = await apiClient.updateProfile(dataToUpdate);
      updateUser(response.user);
      onSuccess('Profile updated successfully!');
    } catch (err: any) {
      onError(err.username?.[0] || 'Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      onError('Image size should not exceed 5MB');
      return;
    }

    if (!file.type.startsWith('image/')) {
      onError('Please select a valid image file');
      return;
    }

    setUploadingImage(true);

    try {
      const formData = new FormData();
      formData.append('profile_image', file);

      const response = await apiClient.uploadProfileImage(formData);
      console.log('Upload response:', response);
      console.log('User after upload:', response.user);
      console.log('Profile image display:', response.user.profile_image_display);
      
      // Update user with the response data which includes updated profile_image_display
      updateUser(response.user);
      onSuccess('Profile picture updated successfully!');
    } catch (err: any) {
      console.error('Upload error:', err);
      onError('Failed to upload image');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleDeleteImage = async () => {
    setUploadingImage(true);
    try {
      const response = await apiClient.deleteProfileImage();
      console.log('Delete response:', response);
      console.log('User after delete:', response.user);
      console.log('Profile image display:', response.user.profile_image_display);
      
      // Update user with the response data which includes updated profile_image_display
      updateUser(response.user);
      onSuccess('Profile picture removed successfully!');
      setShowDeleteImageModal(false);
    } catch (err: any) {
      console.error('Delete error:', err);
      onError('Failed to delete image');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleRefreshGoogleImage = async (token: string) => {
    setUploadingImage(true);
    try {
      console.log('Refreshing Google image with token');
      // Call the API to refresh social image with the token
      const response = await apiClient.refreshSocialImage('google', token);
      console.log('Google sync response:', response);
      console.log('User after Google sync:', response.user);
      console.log('Profile image display:', response.user.profile_image_display);
      
      // Update user with the fresh data
      updateUser(response.user);
      onSuccess('Google profile picture synced successfully!');
      setShowGoogleSync(false);
    } catch (err: any) {
      console.error('Google sync error:', err);
      onError(err.error || 'Failed to sync Google image');
      setShowGoogleSync(false);
    } finally {
      setUploadingImage(false);
    }
  };

  const handleRefreshFacebookImage = async (token: string) => {
    setUploadingImage(true);
    try {
      console.log('Refreshing Facebook image with token');
      // Call the API to refresh social image with the token
      const response = await apiClient.refreshSocialImage('facebook', token);
      console.log('Facebook sync response:', response);
      console.log('User after Facebook sync:', response.user);
      console.log('Profile image display:', response.user.profile_image_display);
      
      // Update user with the fresh data
      updateUser(response.user);
      onSuccess('Facebook profile picture synced successfully!');
      setShowFacebookSync(false);
    } catch (err: any) {
      console.error('Facebook sync error:', err);
      onError(err.error || 'Failed to sync Facebook image');
      setShowFacebookSync(false);
    } finally {
      setUploadingImage(false);
    }
  };

  const handleTogglePublicProfile = async () => {
    setTogglingPublicProfile(true);
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/profile/toggle/`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('accessToken')}`,
          'Content-Type': 'application/json',
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || data.error || 'Failed to toggle public profile');
      }

      updateUser(data.user);
      onSuccess(data.message);
      setShowProfileMenu(false);
    } catch (err: any) {
      onError(err.message || 'Failed to toggle public profile');
    } finally {
      setTogglingPublicProfile(false);
    }
  };

  if (!user) return null;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">My Profile</h2>
        <p className="text-sm text-gray-600 mt-1">Manage your personal information and profile picture</p>
      </div>

      <form onSubmit={handleProfileUpdate} className="space-y-5">
        {/* Profile Image Card */}
        <div className="bg-white rounded-xl shadow-sm p-5 border border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-gray-900">Profile Picture</h3>
            
            {/* 3-dot menu */}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setShowProfileMenu(!showProfileMenu)}
                className="p-2 hover:bg-gray-100 rounded-full transition-colors"
              >
                <MoreVertical className="w-5 h-5 text-gray-600" />
              </button>

              {showProfileMenu && (
                <div className="absolute right-0 mt-2 w-64 bg-white rounded-lg shadow-lg border border-gray-200 py-2 z-50">
                  {/* Toggle Public Profile */}
                  <button
                    type="button"
                    onClick={handleTogglePublicProfile}
                    disabled={togglingPublicProfile}
                    className="w-full px-4 py-2.5 text-left hover:bg-gray-50 transition-colors flex items-center gap-3 disabled:opacity-50"
                  >
                    {user?.is_profile_public ? (
                      <GlobeLock className="w-5 h-5 text-emerald-600" />
                    ) : (
                      <Globe className="w-5 h-5 text-emerald-600" />
                    )}
                    <div className="flex-1">
                      <div className="font-medium text-gray-900">
                        {user?.is_profile_public ? 'Make Profile Private' : 'Publish Public Profile'}
                      </div>
                      <div className="text-xs text-gray-500">
                        {user?.is_profile_public 
                          ? 'Hide from public view' 
                          : 'Show to everyone'}
                      </div>
                    </div>
                  </button>
                </div>
              )}
            </div>
          </div>
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <div className="shrink-0">
              {user.profile_image_display ? (
                <img
                  src={user.profile_image_display}
                  alt={user.first_name || user.email}
                  className="w-24 h-24 rounded-full border-4 border-emerald-500 object-cover shadow-lg"
                />
              ) : (
                <div className="w-24 h-24 bg-linear-to-br from-emerald-500 to-emerald-600 rounded-full flex items-center justify-center text-white text-2xl font-bold shadow-lg">
                  {(user.first_name || user.email).charAt(0).toUpperCase()}
                </div>
              )}
            </div>
            <div className="flex-1 space-y-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
                id="profile-image-upload"
              />

              <div className="flex flex-wrap gap-2">
                <label
                  htmlFor="profile-image-upload"
                  className="inline-flex items-center gap-2 px-3 py-2 text-sm bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 cursor-pointer transition-colors font-medium shadow-sm"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  {uploadingImage ? 'Uploading...' : 'Upload Photo'}
                </label>

                {user.profile_image_display && (
                  <button
                    type="button"
                    onClick={() => setShowDeleteImageModal(true)}
                    disabled={uploadingImage}
                    className="inline-flex items-center gap-2 px-3 py-2 text-sm bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 disabled:bg-gray-100 transition-colors font-medium shadow-sm"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                    Remove
                  </button>
                )}

                {user.google_id && !showGoogleSync && (
                  <button
                    type="button"
                    onClick={() => setShowGoogleSync(true)}
                    disabled={uploadingImage}
                    className="inline-flex items-center gap-2 px-3 py-2 text-sm bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 disabled:bg-gray-100 transition-colors font-medium shadow-sm"
                  >
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                    </svg>
                    Sync Google
                  </button>
                )}

                {user.google_id && showGoogleSync && (
                  <div className="flex gap-2 items-center">
                    <GoogleSyncButton
                      email={user.email}
                      onSuccess={handleRefreshGoogleImage}
                      onError={() => {
                        onError('Failed to sync with Google');
                        setShowGoogleSync(false);
                      }}
                      disabled={uploadingImage}
                    />
                    <button
                      type="button"
                      onClick={() => setShowGoogleSync(false)}
                      className="p-1.5 text-gray-500 hover:text-gray-700 transition-colors"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                )}

                {user.facebook_id && !showFacebookSync && (
                  <button
                    type="button"
                    onClick={() => setShowFacebookSync(true)}
                    disabled={uploadingImage}
                    className="inline-flex items-center gap-2 px-3 py-2 text-sm bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 disabled:bg-gray-100 transition-colors font-medium shadow-sm"
                  >
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                    </svg>
                    Sync Facebook
                  </button>
                )}

                {user.facebook_id && showFacebookSync && (
                  <div className="flex gap-2 items-center">
                    <FacebookSyncButton
                      onSuccess={handleRefreshFacebookImage}
                      onError={() => {
                        onError('Failed to sync with Facebook');
                        setShowFacebookSync(false);
                      }}
                      disabled={uploadingImage}
                    />
                    <button
                      type="button"
                      onClick={() => setShowFacebookSync(false)}
                      className="p-1.5 text-gray-500 hover:text-gray-700 transition-colors"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                )}
              </div>

              <p className="text-xs text-gray-500">
                Max 5MB • JPG, PNG, or GIF
              </p>
            </div>
          </div>
        </div>

        {/* Basic Information Card */}
        <div className="bg-white rounded-xl shadow-sm p-5 border border-gray-200">
          <h3 className="text-base font-semibold text-gray-900 mb-4">Basic Information</h3>
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Username</label>
              <input
                type="text"
                value={profileData.username}
                onChange={(e) => setProfileData({ ...profileData, username: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-gray-900 transition-all"
                placeholder="Enter username"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Email Address</label>
              <input
                type="email"
                value={user.email}
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-gray-50 text-gray-600 cursor-not-allowed"
                disabled
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                First Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={profileData.first_name}
                onChange={(e) => setProfileData({ ...profileData, first_name: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-gray-900 transition-all"
                placeholder="Enter first name"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Last Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={profileData.last_name}
                onChange={(e) => setProfileData({ ...profileData, last_name: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-gray-900 transition-all"
                placeholder="Enter last name"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Phone Number</label>
              <input
                type="tel"
                value={profileData.phone}
                onChange={(e) => setProfileData({ ...profileData, phone: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-gray-900 transition-all"
                placeholder="+1 (555) 123-4567"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Date of Birth</label>
              <input
                type="date"
                value={profileData.date_of_birth}
                onChange={(e) => setProfileData({ ...profileData, date_of_birth: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-gray-900 transition-all"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-2">Gender</label>
              <select
                value={profileData.gender}
                onChange={(e) => setProfileData({ ...profileData, gender: e.target.value as any })}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-gray-900 transition-all"
              >
                <option value="">Select gender</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
                <option value="prefer_not_to_say">Prefer not to say</option>
              </select>
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-2.5 text-sm bg-emerald-600 text-white font-semibold rounded-lg hover:bg-emerald-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-all shadow-md hover:shadow-lg"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Saving...
              </span>
            ) : (
              'Save Changes'
            )}
          </button>
        </div>
      </form>

      {/* Delete Image Confirmation Modal */}
      {showDeleteImageModal && (
        <div className="fixed inset-0 backdrop-blur-md bg-black/30 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl p-6 max-w-md w-full">
            <h3 className="text-lg font-bold text-gray-900 mb-2">Remove Profile Picture?</h3>
            <p className="text-sm text-gray-600 mb-6">
              Are you sure you want to remove your profile picture? Your initials will be displayed instead.
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setShowDeleteImageModal(false)}
                className="px-4 py-2 text-sm border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteImage}
                disabled={uploadingImage}
                className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:bg-gray-400 transition-colors"
              >
                {uploadingImage ? 'Removing...' : 'Remove'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


