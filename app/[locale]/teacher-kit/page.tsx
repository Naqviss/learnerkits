import { ClassroomTour } from "@/components/classroom/ClassroomTour";
import { TeacherWorkbench } from "@/components/classroom/TeacherWorkbench";
import sales from "@/components/classroom/teacherSales.module.css";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { planIds, plans } from "@/lib/classroom/plans";
import { breadcrumbJsonLd, faqJsonLd, jsonLd, localizedMetadata } from "@/lib/seo/metadata";
import styles from "@/components/classroom/classroom.module.css";

const title = "Teacher Kit: Lesson Planner, Question Papers & Class Assignments";
const description = "Plan science lessons with interactive simulations, build question papers from an original question bank, assign work to your classes and review results in one workspace.";
const faq = [
  { q: "How do students join my class?", a: "Each class has a join code. Students open My classroom on LearnerKits, sign in with their own Google account and enter the code." },
  { q: "Are the practice questions official exam questions?", a: "No. The question bank contains original LearnerKits practice questions and the questions you write. LearnerKits is independent and is not endorsed by any exam board." },
  { q: "Does the AI mark student work?", a: "No. Multiple-choice papers are marked against the answer key. Written responses are scored by the teacher. AI is used only to draft lesson plans, which you edit before saving." },
  { q: "How much does Teacher Kit cost?", a: "New teacher workspaces start on the Basic plan. Larger plans are not sold online yet; contact us if you need more student seats." },
];

export function generateStaticParams() { return [{ locale: "en" }]; }
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  if ((await params).locale !== "en") return {};
  return localizedMetadata("en", "/teacher-kit", title, description, { englishOnly: true });
}

export default async function TeacherKitPage({ params }: { params: Promise<{ locale: string }> }) {
  if ((await params).locale !== "en") notFound();
  return <main className={`container ${styles.page} ${sales.landing}`}>
    <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(breadcrumbJsonLd("en", [{ name: "Home", path: "/" }, { name: "Teacher Kit", path: "/teacher-kit" }]))} />
    <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(faqJsonLd("en", faq))} />
    <section className={`${styles.hero} ${sales.hero}`}>
      <div>
        <span className="eyebrow">LearnerKits · Teacher Kit</span>
        <h1>From the first class <span>to the final marks.</span></h1>
        <p>Bring students into one workspace, teach from editable lesson kits and set your own exam papers. When the answers come in, see who needs feedback and which topics deserve another lesson.</p>
        <div className={styles.row} style={{ marginTop: 18 }}>
          <Link className="button primary" href="/en/teacher-kit/dashboard">Start my teacher workspace →</Link>
          <a className={sales.demoLink} href="#sample-workspace">Try the sample workspace ↓</a>
        </div>
        <p className={styles.hint}>Basic includes 10 student seats. Joining a class? <Link href="/en/classroom">Enter as a student</Link>.</p>
      </div>
      <ClassroomTour />
    </section>
    <TeacherWorkbench />
    <section className={`section ${sales.plans}`} id="teacher-plans">
      <h2>Choose by class size</h2>
      <p className={styles.hint}>Seats are counted once per student across all of your classes. Every plan includes the full toolset. Start with Basic or contact us for a larger class.</p>
      <div className={styles.grid3}>{planIds.map((id) => <article key={id} className={`${styles.panel} ${styles.plan}`}>
        <span className={styles.badge} style={{ alignSelf: "flex-start" }}>{plans[id].name}</span>
        <strong>{plans[id].display}</strong>
        <p className={styles.hint}>{id === "basic" ? "Set up your first group and run a practice paper." : id === "famous" ? "Bring a full class into the same workspace." : "Coordinate assignments across larger groups."}</p>
        {id === "basic" ? <Link className="button primary" href="/en/teacher-kit/dashboard">Start with Basic</Link> : <Link className="button" href="/en/contact">Contact us</Link>}
      </article>)}</div>
    </section>
    <section className={sales.questions}>
      <h2>Questions teachers ask</h2>
      <div className={styles.rows}>{faq.map((item) => <details key={item.q} className={styles.item} style={{ display: "block" }}><summary style={{ cursor: "pointer", fontWeight: 760 }}>{item.q}</summary><p>{item.a}</p></details>)}</div>
    </section>
    <p className={styles.notice}>LearnerKits is an independent education platform. Exam boards do not endorse it, and the practice material is original, not official examination content.</p>
  </main>;
}
