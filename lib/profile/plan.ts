"use client";

import { useEffect, useState } from "react";
import { usePremium } from "@/lib/billing/premium";
import { classroom } from "@/lib/classroom/client";
import { plans } from "@/lib/classroom/plans";
import type { PlanId } from "@/lib/classroom/types";
import type { WorkspaceMode } from "@/lib/auth/workspace";
import { readUserCache, writeUserCache } from "@/lib/cache/user-cache";

// The plan shown beside the user's name in the workspace sidebar and top bar: Premium or Free in the
// student workspace, the Teacher Kit plan (and its seat limit) in the teacher workspace.

export type AccountPlan = { label: string; detail?: string; premium: boolean };

const teacherPlans = new Map<string, PlanId | null>();

export function useAccountPlan(userId: string | undefined, mode: WorkspaceMode | undefined): AccountPlan | null {
  const premium = usePremium();
  const [teacherPlan, setTeacherPlan] = useState<PlanId | null | undefined>(() => userId ? teacherPlans.get(userId) ?? readUserCache<PlanId | null>(userId, "teacherPlan") ?? undefined : undefined);
  useEffect(() => {
    if (!userId || mode !== "teacher" || teacherPlans.has(userId)) { if (userId && teacherPlans.has(userId)) setTeacherPlan(teacherPlans.get(userId)); return; }
    let live = true;
    void classroom<{ teacher: { plan: PlanId } | null }>("me").then((result) => {
      if (!result.ok || !live) return;
      const plan = result.data.teacher?.plan ?? null;
      teacherPlans.set(userId, plan);
      writeUserCache(userId, "teacherPlan", plan);
      setTeacherPlan(plan);
    });
    return () => { live = false; };
  }, [userId, mode]);
  if (!userId || !mode) return null;
  if (mode === "teacher") {
    if (teacherPlan === undefined) return null;
    return teacherPlan ? { label: `${plans[teacherPlan].name} plan`, detail: `Teacher Kit · ${plans[teacherPlan].display}`, premium: teacherPlan !== "basic" } : { label: "Teacher Kit", detail: "Set up your classes to start", premium: false };
  }
  if (premium === "unknown") return null;
  return premium === "premium" ? { label: "Premium", detail: "AI tutor · no ads", premium: true } : { label: "Free plan", premium: false };
}
