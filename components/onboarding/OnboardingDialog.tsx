"use client";

import { useMemo, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { countryCodes, examBoards, languages, levels, roles, teachingSubjects, type ExamBoard, type Role, type UserProfile, cleanProfile } from "@/lib/profile/fields";
import { saveProfile } from "@/lib/profile/client";
import styles from "./onboarding.module.css";

const icon = (paths: string) => <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: paths }} />;
const roleIcons: Record<Role, React.ReactNode> = {
  // Graduation cap, family, presenter at a board, building.
  student: icon('<path d="M22 10 12 5 2 10l10 5 10-5Z"/><path d="M6 12v5c0 1.1 2.7 3 6 3s6-1.9 6-3v-5"/><path d="M22 10v6"/>'),
  parent: icon('<circle cx="8" cy="6" r="3"/><circle cx="17" cy="9" r="2"/><path d="M3 21v-3a5 5 0 0 1 10 0v3"/><path d="M14 21v-2a3 3 0 0 1 6 0v2"/>'),
  teacher: icon('<rect x="3" y="3" width="18" height="12" rx="1.5"/><path d="M7 21l3-6M17 21l-3-6"/><path d="M7 8h6M7 11h4"/>'),
  institute: icon('<path d="M3 21h18"/><path d="M5 21V9l7-5 7 5v12"/><path d="M9 21v-5h6v5"/><path d="M10 11h4"/>'),
};

/**
 * The one-time registration step after Google sign-in. It asks the basics (name, country, city,
 * language), who the person is (student, parent, teacher or institute owner), their level or
 * institute, and the exam board they want to prepare for. The newsletter box starts ticked.
 */
export function OnboardingDialog({ user, onSaved, initial, onClose, inline = false }: { user: User; onSaved: (profile: UserProfile) => void; initial?: UserProfile | null; onClose?: () => void; /** Settings shows the form in the page, not as a dialog. */ inline?: boolean }) {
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

  const [fullName, setFullName] = useState(googleName || initial?.fullName || "");
  const [role, setRole] = useState<Role | "">(initial?.role ?? "");
  const [country, setCountry] = useState(initial?.country ?? guessedCountry);
  const [city, setCity] = useState(initial?.city ?? "");
  const [language, setLanguage] = useState(initial?.language ?? "English");
  const [level, setLevel] = useState(initial?.level ?? "");
  const [institution, setInstitution] = useState(initial?.institution ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? "");
  const [subjects, setSubjects] = useState<string[]>(initial?.subjects ?? []);
  const [studentCount, setStudentCount] = useState(initial?.studentCount?.toString() ?? "");
  const [teacherCount, setTeacherCount] = useState(initial?.teacherCount?.toString() ?? "");
  // The name comes from Google; it stays editable only if Google did not send one.
  const nameLocked = Boolean(googleName);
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
    const result = cleanProfile({ fullName: nameLocked ? googleName : fullName, role, country, city, language, level, institution, phone, subjects, studentCount, teacherCount, examBoard, examBoardOther, newsletter });
    if ("error" in result) { setError(result.error); return; }
    setBusy(true);
    const problem = await saveProfile(user.id, result.profile);
    setBusy(false);
    if (problem) { setError(problem); return; }
    setSaved(true);
    onSaved(result.profile);
  }

  const [saved, setSaved] = useState(false);
  const form = <form className={inline ? `${styles.dialog} ${styles.inline}` : styles.dialog} role={inline ? undefined : "dialog"} aria-modal={inline ? undefined : true} aria-labelledby={inline ? undefined : "onboarding-title"} aria-label={inline ? "Your registration details" : undefined} onSubmit={submit} onChange={() => setSaved(false)} noValidate>
      {!inline && <header className={styles.head}>
        <div>
          <span className="eyebrow">Welcome to LearnerKits</span>
          <h1 id="onboarding-title">Help us set up your LearnerKits</h1>
          <p>A few quick answers let us prepare your own workspace: the right dashboard for your role, your exam board’s topics and the subjects you care about. It takes under a minute, and you can change it later in Settings.</p>
        </div>
      </header>}

      <section className={styles.group} aria-labelledby="group-role">
        <h2 id="group-role"><span>1</span>Who you are</h2>
        <div className={styles.roles} role="radiogroup" aria-labelledby="group-role">{roles.map((item) => <label key={item.id} className={styles.role} data-selected={role === item.id}>
          <input type="radio" name="role" value={item.id} checked={role === item.id} onChange={() => setRole(item.id)} />
          <span className={styles.roleIcon}>{roleIcons[item.id]}</span><strong>{item.label}</strong><small>{item.detail}</small>
        </label>)}</div>
      </section>

      <section className={styles.group} aria-labelledby="group-personal">
        <h2 id="group-personal"><span>2</span>Personal details</h2>
        <div className={styles.grid}>
          <label>Full name{nameLocked && <small className={styles.hint}>From your Google account</small>}<input value={fullName} onChange={(event) => setFullName(event.target.value)} autoComplete="name" maxLength={80} required disabled={nameLocked} /></label>
          <label>Phone number <small className={styles.hint}>Optional</small><input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} autoComplete="tel" placeholder="+92 300 1234567" maxLength={24} /></label>
          <label>Country<select value={country} onChange={(event) => setCountry(event.target.value)} required>
            <option value="" disabled>Choose your country</option>
            {countries.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
          </select></label>
          <label>City<input value={city} onChange={(event) => setCity(event.target.value)} autoComplete="address-level2" maxLength={80} required /></label>
          <label>Preferred language<select value={language} onChange={(event) => setLanguage(event.target.value)}>
            {languages.map((item) => <option key={item}>{item}</option>)}
          </select></label>
        </div>
      </section>

      {role && <section className={styles.group} aria-labelledby="group-study">
        <h2 id="group-study"><span>3</span>{role === "student" ? "Your studies" : role === "parent" ? "Your child’s studies" : role === "teacher" ? "Your teaching" : "Your institute"}</h2>
        <div className={styles.grid}>
          {learner && <label>{role === "student" ? "Level of study" : "Your child’s level of study"}<select value={level} onChange={(event) => setLevel(event.target.value)} required>
            <option value="" disabled>Choose a level</option>
            {levels.map((item) => <option key={item}>{item}</option>)}
          </select></label>}
          {role !== "parent" && <label>{role === "institute" ? "Institute name" : <>Current school or institute <small className={styles.hint}>Optional</small></>}<input value={institution} onChange={(event) => setInstitution(event.target.value)} autoComplete="organization" maxLength={120} required={role === "institute"} /></label>}
          {role === "institute" && <>
            <label>Number of students<input type="number" inputMode="numeric" min={0} value={studentCount} onChange={(event) => setStudentCount(event.target.value)} required /></label>
            <label>Number of teachers<input type="number" inputMode="numeric" min={0} value={teacherCount} onChange={(event) => setTeacherCount(event.target.value)} required /></label>
          </>}
        </div>
        {role === "teacher" && <fieldset className={styles.subjects}>
          <legend>Subjects you teach <small className={styles.hint}>Choose all that apply</small></legend>
          <div>{teachingSubjects.map((subject) => <label key={subject} data-selected={subjects.includes(subject)}>
            <input type="checkbox" checked={subjects.includes(subject)} onChange={(event) => setSubjects((current) => event.target.checked ? [...current, subject] : current.filter((item) => item !== subject))} />{subject}
          </label>)}</div>
        </fieldset>}
      </section>}

      <section className={styles.group} aria-labelledby="group-board">
        <h2 id="group-board"><span>{role ? 4 : 3}</span>Exam board</h2>
        <div className={styles.grid}>
          <label>{educator ? "Exam board you teach" : role === "parent" ? "Exam board your child is preparing for" : "Exam board you want to prepare for"}<select value={examBoard} onChange={(event) => setExamBoard(event.target.value as ExamBoard)} required>
            <option value="" disabled>Choose a board</option>
            {examBoards.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select></label>
          {examBoard === "other" && <label>Name of your exam board<input value={examBoardOther} onChange={(event) => setExamBoardOther(event.target.value)} placeholder="For example CBSE, WAEC or Federal Board" maxLength={80} required autoFocus={!initial} /></label>}
        </div>
      </section>

      {/* The newsletter choice is asked once here; afterwards it lives in Settings, under Emails. */}
      {!initial && <label className={styles.check}><input type="checkbox" checked={newsletter} onChange={(event) => setNewsletter(event.target.checked)} /><span>Send me the LearnerKits newsletter: new labs, exam tips and study ideas. You can unsubscribe at any time.</span></label>}

      {error && <p className={styles.error} role="alert">{error}</p>}
      {saved && inline && <p className={styles.saved} role="status">Saved. Your workspace now follows these details.</p>}
      <div className={styles.actions}>
        <button type="submit" className="button primary" disabled={busy} aria-busy={busy}>{busy ? "Saving…" : initial ? "Save changes" : "Continue"}</button>
        {onClose && <button type="button" className={styles.link} onClick={onClose}>Cancel</button>}
      </div>
    </form>;
  return inline ? form : <div className={styles.backdrop}>{form}</div>;
}
