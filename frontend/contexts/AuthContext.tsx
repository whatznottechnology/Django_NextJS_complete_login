'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { apiClient } from '@/lib/api';
import { STORAGE_KEYS } from '@/lib/constants';
import type { User, LoginRequest, RegisterRequest, OTPRequest, OTPVerify } from '@/lib/types';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (data: LoginRequest) => Promise<void>;
  register: (data: RegisterRequest) => Promise<{ email: string; message: string }>;
  loginWithOTP: (data: OTPRequest) => Promise<{ email: string; message: string }>;
  verifyOTP: (data: OTPVerify) => Promise<void>;
  loginWithGoogle: (token: string) => Promise<void>;
  loginWithFacebook: (accessToken: string, userID: string) => Promise<void>;
  logout: () => void;
  updateUser: (user: User) => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    // Load user from localStorage on mount
    const storedUser = localStorage.getItem(STORAGE_KEYS.USER);
    const token = localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);

    if (storedUser && token) {
      setUser(JSON.parse(storedUser));
    }
    setLoading(false);
  }, []);

  const saveAuthData = (user: User, tokens: { access: string; refresh: string }) => {
    localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
    localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, tokens.access);
    localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, tokens.refresh);
    setUser(user);
  };

  const clearAuthData = () => {
    localStorage.removeItem(STORAGE_KEYS.USER);
    localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
    localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
    setUser(null);
  };

  const login = async (data: LoginRequest) => {
    try {
      const response = await apiClient.loginEmail(data);
      saveAuthData(response.user, response.tokens);
    } catch (error) {
      throw error;
    }
  };

  const register = async (data: RegisterRequest) => {
    try {
      const response = await apiClient.register(data);
      return { email: response.email, message: response.message };
    } catch (error) {
      throw error;
    }
  };

  const loginWithOTP = async (data: OTPRequest) => {
    try {
      const response = await apiClient.requestOTP(data);
      return { email: response.email, message: response.message };
    } catch (error) {
      throw error;
    }
  };

  const verifyOTP = async (data: OTPVerify) => {
    try {
      const response = await apiClient.verifyOTP(data);
      saveAuthData(response.user, response.tokens);
    } catch (error) {
      throw error;
    }
  };

  const loginWithGoogle = async (token: string) => {
    try {
      const response = await apiClient.loginGoogle(token);
      saveAuthData(response.user, response.tokens);
    } catch (error) {
      throw error;
    }
  };

  const loginWithFacebook = async (accessToken: string, userID: string) => {
    try {
      const response = await apiClient.loginFacebook(accessToken, userID);
      saveAuthData(response.user, response.tokens);
    } catch (error) {
      throw error;
    }
  };

  const logout = () => {
    apiClient.logout().catch(console.error);
    clearAuthData();
    router.push('/');
  };

  const updateUser = (updatedUser: User) => {
    console.log('Updating user in AuthContext:', updatedUser);
    console.log('Profile image display:', updatedUser.profile_image_display);
    setUser(updatedUser);
    localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(updatedUser));
  };

  const refreshUser = async () => {
    try {
      const updatedUser = await apiClient.getProfile();
      console.log('Refreshed user from API:', updatedUser);
      updateUser(updatedUser);
    } catch (error) {
      console.error('Failed to refresh user:', error);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        loginWithOTP,
        verifyOTP,
        loginWithGoogle,
        loginWithFacebook,
        logout,
        updateUser,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
