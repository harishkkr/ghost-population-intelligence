import React, { createContext, useContext, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase, supabaseConfigError } from '../lib/supabase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return undefined;
    }

    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data?.session ?? null);
      setUser(data?.session?.user ?? null);
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession ?? null);
      setUser(nextSession?.user ?? null);
      setLoading(false);
    });

    return () => {
      mounted = false;
      listener?.subscription?.unsubscribe();
    };
  }, []);

  const signIn = async ({ email, password, rememberMe = true }) => {
    if (!isSupabaseConfigured || !supabase) {
      return {
        error: {
          message:
            'Supabase Auth is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in frontend/.env.',
        },
      };
    }
    const result = await supabase.auth.signInWithPassword({ email, password });
    if (!result.error && !rememberMe) {
      sessionStorage.setItem('gpi_ephemeral_session', '1');
    } else {
      sessionStorage.removeItem('gpi_ephemeral_session');
    }
    return result;
  };

  const signUp = async ({ fullName, email, password }) => {
    if (!isSupabaseConfigured || !supabase) {
      return {
        error: {
          message:
            'Supabase Auth is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in frontend/.env.',
        },
      };
    }
    return supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
        emailRedirectTo: `${window.location.origin}/command-center`,
      },
    });
  };

  const resendConfirmation = async (email) => {
    if (!isSupabaseConfigured || !supabase) {
      return {
        error: {
          message:
            'Supabase Auth is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in frontend/.env.',
        },
      };
    }
    return supabase.auth.resend({
      type: 'signup',
      email,
      options: {
        emailRedirectTo: `${window.location.origin}/command-center`,
      },
    });
  };

  const resetPassword = async (email) => {
    if (!isSupabaseConfigured || !supabase) {
      return { error: { message: supabaseConfigError } };
    }
    return supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
  };

  const updatePassword = async (newPassword) => {
    if (!isSupabaseConfigured || !supabase) {
      return { error: { message: supabaseConfigError } };
    }
    return supabase.auth.updateUser({ password: newPassword });
  };

  const signOut = async () => {
    sessionStorage.removeItem('gpi_ephemeral_session');
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setUser(null);
  };

  const value = {
    session,
    user,
    loading,
    isAuthenticated: Boolean(session?.user),
    isSupabaseConfigured,
    accessToken: session?.access_token ?? null,
    signIn,
    signUp,
    resendConfirmation,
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
