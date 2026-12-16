'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { useSupabase } from '../lib/providers/supabase-provider';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  error: string | null;
  supabase: ReturnType<typeof useSupabase>['supabase'];
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthState {
  user: User | null;
  session: Session | null;
  loading: boolean;
  error: string | null;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { supabase, connectionError } = useSupabase();
  const [auth, setAuth] = useState<AuthState>({
    user: null,
    session: null,
    loading: true,
    error: null,
  });

  useEffect(() => {
    if (!supabase || connectionError) return;

    // State is only set in async callbacks, never synchronously in the effect body.
    let active = true;
    supabase.auth.getSession().then(
      ({ data: { session }, error }) => {
        if (!active) return;
        if (error) {
          console.error('AuthProvider: Error getting session:', error);
          setAuth(prev => ({ ...prev, loading: false, error: error.message }));
        } else {
          setAuth({ session, user: session?.user ?? null, loading: false, error: null });
        }
      },
      err => {
        console.error('AuthProvider: Error in getSession:', err);
        if (active) {
          setAuth(prev => ({
            ...prev,
            loading: false,
            error: err instanceof Error ? err.message : 'Failed to get session',
          }));
        }
      }
    );

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setAuth(prev => ({ ...prev, session, user: session?.user ?? null, loading: false }));
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabase, connectionError]);

  // Derived instead of set from an effect: a connection error ends loading and is the error
  // shown; before the client exists (server render, hydration) we are still loading.
  const value = {
    user: auth.user,
    session: auth.session,
    loading: connectionError ? false : supabase ? auth.loading : true,
    error: connectionError ?? auth.error,
    supabase,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
