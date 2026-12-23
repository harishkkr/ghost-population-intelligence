import React, { createContext, useContext, useEffect, useState } from 'react';

const DEMO_SESSION_KEY = 'gpi_demo_session_v1';
const AuthContext = createContext(null);

function readStoredDemoSession() {
  try {
    const raw = sessionStorage.getItem(DEMO_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.user?.email ? parsed : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => readStoredDemoSession());
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(false);
  }, []);

  const createDemoSession = ({ email, fullName }) => {
    const nextSession = {
      mode: 'demo',
      createdAt: new Date().toISOString(),
      user: {
        email,
        user_metadata: {
          full_name: fullName || email.split('@')[0],
        },
        role: 'Demo Operator',
      },
    };
    sessionStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(nextSession));
    setSession(nextSession);
    return { data: { session: nextSession, user: nextSession.user }, error: null };
  };

  const signIn = async ({ email, password }) => {
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { data: null, error: { message: 'Please enter a valid email address.' } };
    }
    if (!password) {
      return { data: null, error: { message: 'Please enter a non-empty password.' } };
    }
    // Temporary demo session only; password is never stored or transmitted.
    return createDemoSession({ email: cleanEmail });
  };

  const signUp = async ({ fullName, email, password }) => {
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!fullName || fullName.trim().length < 2) {
      return { data: null, error: { message: 'Please enter your full name.' } };
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { data: null, error: { message: 'Please enter a valid email address.' } };
    }
    if (!password) {
      return { data: null, error: { message: 'Please enter a non-empty password.' } };
    }
    return createDemoSession({ email: cleanEmail, fullName: fullName.trim() });
  };

  const resetPassword = async (email) => {
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { error: { message: 'Please enter a valid email address.' } };
    }
    return { error: null };
  };

  const updatePassword = async (newPassword) => {
    if (!newPassword || newPassword.length < 6) {
      return { error: { message: 'Password must be at least 6 characters.' } };
    }
    return { error: null };
  };

  const signOut = async () => {
    sessionStorage.removeItem(DEMO_SESSION_KEY);
    setSession(null);
  };

  const value = {
    session,
    user: session?.user ?? null,
    loading,
    isAuthenticated: Boolean(session?.user),
    isDemoAuth: true,
    signIn,
    signUp,
    resetPassword,
    updatePassword,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
