import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { boards, courses, getSyllabus, isVerified } from "@/lib/exam-prep/catalog";
import { examPrepSeo, readableCourseName, verifiedBoardCourses } from "@/lib/exam-prep/seo";
import { mockExams } from "@/lib/mock-exams/catalog";
import { premiumEnabled } from "@/lib/billing/flags";
import { premiumPrice } from "@/lib/premium/copy";
import { Breadcrumbs, IndependenceNotice } from "@/components/exam-prep/Shell";
import { faqJsonLd, jsonLd, localizedMetadata, localizedUrl, siteName, siteUrl } from "@/lib/seo/metadata";
import styles from "@/components/exam-prep/examPrep.module.css";
import sales from "@/components/exam-prep/sales.module.css";
import { LearningHub } from "@/components/workspace/LearningHub";
import { ExamStudyLoader } from "@/components/exam-prep/ExamStudyLoader";
import { ExamQuestionPreview } from "@/components/exam-prep/ExamQuestionPreview";
import { StudySignIn } from "@/components/exam-prep/StudySignIn";
import { ExamPrepPassCard } from "@/components/exam-prep/PassPlanCards";
import { PremiumCta } from "@/components/premium/PremiumCta";

// Public sales page for Exam Prep (signed-out view). Courses and lessons themselves are for signed-in
// students and open in the study view below; this page describes them with real numbers from the
// catalog, so every figure stays true as courses are added.

export function generateStaticParams() { return [{ locale: "en" }]; }
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  if ((await params).locale !== "en") return {};
  return localizedMetadata("en", "/exam-prep", examPrepSeo.title, examPrepSeo.description, {
    englishOnly: true,
    keywords: ["science exam prep", "exam board revision", "physics exam prep", "chemistry exam prep", "interactive science revision"],
  });
}

export default async function ExamPrepPage({ params }: { params: Promise<{ locale: string }> }) {
  if ((await params).locale !== "en") notFound();
  const levels = boards.reduce((sum, board) => sum + board.levels.length, 0);
  const topics = courses.reduce((sum, course) => sum + getSyllabus(course).length, 0);
  const published = courses.filter(isVerified).length;
  const freeMocks = mockExams.filter((exam) => !exam.premium).length, premiumMocks = mockExams.length - freeMocks;

  const collection = {
    "@context": "https://schema.org",
    "@type": ["CollectionPage", "LearningResource"],
    "@id": `${localizedUrl("en", "/exam-prep")}#exam-prep`,
    name: "Science exam preparation by exam board",
    description: examPrepSeo.description,
    url: localizedUrl("en", "/exam-prep"),
    inLanguage: "en",
    isAccessibleForFree: true,
    learningResourceType: ["Revision guide", "Interactive learning resource", "Practice questions"],
    educationalUse: ["revision", "practice", "assessment"],
    about: ["Physics", "Chemistry", "Science examinations"],
    audience: { "@type": "EducationalAudience", educationalRole: ["student", "teacher"] },
    isPartOf: { "@type": "WebSite", "@id": `${siteUrl}/#website`, name: siteName },
    provider: { "@type": "Organization", "@id": `${siteUrl}/#organization`, name: siteName },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: 1,
      itemListElement: [
        { "@type": "ListItem", position: 1, item: { "@type": "LearningResource", name: "Science exam preparation for any board", url: localizedUrl("en", "/exam-prep/any-board") } },
      ],
    },
  };

  const publicContent = <main className={`container sitePage ${sales.bluePage}`}>
    <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(collection)} />
    <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(faqJsonLd("en", [...examPrepSeo.faqs]))} />
    <Breadcrumbs items={[{ name: "Exam Prep", path: "/exam-prep" }]} />

    <section className={`sitePageIntro ${sales.hero}`} aria-labelledby="exam-prep-title">
      <div>
        <span className="eyebrow">Cambridge International · Pearson Edexcel</span>
        <h1 id="exam-prep-title">Find the marks <em>you’re missing.</em></h1>
        <p className={sales.lead}>Try three physics questions and see where you lost marks. Then choose your exam board to practise the topics on your syllabus.</p>
        <div className={sales.ctaRow}><StudySignIn label="Start free with Google" /><Link className="button" href="/en/mock-exams">Try a free mock exam</Link></div>
        <ul className={sales.reassure}><li>Free account</li><li>2 full lessons free in every course</li><li>No card needed</li></ul>
        <details className={sales.parentNote}><summary>Choosing for your child?</summary><p>Open one of the two free lessons together. Ask your child to explain the worked example, then use their topic test score to decide what to revisit. <a href="#plans-heading">Compare the plans</a>.</p></details>
      </div>
      <ExamQuestionPreview />
    </section>

    <nav aria-label="Exam prep sections" className={sales.shortcuts}><a href="#inside-heading">Revision plan</a><a href="#exam-boards">Find my board</a><a href="#plans-heading">Compare plans</a><a href="#faq-heading">Questions</a></nav>
    <dl className={sales.stats} aria-label="Exam Prep in numbers">
      <div><dt>exam boards</dt><dd>{boards.length}</dd></div>
      <div><dt>qualifications, IGCSE to A Level</dt><dd>{levels}</dd></div>
      <div><dt>Chemistry and Physics courses, IGCSE to A Level</dt><dd>{courses.length}</dd></div>
      <div><dt>topic lessons</dt><dd>{topics}</dd></div>
      <div><dt>free timed mock exams</dt><dd>{freeMocks}</dd></div>
    </dl>
    <p className={sales.statNote}>{published === courses.length ? `All ${published}` : published} courses follow a board’s published specification topic by topic{published === courses.length ? "." : "; the others are labelled illustrative previews until their mapping has been checked."}</p>

    <section className={sales.section} aria-labelledby="inside-heading">
      <div className={sales.head}><span className="eyebrow">Your revision plan</span><h2 id="inside-heading">Build up to exam day, one question at a time.</h2><p>Each topic lesson is built around one idea from your specification and moves you from reading about it to using it.</p></div>
      <ol className={sales.revisionPath}>
        <li><h3>Learn the idea</h3><p>Start with a clear explanation, the mistakes that cost marks and a worked example, then learn the key terms in the wording mark schemes use.</p>
          <details><summary>Get help with a topic</summary><p>The Premium AI tutor uses your course and topic to answer follow-up questions.</p></details></li>
        <li><h3>Check your understanding</h3><p>Work through exam-style questions with hints and full explanations, then take a ten-question topic check. Your best score shows which topics to revisit.</p>
          <details><summary>Which subjects are open?</summary><p>Chemistry and Physics are open for every level on this page. Biology and Mathematics are locked until their lessons and questions are ready.</p></details></li>
        <li><h3>Rehearse exam day</h3><p>Take a timed starter mock. Review your marks and choose what to practise before your next attempt.</p>
          <details><summary>Practise the practical</summary><p>Chemistry and Physics lessons that match a LearnerKits simulation link straight to it, so you can see the idea before you answer questions on it.</p></details></li>
      </ol>
    </section>

    <section className={sales.section} id="exam-boards" aria-labelledby="boards-heading">
      <div className={sales.head}><span className="eyebrow">Boards and courses</span><h2 id="boards-heading">Find your qualification</h2><p>Chemistry and Physics are open at every level of both boards. Biology and Mathematics are locked for now. Each course follows the board’s own published specification, topic by topic.</p></div>
      <div className={sales.boards}>{boards.map((board) => {
        const verified = verifiedBoardCourses(board.id);
        return <article key={board.id} className={sales.board} style={{ "--tint": board.color } as React.CSSProperties}>
          <div className={sales.boardTop}><span aria-hidden="true">{board.icon}</span><div><h3>{board.name}</h3><p>{board.sub}</p></div></div>
          <details className={sales.boardDetails}><summary>Explore qualifications</summary><ul className={sales.levels}>{board.levels.map((level) => <li key={level.id}>{level.name.replace(" · ", " ")}</li>)}</ul>
          <p className={sales.published}>{verified.length ? <><strong>Published syllabus:</strong> {verified.map(readableCourseName).join(", ")}.</> : "All courses are illustrative previews for now."}</p></details>
        </article>;
      })}</div>
      <p className={sales.statNote}>Studying with a different board? <Link href="/en/exam-prep/any-board">Use the guide for any exam board →</Link></p>
    </section>

    <section className={sales.section} aria-labelledby="plans-heading">
      <div className={sales.head}><span className="eyebrow">Free, subject pass and Premium</span><h2 id="plans-heading">Start free. Open every lesson when you are ready.</h2><p>A free account already covers a lot. A subject pass opens one whole subject for your board. Premium opens the full worked lessons and the tutor for every topic.</p></div>
      <div className={sales.compare}>
        <article className={sales.plan}>
          <h3>Free account</h3>
          <p className={sales.price}>$0 <small>with Google sign-in</small></p>
          <ul>
            <li>Two complete sample lessons in every course, worked example and topic test included</li>
            <li>The plain-language explanation for all {topics} topics, with its simulation where one exists</li>
            <li>Every question, hint and worked explanation inside the two free subtopics</li>
            <li>{freeMocks} timed starter mock exams with instant marking</li>
            <li>Every simulation in the LearnerKits lab library</li>
          </ul>
          <div className={sales.planFoot}><StudySignIn label="Create a free account" /></div>
        </article>
        {premiumEnabled && <ExamPrepPassCard />}
        <article className={`${sales.plan} ${sales.featured}`}>
          <h3>Premium</h3>
          {premiumEnabled ? <p className={sales.price}>{premiumPrice.current} <small>/month for your first {premiumPrice.discountMonths} months, then {premiumPrice.regular}</small></p> : <p className={sales.price}>Coming soon</p>}
          <ul>
            <li>The worked example and key relationship for every topic</li>
            <li>The topic test and understanding score on every topic</li>
            <li>The AI tutor in every lesson and inside the simulations</li>
            <li>{premiumMocks} extra mock sets with harder, multi-step calculations</li>
            <li>No advertising while you study</li>
          </ul>
          <div className={sales.planFoot}>{premiumEnabled ? <PremiumCta locale="en" /> : <Link className="button" href="/en/premium">See what Premium includes</Link>}</div>
          <p className={sales.fine}>{premiumEnabled ? "Billed monthly in USD through Paddle; cancel anytime from your account menu. Under 18? Ask a parent or guardian first." : "Premium is not on sale yet. Everything in the free account is available today."}</p>
        </article>
      </div>
    </section>

    <section className={sales.section} aria-labelledby="start-heading">
      <div className={sales.head}><span className="eyebrow">Getting started</span><h2 id="start-heading">Open your first lesson in three steps</h2></div>
      <ol className={sales.steps}>
        <li><h3>Sign in with Google</h3><p>One click with the Google account you already use. There is nothing to pay and no card to enter.</p></li>
        <li><h3>Pick board, level and subject</h3><p>Use the qualification printed on your course or exam entry, such as Cambridge AS Level Chemistry 9701.</p></li>
        <li><h3>Start with a free lesson</h3><p>Two topics in every course are open in full. Or jump to the topic that worries you most and read its explanation.</p></li>
      </ol>
    </section>

    <section className={sales.section} aria-labelledby="faq-heading">
      <div className={sales.head}><span className="eyebrow">Before you sign in</span><h2 id="faq-heading">Questions students ask first</h2></div>
      <div className={styles.faqList}>{examPrepSeo.faqs.map((item) => <details key={item.q}><summary>{item.q}</summary><p>{item.a}</p></details>)}</div>
    </section>

    <section className={sales.band} aria-labelledby="band-heading">
      <div><h2 id="band-heading">Your syllabus, one topic at a time.</h2><p>Sign in free and two complete lessons in every course are yours to work through today.</p></div>
      <div className={sales.ctaRow}><StudySignIn label="Start free with Google" /></div>
    </section>

    <IndependenceNotice />
  </main>;
  return <LearningHub kind="exam-prep" title="Exam preparation" description="Choose your board and qualification, revise by topic and keep an eye on your practice scores." total={boards.length + 1} secondaryCount={4} secondaryLabel="Subjects" publicContent={publicContent}><ExamStudyLoader /></LearningHub>;
}
