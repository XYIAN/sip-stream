'use client';

import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import {
  createSupabaseBrowserClient,
  testConnection,
  type BrowserClient,
  type ClientSetup,
  type ConnectionResult,
} from './supabase-client';

interface SupabaseContextType {
  supabase: BrowserClient | null;
  isConnected: boolean;
  connectionError: string | null;
}

const SupabaseContext = createContext<SupabaseContextType>({
  supabase: null,
  isConnected: false,
  connectionError: null,
});

// One client per browser page, created on first use. useSyncExternalStore reads it during
// render (no setState in an effect) and gives the server and the hydration pass `null`, so
// the client is still only ever created in the browser.
let browserSetup: ClientSetup | undefined;
function getBrowserSetup(): ClientSetup {
  browserSetup ??= createSupabaseBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
  return browserSetup;
}
const SERVER_SETUP: ClientSetup = { client: null, error: null };
const getServerSetup = () => SERVER_SETUP;
const subscribeNever = () => () => {};

export function SupabaseProvider({ children }: { children: React.ReactNode }) {
  const setup = useSyncExternalStore(subscribeNever, getBrowserSetup, getServerSetup);
  const supabase = setup.client;
  const [connection, setConnection] = useState<ConnectionResult>({
    isConnected: false,
    error: null,
  });

  useEffect(() => {
    if (!supabase) return;

    let active = true;
    testConnection(supabase).then(result => {
      if (active) setConnection(result);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(event => {
      console.log('SupabaseProvider: Auth state changed:', event);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  const value = {
    supabase,
    isConnected: connection.isConnected,
    connectionError: setup.error ?? connection.error,
  };

  return <SupabaseContext.Provider value={value}>{children}</SupabaseContext.Provider>;
}

export function useSupabase() {
  const context = useContext(SupabaseContext);
  if (!context) {
    throw new Error('useSupabase must be used within a SupabaseProvider');
  }
  return context;
}
