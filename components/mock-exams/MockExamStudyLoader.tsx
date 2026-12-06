"use client";

import { BrandLoader } from "@/components/navigation/BrandLoader";
import dynamic from "next/dynamic";
import { Suspense } from "react";

// Loaded only in the signed-in view of /en/mock-exams, in the browser, so the question banks stay out
// of the exported HTML that visitors and crawlers receive.
const MockExamStudy = dynamic(() => import("./MockExamStudy"), { ssr: false, loading: () => <BrandLoader label="Loading your mock exams…" /> });

export function MockExamStudyLoader() {
  return <Suspense fallback={<BrandLoader label="Loading your mock exams…" />}><MockExamStudy /></Suspense>;
}
