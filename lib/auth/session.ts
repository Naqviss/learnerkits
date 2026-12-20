import { useSyncExternalStore } from "react";
import type { Session } from "@supabase/supabase-js";
import { Capacitor } from "@capacitor/core";
import { authEnabled, authStorageKey, getAuthClient, hasStoredAuthState } from "./client";
import { clearNotebook } from "@/lib/app/notebook";

// One shared sign-in state for every component.
export type AuthState = { status: "loading" | "signedOut" | "signedIn"; session: Session | null; failed: boolean };

const serverState: AuthState = { status: "loading", session: null, failed: false };
let state = serverState;
const listeners = new Set<() => void>();
let started = false;
let connecting: Promise<void> | undefined;

// Google refuses to sign in inside an embedded WebView, so the app opens the system browser and
// Google/Supabase send the person back through this link (an intent filter in AndroidManifest.xml
// maps it to the app). The same address must be in Supabase → Authentication → Redirect URLs.
export const appRedirect = "com.learnerkits.app://auth";
const isNative = () => typeof window !== "undefined" && Capacitor.isNativePlatform();

function update(next: Partial<AuthState>) {
  state = { ...state, ...next };
  for (const listener of listeners) listener();
}

function connect() {
  connecting ??= getAuthClient().then((client) => {
    client.auth.onAuthStateChange((_event, session) => update({ status: session ? "signedIn" : "signedOut", session }));
  }).catch(() => {
    connecting = undefined;
    update({ status: "signedOut", session: null });
  });
  return connecting;
}

/** The session supabase-js saved on this device, if it can still be refreshed. */
function storedSession(): Session | null {
  try {
    const raw = localStorage.getItem(authStorageKey);
    if (!raw) return null;
    const session = JSON.parse(raw) as Session;
    return session?.user?.id && session.refresh_token ? session : null;
  } catch { return null; }
}

/** Finishes a Google sign-in when Android hands the app its redirect link. */
async function finishSignIn(link: string) {
  if (!link.startsWith(appRedirect)) return;
  try { await (await import("@capacitor/browser")).Browser.close(); } catch { /* already closed */ }
  const params = new URL(link).searchParams;
  const code = params.get("code");
  if (!code) { update({ failed: true }); return; }
  try {
    await connect();
    const { error } = await (await getAuthClient()).auth.exchangeCodeForSession(code);
    if (error) throw error;
  } catch { update({ failed: true }); }
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  if (!authEnabled) { update({ status: "signedOut" }); return; }
  if (isNative()) void import("@capacitor/app").then(({ App }) => App.addListener("appUrlOpen", ({ url }) => { void finishSignIn(url); }));
  // Only load supabase-js when this device has a session or a sign-in in progress. A saved session
  // counts as signed in straight away, so the notebook opens without waiting; connect() confirms it.
  if (hasStoredAuthState()) {
    const saved = storedSession();
    if (saved) update({ status: "signedIn", session: saved });
    void connect();
  } else update({ status: "signedOut" });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  start();
  return () => { listeners.delete(listener); };
}

export function useAuth(): AuthState {
  return useSyncExternalStore(subscribe, () => state, () => serverState);
}

export function clearAuthFailure() { update({ failed: false }); }

/** Opens Google sign-in: the system browser in the app, the same tab on the web. */
export async function signInWithGoogle() {
  update({ failed: false });
  try {
    const client = await getAuthClient();
    await connect();
    if (isNative()) {
      const { data, error } = await client.auth.signInWithOAuth({ provider: "google", options: { redirectTo: appRedirect, skipBrowserRedirect: true } });
      if (error || !data.url) throw error ?? new Error("no sign-in address");
      await (await import("@capacitor/browser")).Browser.open({ url: data.url });
    } else {
      const returnTo = new URL(window.location.href);
      returnTo.search = ""; returnTo.hash = "";
      const { error } = await client.auth.signInWithOAuth({ provider: "google", options: { redirectTo: returnTo.toString() } });
      if (error) throw error;
    }
  } catch {
    update({ failed: true });
    throw new Error("sign-in failed");
  }
}

export async function signOut() {
  try {
    const client = await getAuthClient();
    const { error } = await client.auth.signOut();
    // Offline or the server rejected the request: still forget the session on this device.
    if (error) await client.auth.signOut({ scope: "local" });
  } catch {
    // The local state is cleared below even if Supabase cannot be reached.
  } finally {
    // The notebook on this device belongs to the account, so it leaves with the session.
    clearNotebook();
    update({ status: "signedOut", session: null, failed: false });
  }
}
