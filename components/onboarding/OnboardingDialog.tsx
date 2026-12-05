"use client";

import { useMemo, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { signOut } from "@/lib/auth/session";
import { countryCodes, examBoards, languages, levels, roles, type ExamBoard, type Role, type UserProfile, cleanProfile } from "@/lib/profile/fields";
import { saveProfile } from "@/lib/profile/client";
import styles from "./onboarding.module.css";

/**
 * The one-time registration step after Google sign-in. It asks the basics (name, country, city,
 * language), who the person is (student, parent, teacher or institute owner), their level or
 * institute, and the exam board they want to prepare for. The newsletter box starts ticked.
 */
export function OnboardingDialog({ user, onSaved, initial, onClose }: { user: User; onSaved: (profile: UserProfile) => void; initial?: UserProfile | null; onClose?: () => void }) {
  const metadata = user.user_metadata ?? {};
  const googleName = [metadata.full_name, metadata.name].find((value): value is string => typeof value === "string" && Boolean(value.trim())) ?? "";
  const guessedCountry = useMemo(() => {
    try { const region = new Intl.Locale(navigator.language).maximize().region; return region && countryCodes.includes(region) ? region : ""; } catch { return ""; }
  }, []);
  const countries = useMemo(() => {
    let names: Intl.DisplayNames | null = null;
    try { names = new Intl.DisplayNames(["en"], { type: "region" }); } catch { /* fall back to codes */ }
    return countryCodes.map((code) => ({ code, name: names?.of(code) ?? code })).sort((a, b) => a.name.localeCompare(b.name));
  }, []);

  const [fullName, setFullName] = useState(initial?.fullName ?? googleName);
  const [role, setRole] = useState<Role | "">(initial?.role ?? "");
  const [country, setCountry] = useState(initial?.country ?? guessedCountry);
  const [city, setCity] = useState(initial?.city ?? "");
  const [language, setLanguage] = useState(initial?.language ?? "English");
  const [level, setLevel] = useState(initial?.level ?? "");
  const [institution, setInstitution] = useState(initial?.institution ?? "");
  const [examBoard, setExamBoard] = useState<ExamBoard | "">(initial?.examBoard ?? "");
  const [examBoardOther, setExamBoardOther] = useState(initial?.examBoardOther ?? "");
  const [newsletter, setNewsletter] = useState(initial?.newsletter ?? true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const learner = role === "student" || role === "parent";
  const educator = role === "teacher" || role === "institute";

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    const result = cleanProfile({ fullName, role, country, city, language, level, institution, examBoard, examBoardOther, newsletter });
    if ("error" in result) { setError(result.error); return; }
    setBusy(true);
    const problem = await saveProfile(user.id, result.profile);
    setBusy(false);
    if (problem) { setError(problem); return; }
    onSaved(result.profile);
  }

  return <div className={styles.backdrop}>
    <form className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="onboarding-title" onSubmit={submit} noValidate>
      <header>
        <span className="eyebrow">{initial ? "Your details" : "One last step"}</span>
        <h1 id="onboarding-title">{initial ? "Edit your registration details" : "Tell us about yourself"}</h1>
        <p>We use this to open the right workspace and suggest the right exam board. It takes under a minute, and you can change it later in Settings.</p>
      </header>

      <fieldset className={styles.roles}>
        <legend>I am a…</legend>
        <div>{roles.map((item) => <label key={item.id} className={styles.role} data-selected={role === item.id}>
          <input type="radio" name="role" value={item.id} checked={role === item.id} onChange={() => setRole(item.id)} />
          <strong>{item.label}</strong><small>{item.detail}</small>
        </label>)}</div>
      </fieldset>

      <div className={styles.grid}>
        <label>Full name<input value={fullName} onChange={(event) => setFullName(event.target.value)} autoComplete="name" maxLength={80} required /></label>
        <label>Country<select value={country} onChange={(event) => setCountry(event.target.value)} required>
          <option value="" disabled>Choose your country</option>
          {countries.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
        </select></label>
        <label>City<input value={city} onChange={(event) => setCity(event.target.value)} autoComplete="address-level2" maxLength={80} required /></label>
        <label>Preferred language<select value={language} onChange={(event) => setLanguage(event.target.value)}>
          {languages.map((item) => <option key={item}>{item}</option>)}
        </select></label>
        {learner && <label>{role === "student" ? "Level of study" : "Your child’s level of study"}<select value={level} onChange={(event) => setLevel(event.target.value)} required>
          <option value="" disabled>Choose a level</option>
          {levels.map((item) => <option key={item}>{item}</option>)}
        </select></label>}
        {educator && <label>{role === "institute" ? "Institute name" : "School or institute (optional)"}<input value={institution} onChange={(event) => setInstitution(event.target.value)} autoComplete="organization" maxLength={120} required={role === "institute"} /></label>}
        <label>{educator ? "Exam board you teach" : role === "parent" ? "Exam board your child is preparing for" : "Exam board you want to prepare for"}<select value={examBoard} onChange={(event) => setExamBoard(event.target.value as ExamBoard)} required>
          <option value="" disabled>Choose a board</option>
          {examBoards.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select></label>
        {examBoard === "other" && <label>Name of your exam board<input value={examBoardOther} onChange={(event) => setExamBoardOther(event.target.value)} placeholder="For example CBSE, WAEC or Federal Board" maxLength={80} required autoFocus /></label>}
      </div>

      <label className={styles.check}><input type="checkbox" checked={newsletter} onChange={(event) => setNewsletter(event.target.checked)} /><span>Send me the LearnerKits newsletter: new labs, exam tips and study ideas. You can unsubscribe at any time.</span></label>

      {error && <p className={styles.error} role="alert">{error}</p>}
      <div className={styles.actions}>
        <button type="submit" className="button primary" disabled={busy} aria-busy={busy}>{busy ? "Saving…" : "Continue"}</button>
        {onClose ? <button type="button" className={styles.link} onClick={onClose}>Cancel</button> : <button type="button" className={styles.link} onClick={() => void signOut()}>Sign out</button>}
      </div>
    </form>
  </div>;
}
