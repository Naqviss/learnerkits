"use client";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth/session";
import { readStudy, useStudyStore } from "./store";

// Low-data mode: one switch per student, kept in this browser (the study store, name "low-data").
//
// Any study component can honour it:
//   const [lowData] = useLowData();            // inside a component; works without a userId
//   if (lowDataOn(userId)) return;             // anywhere else, for example before starting an optional download
// And any element can opt in with plain attributes, which apply while low-data mode is on:
//   data-lowdata-hide   the element is hidden (a decorative or heavy preview)
//   data-lowdata-only   the element is shown only in low-data mode (for example a text link in place of a preview)
//
// What it really changes today is listed in lowDataChanges, which the dock shows to the student word for word. Keep that list true.

const name = "low-data";

/** True when this student has low-data mode on. A plain reader for code that is not a component. */
export function lowDataOn(userId: string | null | undefined): boolean {
  return readStudy<boolean>(userId, name, false) === true;
}

/** What low-data mode does, in the words shown to the student. Keep this list true: it is the only claim made about it. */
export const lowDataChanges: readonly string[] = [
  "The link to a lab inside a lesson stops loading its page in advance, and the lab card becomes a plain text link.",
  "Animation and sliding effects are switched off in the study area (this saves battery more than data).",
];
/** Said alongside the list, so the mode never sounds like more than it is. */
export const lowDataLimit = "Lessons already load one at a time, when you open them, so this does not shrink them. We have not measured how much data it saves.";

const styleId = "learnerkits-low-data";
const css = [
  'html[data-low-data="on"]{scroll-behavior:auto!important}',
  'html[data-low-data="on"] *,html[data-low-data="on"] *::before,html[data-low-data="on"] *::after{animation:none!important;transition:none!important}',
  'html[data-low-data="on"] [data-lowdata-hide]{display:none!important}',
  'html:not([data-low-data="on"]) [data-lowdata-only]{display:none!important}',
].join("");
let users = 0;

/** Adds the rules once. They only match while the page carries data-low-data="on" (or, for data-lowdata-only, while it does not). */
function ensureStyle() {
  if (document.getElementById(styleId)) return;
  const style = document.createElement("style");
  style.id = styleId;
  style.textContent = css;
  document.head.appendChild(style);
}

/** Marks the page while at least one component wants low-data mode on, so the attribute rules above apply. */
function acquire() {
  users += 1;
  if (users === 1) document.documentElement.setAttribute("data-low-data", "on");
  return () => {
    users -= 1;
    if (users === 0) document.documentElement.removeAttribute("data-low-data");
  };
}

/**
 * Whether low-data mode is on, and how to change it. Pass the user id when you have it; without one it is read from the signed-in account.
 * While it is on, the page carries data-low-data="on" so the data-lowdata-* attributes apply.
 */
export function useLowData(userId?: string | null): [boolean, (on: boolean) => void] {
  const { session } = useAuth();
  const id = userId === undefined ? session?.user.id ?? null : userId;
  const [stored, setStored] = useStudyStore<boolean>(id, name, false);
  const on = stored === true;
  useEffect(ensureStyle, []);
  useEffect(() => (on ? acquire() : undefined), [on]);
  return [on, setStored];
}
