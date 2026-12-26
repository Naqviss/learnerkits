// The shapes of content/chemistry/*.json. content/chemistry/SCHEMA.md describes them for authors and
// scripts/validate-content.mjs enforces them, so a concept that builds is one these types describe.

/** Subjects with a full curriculum behind them. Biology and Mathematics are not built yet. */
export type StudySubject = "chemistry" | "physics";
export type ConceptLevel = "igcse" | "as" | "a2";
export type PaperStyle = "mcq" | "structured" | "practical";

type QuestionBase = {
  id: string;
  q: string;
  marks: number;
  difficulty: 1 | 2 | 3;
  /** Shown after the student answers. */
  why: string;
  tier?: "supplement";
  command?: string;
  paper?: PaperStyle;
  hints?: string[];
};
export type McqQuestion = QuestionBase & { type: "mcq"; options: string[]; answer: number };
export type NumericQuestion = QuestionBase & { type: "numeric"; answer: number; unit?: string; units?: string[]; tolerance?: number; sf?: number; working: string[] };
export type MarkPoint = { text: string; any?: string[] };
export type ShortQuestion = QuestionBase & { type: "short"; points: MarkPoint[]; model: string };
export type Question = McqQuestion | NumericQuestion | ShortQuestion;

export type Section = { heading: string; body: string; tier?: "supplement" };
export type WorkedExample = { title: string; problem: string; steps: string[]; answer: string };
export type GlossaryTerm = { term: string; definition: string; markScheme: string };
export type PracticalStep = { do: string; why: string };

export type Concept = {
  id: string;
  title: string;
  level: ConceptLevel;
  summary: string;
  sections: Section[];
  worked?: WorkedExample[];
  mistakes: string[];
  glossary: GlossaryTerm[];
  practical?: { title: string; steps: PracticalStep[] };
  questions: Question[];
};

export type SyllabusNode = { ref?: string; title: string; concepts?: string[]; children?: SyllabusNode[] };
export type Syllabus = {
  id: string;
  board: string;
  level: string;
  subject: StudySubject;
  title: string;
  code: string;
  version: string;
  status: "current" | "upcoming";
  source: string;
  note?: string;
  tiers?: ("core" | "supplement")[];
  tree: SyllabusNode[];
};
