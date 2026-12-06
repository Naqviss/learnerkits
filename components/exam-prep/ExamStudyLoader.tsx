"use client";

import { BrandLoader } from "@/components/navigation/BrandLoader";
import dynamic from "next/dynamic";
import { Suspense } from "react";

// Loaded only in the signed-in view of /en/exam-prep, in the browser. The lessons, question banks
// and syllabus lists stay out of the exported HTML that visitors and crawlers receive.
const ExamStudy = dynamic(() => import("./ExamStudy"), { ssr: false, loading: () => <BrandLoader label="Loading your exam prep…" /> });

export function ExamStudyLoader() {
  return <Suspense fallback={<BrandLoader label="Loading your exam prep…" />}><ExamStudy /></Suspense>;
}
