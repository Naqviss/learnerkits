export type WorkspaceMode = "student" | "teacher";

export function workspaceHome(mode: WorkspaceMode) {
  return mode === "teacher" ? "/en/teacher-kit/dashboard" : "/en/classroom";
}

export function isWorkspaceLandingPath(pathname: string, locale: string) {
  const normalized = pathname === "/" ? "" : pathname.replace(/\/$/, "");
  return normalized === "" || normalized === `/${locale}`;
}

export function workspaceModeForPath(pathname: string): WorkspaceMode | null {
  const [, , section, page] = pathname.split("/");
  if (section === "teacher-kit" && page === "dashboard") return "teacher";
  if (section === "classroom" || section === "progress") return "student";
  return null;
}

export function workspaceRedirect(pathname: string, mode: WorkspaceMode) {
  const routeMode = workspaceModeForPath(pathname);
  if (!routeMode || routeMode === mode) return null;
  if (mode === "teacher" && pathname.split("/")[2] === "progress") return `${workspaceHome(mode)}#insights`;
  return workspaceHome(mode);
}

/** Screens built on the signed-in user's own data: signed-out visitors see a sign-in lock screen instead. */
export function isPrivatePath(pathname: string) {
  const [, , section, page] = pathname.replace(/\/$/, "").split("/");
  return section === "settings" || section === "progress" || section === "classroom" || (section === "teacher-kit" && page === "dashboard");
}
