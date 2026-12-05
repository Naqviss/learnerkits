"use client";

import { useState } from "react";
import { useAuth } from "@/lib/auth/session";
import { useProfile } from "@/lib/profile/client";
import { examBoards, roles } from "@/lib/profile/fields";
import { OnboardingDialog } from "./OnboardingDialog";

/** Registration details on the Settings page, with the same form to change them. Signed-in users only. */
export function ProfileSettings() {
  const { status, session } = useAuth();
  const user = status === "signedIn" ? session?.user : undefined;
  const profile = useProfile(user?.id);
  const [editing, setEditing] = useState(false);
  if (!user || profile.status !== "ready" || !profile.profile) return null;
  const p = profile.profile;
  let country = p.country;
  try { country = new Intl.DisplayNames(["en"], { type: "region" }).of(p.country) ?? p.country; } catch { /* code is fine */ }
  const board = p.examBoard === "other" ? p.examBoardOther : examBoards.find((item) => item.id === p.examBoard)?.label;
  return <section className="card sectionCompact" aria-labelledby="profile-settings-heading">
    <h2 id="profile-settings-heading">Your registration details</h2>
    <p className="muted">{p.fullName} · {roles.find((item) => item.id === p.role)?.label} · {p.city}, {country} · {p.language}{p.level ? ` · ${p.level}` : ""}{p.institution ? ` · ${p.institution}` : ""} · Exam board: {board} · Newsletter: {p.newsletter ? "on" : "off"}</p>
    <button type="button" className="button" onClick={() => setEditing(true)}>Edit details</button>
    {editing && <OnboardingDialog user={user} initial={p} onSaved={() => setEditing(false)} onClose={() => setEditing(false)} />}
  </section>;
}
