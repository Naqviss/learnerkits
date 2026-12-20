import type { SupabaseClient } from "@supabase/supabase-js";

// Sign-in runs entirely on the device through Supabase Auth (Google), the same project as the
// LearnerKits website, so one account sees the same missions and measurements everywhere.
// These two values are public by design (the publishable key only grants what row-level security
// allows). Never put a secret/service-role key here.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const authEnabled = Boolean(supabaseUrl && supabasePublishableKey);

// Same key as the website. It also lets us tell, without loading supabase-js, whether this device
// has a session or an in-flight sign-in (the PKCE code verifier is stored under this prefix).
export const authStorageKey = "learnerkits-auth";

let client: Promise<SupabaseClient> | undefined;

/** Loads supabase-js on first use so people who never sign in don't load it. */
export function getAuthClient(): Promise<SupabaseClient> {
  if (!supabaseUrl || !supabasePublishableKey) return Promise.reject(new Error("Sign-in is not configured."));
  client ??= import("@supabase/supabase-js").then(({ createClient }) => createClient(supabaseUrl, supabasePublishableKey, {
    // The app finishes sign-in itself from the deep link (see session.ts), so the address bar is not parsed.
    auth: { flowType: "pkce", storageKey: authStorageKey, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  }));
  return client;
}

export function hasStoredAuthState(): boolean {
  try {
    for (let i = 0; i < localStorage.length; i++) if (localStorage.key(i)?.startsWith(authStorageKey)) return true;
  } catch { /* storage blocked: treat as signed out */ }
  return false;
}
