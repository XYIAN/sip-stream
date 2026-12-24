import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../../types/supabase';

export type BrowserClient = SupabaseClient<Database>;

export interface ClientSetup {
  client: BrowserClient | null;
  error: string | null;
}

export interface ConnectionResult {
  isConnected: boolean;
  error: string | null;
}

/** Create the browser client, or say why it could not be created. Never throws. */
export function createSupabaseBrowserClient(
  url: string | undefined,
  anonKey: string | undefined,
  create: typeof createClient = createClient
): ClientSetup {
  if (!url || !anonKey) {
    console.error('SupabaseProvider: Missing Supabase environment variables', {
      NEXT_PUBLIC_SUPABASE_URL: url ? 'Set' : 'Missing',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: anonKey ? 'Set' : 'Missing',
    });
    return { client: null, error: 'Missing Supabase environment variables' };
  }

  try {
    const client = create<Database>(url, anonKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    });
    return { client, error: null };
  } catch (err) {
    console.error('SupabaseProvider: Failed to create client:', err);
    return {
      client: null,
      error: `Failed to create client: ${err instanceof Error ? err.message : 'Unknown error'}`,
    };
  }
}

/** Check the backend answers a trivial query. Never throws. */
export async function testConnection(
  client: Pick<BrowserClient, 'from'>
): Promise<ConnectionResult> {
  try {
    const { error } = await client.from('games').select('count').limit(1);
    if (error) {
      console.error('SupabaseProvider: Connection test failed:', error);
      return { isConnected: false, error: `Connection failed: ${error.message}` };
    }
    return { isConnected: true, error: null };
  } catch (err) {
    console.error('SupabaseProvider: Connection test error:', err);
    return {
      isConnected: false,
      error: `Connection error: ${err instanceof Error ? err.message : 'Unknown error'}`,
    };
  }
}
