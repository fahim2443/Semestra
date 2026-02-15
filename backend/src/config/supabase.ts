import { createClient } from '@supabase/supabase-js';
import { config } from './index';

// Admin client (uses service role key — can bypass RLS, manage users)
export const supabaseAdmin = createClient(
  config.supabase.url,
  config.supabase.serviceRoleKey,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

// Public client (uses anon key — for verifying user tokens)
export const supabasePublic = createClient(
  config.supabase.url,
  config.supabase.anonKey,
  { auth: { autoRefreshToken: false, persistSession: false } }
);
