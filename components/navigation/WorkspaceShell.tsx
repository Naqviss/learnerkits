"use client";

import { BrandLoader } from "./BrandLoader";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { signOut, useAuth } from "@/lib/auth/session";
import { isPrivatePath, isWorkspaceLandingPath, workspaceHome, workspaceModeForPath, type WorkspaceMode } from "@/lib/auth/workspace";
import { LockScreen } from "./LockScreen";
import type { Messages } from "@/lib/i18n/getMessages";
import { LanguageSelector } from "./LanguageSelector";
import { locales } from "@/lib/i18n/config";
import { SearchBar } from "./SearchBar";
import { ThemeToggle } from "./ThemeToggle";
import { NavIcon, navIconFor } from "./NavIcon";
import { OnboardingDialog } from "@/components/onboarding/OnboardingDialog";
import { useProfile } from "@/lib/profile/client";
import { canSwitchWorkspace, roles, workspaceForRole } from "@/lib/profile/fields";
import { useAccountPlan } from "@/lib/profile/plan";
import styles from "./workspace.module.css";

const teacherHome = workspaceHome("teacher");
const subscribeToHash = (notify: () => void) => {
  window.addEventListener("hashchange", notify);
  return () => window.removeEventListener("hashchange", notify);
};

export function WorkspaceShell({ locale, m, guestNav, guestFooter, children }: {
  locale: string;
  m: Pick<Messages, "auth" | "common" | "navigation" | "search" | "settings">;
  guestNav: ReactNode;
  guestFooter: ReactNode;
  children: ReactNode;
}) {
  const { status, session } = useAuth();
  const user = status === "signedIn" ? session?.user : undefined;
  const userId = user?.id;
  const pathname = usePathname().replace(/\/$/, "");
  const hash = useSyncExternalStore(subscribeToHash, () => window.location.hash, () => "");
  const router = useRouter();
  const [preference, setPreference] = useState<{ userId: string; mode: WorkspaceMode }>();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [clientReady, setClientReady] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const profileState = useProfile(userId);
  const role = profileState.status === "ready" ? profileState.profile?.role : undefined;
  // Students and parents only ever see the student workspace; teachers and institute owners can switch.
  const lockedToStudent = role ? !canSwitchWorkspace(role) : false;
  const routeMode = workspaceModeForPath(pathname);
  const preferred = preference && preference.userId === userId ? preference.mode : undefined;
  const mode = lockedToStudent ? "student" : routeMode ?? preferred;
  const plan = useAccountPlan(userId, mode);
  const displayName = profileState.profile?.fullName || [user?.user_metadata?.full_name, user?.user_metadata?.name].find((value): value is string => typeof value === "string" && Boolean(value.trim())) || user?.email || "";
  const avatarUrl = [user?.user_metadata?.avatar_url, user?.user_metadata?.picture].find((value): value is string => typeof value === "string" && value.startsWith("https://"));
  // Production serves the canonical English homepage at `/`, while local development and
  // alternate locales use `/{locale}`. Both are public landing URLs and should open the
  // remembered workspace after a browser session is restored.
  const isLandingPath = isWorkspaceLandingPath(pathname, locale);
  const isTeacherKitLanding = pathname === "/en/teacher-kit";
  const checkingLandingSession = clientReady && status === "loading" && (isLandingPath || isTeacherKitLanding);
  const redirectingWorkspaceLanding = Boolean(user && mode && (isLandingPath || isTeacherKitLanding));

  useEffect(() => { setClientReady(true); }, []);

  useEffect(() => {
    if (!userId) {
      setPreference(undefined);
      setOpen(false);
      setCollapsed(false);
      return;
    }
    if (routeMode) {
      setPreference({ userId, mode: routeMode });
      try { localStorage.setItem(`learnerkits-workspace:${userId}`, routeMode); } catch { /* optional preference */ }
      return;
    }
    if (mode) return;
    let stored: string | null = null;
    try { stored = localStorage.getItem(`learnerkits-workspace:${userId}`); } catch { /* optional preference */ }
    const initialMode = stored === "teacher" || stored === "student" ? stored : role ? workspaceForRole(role) : workspaceModeForPath(pathname) ?? "student";
    setPreference({ userId, mode: initialMode });
    if (initialMode !== stored) {
      try { localStorage.setItem(`learnerkits-workspace:${userId}`, initialMode); } catch { /* optional preference */ }
    }
  }, [userId, mode, pathname, routeMode, role]);

  // A student or parent who opens a teacher page (an old link, a bookmark) goes to their own workspace.
  useEffect(() => {
    if (lockedToStudent && routeMode === "teacher") router.replace(workspaceHome("student"));
  }, [lockedToStudent, routeMode, router]);

  function finishOnboarding(next: WorkspaceMode) {
    if (!userId) return;
    setPreference({ userId, mode: next });
    try { localStorage.setItem(`learnerkits-workspace:${userId}`, next); } catch { /* optional preference */ }
    router.push(next === "student" && locale !== "en" ? `/${locale}/progress` : workspaceHome(next));
  }

  useEffect(() => {
    if (!userId) return;
    try { setCollapsed(localStorage.getItem(`learnerkits-sidebar:${userId}`) === "collapsed"); }
    catch { setCollapsed(false); }
  }, [userId]);

  useEffect(() => {
    if (!mode) return;
    if (isLandingPath || isTeacherKitLanding) {
      router.replace(mode === "student" && locale !== "en" ? `/${locale}/progress` : workspaceHome(mode));
    }
  }, [isLandingPath, isTeacherKitLanding, locale, mode, router]);

  useEffect(() => { setOpen(false); }, [pathname]);

  useEffect(() => {
    if (!open) return;
    closeButton.current?.focus();
    const desktop = window.matchMedia("(min-width: 1081px)");
    const onResize = () => { if (desktop.matches) setOpen(false); };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeDrawer();
    };
    desktop.addEventListener("change", onResize);
    window.addEventListener("keydown", escape);
    return () => {
      desktop.removeEventListener("change", onResize);
      window.removeEventListener("keydown", escape);
    };
  }, [open]);

  function closeDrawer() {
    setOpen(false);
    window.requestAnimationFrame(() => toggle.current?.focus());
  }

  function changeMode(next: WorkspaceMode) {
    if (!userId || next === mode) return;
    setPreference({ userId, mode: next });
    try { localStorage.setItem(`learnerkits-workspace:${userId}`, next); } catch { /* optional preference */ }
    if (open) closeDrawer();
    router.push(next === "student" && locale !== "en" ? `/${locale}/progress` : workspaceHome(next));
  }

  function toggleSidebar() {
    if (!userId) return;
    const next = !collapsed;
    setCollapsed(next);
    try { localStorage.setItem(`learnerkits-sidebar:${userId}`, next ? "collapsed" : "expanded"); } catch { /* optional preference */ }
  }

  const workspaceLinks = mode === "teacher"
    ? [["Overview", teacherHome], ["Classes & students", `${teacherHome}#classes`], ["Lessons", `${teacherHome}#lessons`], ["Subject kits", `${teacherHome}#kits`], ["Question bank & papers", `${teacherHome}#papers`], ["Assignments", `${teacherHome}#assignments`], ["Submissions", `${teacherHome}#submissions`], ["Class insights", `${teacherHome}#insights`], ["Plan & seats", `${teacherHome}#plan`]]
    : [["My classroom", workspaceHome("student")], [m.navigation.progress, `/${locale}/progress`]];
  const resources = [[m.navigation.simulations, `/${locale}/simulations`], ...(mode === "teacher"
    ? []
    : [["Exam preparation", "/en/exam-prep"], ["Mock exams", "/en/mock-exams"]]), ["Help", "/en/help"]];

  function navigationLink([label, href]: string[]) {
    const teacherSection = href.startsWith(teacherHome);
    const active = teacherSection ? `${pathname}${hash}` === href : pathname === href || pathname.startsWith(`${href}/`);
    const onClick = open ? closeDrawer : undefined;
    const content = <><span className={styles.navIcon} aria-hidden="true"><NavIcon name={navIconFor(href)} /></span><span className={styles.linkText}>{label}</span></>;
    return teacherSection
      ? <a key={href} href={href} title={collapsed ? label : undefined} aria-label={collapsed ? label : undefined} aria-current={active ? "page" : undefined} onClick={onClick}>{content}</a>
      : <Link key={href} href={href} title={collapsed ? label : undefined} aria-label={collapsed ? label : undefined} aria-current={active ? "page" : undefined} onClick={onClick}>{content}</Link>;
  }

  return <div className={user ? styles.shell : undefined} data-workspace={user ? mode ?? "loading" : undefined} data-nav-collapsed={user && collapsed ? "true" : undefined}>
    {!user && !checkingLandingSession && guestNav}
    {user && <div className={styles.sidebarArea}>
      <div className={styles.mobileBar} inert={open}>
        <button type="button" ref={toggle} className={styles.drawerToggle} aria-expanded={open} aria-controls="workspace-sidebar" onClick={() => setOpen(true)}>
          <span className={styles.menuIcon} aria-hidden="true" /> Menu
        </button>
        <Link href={workspaceHome(mode ?? "student")} className={styles.mobileBrand} aria-label="LearnerKits home"><img className={styles.brandWordmark} src="/learnerkits-logo.svg" width="150" height="32" alt="LearnerKits" /></Link>
      </div>
      {open && <div className={styles.scrim} aria-hidden="true" onClick={closeDrawer} />}
      <aside id="workspace-sidebar" className={styles.sidebar} data-open={open} aria-label="Workspace navigation" role={open ? "dialog" : undefined} aria-modal={open || undefined}>
        <div className={styles.brand}>
          <Link href={workspaceHome(mode ?? "student")} className={styles.brandLink} aria-label="LearnerKits home">
            <img className={styles.brandWordmark} src="/learnerkits-logo.svg" width="178" height="38" alt="LearnerKits" />
            <img className={styles.brandSymbol} src="/learnerkits-mark.svg" width="30" height="30" alt="LearnerKits" />
          </Link>
          <button className={styles.collapseButton} type="button" onClick={toggleSidebar} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} title={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
            <span aria-hidden="true">{collapsed ? "›" : "‹"}</span>
          </button>
          <button className={styles.drawerClose} type="button" ref={closeButton} onClick={closeDrawer} aria-label="Close workspace menu">×</button>
        </div>
        {mode && <div className={styles.sidebarScroll}>
          <SearchBar locale={locale} search={m.search} id="workspace-search" />
          <nav className={styles.navigation} aria-label={mode === "teacher" ? "Teacher navigation" : "Student navigation"}>
            <div className={styles.linkGroup}>
              <span className={styles.groupLabel}>{mode === "teacher" ? "Teaching" : "Learning"}</span>
              <div className={styles.links}>{workspaceLinks.map(navigationLink)}</div>
            </div>
            <div className={styles.linkGroup}>
              <span className={styles.groupLabel}>Resources</span>
              <div className={styles.links}>{resources.map(navigationLink)}</div>
            </div>
          </nav>
        </div>}
        <div className={styles.sidebarFooter}>
          <div className={styles.preferences}>
            <Link className={styles.settingsLink} href={`/${locale}/settings`} onClick={open ? closeDrawer : undefined}><span className={styles.navIcon} aria-hidden="true"><NavIcon name="settings" /></span>{m.navigation.settings}</Link>
            {locales.length > 1 && <LanguageSelector locale={locale} label={m.common.languageLabel} inWorkspace />}
            <ThemeToggle labels={{ toLight: `${m.settings.theme}: ${m.settings.light}`, toDark: `${m.settings.theme}: ${m.settings.dark}` }} />
          </div>
        </div>
      </aside>
    </div>}
    <div className={user ? styles.content : undefined} inert={Boolean(user && open)}>
      {checkingLandingSession && <main className={styles.authLoading} >
        <BrandLoader label="Opening LearnerKits…" />
      </main>}
      {user && mode && <header className={styles.appBar}>
        <div>
          <span className={styles.appBarLabel}>{mode === "teacher" ? "Teacher workspace" : "Student workspace"}</span>
          <strong>{mode === "teacher" ? "Teacher Kit" : "My classroom"}</strong>
        </div>
        <p className={styles.appStatus}>{m.auth.launchNotice}</p>
        <div className={styles.appBarActions}>
          {!lockedToStudent && <button type="button" className={styles.modeSwitch} onClick={() => changeMode(mode === "teacher" ? "student" : "teacher")}>{mode === "teacher" ? "Student view" : "Teacher view"}</button>}
          <Link className={styles.helpLink} href="/en/help">Help</Link>
          <Link className={styles.accountChip} href={`/${locale}/settings`} title="Your details and settings" data-clarity-mask="true">
            <span className={styles.avatar} aria-hidden="true">{avatarUrl ? <img src={avatarUrl} alt="" width={30} height={30} referrerPolicy="no-referrer" /> : displayName.charAt(0).toUpperCase()}</span>
            <span className={styles.accountText}><strong>{displayName}</strong><small>{role ? roles.find((item) => item.id === role)?.label : mode === "teacher" ? "Teacher" : "Student"}{plan ? ` · ${plan.label}` : ""}</small></span>
          </Link>
          <button type="button" className={styles.logout} disabled={signingOut} aria-busy={signingOut} onClick={async () => { setSigningOut(true); try { await signOut(); } finally { setSigningOut(false); } }}>{m.auth.signOut}</button>
        </div>
      </header>}
      {!checkingLandingSession && (!user && isPrivatePath(pathname)
        ? <LockScreen pathname={pathname} checking={status === "loading"} />
        : user && (!mode || redirectingWorkspaceLanding) ? <p className={styles.loading} role="status">Opening your dashboard…</p> : children)}
      {/* Like guestNav, render the footer until a session is known, so it is in the static HTML that
          crawlers read (its policy and editorial links are part of the site's trust signals). */}
      {!user && !checkingLandingSession && guestFooter}
    </div>
    {user && profileState.status === "missing" && <OnboardingDialog user={user} onSaved={(profile) => finishOnboarding(workspaceForRole(profile.role))} />}
  </div>;
}
