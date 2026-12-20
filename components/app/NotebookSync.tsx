"use client";

import { useEffect } from "react";
import { useAuth } from "@/lib/auth/session";
import { startSync } from "@/lib/app/sync";

/** Keeps the notebook mirrored to the account while someone is signed in. Renders nothing. */
export function NotebookSync() {
  const { status, session } = useAuth();
  const userId = status === "signedIn" ? session?.user.id : undefined;
  useEffect(() => (userId ? startSync(userId) : undefined), [userId]);
  return null;
}
