# Chemistry content: how it is organised and how to write it

This folder is the single source for LearnerKits Chemistry. Everything a student studies comes from here.

```
content/chemistry/
  manifest.json          every concept: id, depth level, title, what it must cover
  concepts/<id>.json     one board-neutral concept: lesson, key words, worked examples, questions
  syllabi/<id>.json      one tree per qualification (Cambridge IGCSE, Edexcel IAL ...): units > topics > subtopics,
                         each leaf pointing at concept ids
```

A concept is written **once** and reused by every syllabus that needs it. A syllabus file never holds lesson
text or questions. `npm run content` validates everything (schema, links, coverage, answer keys) and regenerates
the loader. Run it before every commit; the test-suite runs it too.

## Concept file

```jsonc
{
  "id": "mole-and-mass",                 // equals the file name and the manifest id
  "title": "The mole and calculations with mass",
  "level": "igcse",                      // igcse | as | a2 (equals the manifest level)
  "summary": "One or two sentences: what the student will be able to do.",
  "sections": [                          // 3 to 7 teaching sections
    { "heading": "…", "body": "Paragraph.\n\nSecond paragraph.\n\n- bullet\n- bullet", "tier": "supplement" }
  ],                                     // tier is optional; use "supplement" only for Cambridge Supplement / Edexcel Higher-only material
  "worked": [ { "title": "…", "problem": "…", "steps": ["…", "…"], "answer": "0.25 mol" } ],
  "mistakes": ["Wrong idea. → Why it is wrong and what to do instead."],   // 2 or more
  "glossary": [ { "term": "mole", "definition": "…", "markScheme": "Wording examiners credit, and wording that loses the mark." } ], // 3 or more
  "practical": { "title": "…", "steps": [ { "do": "…", "why": "…" } ] },   // optional: only where there is a real method to follow
  "questions": [ … ]                     // 8 or more, see below
}
```

Body text: paragraphs are separated by a blank line; a line starting `- ` is a bullet; `**bold**` is allowed.
Nothing else. Write chemical formulae with Unicode sub/superscripts: H₂O, CO₂, Fe³⁺, SO₄²⁻, mol dm⁻³, 6.02 × 10²³.
Never use `H2O`, `^`, `_`, HTML tags or LaTeX.

## Questions

Every question has: `id` (`<concept-id>-01`, `-02` …), `type`, `q`, `marks`, `difficulty` (1 easy, 2 standard, 3 demanding),
`why` (the explanation shown after answering) and optionally `tier`, `command` (the command word), `paper`
(`mcq`, `structured` or `practical`: the paper style it resembles) and `hints` (up to three, each a little more helpful).

```jsonc
// Multiple choice: exactly four options, answer is the index (0 to 3) of the correct one.
{ "id": "…-01", "type": "mcq", "q": "…", "options": ["…","…","…","…"], "answer": 2, "marks": 1, "difficulty": 1, "why": "…" }

// Numeric: the student types a number. unit is shown next to the box; units lists other accepted spellings.
// tolerance is relative (0.01 = 1%). Give every Ar the question needs inside the question text.
{ "id": "…-02", "type": "numeric", "q": "…", "answer": 0.25, "unit": "mol", "tolerance": 0.01, "sf": 2,
  "working": ["n = m ÷ Mr", "n = 10.0 ÷ 40", "n = 0.25 mol"], "marks": 2, "difficulty": 2, "why": "…", "hints": ["…","…"] }

// Short written answer: the student writes, then sees the mark scheme and ticks the points they earned.
// points.length must equal marks. "any" lists words or phrases that make us pre-tick a point (lower case).
{ "id": "…-03", "type": "short", "q": "Explain why …", "marks": 2,
  "points": [ { "text": "…", "any": ["…"] }, { "text": "…", "any": ["…"] } ],
  "model": "A complete model answer in full sentences.", "command": "explain", "difficulty": 2, "why": "What examiners look for and the common slip." }
```

## Quality rules (the validator enforces the countable ones)

1. Original wording only. Questions and explanations are written for LearnerKits; never paste past-paper or textbook text.
2. Every answer key is checked by hand. Numeric answers are computed, not guessed. State the data the student needs (Ar values, 24 dm³, R, F …) in the question.
3. A multiple-choice distractor is a real misconception (wrong ratio, forgot to square, used Ar not Mr), not a silly option. No "all of the above" / "none of the above".
4. `why` says why the right answer is right and, for MCQ, names the slip behind the most tempting wrong option.
5. Concepts need: 8+ questions, 3+ multiple choice, 1+ short written, difficulty 1, 2 and 3 all present, 3+ glossary terms, 2+ common mistakes, 400+ words of teaching text. Calculation concepts (`"calc": true` in the manifest) also need 3+ numeric questions and a worked example.
6. Use British spelling and the command words of the exam boards (state, describe, explain, calculate, suggest, deduce, outline, compare).
7. Do not claim a board's official wording. LearnerKits is independent; the lesson is in our own words.

## Data conventions for questions

Always print the data a question needs inside the question text; never rely on memory of a table.

- **IGCSE / O Level / GCSE level** (`igcse`): Ar H 1, C 12, N 14, O 16, F 19, Na 23, Mg 24, Al 27, Si 28, P 31, S 32, Cl 35.5, K 39, Ca 40, Mn 55, Fe 56, Cu 64, Zn 65, Br 80, Ag 108, I 127, Ba 137, Pb 207.
  Molar gas volume 24 dm³ at room temperature and pressure. Avogadro constant 6.02 × 10²³ per mole.
- **AS and A2 level** (`as`, `a2`): Ar H 1.0, C 12.0, N 14.0, O 16.0, F 19.0, Na 23.0, Mg 24.3, Al 27.0, Si 28.1, P 31.0, S 32.1, Cl 35.5, K 39.1, Ca 40.1, Mn 54.9, Fe 55.8, Cu 63.5, Zn 65.4, Br 79.9, Ag 107.9, I 126.9, Ba 137.3, Pb 207.2.
  R = 8.31 J K⁻¹ mol⁻¹, F = 96 500 C mol⁻¹, L = 6.02 × 10²³ mol⁻¹, Kw = 1.00 × 10⁻¹⁴ mol² dm⁻⁶ at 298 K, 1 atm = 101 kPa, molar gas volume 24 dm³ at rtp and 22.4 dm³ at stp, specific heat capacity of water 4.18 J g⁻¹ K⁻¹.
- Put `Ar` values in brackets at the end of the question, for example `(Ar: Na = 23, O = 16, H = 1)`.
- Numeric answers: write the exact computed value in `answer` (do not pre-round), set `tolerance` to 0.02 when rounding of intermediate values could shift the result by more than 1%, and use `sf` to say how many significant figures the question expects.
- When the answer is in standard form, say so in the question and give `answer` as a JavaScript number such as `1.204e23`.
- Use the minus sign − (U+2212) in charges such as Cl⁻ and in "2−"; ordinary hyphens are fine in names.
