'use client';

import { useState, useRef, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { apiClient } from '@/lib/api';

interface KYCSectionProps {
  onSuccess: (message: string) => void;
  onError: (error: string) => void;
}

export default function KYCSection({ onSuccess, onError }: KYCSectionProps) {
  const { user, updateUser, refreshUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [documentType, setDocumentType] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Refresh user data when component mounts to get latest KYC status
  useEffect(() => {
    refreshUser();
  }, []);

  const handleKYCUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!fileInputRef.current?.files?.[0]) {
      onError('Please select a document to upload');
      return;
    }

    if (!documentType) {
      onError('Please select document type');
      return;
    }

    setLoading(true);

    try {
      const formData = new FormData();
      formData.append('kyc_document', fileInputRef.current.files[0]);
      formData.append('kyc_document_type', documentType);
      
      const response = await apiClient.uploadKYC(formData);
      updateUser(response.user);
      onSuccess(response.message);
      
      // Reset form
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setDocumentType('');
    } catch (err: any) {
      onError(err.error || err.kyc_document_type?.[0] || 'Failed to upload KYC document');
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = () => {
    const status = user?.kyc_status || 'not_submitted';
    
    const badges = {
      not_submitted: {
        bg: 'bg-linear-to-r from-gray-100 to-gray-200',
        text: 'text-gray-800',
        icon: '○',
        label: 'Not Submitted',
        ring: 'ring-2 ring-gray-300'
      },
      pending: {
        bg: 'bg-linear-to-r from-yellow-100 to-orange-100',
        text: 'text-yellow-900',
        icon: '⏳',
        label: 'Under Review',
        ring: 'ring-2 ring-yellow-400'
      },
      verified: {
        bg: 'bg-linear-to-r from-green-100 to-emerald-100',
        text: 'text-green-900',
        icon: '✓',
        label: 'Verified',
        ring: 'ring-2 ring-green-400'
      },
      rejected: {
        bg: 'bg-linear-to-r from-red-100 to-rose-100',
        text: 'text-red-900',
        icon: '✗',
        label: 'Rejected',
        ring: 'ring-2 ring-red-400'
      }
    };

    const badge = badges[status];
    
    return (
      <span className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full font-semibold ${badge.bg} ${badge.text} ${badge.ring} shadow-sm`}>
        <span className="text-base">{badge.icon}</span>
        {badge.label}
      </span>
    );
  };

  const formatDate = (dateString: string | null | undefined) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const kycStatus = user?.kyc_status || 'not_submitted';
  const showForm = kycStatus === 'not_submitted' || kycStatus === 'rejected';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-3xl font-bold text-gray-900">Identity Verification</h2>
          <p className="text-gray-600 mt-1">Verify your identity to access all platform features</p>
        </div>
        <div className="flex items-center gap-3">
          {getStatusBadge()}
          <button
            onClick={refreshUser}
            className="p-2 text-gray-600 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
            title="Refresh status"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </button>
        </div>
      </div>

      {/* Profile & Address Requirement Alert */}
      {(!user?.first_name || !user?.last_name || !user?.address_line1 || !user?.city || !user?.country) && (
        <div className="bg-linear-to-r from-amber-50 to-yellow-50 border-l-4 border-amber-500 text-amber-800 px-5 py-4 rounded-xl shadow-sm">
          <div className="flex items-start gap-3">
            <svg className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <div>
              <p className="font-bold mb-1">Complete Your Profile First</p>
              <p className="text-sm">Please fill in your <strong>Basic Information</strong> and <strong>Address Details</strong> before submitting KYC documents.</p>
            </div>
          </div>
        </div>
      )}

      {/* Status Card */}
      <div className="bg-linear-to-br from-white to-emerald-50 border border-emerald-200 rounded-2xl p-6 shadow-lg">
        <h3 className="text-base font-bold text-gray-900 mb-4 flex items-center gap-2">
          <svg className="w-6 h-6 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          Verification Details
        </h3>

        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl p-4 border border-gray-200">
            <p className="text-sm text-gray-600 mb-1">Document Type</p>
            <p className="text-sm font-semibold text-gray-900">
              {user?.kyc_document_type ? (
                user.kyc_document_type === 'passport' ? '🛂 Passport' :
                user.kyc_document_type === 'drivers_license' ? '🚗 Driver\'s License' :
                user.kyc_document_type === 'national_id' ? '🆔 National ID' : '📄 ' + user.kyc_document_type
              ) : '—'}
            </p>
          </div>
          
          {user?.kyc_submitted_at && (
            <div className="bg-white rounded-xl p-4 border border-gray-200">
              <p className="text-sm text-gray-600 mb-1">Submitted On</p>
              <p className="text-sm font-semibold text-gray-900">{formatDate(user.kyc_submitted_at)}</p>
            </div>
          )}
          
          {user?.kyc_verified_at && (
            <div className="bg-white rounded-xl p-4 border border-gray-200">
              <p className="text-sm text-gray-600 mb-1">Verified On</p>
              <p className="text-sm font-semibold text-gray-900">{formatDate(user.kyc_verified_at)}</p>
            </div>
          )}
        </div>

        {/* Rejection Reason */}
        {kycStatus === 'rejected' && user?.kyc_rejection_reason && (
          <div className="mt-6 p-5 bg-linear-to-r from-red-50 to-rose-50 border-l-4 border-red-500 rounded-xl shadow-sm">
            <div className="flex items-start gap-3">
              <div className="shrink-0 w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                <svg className="w-6 h-6 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <div className="flex-1">
                <p className="text-sm font-bold text-red-900 mb-2">Rejection Reason</p>
                <p className="text-red-800 leading-relaxed mb-3">{user?.kyc_rejection_reason}</p>
                <p className="text-red-700 text-sm font-medium">
                  ⚠️ Upload new document addressing the issues above.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Verified Message */}
        {kycStatus === 'verified' && (
          <div className="mt-6 p-5 bg-linear-to-r from-green-50 to-emerald-50 border-l-4 border-green-500 rounded-xl shadow-sm">
            <div className="flex items-start gap-3">
              <div className="shrink-0 w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                <svg className="w-6 h-6 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="flex-1">
                <p className="text-sm font-bold text-green-900 mb-1">✅ Identity Verified!</p>
                <p className="text-green-800">You now have full access to all platform features and services.</p>
              </div>
            </div>
          </div>
        )}

        {/* Pending Info */}
        {kycStatus === 'pending' && (
          <div className="mt-6 p-5 bg-linear-to-r from-yellow-50 to-orange-50 border-l-4 border-yellow-500 rounded-xl shadow-sm">
            <div className="flex items-start gap-3">
              <div className="shrink-0 w-10 h-10 bg-yellow-100 rounded-full flex items-center justify-center">
                <svg className="w-6 h-6 text-yellow-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="flex-1">
                <p className="text-sm font-bold text-yellow-900 mb-1">Under Review</p>
                <p className="text-yellow-800 text-sm">Document is being reviewed. Usually takes 1-2 business days. We'll email you when complete.</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Upload Form - Show only if profile complete AND (not_submitted or rejected) */}
      {showForm && user?.first_name && user?.last_name && user?.address_line1 && user?.city && user?.country && (
        <div className="bg-white border border-gray-300 rounded-2xl p-8 shadow-lg">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 bg-emerald-100 rounded-xl flex items-center justify-center">
              <svg className="w-7 h-7 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
            </div>
            <div>
              <h3 className="text-base font-bold text-gray-900">
                {kycStatus === 'rejected' ? 'Resubmit Your Document' : 'Upload Verification Document'}
              </h3>
              <p className="text-sm text-gray-600">
                {kycStatus === 'rejected' ? 'Please submit a new document to address the rejection reason' : 'Submit a valid government-issued ID for verification'}
              </p>
            </div>
          </div>
          
          <form onSubmit={handleKYCUpload} className="space-y-6">
            <div>
              <label className="block text-sm font-semibold text-gray-900 mb-2">
                Document Type <span className="text-red-500">*</span>
              </label>
              <select
                value={documentType}
                onChange={(e) => setDocumentType(e.target.value)}
                className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-gray-900 font-medium transition-all"
                required
              >
                <option value="">Select document type</option>
                <option value="passport">🛂 Passport</option>
                <option value="drivers_license">🚗 Driver's License</option>
                <option value="national_id">🆔 National ID Card</option>
                <option value="other">📄 Other Government ID</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-900 mb-2">
                Upload Document <span className="text-red-500">*</span>
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-gray-900 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100 transition-all"
                required
              />
              <p className="text-sm text-gray-600 mt-2 flex items-center gap-2">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Accepted: PDF, JPG, PNG (Max: 5MB)
              </p>
            </div>

            <div className="bg-linear-to-r from-emerald-50 to-indigo-50 border-2 border-emerald-200 rounded-xl p-5">
              <h4 className="font-bold text-emerald-900 mb-2 flex items-center gap-2 text-sm">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Requirements
              </h4>
              <ul className="text-xs text-emerald-800 space-y-1">
                <li className="flex items-start gap-1.5">
                  <span className="text-emerald-600 mt-0.5">✓</span>
                  <span>Clear, readable, all corners visible</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <span className="text-emerald-600 mt-0.5">✓</span>
                  <span>Valid, not expired</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <span className="text-emerald-600 mt-0.5">✓</span>
                  <span>Info must match account details</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <span className="text-emerald-600 mt-0.5">✓</span>
                  <span>Original scan/photo only</span>
                </li>
              </ul>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-linear-to-r from-emerald-600 to-emerald-700 text-white px-6 py-3 rounded-xl hover:from-emerald-700 hover:to-emerald-800 disabled:from-gray-400 disabled:to-gray-500 disabled:cursor-not-allowed font-bold transition-all shadow-lg hover:shadow-xl transform hover:-translate-y-0.5"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="animate-spin h-6 w-6" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Uploading...
                </span>
              ) : (
                <span className="flex items-center justify-center gap-2">
                  <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  {kycStatus === 'rejected' ? 'Resubmit Document' : 'Submit for Verification'}
                </span>
              )}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}




