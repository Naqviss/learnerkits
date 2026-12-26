# Physics content: what differs from Chemistry

Physics uses the same files and the same shapes as Chemistry. Read `content/chemistry/SCHEMA.md` first for the concept file, the
three question types, the quality rules and how the validator works. This page lists only what Physics changes.

```
content/physics/
  manifest.json          170 concepts: id, level, title, scope (what the lesson must cover), calc, lab, practical
  concepts/<id>.json     one board-neutral concept (lesson, key words, worked examples, questions)
  syllabi/<id>.json      nine trees: Cambridge IGCSE 0625, O Level 5054, AS 9702, A Level 9702,
                         Pearson GCSE 1PH0, International GCSE 4PH1, International AS, International A Level, IAL 2027 (upcoming)
```

All Physics ids start with `phy-`. Levels: `igcse` (Cambridge IGCSE and O Level, Edexcel GCSE and International GCSE),
`as` (Cambridge AS, Edexcel International AS) and `a2` (Cambridge A2, Edexcel International A Level Units 4 to 6).
Write each concept at the depth of its level. `scope` in the manifest is the checklist of what the lesson has to cover:
every item in it must appear in the lesson, and the questions should test most of them.

Validate your own files with `node scripts/validate-content.mjs physics --check` and read only the lines for your concepts.

## Notation (the validator enforces it)

- Units use Unicode powers and a space between units: `m s⁻¹`, `m s⁻²`, `kg m⁻³`, `N m⁻²`, `J kg⁻¹ K⁻¹`, `W m⁻²`, `N kg⁻¹`, `rad s⁻¹`.
  Never `m/s`, `ms-1`, `m s^-1`, `kg/m3`. Squared and cubed units: `m²`, `cm³`, `mm²`.
- Powers of ten: `3.00 × 10⁸`, `1.60 × 10⁻¹⁹`. Never `3.00 x 10^8`, `3e8` in prose, or `10-19`.
- Greek and symbols: λ, µ (micro sign U+00B5), Ω, θ, Δ, π, ω, α, β, γ, ρ, ε₀, μ₀, ≈, ≤, ≥, ≠, ∝, √, °, ±, −.
  Never `u` for micro (`µF`, `µC`, `µs`, `µm`), never `sqrt(`, never `->` (use →).
- Subscripts: `R₁`, `v₂`, `F₁`, `x₀`, `I_max` is written `I₀`. Never `R1`, `v2`, `x_0`.
- Equations in prose are plain text on one line: `v = s ÷ t`, `F = m × a`, `E = ½ m v²`, `V = I × R`, `p = F ÷ A`,
  `T = 2π √(m ÷ k)`. Use × and ÷ or write the fraction in words; no LaTeX, no `^`, no `_`, no HTML.
- Numeric `unit` field: the unit exactly as it would follow the number: `"m s⁻¹"`, `"N"`, `"kW h"`, `"Ω"`, `"°"`.
  Put other acceptable spellings in `units` (for example `["m/s"]`). Use `unit` for the form the question asks for.
  Omit `unit` for ratios and pure numbers (efficiency as a fraction, refractive index, number of half-lives).
- Temperatures: `°C` and `K`. Angles: `°` (degrees) unless the question asks for radians.

## Data and constants

Questions must be self-contained text: every number the student needs appears in the question. There are no diagrams, so
describe any graph, circuit or arrangement in words, or give the coordinates or table in the sentence
("a car accelerates uniformly from 4.0 m s⁻¹ to 16 m s⁻¹ in 6.0 s"). Never write "in the diagram", "in Fig. 1" or "the graph shows".

- State the value of g in every question that uses it: `(g = 10 N kg⁻¹)` at `igcse` level, `(g = 9.81 m s⁻²)` at `as`/`a2`
  unless the question says otherwise. State c, h, e, G and the like the same way, never from memory.
- Reference values for `as`/`a2` questions (print the ones a question needs inside the question):
  c = 3.00 × 10⁸ m s⁻¹; h = 6.63 × 10⁻³⁴ J s; e = 1.60 × 10⁻¹⁹ C; ε₀ = 8.85 × 10⁻¹² F m⁻¹; μ₀ = 4π × 10⁻⁷ H m⁻¹;
  G = 6.67 × 10⁻¹¹ N m² kg⁻²; mass of electron 9.11 × 10⁻³¹ kg; mass of proton 1.67 × 10⁻²⁷ kg; unified atomic mass unit
  1.66 × 10⁻²⁷ kg; N_A = 6.02 × 10²³ mol⁻¹; R = 8.31 J K⁻¹ mol⁻¹; k = 1.38 × 10⁻²³ J K⁻¹; σ = 5.67 × 10⁻⁸ W m⁻² K⁻⁴;
  1 eV = 1.60 × 10⁻¹⁹ J; Wien constant 2.90 × 10⁻³ m K; one parsec 3.09 × 10¹⁶ m; one light year 9.46 × 10¹⁵ m.
  Speed of sound in air about 330 m s⁻¹ (say so), specific heat capacity of water 4200 J kg⁻¹ K⁻¹ (igcse) or 4180 (as/a2).
- Numeric answers: compute the exact value with a script, put it unrounded in `answer`, set `sf` (2 or 3 at igcse, 3 at as/a2),
  and `tolerance` 0.01 (0.02 to 0.03 when a rounded intermediate value or a graph reading could move the answer by more than 1 %).
  When the expected answer is in standard form, give `answer` as a JavaScript number such as `3.2e-19`.
  A numeric question with several parts of working is 2 to 4 marks; its `working` lines are the mark-scheme lines.
- Do not use a numeric question where the answer is a symbolic expression or a sign convention; use mcq or short for those.
- Directions and signs: say which direction is positive when a question needs it.

## Mix of questions

Physics is calculation-led. Concepts with `"calc": true` need 4 or more numeric questions (the validator requires 3) across the
three difficulties, using different equations or rearrangements, units that need converting (km h⁻¹ to m s⁻¹, g to kg, cm² to m²,
mA to A, kW h to J) and at least one two-step problem. Concepts that are mostly descriptive still carry 1 to 2 numeric questions
where an equation exists. Short written questions use the command words of the boards, award one mark per distinct idea, and
test explaining, not recall alone ("explain why", "describe how", "suggest", "compare", "deduce", "evaluate").

Multiple-choice distractors are real slips: forgot to square, used diameter for radius, did not convert units, added instead of
subtracting vectors, used mass for weight, inverted a ratio, took the wrong sign. `why` names the slip behind the most tempting
wrong option.

## Practical concepts (`"practical": true` in the manifest)

A core-practical concept is a lab method, so it must also carry a `practical` block with 6 or more steps, each with `do` and `why`.
The steps are a method a student could follow: equipment and set-up, what to measure and with what resolution, how many readings and
what to repeat, the independent, dependent and control variables, the calculation or graph, the main sources of error and one
way to reduce each, and the safety point. The lesson sections cover the physics behind the experiment, how to process the data
(including a line of best fit, gradient meaning, percentage uncertainty where the level calls for it), and how to evaluate it.
Questions are about the method and the data: variables, error sources, interpreting readings, calculating from supplied results.
Practical-skills concepts (planning, graphs, uncertainties, evaluation) need no `practical` block but must work from concrete
supplied data in the questions.

## Facts and honesty

State only well-established physics. Check every equation, definition and numerical fact. Where boards differ in notation or in what
they expect (for example I₀ against I_max, "p.d." against "voltage", g = 9.8 against 10), use the common form and say which in a
sentence; do not claim what a board "requires". Write the lesson in your own words; do not copy specification or past-paper text.
