import { getBoard, getLevel, getSubject, isVerified, liveSubjects, type Course } from "@/lib/exam-prep/catalog";
import { formatPrice, launchCents, launchEndsOn, launchPercent, packageTiers, subjectPassListCents, tierCents } from "@/lib/study/pricing";
import { formatEnd } from "@/lib/study/sittings";

export const examPrepSeo = {
  title: "Science Exam Prep by Exam Board",
  description: "Prepare for Cambridge and Pearson Edexcel science exams with structured lessons, interactive labs, topic checks, AI help and saved activity progress.",
  answer: "LearnerKits is a complete science learning and exam-preparation platform organised by board, qualification, subject and syllabus topic. Students can explore concepts interactively, check their understanding, save supported activity progress and ask a topic-aware AI tutor for help.",
  faqs: [
    {
      q: "Do I need an account to use Exam Prep?",
      a: "Yes, a free one. Signing in with Google costs nothing and needs no card, and it opens the first two subtopics of every course in full, the free study tools and the starter mock exams. A subject pass or a package opens the rest. The simulations themselves stay open to everyone without an account.",
    },
    {
      q: "What does an Exam Prep subject pass cost, and what does it open?",
      a: `A subject pass opens every subtopic of one subject, Chemistry or Physics, for your board and level, with timed paper practice, graph skills and an exam readiness estimate. It lists at ${formatPrice(subjectPassListCents.monthly)} a month or ${formatPrice(subjectPassListCents.once)} paid once until your exam. Until ${formatEnd(launchEndsOn)} a ${launchPercent}% launch offer applies, so you pay ${formatPrice(launchCents(subjectPassListCents.monthly))} or ${formatPrice(launchCents(subjectPassListCents.once))}. You choose it after signing in, under Plans and pricing inside a course.`,
    },
    {
      q: "I do not have an exam board. Can I still pay for just what I need?",
      a: `Yes. A package opens exactly the topics you choose, from the Chemistry and Physics topic library. It is sold by size: up to 5 topics, 6 to 12 topics, or 13 or more. With the launch offer, which runs until ${formatEnd(launchEndsOn)}, the three sizes cost ${packageTiers.map((tier) => formatPrice(tierCents(tier, "once"))).join(", ")} for 6 months or ${packageTiers.map((tier) => formatPrice(tierCents(tier, "monthly"))).join(", ")} a month. After that date they cost ${packageTiers.map((tier) => formatPrice(tier.listCents.once)).join(", ")} or ${packageTiers.map((tier) => formatPrice(tier.listCents.monthly)).join(", ")}.`,
    },
    {
      q: "Which exam boards can I revise with on LearnerKits?",
      a: "LearnerKits has pathways for two boards: Cambridge International (IGCSE, O Level, AS and A Level) and Pearson Edexcel (GCSE, International GCSE and International A Level), plus a board-neutral route for other curricula. Published syllabus coverage varies by board and level, and previews are clearly labelled.",
    },
    {
      q: "Which exam-prep subjects are available?",
      a: "Chemistry and Physics are open now for every qualification on both boards, from Cambridge IGCSE and O Level to AS and A Level, and from Pearson Edexcel GCSE and International GCSE to International AS and A Level. Biology and Mathematics are locked until their lessons and questions are ready. Each course follows the board’s own syllabus, so you can revise the exact part of the specification you need, and lessons link to an interactive lab where one matches.",
    },
    {
      q: "How does interactive exam preparation work?",
      a: "Choose your board, qualification and subject. Read the lesson and worked examples, use the linked interactive lab where one is available, work through exam-style questions with hints and full explanations, then take a scored topic check.",
    },
    {
      q: "Can LearnerKits help when I do not understand a topic?",
      a: "Yes. Premium learners can ask the AI science tutor questions inside a simulation. The tutor receives the current simulation and topic context, while interactive controls let every learner test the idea visually.",
    },
    {
      q: "Does LearnerKits save my learning progress?",
      a: "Supported activities and subject notebooks save completed missions, evidence and scores in the current browser. This on-device progress does not yet sync automatically across browsers or devices.",
    },
    {
      q: "Is LearnerKits affiliated with an exam board?",
      a: "No. LearnerKits is an independent learning platform. Exam-board names identify the relevant curriculum, while the lessons, simulations and practice materials are original LearnerKits resources.",
    },
  ],
} as const;

type BoardSeo = {
  title: string;
  description: string;
  lead: string;
  overview: string;
};

const boardSeo: Record<string, BoardSeo> = {
  cambridge: {
    title: "Cambridge IGCSE & A Level Science Exam Prep",
    description: "Revise Cambridge IGCSE, AS and A Level science with syllabus lessons, interactive labs, topic checks, AI help and saved activity progress.",
    lead: "Prepare for Cambridge science exams by moving from the exact qualification and subject you study to a focused syllabus topic, interactive lab and practice task.",
    overview: "Choose IGCSE, O Level, AS Level or A Level. Chemistry and Physics are open at all four levels, with each course built from the published 2026–2028 IGCSE and O Level and 2025–2027 AS and A Level syllabuses. Biology and Mathematics are locked for now.",
  },
  pearson: {
    title: "Edexcel Physics & Chemistry Exam Prep: GCSE to International A Level",
    description: "Prepare for Edexcel GCSE, International GCSE and International AS and A Level Physics and Chemistry by topic with lessons, practice questions and topic checks.",
    lead: "Revise Pearson Edexcel science through a clear path from qualification to unit, concept lesson, interactive experiment and practice question.",
    overview: "Choose International GCSE, GCSE, International AS or International A Level. Chemistry and Physics are open at every level: GCSE (1CH0, 1PH0), International GCSE (4CH1, 4PH1), and International AS and A Level (WCH11 to WCH16, WPH11 to WPH16), organised by the specification’s own topics and units. Biology and Mathematics are locked for now.",
  },
  aqa: {
    title: "AQA GCSE & A Level Physics Exam Prep",
    description: "Revise AQA GCSE and A Level Physics by specification topic with lessons, interactive labs, topic checks, AI help and saved activity progress.",
    lead: "Prepare for AQA Physics by selecting GCSE, AS or A Level and revising one specification topic at a time with explanations, experiments and practice.",
    overview: "Choose GCSE, AS Level or A Level. Verified LearnerKits pathways currently cover AQA GCSE Physics and A Level Physics; AS and Chemistry pathways remain labelled previews until their syllabus mapping is verified.",
  },
  ib: {
    title: "IB Diploma Physics SL & HL Exam Prep",
    description: "Prepare for IB Diploma Physics at SL or HL with theme-based lessons, interactive labs, topic checks, AI help and saved activity progress.",
    lead: "Revise IB Diploma Physics through its themes, using short explanations and interactive models to connect equations with observable behaviour.",
    overview: "Choose Diploma Programme Standard Level or Higher Level. LearnerKits organises verified Physics coverage around the five IB themes: space, time and motion; particulate matter; waves; fields; and nuclear and quantum physics.",
  },
};

export function getBoardSeo(boardId: string) {
  const board = getBoard(boardId);
  if (!board) return undefined;
  return boardSeo[boardId] ?? {
    title: `${board.name} Science Exam Prep`,
    description: `Prepare for ${board.name} science exams with topic-based Physics, Chemistry, Biology and Mathematics revision, interactive labs and practice questions.`,
    lead: `Prepare for ${board.name} science exams with focused lessons, interactive experiments and practice.`,
    overview: `Choose the ${board.name} qualification and subject that match your course.`,
  };
}

export function verifiedBoardCourses(boardId: string): Course[] {
  const board = getBoard(boardId);
  if (!board) return [];
  return board.levels.flatMap((level) => liveSubjects
    .map((subject) => ({ board: boardId, level: level.id, subject: subject.id }))
    .filter(isVerified));
}

export function readableCourseName(course: Course) {
  const level = getLevel(course.board, course.level)?.name.replace(" · ", " ") ?? course.level;
  const subject = getSubject(course.subject)?.name ?? course.subject;
  return `${level} ${subject}`;
}

export function boardFaqs(boardId: string) {
  const board = getBoard(boardId);
  if (!board) return [];
  const verified = verifiedBoardCourses(boardId);
  const coverage = verified.length
    ? `Current verified pathways are ${verified.map(readableCourseName).join(", ")}. Preview pathways are labelled separately so students can distinguish them from checked syllabus mappings.`
    : "The current pathways are illustrative previews. They are clearly labelled and will remain excluded from search indexing until their syllabus mappings have been checked.";
  const levels = board.levels.map((level) => level.name.replace(" · ", " ")).join(", ");
  return [
    {
      q: `What ${board.short} exam-prep courses are available?`,
      a: coverage,
    },
    {
      q: `Which ${board.short} levels can I browse?`,
      a: `You can browse ${levels}. Select your level first, then choose Physics, Chemistry, Biology or Mathematics to see the available topic sequence.`,
    },
    {
      q: `How should I use LearnerKits for ${board.short} revision?`,
      a: "Start with the topic you are studying, read the concise explanation, use the linked interactive lab where available, answer the check question and then practise with the relevant paper or mock-exam material.",
    },
    {
      q: `Are these official ${board.short} resources?`,
      a: `No. LearnerKits is independent and is not affiliated with or endorsed by ${board.name}. The board name identifies the curriculum; the learning and practice resources are original LearnerKits materials.`,
    },
    {
      q: `Can I get AI help while revising ${board.short} topics?`,
      a: "Premium learners can open the AI science tutor inside a simulation and ask questions with the current topic context. AI answers can be wrong, so important facts should still be checked with a teacher or trusted source.",
    },
    {
      q: "Where is my activity progress saved?",
      a: "Supported missions, evidence and scores are saved in the current browser. They can be lost if browser data is cleared and do not currently sync automatically to another device.",
    },
  ];
}
