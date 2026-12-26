// Validates content/<subject> (manifest, concepts, syllabi) and regenerates the concept loader map for that subject.
//   node scripts/validate-content.mjs                       check every subject, write lib/content/<subject>/loaders.generated.ts
//   node scripts/validate-content.mjs physics               one subject only (chemistry | physics)
//   node scripts/validate-content.mjs physics --check       check only (used by the tests and by authors; writes nothing)
// Exports validateContent(subject), validateChemistry() and validatePhysics() so the tests run the same checks.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const subjectNames = ["chemistry", "physics"];
const idPatterns = { chemistry: /^[a-z0-9-]+$/, physics: /^phy-[a-z0-9-]+$/ };

const levels = ["igcse", "as", "a2"];
const types = ["mcq", "numeric", "short"];
const papers = ["mcq", "structured", "practical"];
const commands = ["state", "describe", "explain", "calculate", "suggest", "deduce", "outline", "compare", "give", "identify", "name", "define", "predict", "draw", "determine", "complete", "plan", "evaluate", "justify", "write", "sketch", "show", "label", "classify", "discuss", "estimate", "measure", "derive", "verify", "comment", "analyse", "plot", "record", "distinguish", "convert", "express", "design", "investigate", "list", "find", "recall", "annotate", "illustrate"];

// Formulae typed without Unicode subscripts would render inconsistently, so they are errors.
// Options are shuffled for the student. In `why` and `hints` an ordinal ("the first option", "the last answer") is rewritten to
// the option's new letter at runtime (relabelOptions in lib/content/chemistry/check.ts), so it is allowed there. A letter, "option 2"
// or a list of ordinals ("the first and third options") cannot be rewritten, and an ordinal in the question or an option is meaningless.
const ordinalWord = "(?:first|second|third|fourth|last)";
const ordinalOption = new RegExp(`\\b(?:the\\s+)?${ordinalWord}\\s+(?:option|answer|choice)\\b`, "i");
// Ordinals that relabelOptions cannot rewrite: "the first wrong option", "the last two pairs", "the second equation", "the third row".
const ordinalOther = new RegExp(`\\b(?:the\\s+)?${ordinalWord}\\s+(?:(?:two|three)\\s+)?(?:(?:wrong|incorrect|correct|right|other|remaining)\\s+)?(?:options?|answers?|choices?|statements?|equations?|pairs?|rows?|tables?|sets?|diagrams?|methods?|formulae?|structures?|products?|reactions?|graphs?|lines?|curves?)\\b`, "i");
const rewritable = new RegExp(`\\b(?:the\\s+)?${ordinalWord}\\s+(?:option|answer|choice)\\b`, "i");
const unrewritable = new RegExp(`\\b(?:options?|answers?|choices?)\\s+\\(?[A-D]\\)?(?![a-z-])|\\(\\s*[A-D]\\s*\\)|\\boptions?\\s+\\d\\b|\\b${ordinalWord}\\s+(?:and|or)\\s+(?:the\\s+)?${ordinalWord}\\s+(?:option|answer|choice)s?\\b|\\b${ordinalWord}\\s+(?:two|three)\\s+(?:options|answers|choices)\\b`, "i");
const asciiFormula = /(?<![A-Za-z0-9₀-₉])(?:H2O2|H2O|CO2|SO2|SO3|O2|H2|N2|Cl2|Br2|I2|F2|NH3|CH4|H2SO4|HNO3|NO2|N2O4|N2O|Ca\(OH\)2|CaCO3|CuSO4|Na2CO3|Na2O|Al2O3|Fe2O3|MgCl2|CaCl2|C2H4|C2H6|C3H8|C2H5OH|CH3COOH|H2CO3|PbBr2|TiO2|SiO2|P4O10|NO3|SO4|CO3|OH2|NH4)(?![A-Za-z0-9₀-₉])/;
const htmlTag = /<\/?(?:sub|sup|b|i|em|strong|br|span)\b/i;
const badChar = /[\^_]|\\\(|\$\$/;
const chargeAscii = /(?<![A-Za-z0-9])(?:[A-Z][a-z]?|\))\d[+-](?![A-Za-z0-9])/;
// Physics notation: units, powers of ten and subscripts are written with Unicode (m s⁻¹, 3.0 × 10⁸, R₁), never typed with ^ or hyphens.
const physicsAscii = [
  [/(?<![A-Za-z0-9])(?:m|s|kg|K|mol|C|A|V|J|W|N|T|Hz|g|cm|mm|rad|eV|Pa)[-−][1-9](?![0-9A-Za-z])/, "a unit power typed with a hyphen; write m s⁻¹, kg m⁻³, J kg⁻¹ K⁻¹"],
  [/\d\s*[x*]\s*10(?:\^|[-−]\d|[1-9]\d?\b)|×\s*10[-−]\d/i, "a power of ten typed in plain text; write 3.0 × 10⁸ or 1.6 × 10⁻¹⁹"],
  [/(?<![A-Za-z0-9₀-₉])(?:\d+(?:\.\d+)?\s*)?(?:m|cm|mm|km|s|ms|µs|µm|nm|Hz)[23](?![A-Za-z0-9])/, "a squared or cubed unit typed with a plain digit; write m², cm³, s²"],
  [/\d\s*u(?:F|C|A|m|s|V|T|J|W|Pa|g)\b/, "u used for micro; write µ (µF, µC, µs)"],
  [/\b(?:sqrt|root)\s*\(/i, "sqrt( typed in plain text; write √ or a power ½"],
  [/->|<-|=>/, "an ASCII arrow; write → or ←"],
];
const physicsSubscriptWarn = /(?<![A-Za-z0-9₀-₉])[mvuaFRVQTPELCf][12](?![A-Za-z0-9₀-₉])/;

const words = (text) => (String(text).match(/\S+/g) ?? []).length;

function* texts(concept) {
  yield ["summary", concept.summary];
  for (const [i, s] of (concept.sections ?? []).entries()) { yield [`sections[${i}].heading`, s.heading]; yield [`sections[${i}].body`, s.body]; }
  for (const [i, w] of (concept.worked ?? []).entries()) {
    yield [`worked[${i}].title`, w.title]; yield [`worked[${i}].problem`, w.problem]; yield [`worked[${i}].answer`, w.answer];
    for (const [j, s] of (w.steps ?? []).entries()) yield [`worked[${i}].steps[${j}]`, s];
  }
  for (const [i, m] of (concept.mistakes ?? []).entries()) yield [`mistakes[${i}]`, m];
  for (const [i, g] of (concept.glossary ?? []).entries()) { yield [`glossary[${i}].definition`, g.definition]; yield [`glossary[${i}].markScheme`, g.markScheme]; }
  for (const [i, s] of (concept.practical?.steps ?? []).entries()) { yield [`practical.steps[${i}].do`, s.do]; yield [`practical.steps[${i}].why`, s.why]; }
  for (const [i, q] of (concept.questions ?? []).entries()) {
    yield [`questions[${i}].q`, q.q]; yield [`questions[${i}].why`, q.why]; yield [`questions[${i}].model`, q.model]; yield [`questions[${i}].unit`, q.unit];
    for (const [j, o] of (q.options ?? []).entries()) yield [`questions[${i}].options[${j}]`, o];
    for (const [j, p] of (q.points ?? []).entries()) yield [`questions[${i}].points[${j}]`, p.text];
    for (const [j, s] of (q.working ?? []).entries()) yield [`questions[${i}].working[${j}]`, s];
    for (const [j, s] of (q.hints ?? []).entries()) yield [`questions[${i}].hints[${j}]`, s];
  }
}

export function slugify(value) {
  return String(value).toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/['’.]/g, "-").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}
export const nodeSlug = (node) => slugify([node.ref, node.title].filter(Boolean).join(" "));

function readJson(path, errors) {
  try { return JSON.parse(readFileSync(path, "utf8")); } catch (error) { errors.push(`${path.replace(root + "/", "")}: ${error.message}`); return null; }
}

function checkConcept(concept, entry, errors, warnings, subject) {
  const at = (message) => errors.push(`${entry.id}: ${message}`);
  if (concept.id !== entry.id) at(`id "${concept.id}" must equal the file name`);
  if (concept.level !== entry.level) at(`level "${concept.level}" must equal the manifest level "${entry.level}"`);
  if (!concept.title || concept.title.length < 5) at("missing title");
  if (!concept.summary || words(concept.summary) < 8) at("summary is too short");

  const sections = concept.sections ?? [];
  if (sections.length < 3 || sections.length > 8) at(`needs 3 to 8 sections, has ${sections.length}`);
  for (const [i, s] of sections.entries()) {
    if (!s.heading || !s.body) at(`sections[${i}] needs heading and body`);
    if (s.tier && s.tier !== "supplement") at(`sections[${i}].tier must be "supplement" when present`);
    if (words(s.body) < 40) at(`sections[${i}] body is too thin (${words(s.body)} words)`);
  }
  const lessonWords = [...texts(concept)].filter(([key]) => /^(sections|worked|mistakes)/.test(key)).reduce((sum, [, text]) => sum + words(text), 0);
  if (lessonWords < 400) at(`teaching text is ${lessonWords} words; needs 400 or more`);

  if (entry.calc && !(concept.worked?.length >= 1)) at("calculation concepts need at least one worked example");
  for (const [i, w] of (concept.worked ?? []).entries()) if (!w.problem || !w.answer || !(w.steps?.length >= 2)) at(`worked[${i}] needs problem, 2+ steps and answer`);
  if (!(concept.mistakes?.length >= 2)) at("needs at least 2 common mistakes");
  if (!(concept.glossary?.length >= 3)) at("needs at least 3 glossary terms");
  for (const [i, g] of (concept.glossary ?? []).entries()) if (!g.term || !g.definition || !g.markScheme) at(`glossary[${i}] needs term, definition and markScheme`);
  if (concept.practical) for (const [i, s] of (concept.practical.steps ?? []).entries()) if (!s.do || !s.why) at(`practical.steps[${i}] needs do and why`);
  if (concept.lab !== undefined) at("lab belongs in the manifest, not the concept file");
  if (entry.practical && !(concept.practical?.steps?.length >= 6)) at("core practical concepts need a practical walkthrough with 6 or more steps");

  const questions = concept.questions ?? [];
  if (questions.length < 8) at(`needs 8 or more questions, has ${questions.length}`);
  const count = (type) => questions.filter((q) => q.type === type).length;
  if (count("mcq") < 3) at("needs at least 3 multiple-choice questions");
  if (count("short") < 1) at("needs at least 1 short written question");
  if (entry.calc && count("numeric") < 3) at("calculation concepts need at least 3 numeric questions");
  for (const d of [1, 2, 3]) if (!questions.some((q) => q.difficulty === d)) at(`no question of difficulty ${d}`);

  const seen = new Set(), seenText = new Set();
  const mcqPositions = [0, 0, 0, 0];
  for (const [i, q] of questions.entries()) {
    const label = `questions[${i}] (${q.id})`;
    const bad = (message) => at(`${label}: ${message}`);
    if (q.id !== `${entry.id}-${String(i + 1).padStart(2, "0")}`) bad(`id must be "${entry.id}-${String(i + 1).padStart(2, "0")}"`);
    if (seen.has(q.id)) bad("duplicate id"); seen.add(q.id);
    const norm = String(q.q).toLowerCase().replace(/\s+/g, " ").trim();
    if (seenText.has(norm)) bad("duplicate question text"); seenText.add(norm);
    if (!types.includes(q.type)) { bad(`type must be one of ${types.join(", ")}`); continue; }
    if (!q.q || words(q.q) < 4) bad("question text is too short");
    if (!Number.isInteger(q.marks) || q.marks < 1 || q.marks > 6) bad("marks must be an integer from 1 to 6");
    if (![1, 2, 3].includes(q.difficulty)) bad("difficulty must be 1, 2 or 3");
    if (!q.why || words(q.why) < 8) bad("why (the explanation) is missing or too short");
    if (q.tier && q.tier !== "supplement") bad('tier must be "supplement" when present');
    if (q.paper && !papers.includes(q.paper)) bad(`paper must be one of ${papers.join(", ")}`);
    if (q.command && !commands.includes(q.command)) bad(`unknown command word "${q.command}"`);
    if (q.hints && (!Array.isArray(q.hints) || q.hints.length > 3 || q.hints.some((h) => !h))) bad("hints must be up to 3 non-empty strings");

    if (q.type === "mcq") {
      if (!Array.isArray(q.options) || q.options.length !== 4) { bad("needs exactly 4 options"); continue; }
      if (new Set(q.options.map((o) => String(o).trim().toLowerCase())).size !== 4) bad("options must be different from each other");
      if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) bad("answer must be the index 0 to 3");
      else mcqPositions[q.answer]++;
      if (q.marks !== 1) bad("multiple-choice questions are 1 mark");
      if (q.options.some((o) => /\b(all|none|both) of the (above|these)\b|^all of them$/i.test(String(o)))) bad('no "all/none of the above" options');
      if (q.options.some((o) => !String(o).trim())) bad("empty option");
      const unfixable = [q.why, ...(q.hints ?? [])].map(String).find((text) => ordinalOther.test(text.replace(new RegExp(rewritable.source, "gi"), "")));
      if (unfixable) bad(`refers to something by position ("${unfixable.replace(new RegExp(rewritable.source, "gi"), "").match(ordinalOther)[0]}"); options are shuffled, so name the content`);
      const positional = [q.q, q.why, ...(q.hints ?? []), ...q.options].map(String).find((text) => unrewritable.test(text));
      if (positional) bad(`refers to options by letter or as a list of positions ("${positional.match(unrewritable)[0]}"); options are shuffled, so name the content or use "the first option" for one option`);
      const stray = [q.q, ...q.options].map(String).find((text) => ordinalOption.test(text));
      if (stray) bad(`the question and its options must not refer to an option by position ("${stray.match(ordinalOption)[0]}")`);
    }
    if (q.type === "numeric") {
      // A format hint such as "for example 2.5e-3" must not be the answer.
      for (const match of String(q.q).matchAll(/(?:for example|such as|e\.g\.)\s*:?\s*(-?\d[\d.]*)\s*(?:(?:×|x)\s*10\^?([⁻⁰¹²³⁴⁵⁶⁷⁸⁹-]*\d*)|e\s*([+-]?\d+))?/gi)) {
        const mantissa = Number(match[1]);
        let exponent = 0;
        if (match[2]) exponent = Number(match[2].replace(/[⁻-]/g, "-").replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (c) => "⁰¹²³⁴⁵⁶⁷⁸⁹".indexOf(c)));
        else if (match[3]) exponent = Number(match[3]);
        const shown = mantissa * 10 ** exponent;
        if (Number.isFinite(shown) && q.answer !== 0 && Math.abs(shown - q.answer) / Math.abs(q.answer) < 0.02) bad(`the format example "${match[0].trim()}" is the answer (${q.answer}); use an unrelated example`);
      }
      if (typeof q.answer !== "number" || !Number.isFinite(q.answer)) bad("answer must be a number");
      if (q.tolerance !== undefined && !(q.tolerance >= 0.001 && q.tolerance <= 0.1)) bad("tolerance must be between 0.001 and 0.1");
      if (q.unit !== undefined && (typeof q.unit !== "string" || !q.unit)) bad("unit must be a non-empty string (omit it when the answer has no unit)");
      if (subject === "physics" && typeof q.unit === "string" && /[\/^]|\bohms?\b/i.test(q.unit)) bad(`unit "${q.unit}": write units with spaces and Unicode powers (m s⁻¹, N kg⁻¹, Ω), not / or ^; list other spellings in units`);
      if (q.units !== undefined && (!Array.isArray(q.units) || q.units.some((u) => typeof u !== "string"))) bad("units must be an array of strings");
      if (q.sf !== undefined && !(Number.isInteger(q.sf) && q.sf >= 1 && q.sf <= 6)) bad("sf must be an integer from 1 to 6");
      if (!(q.working?.length >= 2)) bad("needs a working array of 2+ lines shown after answering");
    }
    if (q.type === "short") {
      if (!(q.points?.length >= 1) || q.points.length !== q.marks) bad("points.length must equal marks");
      for (const [j, p] of (q.points ?? []).entries()) {
        if (!p.text) bad(`points[${j}] needs text`);
        if (p.any !== undefined && (!Array.isArray(p.any) || p.any.some((k) => typeof k !== "string" || k !== k.toLowerCase()))) bad(`points[${j}].any must be lower-case strings`);
      }
      if (!q.model || words(q.model) < 6) bad("needs a model answer");
    }
  }
  if (count("mcq") >= 5 && Math.max(...mcqPositions) / count("mcq") > 0.6) warnings.push(`${entry.id}: most multiple-choice answers sit in one position (${mcqPositions.join("/")}); they are shuffled for students, but vary them`);

  for (const [key, text] of texts(concept)) {
    if (typeof text !== "string") continue;
    if (asciiFormula.test(text)) at(`${key}: formula typed with plain digits (use Unicode subscripts): "${text.match(asciiFormula)[0]}"`);
    if (htmlTag.test(text) || badChar.test(text)) at(`${key}: contains HTML, ^, _ or LaTeX; use plain text with Unicode`);
    if (chargeAscii.test(text)) warnings.push(`${entry.id} ${key}: ion charge typed as plain text ("${text.match(chargeAscii)[0]}"); use Fe³⁺ style`);
    if (subject === "physics") {
      for (const [pattern, message] of physicsAscii) if (pattern.test(text)) at(`${key}: ${message}: "${text.match(pattern)[0].trim()}"`);
      if (physicsSubscriptWarn.test(text)) warnings.push(`${entry.id} ${key}: subscript typed with a plain digit ("${text.match(physicsSubscriptWarn)[0]}"); use R₁, v₂, F₁`);
    }
  }
}

function walk(nodes, visit, path = []) {
  for (const node of nodes) { visit(node, path); if (node.children) walk(node.children, visit, [...path, node]); }
}

function checkSyllabus(file, syllabus, conceptIds, errors, warnings, used) {
  const at = (message) => errors.push(`syllabi/${file}: ${message}`);
  for (const key of ["id", "board", "level", "title", "code", "version", "status", "source", "tree"]) if (!syllabus[key]) at(`missing ${key}`);
  if (syllabus.id !== file.replace(/\.json$/, "")) at("id must equal the file name");
  if (!["current", "upcoming"].includes(syllabus.status)) at('status must be "current" or "upcoming"');
  if (!/^https:\/\//.test(syllabus.source ?? "")) at("source must be an https URL");
  const slugs = new Set();
  let leaves = 0;
  walk(syllabus.tree ?? [], (node, path) => {
    if (!node.title) at(`a node under "${path.at(-1)?.title ?? "root"}" has no title`);
    const slug = nodeSlug(node);
    if (slugs.has(slug)) at(`duplicate topic address "${slug}"`); slugs.add(slug);
    if (slug.length > 100) at(`topic address too long: "${slug}"`);
    const isLeaf = !node.children?.length;
    if (isLeaf) {
      leaves++;
      if (!(node.concepts?.length >= 1)) at(`"${node.ref ?? ""} ${node.title}" is a leaf with no concepts`);
    }
    for (const id of node.concepts ?? []) {
      if (!conceptIds.has(id)) at(`"${node.title}" points at unknown concept "${id}"`);
      used.add(id);
    }
    if (node.tier && !["core", "supplement"].includes(node.tier)) at(`"${node.title}": tier must be core or supplement`);
  });
  if (leaves < 5) at(`only ${leaves} leaves`);
  return leaves;
}

export function validateContent(subject) {
  const dir = join(root, "content", subject);
  const errors = [], warnings = [];
  const manifest = readJson(join(dir, "manifest.json"), errors);
  if (!manifest) return { errors, warnings, stats: {}, ids: [], meta: [] };
  const ids = manifest.concepts.map((c) => c.id);
  const idSet = new Set(ids);
  if (idSet.size !== ids.length) errors.push("manifest has duplicate ids");
  for (const entry of manifest.concepts) {
    if (!idPatterns[subject].test(entry.id)) errors.push(`manifest: bad id "${entry.id}"${subject === "physics" ? " (Physics ids start with phy-)" : ""}`);
    if (!levels.includes(entry.level)) errors.push(`manifest: ${entry.id} has bad level`);
  }

  const meta = [], written = [];
  const stats = { concepts: 0, questions: 0, marks: 0, byType: { mcq: 0, numeric: 0, short: 0 }, byLevel: { igcse: 0, as: 0, a2: 0 }, words: 0, missing: [], syllabi: {} };
  const questionIds = new Set();
  for (const entry of manifest.concepts) {
    const path = join(dir, "concepts", `${entry.id}.json`);
    if (!existsSync(path)) { stats.missing.push(entry.id); continue; }
    const concept = readJson(path, errors);
    if (!concept) continue;
    checkConcept(concept, entry, errors, warnings, subject);
    stats.concepts++;
    written.push(entry.id);
    meta.push({ id: entry.id, title: concept.title ?? entry.title, level: entry.level, lab: entry.lab ?? null, questions: (concept.questions ?? []).length, marks: (concept.questions ?? []).reduce((sum, q) => sum + (q.marks ?? 0), 0), sections: (concept.sections ?? []).length });
    for (const q of concept.questions ?? []) {
      if (questionIds.has(q.id)) errors.push(`${entry.id}: question id ${q.id} used twice`);
      questionIds.add(q.id);
      stats.questions++; stats.marks += q.marks ?? 0; stats.byType[q.type] = (stats.byType[q.type] ?? 0) + 1; stats.byLevel[entry.level]++;
    }
    stats.words += [...texts(concept)].filter(([key]) => /^(sections|worked|mistakes)/.test(key)).reduce((sum, [, text]) => sum + words(text), 0);
  }
  const extra = existsSync(join(dir, "concepts")) ? readdirSync(join(dir, "concepts")).filter((f) => f.endsWith(".json") && !idSet.has(f.slice(0, -5))) : [];
  for (const file of extra) errors.push(`concepts/${file} is not listed in manifest.json`);

  const used = new Set();
  const syllabusDir = join(dir, "syllabi");
  const files = existsSync(syllabusDir) ? readdirSync(syllabusDir).filter((f) => f.endsWith(".json")).sort() : [];
  if (!files.length) warnings.push("no syllabus files yet");
  for (const file of files) {
    const syllabus = readJson(join(syllabusDir, file), errors);
    if (syllabus) stats.syllabi[syllabus.id ?? file] = checkSyllabus(file, syllabus, idSet, errors, warnings, used);
  }
  if (files.length) for (const id of ids) if (!used.has(id)) errors.push(`concept "${id}" is not used by any syllabus`);
  return { errors, warnings, stats, ids, meta, written };
}
export const validateChemistry = () => validateContent("chemistry");
export const validatePhysics = () => validateContent("physics");

/** Loaders list the concepts that exist, so a half-written subject still type-checks while it is being authored. */
function writeLoaders(subject, ids, meta) {
  const out = join(root, "lib", "content", subject, "loaders.generated.ts");
  const byId = new Map(meta.map((m) => [m.id, m]));
  const lines = [
    "// Generated by scripts/validate-content.mjs (npm run content). Do not edit.",
    "// One lazy import per concept: a student downloads only the concepts they open.",
    'import type { Concept } from "../types";',
    "",
    "export const conceptIds = [",
    ...ids.map((id) => `  "${id}",`),
    "] as const;",
    "export type ConceptId = (typeof conceptIds)[number];",
    "",
    "/** Small facts about every concept, so lists and progress rings do not need to download the concepts. */",
    "export const conceptMeta: Record<ConceptId, { title: string; level: \"igcse\" | \"as\" | \"a2\"; lab: string | null; questions: number; marks: number }> = {",
    ...ids.map((id) => { const m = byId.get(id); return `  "${id}": { title: ${JSON.stringify(m?.title ?? id)}, level: "${m?.level ?? "igcse"}", lab: ${m?.lab ? JSON.stringify(m.lab) : "null"}, questions: ${m?.questions ?? 0}, marks: ${m?.marks ?? 0} },`; }),
    "};",
    "",
    "export const conceptLoaders: Record<ConceptId, () => Promise<Concept>> = {",
    ...ids.map((id) => `  "${id}": () => import("../../../content/${subject}/concepts/${id}.json").then((m) => m.default as unknown as Concept),`),
    "};",
    "",
  ].join("\n");
  writeFileSync(out, lines);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const checkOnly = process.argv.includes("--check");
  const asked = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));
  const targets = asked.length && asked[0] !== "all" ? asked : subjectNames;
  let failed = 0;
  for (const subject of targets) {
    if (!subjectNames.includes(subject)) { console.error(`unknown subject "${subject}" (use ${subjectNames.join(" | ")} | all)`); process.exit(2); }
    const { errors, warnings, stats, ids, meta, written } = validateContent(subject);
    for (const w of warnings) console.warn(`warning: ${w}`);
    for (const e of errors) console.error(`error: ${e}`);
    const title = subject[0].toUpperCase() + subject.slice(1);
    console.log(`\n${title} content: ${stats.concepts}/${ids.length} concepts, ${stats.questions} questions (${stats.marks} marks; ${JSON.stringify(stats.byType)}), ${stats.words?.toLocaleString()} lesson words`);
    console.log(`By level: ${JSON.stringify(stats.byLevel)}  Syllabi: ${JSON.stringify(stats.syllabi)}`);
    if (stats.missing?.length) console.log(`Not written yet (${stats.missing.length}): ${stats.missing.join(", ")}`);
    if (!checkOnly && ids.length) {
      const have = new Set(written);
      writeLoaders(subject, ids.filter((id) => have.has(id)), meta);
      console.log(`Wrote lib/content/${subject}/loaders.generated.ts`);
    }
    if (errors.length) { console.error(`\n${errors.length} error(s) in ${subject}`); failed += errors.length; }
  }
  if (failed) process.exit(1);
}
