import { describe, expect, it, vi } from 'vitest';
import { createSupabaseBrowserClient, testConnection } from './supabase-client';

vi.spyOn(console, 'error').mockImplementation(() => {});

describe('createSupabaseBrowserClient', () => {
  it('reports missing environment variables instead of creating a client', () => {
    const create = vi.fn();
    expect(createSupabaseBrowserClient(undefined, 'key', create)).toEqual({
      client: null,
      error: 'Missing Supabase environment variables',
    });
    expect(createSupabaseBrowserClient('https://x.supabase.co', '', create).client).toBeNull();
    expect(create).not.toHaveBeenCalled();
  });

  it('creates a client with a persistent, auto-refreshing session', () => {
    const fakeClient = {};
    const create = vi.fn(() => fakeClient);
    const setup = createSupabaseBrowserClient(
      'https://x.supabase.co',
      'key',
      create as never
    );
    expect(setup).toEqual({ client: fakeClient, error: null });
    expect(create).toHaveBeenCalledWith('https://x.supabase.co', 'key', {
      auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: true },
    });
  });

  it('turns a throw from createClient into an error message', () => {
    const create = vi.fn(() => {
      throw new Error('bad url');
    });
    expect(createSupabaseBrowserClient('nope', 'key', create as never)).toEqual({
      client: null,
      error: 'Failed to create client: bad url',
    });
  });
});

describe('testConnection', () => {
  const clientReturning = (result: Promise<{ error: { message: string } | null }>) => ({
    from: vi.fn(() => ({ select: () => ({ limit: () => result }) })),
  });

  it('is connected when the query succeeds', async () => {
    const client = clientReturning(Promise.resolve({ error: null }));
    await expect(testConnection(client as never)).resolves.toEqual({
      isConnected: true,
      error: null,
    });
    expect(client.from).toHaveBeenCalledWith('games');
  });

  it('reports a query error', async () => {
    const client = clientReturning(Promise.resolve({ error: { message: 'relation missing' } }));
    await expect(testConnection(client as never)).resolves.toEqual({
      isConnected: false,
      error: 'Connection failed: relation missing',
    });
  });

  it('reports a network failure without throwing', async () => {
    const client = clientReturning(Promise.reject(new TypeError('fetch failed')));
    await expect(testConnection(client as never)).resolves.toEqual({
      isConnected: false,
      error: 'Connection error: fetch failed',
    });
  });
});
