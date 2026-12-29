import { createClient } from '@supabase/supabase-js';
import { env, isSupabaseAdminConfigured, isSupabaseConfigured } from './env.js';

let anonClient = null;
let adminClient = null;

export function getSupabaseAnon() {
  if (!isSupabaseConfigured()) {
    return null;
  }
  if (!anonClient) {
    anonClient = createClient(env.supabaseUrl, env.supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return anonClient;
}

/**
 * Creates a user-scoped Supabase client using the user's JWT so RLS is enforced on every query.
 */
export function getSupabaseForUser(accessToken) {
  if (!isSupabaseConfigured()) {
    return null;
  }
  return createClient(env.supabaseUrl, env.supabaseAnonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Trusted server-side admin client (used only for verified webhooks and server-side atomic RPC calls).
 * Never exposed to the browser.
 */
export function getSupabaseAdmin() {
  if (!isSupabaseAdminConfigured()) {
    return null;
  }
  if (!adminClient) {
    adminClient = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return adminClient;
}
