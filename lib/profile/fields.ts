// Registration form options and validation, shared by the onboarding dialog (browser) and the
// "saveProfile" action of POST /api/classroom (Worker). No React or server imports here.

export const roles = [
  { id: "student", label: "Student", detail: "I am studying for school or exams" },
  { id: "parent", label: "Parent", detail: "I support my child’s learning" },
  { id: "teacher", label: "Teacher", detail: "I teach classes or tutor students" },
  { id: "institute", label: "Institute owner", detail: "I run a school, academy or tuition centre" },
] as const;
export type Role = (typeof roles)[number]["id"];

/** Students and parents get the student workspace only; teachers and institute owners start in the teacher workspace. */
export const workspaceForRole = (role: Role) => (role === "teacher" || role === "institute" ? "teacher" : "student");
export const canSwitchWorkspace = (role: Role) => role === "teacher" || role === "institute";

export const examBoards = [
  { id: "cambridge", label: "Cambridge International" },
  { id: "pearson", label: "Pearson Edexcel" },
  { id: "aqa", label: "AQA" },
  { id: "ib", label: "International Baccalaureate (IB)" },
  { id: "other", label: "Other board" },
  { id: "undecided", label: "Not sure yet" },
] as const;
export type ExamBoard = (typeof examBoards)[number]["id"];

export const levels = ["Primary / elementary", "Middle school (grades 6–8)", "GCSE / IGCSE / O Level", "AS / A Level", "IB Diploma", "High school (grades 9–12)", "University", "Other"] as const;

export const teachingSubjects = ["Physics", "Chemistry", "Biology", "Mathematics", "Environmental science", "Geography / Earth science", "Space science", "General science", "Other"] as const;

export const languages = ["English", "Arabic", "Bengali", "Chinese", "French", "German", "Hindi", "Indonesian", "Japanese", "Korean", "Malay", "Portuguese", "Russian", "Spanish", "Swahili", "Turkish", "Urdu", "Vietnamese", "Other"] as const;

// ISO 3166-1 alpha-2 codes; the dialog shows each as a country name with Intl.DisplayNames.
export const countryCodes = "AF AL DZ AD AO AG AR AM AU AT AZ BS BH BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI CV KH CM CA CF TD CL CN CO KM CG CD CR CI HR CU CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY HT HN HK HU IS IN ID IR IQ IE IL IT JM JP JO KZ KE KI KW KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MR MU MX FM MD MC MN ME MA MZ MM NA NR NP NL NZ NI NE NG KP MK NO OM PK PW PS PA PG PY PE PH PL PT PR QA RO RU RW KN LC VC WS SM ST SA SN RS SC SL SG SK SI SB SO ZA KR SS ES LK SD SR SE CH SY TW TJ TZ TH TL TG TO TT TN TR TM TV UG UA AE GB US UY UZ VU VA VE VN YE ZM ZW".split(" ");

export type UserProfile = {
  fullName: string;
  role: Role;
  country: string;
  city: string;
  language: string;
  level: string | null;
  institution: string | null;
  phone: string | null;
  subjects: string[];
  studentCount: number | null;
  teacherCount: number | null;
  examBoard: ExamBoard;
  examBoardOther: string | null;
  newsletter: boolean;
};

const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const oneOf = <T extends string>(value: unknown, options: readonly T[]) => (options as readonly unknown[]).includes(value) ? value as T : undefined;

/** Validates a submitted registration form. Returns the clean profile, or the first problem to show. */
export function cleanProfile(raw: unknown): { profile: UserProfile } | { error: string } {
  const body = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const fullName = text(body.fullName, 80);
  const role = oneOf(body.role, roles.map((item) => item.id));
  const country = oneOf(body.country, countryCodes);
  const city = text(body.city, 80);
  const language = oneOf(body.language, languages);
  const examBoard = oneOf(body.examBoard, examBoards.map((item) => item.id));
  const examBoardOther = text(body.examBoardOther, 80);
  const level = oneOf(body.level, levels) ?? null;
  const institution = text(body.institution, 120);
  const phone = text(body.phone, 24);
  const subjects = Array.isArray(body.subjects) ? [...new Set(body.subjects.filter((item): item is string => (teachingSubjects as readonly string[]).includes(item as string)))] : [];
  const count = (value: unknown, max: number) => { const n = typeof value === "number" ? value : Number.parseInt(String(value ?? ""), 10); return Number.isInteger(n) && n >= 0 && n <= max ? n : null; };
  const studentCount = count(body.studentCount, 1000000);
  const teacherCount = count(body.teacherCount, 100000);
  if (!fullName) return { error: "Please enter your name." };
  if (!role) return { error: "Please choose whether you are a student, parent, teacher or institute owner." };
  if (!country) return { error: "Please choose your country." };
  if (!city) return { error: "Please enter your city." };
  if (!language) return { error: "Please choose your preferred language." };
  if ((role === "student" || role === "parent") && !level) return { error: role === "student" ? "Please choose your level of study." : "Please choose your child’s level of study." };
  if (role === "institute" && !institution) return { error: "Please enter the name of your institute." };
  if (phone && !/^\+?[0-9 ()-]{6,24}$/.test(phone)) return { error: "Please enter a valid phone number, for example +92 300 1234567." };
  if (role === "teacher" && !subjects.length) return { error: "Please choose at least one subject you teach." };
  if (role === "institute" && (studentCount === null || teacherCount === null)) return { error: "Please enter how many students and teachers your institute has." };
  if (!examBoard) return { error: "Please choose the exam board you want to prepare for." };
  if (examBoard === "other" && !examBoardOther) return { error: "Please type the name of your exam board." };
  return {
    profile: {
      fullName, role, country, city, language,
      level: role === "student" || role === "parent" ? level : null,
      institution: role === "parent" ? null : institution || null,
      phone: phone || null,
      subjects: role === "teacher" ? subjects : [],
      studentCount: role === "institute" ? studentCount : null,
      teacherCount: role === "institute" ? teacherCount : null,
      examBoard, examBoardOther: examBoard === "other" ? examBoardOther : null,
      newsletter: body.newsletter !== false,
    },
  };
}
