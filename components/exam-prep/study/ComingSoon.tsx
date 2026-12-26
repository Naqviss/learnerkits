"use client";
import Link from "next/link";
import type { StudyContext } from "@/lib/study/context";
import { studyHref } from "@/lib/exam-prep/study";
import { FeatureGate } from "./FeatureGate";
import styles from "./comingSoon.module.css";

/**
 * Two ideas that need a service we have not built (a messaging line and a teacher inbox). They are shown so students can see what is planned,
 * but nothing here sends, stores or collects anything: no phone number is asked for and no question can be submitted.
 */
export function ComingSoonCards({ ctx }: { ctx: StudyContext }) {
  return <div className={styles.grid}>
    <article className={styles.card} aria-labelledby="soon-whatsapp">
      <span className={styles.tag}>Not available yet</span>
      <h3 id="soon-whatsapp">A daily question on WhatsApp</h3>
      <p>The idea: one short question from your course each morning, sent to your phone, with the answer after you reply. It needs a messaging service we have not set up, so it is switched off. We are not collecting phone numbers and nothing will be sent to you.</p>
      <div className={styles.actions}>
        <Link className="button" href={studyHref({ ...ctx.course, view: "plan" })}>Use today’s plan instead →</Link>
      </div>
    </article>
    <FeatureGate ctx={ctx} feature="askTeacher" pitch="Send a question to a teacher and get a written answer back. It is planned as part of a subject pass and is not open yet.">
      <article className={styles.card} aria-labelledby="soon-teacher">
        <span className={styles.tag}>Not available yet</span>
        <h3 id="soon-teacher">Ask a teacher</h3>
        <p>The idea: stuck on a question, send it to a teacher and get a written answer. We do not have teachers answering questions yet, so there is no form to fill in and nothing can be submitted. It will be included with your subject pass when it opens.</p>
        <div className={styles.actions}>
          <Link className="button" href="/en/contact">Tell us you want this →</Link>
        </div>
      </article>
    </FeatureGate>
  </div>;
}
