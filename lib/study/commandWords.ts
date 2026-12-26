import { mentions } from "@/lib/content/check";
import { hashSeed, makeRng, seededShuffle, type Rng } from "./skillsRandom";

// The command-word trainer: what each exam command word asks for, and exercises that drill it in Chemistry and Physics.
// Everything here is pure (no React, no DOM) so the entries, the answer keys and the progress rules are unit-tested.
// Boards use these words in slightly different ways, so each entry describes the usual sense and the screen says so.

export type SkillSubject = "chemistry" | "physics";
export type WordGroup = "recall" | "describe" | "reason" | "numbers" | "judge";

export type WordExample = { question: string; answer: string };
export type CommandWord = {
  id: string;
  word: string;
  group: WordGroup;
  /** What the examiner wants. */
  asks: string;
  /** What earns the marks. */
  earns: string[];
  /** What loses them. */
  loses: string[];
  /** How much to write. */
  length: string;
  /** The word it is most often mixed up with, and the difference. */
  contrast?: { with: string; note: string };
  examples: Record<SkillSubject, WordExample>;
};

export const wordGroups: { id: WordGroup; title: string; blurb: string }[] = [
  { id: "recall", title: "Recall", blurb: "A short answer from what you know or from the information given." },
  { id: "describe", title: "Describe and plan", blurb: "Say what happens, or what you would do, in order." },
  { id: "reason", title: "Reason", blurb: "Say why, or what must follow from the evidence." },
  { id: "numbers", title: "Numbers and working", blurb: "Work out, read off, estimate or check a value." },
  { id: "judge", title: "Compare and judge", blurb: "Weigh up information and reach a view." },
];

export const commandWords: CommandWord[] = [
  {
    id: "state", word: "State", group: "recall",
    asks: "One short, definite fact: the answer itself, with no reasons and no working.",
    earns: ["The fact stated plainly in the first few words.", "The exact scientific term, or the value with its unit."],
    loses: ["Adding a reason that contradicts or weakens the fact.", "Giving two answers when one is asked for and one of them is wrong.", "Leaving the unit off a value."],
    length: "A word, a phrase or one short sentence.",
    contrast: { with: "explain", note: "State gives the fact. Explain gives the reason for it. Do not spend time on a reason nobody asked for." },
    examples: {
      chemistry: { question: "State the colour of methyl orange in an alkaline solution.", answer: "Yellow." },
      physics: { question: "State the particles that carry the current in a metal wire.", answer: "Electrons (free or delocalised electrons)." },
    },
  },
  {
    id: "give", word: "Give", group: "recall",
    asks: "A short answer from your knowledge or from the information supplied: a value, a formula, a word, or one example for each item asked for.",
    earns: ["Exactly as many answers as the question asks for.", "A specific item such as 'copper', not a general one such as 'a metal'."],
    loses: ["Giving one answer when two are asked for.", "A vague class of thing instead of a particular example.", "A number with no unit."],
    length: "A word, number or short phrase for each item asked for.",
    contrast: { with: "state", note: "Give often points to a number or an example you pick out. State asks for a fact you know. Both want a short answer." },
    examples: {
      chemistry: { question: "Give the formula of the gas made when zinc reacts with dilute hydrochloric acid.", answer: "H₂" },
      physics: { question: "Give two examples of a vector quantity.", answer: "Velocity and force. (Acceleration, displacement and momentum are also vectors.)" },
    },
  },
  {
    id: "name", word: "Name", group: "recall",
    asks: "The correct name of one thing: a substance, a piece of apparatus, a process or a unit.",
    earns: ["The accepted scientific name.", "A spelling clear enough that it cannot be read as a different word."],
    loses: ["A general class where a specific name is needed, such as 'a gas'.", "A name that is close but wrong, such as sulfite for sulfate.", "Describing the thing instead of naming it."],
    length: "One word or a short phrase.",
    contrast: { with: "identify", note: "Name asks what something is called. Identify asks which one the evidence points to." },
    examples: {
      chemistry: { question: "Name the process in which a solid turns directly into a gas.", answer: "Sublimation." },
      physics: { question: "Name the type of electromagnetic wave used in a television remote control.", answer: "Infrared." },
    },
  },
  {
    id: "identify", word: "Identify", group: "recall",
    asks: "Pick out which one it is, using the evidence in front of you: a diagram, a table, a description or a test result.",
    earns: ["The one item the evidence points to.", "A name or a label, not a description."],
    loses: ["Answering from memory and ignoring the evidence given.", "Naming several things in the hope that one is right."],
    length: "A word or short phrase, or the letter of the item in a diagram.",
    contrast: { with: "name", note: "Identify needs the evidence to decide. Name only needs the right word." },
    examples: {
      chemistry: { question: "A gas relights a glowing splint. Identify the gas.", answer: "Oxygen." },
      physics: { question: "A radioactive source gives out radiation that is stopped by a thin sheet of paper. Identify the type of radiation.", answer: "Alpha radiation." },
    },
  },
  {
    id: "define", word: "Define", group: "recall",
    asks: "The exact meaning of a technical term, as a textbook would give it.",
    earns: ["Every idea in the definition, including any condition such as 'per unit time'.", "The precise key words: 'rate of change', not 'how fast'."],
    loses: ["Using the word being defined inside its own definition.", "Leaving out a condition, such as 'at constant temperature'.", "Giving an example instead of a meaning."],
    length: "One precise sentence.",
    contrast: { with: "describe", note: "Define gives the meaning of a term. Describe says what happens or what something is like." },
    examples: {
      chemistry: { question: "Define relative atomic mass.", answer: "The average mass of an atom of an element, taking account of its isotopes, compared with one twelfth of the mass of an atom of carbon-12." },
      physics: { question: "Define acceleration.", answer: "The rate of change of velocity: the change in velocity divided by the time taken." },
    },
  },
  {
    id: "describe", word: "Describe", group: "describe",
    asks: "What something is like or what happens, in order, using what you can see or measure. It does not ask why.",
    earns: ["Each separate feature or step, in a sensible order.", "Values and words from the data or the situation, such as 'rises from 20 °C to 80 °C'.", "Observations that someone could really see or measure."],
    loses: ["Vague words such as 'goes up' with no values.", "Leaving out the start or the end of a trend.", "Spending the answer on reasons that were not asked for."],
    length: "About one point per mark: two to four sentences for 3 or 4 marks.",
    contrast: { with: "explain", note: "'The pressure rises' describes. 'The pressure rises because the particles hit the walls more often' explains." },
    examples: {
      chemistry: { question: "Describe what you would see when a small piece of sodium is added to water.", answer: "The sodium floats and moves about on the surface, fizzing as a gas is made. It melts into a ball and gets smaller until it disappears." },
      physics: { question: "Describe how the speed of a ball changes as it falls from rest through air for a long time.", answer: "It starts at zero and speeds up. The acceleration gets smaller as air resistance grows, until the speed becomes constant (terminal velocity)." },
    },
  },
  {
    id: "outline", word: "Outline", group: "describe",
    asks: "The main steps or ideas only, in order. A short version of describe.",
    earns: ["Every key stage, in a sensible order.", "A few words for each stage."],
    loses: ["Detail on one stage while another is missing.", "Steps in the wrong order.", "Naming the technique but giving no steps."],
    length: "A short list, or two to four brief sentences.",
    contrast: { with: "describe", note: "Outline is the headline version: fewer details and no need for exact values." },
    examples: {
      chemistry: { question: "Outline how you would use paper chromatography to find out which dyes are in a black ink.", answer: "Put a small spot of the ink on a pencil line near the bottom of a piece of chromatography paper. Stand the paper in a little solvent, with the solvent below the line, in a covered beaker. Take the paper out when the solvent has nearly reached the top, and compare the spots with spots of known dyes." },
      physics: { question: "Outline how you would find the density of an irregular stone.", answer: "Find its mass on a balance. Find its volume by putting it in a measuring cylinder of water and taking the rise in the water level. Divide the mass by the volume." },
    },
  },
  {
    id: "sketch", word: "Sketch", group: "describe",
    asks: "A quick drawing with the right shape and the key features labelled. It does not need exact plotting.",
    earns: ["Both axes labelled with the quantity and its unit.", "The right overall shape, including where it starts.", "Key values marked where they are known."],
    loses: ["Axes with no labels.", "A straight line where a curve is needed.", "A curve that crosses an axis when it should level off."],
    length: "A labelled drawing. Add a few words only where a mark depends on them.",
    contrast: { with: "describe", note: "A sketch shows the shape. Describe puts the shape into words." },
    examples: {
      chemistry: { question: "Sketch the graph of volume of gas against time for a reaction that finishes after 60 s.", answer: "Axes: time / s across, volume of gas / cm³ up. A curve from the origin that is steepest at the start, gets less steep, and becomes horizontal at 60 s." },
      physics: { question: "Sketch a speed–time graph for a car that accelerates uniformly from rest and then travels at constant speed.", answer: "Axes: time / s across, speed / m s⁻¹ up. A straight line from the origin sloping upwards, then a horizontal straight line." },
    },
  },
  {
    id: "plan", word: "Plan", group: "describe",
    asks: "A method someone else could follow: what you change, what you measure, what you keep the same, with what apparatus, and what you do with the results.",
    earns: ["The independent, dependent and control variables, named.", "Apparatus and a measuring instrument for each measurement.", "Repeats, and how the results will be processed.", "A relevant safety point."],
    loses: ["Changing two things at once.", "Not saying what is measured or with what.", "Leaving out repeats or how the results are used."],
    length: "A numbered method. For a 6-mark question, six to ten short lines.",
    contrast: { with: "describe", note: "Describe says what was done. Plan says what you will do, in enough detail that another person could repeat it." },
    examples: {
      chemistry: { question: "Plan an investigation into how the temperature of dilute hydrochloric acid affects the time for a 2 cm strip of magnesium to react.", answer: "Change the temperature of the acid (20, 30, 40, 50 and 60 °C, using a water bath and a thermometer). Measure the time for the magnesium to disappear with a stopwatch. Keep the volume and concentration of the acid and the length of the magnesium the same. Repeat each temperature and take a mean. Wear eye protection." },
      physics: { question: "Plan an investigation into how the length of a wire affects its resistance.", answer: "Use a metre rule to set the length of the same wire at 20, 40, 60, 80 and 100 cm. Measure the current with an ammeter and the p.d. across the wire with a voltmeter, then calculate R = V ÷ I. Keep the same wire and a small current so that it does not heat up. Repeat and average. Plot R against length." },
    },
  },
  {
    id: "explain", word: "Explain", group: "reason",
    asks: "Why something happens. Give the reason, linking cause to effect with a scientific idea.",
    earns: ["The scientific idea behind it, not just the result.", "A link word: because, so, which means, therefore.", "Each step of the chain, from cause to effect."],
    loses: ["Describing what happens with no reason.", "A reason that only repeats the effect, such as 'it goes faster because it speeds up'.", "Stopping halfway: the cause is given but is not linked to the effect."],
    length: "About one linked statement per mark, usually two sentences for 2 marks.",
    contrast: { with: "describe", note: "Describe says what happens. Explain says why. If your answer has no 'because' or 'so', check that you have not only described." },
    examples: {
      chemistry: { question: "Explain why increasing the temperature increases the rate of reaction.", answer: "The particles move faster, so they collide more often, and a bigger fraction of the collisions have at least the activation energy, so more collisions are successful each second." },
      physics: { question: "Explain why a metal spoon feels colder than a wooden spoon at the same temperature.", answer: "Metal is a better thermal conductor, so energy transfers from your hand into the spoon faster. Your skin loses energy more quickly, so it cools more and the spoon feels colder." },
    },
  },
  {
    id: "justify", word: "Justify", group: "reason",
    asks: "Support a decision or a statement with evidence, and show how the evidence leads to it.",
    earns: ["A clear conclusion.", "Evidence from the question, with numbers where you have them.", "A link from the evidence to the conclusion."],
    loses: ["A conclusion with no evidence.", "Evidence that is quoted but never linked to the conclusion.", "'Because it is better' with no values."],
    length: "A conclusion, then one or two sentences of evidence and reasoning.",
    contrast: { with: "explain", note: "Explain says why something happens. Justify defends a statement or a choice with evidence." },
    examples: {
      chemistry: { question: "A solid melts over the range 118 to 124 °C. Justify the statement that the solid is impure.", answer: "A pure substance melts at one fixed temperature. This solid melts over a range of 6 °C, so it is not pure. Impurities also lower the melting point." },
      physics: { question: "A lamp draws 0.50 A at 2.0 V and 1.5 A at 12 V. Justify the statement that the lamp does not obey Ohm's law.", answer: "At 2.0 V the resistance is 2.0 ÷ 0.50 = 4.0 Ω. At 12 V it is 12 ÷ 1.5 = 8.0 Ω. The resistance is not constant, so the current is not directly proportional to the p.d., so the lamp does not obey Ohm's law." },
    },
  },
  {
    id: "suggest", word: "Suggest", group: "reason",
    asks: "Use what you know to propose a sensible idea for a situation that may be new to you. There may be more than one acceptable answer.",
    earns: ["An idea that fits the situation described.", "Correct science behind the idea.", "Using the information in the question."],
    loses: ["A recalled fact that ignores the situation.", "A vague idea such as 'human error' or 'it was not fair'.", "Several ideas that contradict each other."],
    length: "One idea per mark, in one or two sentences.",
    contrast: { with: "explain", note: "Explain uses an idea you were taught. Suggest applies what you know to something new, so more than one answer can score." },
    examples: {
      chemistry: { question: "A student collects the gas from a reaction in a gas syringe. The volume is lower than expected. Suggest one reason.", answer: "Some gas escaped before the bung was put back in, or the syringe leaked at the join." },
      physics: { question: "A motor lifts a load and is 60 % efficient. Suggest where the rest of the energy goes.", answer: "It is transferred to the surroundings as thermal energy (and some as sound), because of friction in the bearings and heating in the wires." },
    },
  },
  {
    id: "deduce", word: "Deduce", group: "reason",
    asks: "Reach a conclusion that follows from the information you are given. Use the clues, and let the examiner see the steps.",
    earns: ["The facts from the question that you use.", "The step that links the facts to the conclusion.", "The conclusion, stated clearly."],
    loses: ["A conclusion from memory with no link to the information given.", "Ignoring one of the clues."],
    length: "A short chain: clue, link, conclusion, in one to three sentences.",
    contrast: { with: "predict", note: "Deduce works from the evidence to what must be true. Predict looks forward, using a pattern." },
    examples: {
      chemistry: { question: "A hydrocarbon contains 2.4 g of carbon and 0.6 g of hydrogen. Deduce its empirical formula. (Ar: C = 12, H = 1)", answer: "Moles of C = 2.4 ÷ 12 = 0.2. Moles of H = 0.6 ÷ 1 = 0.6. The ratio C : H is 1 : 3, so the empirical formula is CH₃." },
      physics: { question: "A trolley travels along a level track at a constant speed in a straight line. Deduce the resultant force on the trolley.", answer: "Constant speed in a straight line means zero acceleration, so the resultant force is zero (F = m × a)." },
    },
  },
  {
    id: "predict", word: "Predict", group: "reason",
    asks: "What will happen, or what value to expect, using a pattern or a rule you know.",
    earns: ["A clear outcome: increases, decreases, or a value.", "A prediction that follows the trend in the information."],
    loses: ["Two outcomes offered 'just in case'.", "A prediction that goes against the trend you were given."],
    length: "A short statement, with a reason only if one is asked for.",
    contrast: { with: "deduce", note: "Predict looks forward from a pattern. Deduce works from the evidence to what must be true." },
    examples: {
      chemistry: { question: "The reactivity of Group 1 metals with water increases down the group. Predict how the reaction of rubidium compares with that of potassium.", answer: "More vigorous than potassium." },
      physics: { question: "A force of 6.0 N gives a trolley an acceleration of 2.0 m s⁻². Predict the acceleration of the same trolley when the force is 9.0 N.", answer: "3.0 m s⁻² (the acceleration is directly proportional to the resultant force)." },
    },
  },
  {
    id: "calculate", word: "Calculate", group: "numbers",
    asks: "A numerical answer worked out from the data in the question, with the method shown.",
    earns: ["The right equation, written or clearly used.", "Correct substitution, with units converted first.", "The answer with its unit and a sensible number of significant figures."],
    loses: ["No working when the final answer is wrong: no method marks are possible.", "A missing or wrong unit.", "Rounding too early.", "Not converting units, such as g to kg or minutes to seconds."],
    length: "Three or four lines of working, with the answer and its unit on its own line.",
    contrast: { with: "determine", note: "For calculate, the numbers are given. Determine may need you to read them from a graph or table first." },
    examples: {
      chemistry: { question: "Calculate the number of moles in 11.0 g of carbon dioxide, CO₂. (Ar: C = 12, O = 16)", answer: "Mr = 12 + (2 × 16) = 44. Moles = 11.0 ÷ 44 = 0.250 mol." },
      physics: { question: "Calculate the kinetic energy of a 1200 kg car moving at 15 m s⁻¹.", answer: "E = ½ × m × v² = ½ × 1200 × 15² = 135 000 J (1.35 × 10⁵ J)." },
    },
  },
  {
    id: "determine", word: "Determine", group: "numbers",
    asks: "Find a value from the information supplied. You may need to read it from a graph or table, or work it out in several steps.",
    earns: ["Values read out and shown.", "The method, such as the equation or a gradient triangle.", "The answer with its unit."],
    loses: ["A value with no sign of how it was found.", "A gradient taken from a tiny triangle or a single point.", "No unit."],
    length: "Two to four lines: the values used, the equation, the answer with its unit.",
    contrast: { with: "calculate", note: "Calculate uses numbers you are given. Determine often starts with reading them from a graph or a table." },
    examples: {
      chemistry: { question: "In a titration, 20.0 cm³ of hydrochloric acid is neutralised by 25.0 cm³ of sodium hydroxide solution of concentration 0.100 mol dm⁻³. Determine the concentration of the acid.", answer: "Moles of NaOH = 0.100 × 25.0 ÷ 1000 = 0.00250 mol. The ratio is 1 : 1, so moles of HCl = 0.00250 mol. Concentration = 0.00250 ÷ 0.0200 = 0.125 mol dm⁻³." },
      physics: { question: "A distance–time graph is a straight line from (0 s, 0 m) to (8.0 s, 20 m). Determine the speed.", answer: "The speed is the gradient: 20 ÷ 8.0 = 2.5 m s⁻¹." },
    },
  },
  {
    id: "estimate", word: "Estimate", group: "numbers",
    asks: "A sensible approximate value, found with rounded numbers and a quick calculation. It is judged on the order of magnitude and the reasoning.",
    earns: ["Rounded values that you can justify.", "The right order of magnitude.", "An answer with a unit and few significant figures."],
    loses: ["An answer out by a power of ten.", "No sign of how it was reached.", "False precision, such as six significant figures."],
    length: "One to three lines of working, with a rounded answer.",
    contrast: { with: "calculate", note: "An estimate may use values you choose yourself. A calculation uses exactly the values given." },
    examples: {
      chemistry: { question: "Estimate the number of moles of water in a 250 cm³ glass of water. (Density of water = 1.0 g cm⁻³, Mr = 18)", answer: "Mass ≈ 250 g. Moles ≈ 250 ÷ 18 ≈ 14 mol." },
      physics: { question: "Estimate the time taken to walk 1 km at a typical walking speed of 1.5 m s⁻¹.", answer: "t = 1000 ÷ 1.5 ≈ 700 s, which is about 11 minutes." },
    },
  },
  {
    id: "derive", word: "Derive", group: "numbers",
    asks: "Show how a result follows from known equations through steps of algebra, ending at the expression asked for.",
    earns: ["The correct starting equations.", "Every algebra step written out.", "A final line that matches the required expression."],
    loses: ["Jumping to the answer.", "Starting from the answer and working backwards.", "Cancelling or rearranging incorrectly."],
    length: "Several lines: one line for each step.",
    contrast: { with: "show", note: "Derive builds a general relationship from starting equations. Show that checks a given number." },
    examples: {
      chemistry: { question: "Derive the expression c₂ = c₁V₁ ÷ V₂ for the concentration of a solution after it is diluted.", answer: "Dilution does not change the amount of solute, so n = c₁V₁ = c₂V₂. Dividing both sides by V₂ gives c₂ = c₁V₁ ÷ V₂." },
      physics: { question: "Derive v² = u² + 2as from v = u + at and s = ½(u + v)t.", answer: "t = (v − u) ÷ a, so s = ½(u + v)(v − u) ÷ a = (v² − u²) ÷ 2a. Rearranging gives v² = u² + 2as." },
    },
  },
  {
    id: "verify", word: "Verify", group: "numbers",
    asks: "Check that a statement or a value is true, by putting the data into an equation and showing that the result matches.",
    earns: ["The stated values substituted into the right equation.", "The calculated result compared with the claim.", "A closing sentence: the claim is correct, or it is not."],
    loses: ["A calculation with no sentence saying whether it matches.", "Working back from the claim instead of testing it."],
    length: "A short calculation and a one-line conclusion.",
    contrast: { with: "show", note: "Verify tests a claim that could turn out to be wrong. Show that gives you the result to reach." },
    examples: {
      chemistry: { question: "A student claims that 2.0 g of hydrogen gas contains 6.0 × 10²³ molecules. Verify this. (Ar: H = 1. The Avogadro constant is 6.0 × 10²³ mol⁻¹.)", answer: "Mr of H₂ = 2.0, so moles = 2.0 ÷ 2.0 = 1.0 mol. Molecules = 1.0 × 6.0 × 10²³ = 6.0 × 10²³, so the claim is correct." },
      physics: { question: "A student says that a 60 W lamp on a 240 V supply draws 0.25 A. Verify this.", answer: "I = P ÷ V = 60 ÷ 240 = 0.25 A, so the student is correct." },
    },
  },
  {
    id: "show", word: "Show", group: "numbers",
    asks: "The result is given. You must work to it, and the marks are for the working that reaches it.",
    earns: ["The equation and the substitution.", "A calculated value to one more significant figure than the one given, then rounded.", "No missing steps."],
    loses: ["Starting from the given answer.", "Leaving out the substitution.", "Stopping before the given value appears."],
    length: "All the working, line by line, ending at the given value.",
    contrast: { with: "verify", note: "Show that is a result you must reach. Verify tests a claim that might be wrong." },
    examples: {
      chemistry: { question: "Show that the relative formula mass of calcium carbonate, CaCO₃, is 100. (Ar: Ca = 40, C = 12, O = 16)", answer: "40 + 12 + (3 × 16) = 40 + 12 + 48 = 100." },
      physics: { question: "A trolley covers 2.0 m in 0.75 s. Show that its average speed is about 2.7 m s⁻¹.", answer: "speed = distance ÷ time = 2.0 ÷ 0.75 = 2.67 m s⁻¹, which is 2.7 m s⁻¹ to two significant figures." },
    },
  },
  {
    id: "compare", word: "Compare", group: "judge",
    asks: "Similarities and differences between two or more things, in the same terms for each.",
    earns: ["Each point mentions both things.", "The same feature for each thing.", "Words that link them: whereas, but, both, higher than."],
    loses: ["Describing one thing and then the other with no link.", "Saying there is a difference without saying which is bigger.", "Comparing different features, such as the melting point of one with the density of the other."],
    length: "One sentence per mark, each with 'whereas', 'but', 'both' or 'than'.",
    contrast: { with: "describe", note: "Describe covers one thing at a time. Compare has to put the two side by side." },
    examples: {
      chemistry: { question: "Compare the electrical conductivity of diamond and graphite.", answer: "Graphite conducts electricity because it has delocalised electrons that can move between its layers, whereas diamond does not conduct because all its outer electrons are held in covalent bonds." },
      physics: { question: "Compare alpha and beta radiation in terms of their penetrating power.", answer: "Alpha is stopped by paper, whereas beta passes through paper and is stopped by a few millimetres of aluminium." },
    },
  },
  {
    id: "analyse", word: "Analyse", group: "judge",
    asks: "Examine information in parts: find the pattern, link the parts, and say what it shows.",
    earns: ["The trend or pattern, with values.", "Comparisons between parts of the data.", "A conclusion that the data support."],
    loses: ["Listing numbers without saying what they show.", "Ignoring an anomaly.", "A conclusion that the data do not support."],
    length: "A short paragraph: pattern, evidence, meaning.",
    contrast: { with: "describe", note: "Describe reports the pattern. Analyse also says what it means." },
    examples: {
      chemistry: { question: "A student dissolves ammonium nitrate in water. The temperature falls from 22 °C to 15 °C in three minutes, then slowly rises. Analyse the results.", answer: "The temperature falls by 7 °C, so dissolving takes in energy from the surroundings: it is endothermic. It then rises slowly because the solution gains energy from the warmer room." },
      physics: { question: "The speed of a trolley is 0, 2.0, 4.1, 5.9 and 8.0 m s⁻¹ at 1.0 s intervals. Analyse the data.", answer: "The speed rises by about 2 m s⁻¹ every second, so the acceleration is roughly constant at about 2 m s⁻²." },
    },
  },
  {
    id: "evaluate", word: "Evaluate", group: "judge",
    asks: "A judgement. Weigh strengths against weaknesses, or evidence for against evidence against, and finish with a verdict.",
    earns: ["At least one strength and one weakness, or points on both sides.", "Evidence from the question for each point.", "A final judgement."],
    loses: ["Listing points without weighing them.", "No verdict.", "Giving only the advantages, or only the faults."],
    length: "A short paragraph. For 4 marks or more, end with a one-sentence verdict.",
    contrast: { with: "discuss", note: "Discuss can stay open. Evaluate must end with a judgement." },
    examples: {
      chemistry: { question: "A student finds the energy released by burning ethanol by heating 100 g of water in a metal can. The result is far below the data-book value. Evaluate the method.", answer: "The apparatus is simple and lets fuels be compared. But much of the energy heats the air and the can, and combustion may be incomplete, so the temperature rise is too small and the result too low. It is only suitable for a rough comparison." },
      physics: { question: "Evaluate the use of wind turbines to generate electricity for a village.", answer: "Wind turbines use no fuel and make no carbon dioxide when running, and their running costs are low. But the output depends on the wind, so the village also needs storage or another source. Overall they work best as part of a mix." },
    },
  },
  {
    id: "discuss", word: "Discuss", group: "judge",
    asks: "Explore an issue from more than one side, in an organised way, with a reason or evidence for each point.",
    earns: ["More than one viewpoint or factor.", "A reason or evidence for each.", "A clear structure, such as advantages and then disadvantages."],
    loses: ["Only one side.", "Opinions with no science behind them.", "The same point repeated in different words."],
    length: "Several linked sentences or short paragraphs, about one developed point per mark.",
    contrast: { with: "evaluate", note: "Discuss explores the issue. Evaluate also has to reach a judgement." },
    examples: {
      chemistry: { question: "Discuss the advantages and disadvantages of recycling aluminium.", answer: "Recycling uses far less energy than extracting new aluminium from bauxite by electrolysis, and it saves ore and reduces waste. But the metal has to be collected, sorted and transported, which costs money and uses energy." },
      physics: { question: "Discuss the use of nuclear fission to generate electricity.", answer: "Power stations release no carbon dioxide when they run, and a small mass of fuel gives a lot of energy. However, the waste stays radioactive for a very long time and has to be stored safely, accidents are rare but serious, and building and decommissioning cost a lot." },
    },
  },
  {
    id: "comment", word: "Comment", group: "judge",
    asks: "A short remark on what something shows or means: say what you notice and what follows from it.",
    earns: ["An observation taken from the data or the statement.", "What it means for the experiment or the conclusion."],
    loses: ["Repeating the information.", "An opinion with no scientific link.", "Drifting away from the data."],
    length: "One to three sentences.",
    contrast: { with: "discuss", note: "'Comment on' is a short remark about what the information means. Discuss is a longer, two-sided answer." },
    examples: {
      chemistry: { question: "Three titres are 22.40, 22.45 and 23.30 cm³. Comment on the results.", answer: "The first two are concordant (within 0.10 cm³), but the third is almost 1 cm³ higher. It should be left out and the mean taken from the first two, about 22.4 cm³." },
      physics: { question: "A student times 20 swings of a pendulum three times: 28.1 s, 28.3 s and 28.2 s. Comment on the reliability of the results.", answer: "The readings agree to within 0.2 s, less than 1 %, so they are consistent. Timing 20 swings makes the reaction-time error small compared with the total." },
    },
  },
];

export const wordById = (id: string) => commandWords.find((word) => word.id === id);

// ----- Exercises -----

export type ExerciseKind = "pick" | "missing" | "match" | "write";
type ExerciseBase = { id: string; word: string; subject: SkillSubject };
/** Three candidate answers to a question: pick the one that fits the command word. `notes[i]` explains option i. */
export type PickExercise = ExerciseBase & { kind: "pick"; question: string; options: string[]; notes: string[]; answer: number };
/** A student's answer to a question: what is missing from it? */
export type MissingExercise = ExerciseBase & { kind: "missing"; question: string; given: string; options: string[]; answer: number; why: string };
/** The command word has been blanked out of a question; the model answer shows the shape that was asked for. */
export type MatchExercise = ExerciseBase & { kind: "match"; question: string; model: string; options: string[]; answer: number; why: string };
export type MarkPoint = { text: string; any: string[] };
/** The student types a short answer and then marks it against the credited points. */
export type WriteExercise = ExerciseBase & { kind: "write"; question: string; points: MarkPoint[]; model: string; why: string };
export type Exercise = PickExercise | MissingExercise | MatchExercise | WriteExercise;
export type ChoiceExercise = PickExercise | MissingExercise | MatchExercise;

const c: SkillSubject = "chemistry", p: SkillSubject = "physics";
const pick = (id: string, subject: SkillSubject, word: string, question: string, answer: number, options: [string, string][]): PickExercise =>
  ({ id, kind: "pick", word, subject, question, options: options.map((option) => option[0]), notes: options.map((option) => option[1]), answer });
const missing = (id: string, subject: SkillSubject, word: string, question: string, given: string, answer: number, options: string[], why: string): MissingExercise =>
  ({ id, kind: "missing", word, subject, question, given, options, answer, why });
const match = (id: string, subject: SkillSubject, word: string, question: string, model: string, answer: number, options: string[], why: string): MatchExercise =>
  ({ id, kind: "match", word, subject, question, model, options, answer, why });
const write = (id: string, subject: SkillSubject, word: string, question: string, points: [string, string[]][], model: string, why: string): WriteExercise =>
  ({ id, kind: "write", word, subject, question, points: points.map(([text, any]) => ({ text, any })), model, why });

export const exercises: Exercise[] = [
  // ----- Which answer fits the command word? -----
  pick("state-pick-c1", c, "state", "State the colour of litmus paper in an acidic solution.", 1, [
    ["Litmus is an indicator, so its colour depends on the pH, and hydrogen ions make it change colour.", "No colour is ever named. Explaining how an indicator works does not state the fact that was asked for."],
    ["Red.", "The fact, stated at once. One mark needs nothing more."],
    ["Red or blue.", "Two answers offered where only one can be right. The wrong one can cancel the mark."],
  ]),
  pick("state-pick-p1", p, "state", "State the unit of electrical resistance.", 2, [
    ["Resistance shows how hard it is for current to flow, and it is greater in a longer wire.", "Talks about resistance but never names a unit."],
    ["Ampere (A).", "That is the unit of current. Check which quantity the question names."],
    ["The ohm, symbol Ω.", "The unit, named in one short phrase, which is all that was asked for."],
  ]),
  pick("give-pick-c1", c, "give", "Give the formula of the gas made when zinc reacts with dilute hydrochloric acid.", 2, [
    ["Hydrogen is made because zinc is more reactive than hydrogen and displaces it from the acid.", "An explanation of why hydrogen forms. It never gives the formula that was asked for."],
    ["Cl₂", "Chlorine is not made. The gas comes from the hydrogen in the acid."],
    ["H₂", "The one formula asked for."],
  ]),
  pick("give-pick-p1", p, "give", "Give two examples of a non-contact force.", 2, [
    ["Friction and tension.", "Both are contact forces: the objects have to touch."],
    ["Gravitational force.", "A correct example, but only one. Give two means two answers."],
    ["Gravitational force and magnetic force.", "Two examples, and both are non-contact. (Electrostatic force also counts.)"],
  ]),
  pick("name-pick-c1", c, "name", "Name the piece of apparatus used to measure 25.0 cm³ of alkali accurately in a titration.", 1, [
    ["A measuring cylinder, because it has a scale and measures volumes.", "A measuring cylinder is not accurate enough for a titration, and the reason was not asked for."],
    ["A pipette.", "The accurate piece of apparatus for one fixed volume, named in two words."],
    ["The glass tube that measures a liquid.", "Describes the item but never names it."],
  ]),
  pick("name-pick-p1", p, "name", "Name the type of electromagnetic wave used in a television remote control.", 1, [
    ["Microwaves.", "Microwaves are used for cooking and for mobile signals. Remote controls use a different wave."],
    ["Infrared.", "The name, and nothing extra."],
    ["A wave that you cannot see and that warm objects give out.", "Describes the wave but never names it."],
  ]),
  pick("identify-pick-c1", c, "identify", "A solution gives a white precipitate with barium chloride solution after being acidified with hydrochloric acid. Identify the anion present.", 2, [
    ["Chloride, Cl⁻.", "Barium chloride supplies chloride ions itself, so it cannot be used to test for them. The evidence points elsewhere."],
    ["A white precipitate forms, which is the positive result for the test.", "Repeats the evidence but never names the ion. Identify wants the item the evidence points to."],
    ["Sulfate, SO₄²⁻.", "The white precipitate of barium sulfate is the evidence, and the ion is named."],
  ]),
  pick("identify-pick-p1", p, "identify", "A radioactive source gives out radiation that passes through paper and a few millimetres of aluminium but is greatly reduced by thick lead. Identify the radiation.", 2, [
    ["Alpha radiation, because it is the most ionising.", "Alpha is stopped by paper, so the evidence rules it out."],
    ["Beta radiation, because it passes through paper.", "Beta is stopped by a few millimetres of aluminium, so the evidence rules it out."],
    ["Gamma radiation.", "Only gamma passes through the aluminium and needs thick lead to reduce it."],
  ]),
  pick("define-pick-c1", c, "define", "Define the term isotopes.", 0, [
    ["Atoms of the same element with the same number of protons but different numbers of neutrons.", "Both parts are there: the same proton number and a different neutron number."],
    ["Atoms of an element with different masses, such as carbon-12 and carbon-14.", "An example, not a definition. It also leaves out what makes the masses different."],
    ["Atoms with the same number of neutrons but different numbers of protons.", "The wrong way round: the number of protons is what stays the same."],
  ]),
  pick("define-pick-p1", p, "define", "Define potential difference.", 2, [
    ["The reading on a voltmeter connected across a component.", "How it is measured, not what it means."],
    ["The rate of flow of charge past a point.", "That is the definition of current."],
    ["The energy transferred per unit charge as the charge passes between two points.", "Gives the quantity: energy transferred, per unit charge."],
  ]),
  pick("describe-pick-c1", c, "describe", "Describe what you would observe when dilute hydrochloric acid is added to marble chips (calcium carbonate).", 1, [
    ["It produces calcium chloride, carbon dioxide and water.", "The products in words: what is made, not what is seen. Describe asks for observations."],
    ["Bubbles of gas are given off and the marble chips get smaller.", "Two things you could see, and no explanation."],
    ["The limewater turns milky.", "No limewater was used in this set-up, so it is not something you would see."],
  ]),
  pick("describe-pick-p1", p, "describe", "A graph of resistance against length for a metal wire is a straight line through the origin. Describe the relationship.", 1, [
    ["The longer the wire, the more ions its electrons collide with, so the resistance is bigger.", "A reason. Describe asks what the relationship is, not why."],
    ["Resistance is directly proportional to length: doubling the length doubles the resistance.", "States the relationship exactly and gives what happens when the length doubles."],
    ["The line goes up.", "True but vague: nothing about proportionality or the line passing through the origin."],
  ]),
  pick("outline-pick-c1", c, "outline", "Outline how you would obtain pure water from salt solution.", 2, [
    ["Distillation.", "Names the technique but outlines no steps."],
    ["Clamp a 250 cm³ round-bottomed flask, fill it two thirds full with the solution, add anti-bumping granules, fit a thermometer in the neck, run cold water through a Liebig condenser from the bottom upwards and collect the first drops in a conical flask.", "Every detail is correct, but it is far more than an outline needs. That level of detail belongs in a plan."],
    ["Heat the solution so that the water boils, cool the vapour in a condenser and collect the liquid water. The salt stays behind.", "The key stages in order, each in a few words."],
  ]),
  pick("outline-pick-p1", p, "outline", "Outline how you would find the density of a rectangular metal block.", 1, [
    ["Density is mass divided by volume.", "The equation only. It gives no steps for the measurements."],
    ["Find the mass on a balance. Measure the length, width and height with a ruler and multiply them to find the volume. Divide the mass by the volume.", "The main steps in order, with no unnecessary detail."],
    ["Zero the balance, put the block on it, wait until the reading is steady, record to 0.1 g, then measure each edge three times in different places with a vernier calliper and take the mean.", "Good practice, but an outline only needs the main steps. This is more detail than the question asks for."],
  ]),
  pick("sketch-pick-c1", c, "sketch", "Sketch a cooling curve (temperature against time) for a pure liquid that is cooled until it has all frozen.", 0, [
    ["Axes labelled temperature / °C and time / min. A line that falls, goes flat while the liquid freezes at its freezing point, then falls again as the solid cools.", "Labelled axes and the flat section at the freezing point, which is the key feature for a pure substance."],
    ["Axes labelled. A straight line sloping steadily downwards from start to finish.", "A pure substance stays at one temperature while it freezes, so there must be a flat section."],
    ["A curve that falls, then rises as the solid forms, then falls again.", "The temperature does not rise as a pure liquid freezes. It stays constant."],
  ]),
  pick("sketch-pick-p1", p, "sketch", "Sketch a graph of current against potential difference for a fixed resistor.", 1, [
    ["Axes labelled, with a curve through the origin that gets less steep.", "That is the shape for a filament lamp, not a fixed resistor."],
    ["Axes labelled, with a straight line through the origin.", "Current is directly proportional to p.d. for a fixed resistor, so the line is straight and starts at zero."],
    ["Axes labelled, with a straight line that crosses the current axis above zero.", "A resistor with no p.d. across it carries no current, so the line must pass through the origin."],
  ]),
  pick("plan-pick-c1", c, "plan", "Plan an investigation into how the concentration of sodium thiosulfate solution affects the time taken for a cross to disappear when hydrochloric acid is added.", 2, [
    ["Use different concentrations and different temperatures, and time how long the cross takes to disappear.", "Two things are changed at once, so the results cannot show the effect of either."],
    ["Make the acid stronger and see what happens.", "Changes the wrong solution and measures nothing."],
    ["Prepare 50, 40, 30, 20 and 10 cm³ of thiosulfate solution, each made up to 50 cm³ with water. Keep the volume and concentration of the acid, the temperature and the flask the same. Time the cross to disappear after adding the acid. Repeat and take a mean.", "Names what is changed and what is measured, controls the rest, and includes repeats."],
  ]),
  pick("plan-pick-p1", p, "plan", "Plan an investigation into how the extension of a spring depends on the load.", 2, [
    ["Hang masses from a spring and see whether it stretches.", "Nothing is measured and nothing is controlled."],
    ["Change the load and also the spring, and measure the length each time.", "Two things change together, so the extension cannot be linked to the load."],
    ["Clamp the spring beside a ruler. Add 100 g masses one at a time up to 500 g and record the length each time. Extension = length − original length. Use the same spring throughout and stay below the elastic limit. Repeat while removing the masses and plot extension against load.", "Names the change and the measurement, controls the spring, includes repeats and says how the results are used."],
  ]),
  pick("explain-pick-c1", c, "explain", "Explain why the rate of reaction increases when a solid reactant is crushed into a powder.", 2, [
    ["A powder reacts faster than lumps.", "Describes the result. No reason is given."],
    ["Crushing gives the particles more energy, so they collide harder.", "Crushing does not change the energy of the particles. The reason is wrong."],
    ["A powder has a bigger surface area, so more particles are exposed to the other reactant, so there are more collisions each second.", "The cause and the effect, joined with 'so'."],
  ]),
  pick("explain-pick-c2", c, "explain", "Explain why sodium chloride conducts electricity when it is molten but not when it is solid.", 1, [
    ["Molten sodium chloride has free electrons that carry the current.", "The charge carriers are ions, not electrons."],
    ["When molten, the ions are free to move and carry charge. In the solid they are held in fixed positions in the lattice.", "Gives the reason for both states."],
    ["It conducts when it is molten and does not conduct when it is solid.", "Restates the question. No reason is given."],
  ]),
  pick("explain-pick-p1", p, "explain", "Explain why a passenger in a car moves forward when the car brakes suddenly.", 2, [
    ["The passenger is thrown forwards.", "Describes what is seen. The reason is missing."],
    ["A forward force acts on the passenger when the car brakes.", "No forward force is acting. The idea is wrong."],
    ["The car slows down, but nothing acts to slow the passenger, so the passenger keeps moving at the original speed and moves forward relative to the car.", "Uses inertia: with no resultant force the passenger keeps moving at the same speed."],
  ]),
  pick("explain-pick-p2", p, "explain", "Explain why the pressure of a gas in a sealed container increases when the gas is heated.", 2, [
    ["The particles expand when they are heated and push harder.", "Particles do not expand when a gas is heated. The reason is wrong."],
    ["The pressure increases because the temperature increases.", "Restates the effect and gives nothing new."],
    ["The particles gain kinetic energy and move faster, so they hit the walls more often and with greater force, so the force on each unit area of the wall is greater.", "Each step is linked: faster particles, more frequent and harder impacts, bigger pressure."],
  ]),
  pick("justify-pick-c1", c, "justify", "A 0.1 mol dm⁻³ solution of ethanoic acid has a pH of about 3. Hydrochloric acid of the same concentration has a pH of 1. Justify the statement that ethanoic acid is a weak acid.", 2, [
    ["Ethanoic acid is an organic acid, so it is weak.", "A conclusion with no evidence."],
    ["Its pH is 3.", "Quotes one piece of evidence but does not link it to the conclusion."],
    ["At the same concentration its pH is higher than that of hydrochloric acid (3 against 1), so it has fewer hydrogen ions, so it is only partly ionised and is a weak acid.", "Evidence, a link and a conclusion."],
  ]),
  pick("justify-pick-p1", p, "justify", "A car travels 3.0 km in 4.0 minutes. A sign says that the speed limit is 15 m s⁻¹. Justify whether the average speed of the car was within the limit.", 2, [
    ["Yes, it was within the limit.", "A conclusion with no evidence."],
    ["3000 ÷ 240 = 12.5", "A number with no unit and no conclusion."],
    ["Average speed = 3000 m ÷ 240 s = 12.5 m s⁻¹, which is less than 15 m s⁻¹, so the average speed was within the limit.", "Evidence with units, compared with the limit, and a conclusion."],
  ]),
  pick("suggest-pick-c1", c, "suggest", "A student burns magnesium ribbon in a crucible and finds that the mass of the product is less than the mass of magnesium she started with. Suggest one reason for this.", 1, [
    ["Magnesium gains oxygen when it burns, so the mass should increase.", "Explains the expected result, not the unexpected one. The question asks about the loss."],
    ["Some of the magnesium oxide escaped as white smoke when the lid was lifted.", "A specific idea that fits the situation."],
    ["The experiment was not done correctly.", "Too vague to earn a mark."],
  ]),
  pick("suggest-pick-p1", p, "suggest", "A student heats an aluminium block with a 50 W heater for 120 s and calculates its specific heat capacity as 1100 J kg⁻¹ K⁻¹. The accepted value is 900 J kg⁻¹ K⁻¹. Suggest one reason why her value is too high.", 1, [
    ["Specific heat capacity is different for every material.", "A true fact, but it is not applied to this situation."],
    ["Some of the energy from the heater was transferred to the surroundings, so the temperature rise was smaller than expected and c = E ÷ (m × Δθ) came out too big.", "A specific idea that fits the experiment, with the link to the equation."],
    ["The block got hot.", "That is what the experiment is meant to do. It is not a reason for the error."],
  ]),
  pick("deduce-pick-c1", c, "deduce", "A hydrocarbon contains 80 % carbon and 20 % hydrogen by mass. Deduce its empirical formula. (Ar: C = 12, H = 1)", 1, [
    ["C₈₀H₂₀, because the percentages give the numbers of atoms.", "Percentages are masses, not numbers of atoms. They must be divided by Ar first."],
    ["C : H = 80 ÷ 12 : 20 ÷ 1 = 6.67 : 20 = 1 : 3, so the empirical formula is CH₃.", "Uses the data, divides by Ar, finds the ratio and states the formula."],
    ["It is ethane, C₂H₆, because that is a hydrocarbon I know.", "Recalls a compound instead of using the data. C₂H₆ is also the molecular formula, not the empirical formula."],
  ]),
  pick("deduce-pick-p1", p, "deduce", "A trolley travels along a level track at constant speed in a straight line. Deduce the resultant force on the trolley.", 1, [
    ["The resultant force is forwards, because the trolley is moving forwards.", "Motion does not need a resultant force. Only a change in motion does."],
    ["Constant speed in a straight line means the acceleration is zero, so the resultant force is zero.", "Uses the facts given, links them through F = m × a and states the conclusion."],
    ["It depends on the mass of the trolley.", "For any mass, zero acceleration gives zero resultant force."],
  ]),
  pick("predict-pick-c1", c, "predict", "The reactivity of Group 1 metals with water increases down the group. Predict how the reaction of rubidium compares with that of potassium.", 2, [
    ["Less vigorous.", "This goes against the trend given."],
    ["Rubidium reacts with water to form hydrogen and rubidium hydroxide.", "Says what is made, not how it compares. The question asks for a prediction."],
    ["More vigorous.", "Follows the trend and says no more than is asked."],
  ]),
  pick("predict-pick-p1", p, "predict", "A force of 6.0 N gives a trolley an acceleration of 2.0 m s⁻². Predict the acceleration of the same trolley when the force is 9.0 N.", 2, [
    ["4.0 m s⁻²", "The force rises by 3.0 N but the acceleration rises by 1.0 m s⁻², not 2.0 m s⁻². Use the proportion, not the difference."],
    ["Force and acceleration are connected by Newton's second law.", "Names the law but predicts no value."],
    ["3.0 m s⁻²", "Acceleration is directly proportional to force: 2.0 × 9.0 ÷ 6.0."],
  ]),
  pick("calculate-pick-c1", c, "calculate", "Calculate the mass of 0.25 mol of sodium hydroxide, NaOH. (Ar: Na = 23, O = 16, H = 1)", 0, [
    ["Mr = 23 + 16 + 1 = 40. Mass = 0.25 × 40 = 10 g.", "Equation, working and unit."],
    ["0.25 ÷ 40 = 0.00625 g", "Divides where it should multiply: mass = moles × Mr."],
    ["10", "A correct number with no unit. The unit mark can be lost."],
  ]),
  pick("calculate-pick-p1", p, "calculate", "Calculate the pressure when a force of 120 N acts on an area of 0.030 m².", 2, [
    ["p = F × A = 120 × 0.030 = 3.6 Pa", "Multiplies where it should divide."],
    ["4000", "The right number but no unit."],
    ["p = F ÷ A = 120 ÷ 0.030 = 4000 Pa", "Equation, substitution and answer with its unit."],
  ]),
  pick("determine-pick-c1", c, "determine", "In a titration, 25.0 cm³ of hydrochloric acid is neutralised by 22.5 cm³ of sodium hydroxide solution of concentration 0.100 mol dm⁻³. Determine the concentration of the acid.", 1, [
    ["0.111 mol dm⁻³", "Inverts the ratio of the volumes: it uses 0.100 × 25.0 ÷ 22.5."],
    ["Moles of NaOH = 0.100 × 0.0225 = 0.00225 mol. Moles of HCl = 0.00225 mol (1 : 1). Concentration = 0.00225 ÷ 0.0250 = 0.0900 mol dm⁻³.", "Uses the values given, shows the steps and ends with the value and unit."],
    ["The concentration of the acid is the moles of acid divided by its volume, and the moles come from the alkali.", "The method in words, but no values are used and no answer is reached."],
  ]),
  pick("determine-pick-p1", p, "determine", "A speed–time graph is a straight line from (0 s, 4.0 m s⁻¹) to (6.0 s, 16 m s⁻¹). Determine the acceleration.", 2, [
    ["The acceleration is the gradient of a speed–time graph.", "True, but no values are used and no answer is given."],
    ["a = (16 + 4.0) ÷ 6.0 = 3.3 m s⁻²", "Adds the two speeds. The change in speed is the difference."],
    ["The gradient is the change in speed ÷ time = (16 − 4.0) ÷ 6.0 = 2.0 m s⁻².", "Takes the values from the graph, shows the method and gives the unit."],
  ]),
  pick("estimate-pick-c1", c, "estimate", "Estimate the number of moles of water in a 250 cm³ glass of water. (Density of water = 1.0 g cm⁻³, Mr = 18)", 0, [
    ["About 14 mol: 250 g ÷ 18 is roughly 14.", "Rounded values, a short calculation and a sensible answer."],
    ["Water has a lot of moles, more than one.", "No value and no working. An estimate still needs a number."],
    ["0.25 mol, because 250 cm³ is 0.25 dm³.", "Treats a volume in dm³ as moles. Water is a liquid, so use its mass: 250 g."],
  ]),
  pick("estimate-pick-p1", p, "estimate", "Estimate the kinetic energy of a cyclist and bike of total mass 80 kg moving at 6 m s⁻¹.", 2, [
    ["About 14 000 J.", "Out by a factor of ten. Round the numbers and check: ½ × 80 × 36 is about 1400."],
    ["Kinetic energy is ½mv², and for a cyclist this is large.", "Names the equation but gives no number."],
    ["½ × 80 × 6² = 1440, so about 1400 J.", "Rounded values, a quick calculation, a sensible size and a unit."],
  ]),
  pick("derive-pick-c1", c, "derive", "Derive the expression c₂ = c₁V₁ ÷ V₂ for the concentration of a solution after it is diluted.", 1, [
    ["c₂ = c₁V₁ ÷ V₂ because diluting lowers the concentration.", "Quotes the result and gives a reason. No algebra shows how it follows."],
    ["Dilution does not change the amount of solute, so n = c₁V₁ = c₂V₂. Dividing both sides by V₂ gives c₂ = c₁V₁ ÷ V₂.", "Starts from n = cV, keeps the amount of solute fixed and rearranges step by step."],
    ["c₁V₁ = c₂V₂, so c₂ = c₁V₂ ÷ V₁.", "The rearrangement is wrong: dividing both sides by V₂ puts V₁ on the top."],
  ]),
  pick("derive-pick-p1", p, "derive", "A spring obeys F = kx. Derive the expression E = ½kx² for the energy stored when it is stretched by x.", 2, [
    ["W = Fx = kx × x = kx²", "Treats the force as constant at its final value, but the force rises from 0 to kx as the spring stretches."],
    ["E = ½kx² is the energy stored in a stretched spring.", "States the result. Nothing is derived."],
    ["The force rises steadily from 0 to kx, so the average force is ½kx. Work done = average force × distance = ½kx × x = ½kx².", "Starts from F = kx, finds the average force and ends at the required expression."],
  ]),
  pick("verify-pick-c1", c, "verify", "A student claims that 2.0 g of hydrogen gas, H₂, contains 6.0 × 10²³ molecules. Verify this claim. (Ar: H = 1. The Avogadro constant is 6.0 × 10²³ mol⁻¹.)", 2, [
    ["The claim is correct.", "An assertion with no working."],
    ["2.0 × 6.0 × 10²³ = 1.2 × 10²⁴, so the claim is wrong.", "Multiplies the mass, not the number of moles, by the Avogadro constant."],
    ["Mr of H₂ = 2.0, so moles = 2.0 ÷ 2.0 = 1.0 mol. Molecules = 1.0 × 6.0 × 10²³ = 6.0 × 10²³, which matches the claim.", "Tests the claim with the data and states that it matches."],
  ]),
  pick("verify-pick-p1", p, "verify", "A student says that a 3.0 kW kettle on a 230 V supply draws a current of about 13 A. Verify this.", 1, [
    ["3.0 kW is a lot of power, so 13 A is reasonable.", "An opinion with no calculation."],
    ["I = P ÷ V = 3000 ÷ 230 = 13.0 A, which agrees with the student's value.", "Substitutes into the equation and states that the result matches."],
    ["I = 3000 ÷ 230 = 13.04", "The calculation is right, but there is no unit and no sentence saying that it matches the claim."],
  ]),
  pick("show-pick-c1", c, "show", "Show that the relative formula mass of magnesium nitrate, Mg(NO₃)₂, is 148. (Ar: Mg = 24, N = 14, O = 16)", 1, [
    ["24 + 14 + 3 × 16 = 86", "The 2 outside the bracket multiplies both N and O, and it was left out."],
    ["24 + 2 × (14 + 3 × 16) = 24 + 2 × 62 = 24 + 124 = 148", "Every step is written out and the given value appears at the end."],
    ["Mr = 148 because that is the formula mass of magnesium nitrate.", "Starts from the answer. The working is missing."],
  ]),
  pick("show-pick-p1", p, "show", "A trolley covers 2.0 m in 0.75 s. Show that its average speed is about 2.7 m s⁻¹.", 2, [
    ["speed = distance × time = 2.0 × 0.75 = 1.5 m s⁻¹, so the question is wrong.", "Multiplies where it should divide. When the answer is given, a different value is a sign of a slip."],
    ["2.7 m s⁻¹", "Writes the given value with no working."],
    ["speed = distance ÷ time = 2.0 ÷ 0.75 = 2.67 m s⁻¹ = 2.7 m s⁻¹ to 2 significant figures", "Equation, substitution, an unrounded value and then the given value."],
  ]),
  pick("compare-pick-c1", c, "compare", "Compare the reactivity of lithium and potassium with water.", 2, [
    ["Lithium floats and fizzes. Potassium floats, fizzes and burns with a lilac flame.", "Each metal is described separately, and no sentence says which is more reactive."],
    ["Potassium is in Group 1.", "One fact about one metal, with no comparison."],
    ["Potassium reacts more vigorously than lithium, whereas lithium reacts steadily. Both make hydrogen and an alkaline solution.", "Both metals in each sentence, with a difference and a similarity."],
  ]),
  pick("compare-pick-p1", p, "compare", "Compare what happens when one lamp breaks in a series circuit with what happens when one lamp breaks in a parallel circuit.", 1, [
    ["Parallel is better.", "An opinion, not a comparison of what happens."],
    ["In a series circuit all the lamps go out, whereas in a parallel circuit the other lamps stay lit because each has its own path.", "Both circuits in one sentence, linked with 'whereas', with the reason for the difference."],
    ["In a series circuit the lamps go out. A parallel circuit has separate branches.", "Two separate statements. Nothing says what happens to the other lamps in parallel."],
  ]),
  pick("analyse-pick-c1", c, "analyse", "A student measures the volume of gas made every 10 s: 0, 22, 38, 48, 54, 56, 56, 56 cm³. Analyse the results.", 2, [
    ["The numbers are 0, 22, 38, 48, 54, 56, 56 and 56.", "Copies the data and says nothing about what it shows."],
    ["The graph shows that the reaction is exothermic.", "The data are volumes of gas, not temperatures, so this conclusion is not supported."],
    ["The volume rises quickly at first (22 cm³ in the first 10 s) and by less each interval, so the rate falls as the reactants are used up. It stops at 56 cm³ after 50 s, when the reaction is complete.", "The pattern, values from the data and what they mean."],
  ]),
  pick("analyse-pick-p1", p, "analyse", "The speed of a trolley is 0, 2.0, 4.1, 5.9 and 8.0 m s⁻¹ at 1.0 s intervals. Analyse the data.", 2, [
    ["The trolley is moving at a constant speed.", "The speed is changing every second."],
    ["The speed gets bigger.", "True but vague: no values and no meaning."],
    ["The speed rises by about 2 m s⁻¹ every second, so the acceleration is roughly constant at about 2 m s⁻².", "Finds the pattern, uses values and says what it means."],
  ]),
  pick("evaluate-pick-c1", c, "evaluate", "A student finds the energy released by burning ethanol by heating 100 g of water in a metal can. The result is far below the data-book value. Evaluate the method.", 2, [
    ["The method is good because it gives a result.", "One strength only, with no weakness and no reason."],
    ["Much of the energy heats the air and the can, and combustion may be incomplete, so the temperature rise is too small and the result too low.", "Only weaknesses. There is no strength and no verdict."],
    ["The apparatus is simple and lets fuels be compared. But much energy is lost to the surroundings and the can, and combustion may be incomplete, so the result is too low. It is only suitable for a rough comparison.", "A strength, weaknesses with a reason, and a verdict."],
  ]),
  pick("evaluate-pick-p1", p, "evaluate", "Evaluate the use of wind turbines to generate electricity for a village.", 1, [
    ["The blades turn a generator, which makes electricity.", "Describes how a turbine works. It does not weigh anything up."],
    ["Wind turbines use no fuel and make no carbon dioxide when running. But the output depends on the wind, so the village also needs storage or another source. Overall they work best as part of a mix.", "A strength, a weakness and a judgement."],
    ["They need wind, which is not always there, and they are noisy.", "Weaknesses only, with no verdict."],
  ]),
  pick("discuss-pick-c1", c, "discuss", "Discuss the advantages and disadvantages of using hydrogen as a fuel for cars.", 1, [
    ["Hydrogen is the lightest gas and burns in oxygen: 2H₂ + O₂ → 2H₂O.", "Facts about hydrogen, but nothing on advantages or disadvantages."],
    ["Hydrogen makes only water in a fuel cell, so there is no carbon dioxide where the car is used, and it stores a lot of energy per kilogram. But it is a gas that is hard to store, most of it is made from fossil fuels, and there are few refuelling stations.", "Both sides, each with a reason."],
    ["Hydrogen is clean and makes only water, so it is a better fuel than petrol.", "One side only."],
  ]),
  pick("discuss-pick-p1", p, "discuss", "Discuss the use of solar cells to power a weather station in a remote place.", 0, [
    ["Solar cells have no fuel costs and need no cable to the grid. But a battery is needed for the night and for cloudy days, and the panels must be kept clean.", "Both sides, with reasons."],
    ["Solar cells are cheap to run and need little maintenance.", "Advantages only."],
    ["Solar cells contain silicon and convert light into electricity.", "A description of what they are, not a discussion."],
  ]),
  pick("comment-pick-c1", c, "comment", "Three titres are 22.40, 22.45 and 23.30 cm³. Comment on the results.", 1, [
    ["The titres are 22.40, 22.45 and 23.30 cm³.", "Repeats the data."],
    ["The first two are concordant (within 0.10 cm³). The third is almost 1 cm³ higher, so it should be left out and the mean taken from the first two.", "Says what the data show and what follows from it."],
    ["They are all different, so the experiment failed.", "Overstates it: two of the three agree closely."],
  ]),
  pick("comment-pick-p1", p, "comment", "A student times 20 swings of a pendulum three times: 28.1 s, 28.3 s and 28.2 s. Comment on the reliability of the results.", 2, [
    ["The pendulum experiment is a good one.", "An opinion with no link to the data."],
    ["The readings are 28.1 s, 28.3 s and 28.2 s.", "Repeats the data."],
    ["The three readings agree to within 0.2 s, less than 1 %, so they are consistent.", "Says what the data show and what that means for reliability."],
  ]),

  // ----- What is missing from this answer? -----
  missing("state-missing-p1", p, "state", "State the unit of frequency. (1 mark)", "Hertz.", 1, [
    "A reason why frequency is measured in that unit.",
    "Nothing is missing: state needs only the fact.",
    "The equation for frequency.",
    "An example of something with a frequency.",
  ], "The fact is stated in one word, which is all that one mark needs. Extra reasons or equations would take time and earn nothing."),
  missing("define-missing-c1", c, "define", "Define relative atomic mass. (2 marks)", "The mass of an atom compared with carbon-12.", 0, [
    "That it is an average, taking account of the isotopes, and that it is compared with one twelfth of an atom of carbon-12.",
    "An example, such as the relative atomic mass of chlorine, 35.5.",
    "A reason why the value is often not a whole number.",
    "A unit, such as g mol⁻¹.",
  ], "The answer is close but not exact: relative atomic mass is an average over the isotopes, and the comparison is with one twelfth of carbon-12. A definition does not need an example, a reason or a unit (relative atomic mass has no unit)."),
  missing("define-missing-p1", p, "define", "Define velocity. (1 mark)", "How fast something is moving.", 0, [
    "That it is speed in a stated direction: the rate of change of displacement.",
    "Its unit, m s⁻¹.",
    "An example of something that has a velocity.",
    "An equation with numbers in it.",
  ], "'How fast' is speed. Velocity also has a direction, so the definition has to say so. A unit or an example is not part of a definition."),
  missing("describe-missing-c1", c, "describe", "A graph shows the volume of gas made in a reaction. It rises steeply at first, then more slowly, and is level at 48 cm³ from 60 s onwards. Describe how the volume changes with time. (3 marks)", "The rate decreases.", 0, [
    "Values from the graph: the steep start, and that it levels off at 48 cm³ from 60 s.",
    "A reason why the rate falls, such as the reactants being used up.",
    "A balanced equation for the reaction.",
    "Nothing: the answer is complete.",
  ], "Describe asks what happens, so the marks are for features and values. The reason belongs to an explain question, and spending time on it here earns nothing."),
  missing("describe-missing-p1", p, "describe", "A speed–time graph for a car is a straight line from 0 to 20 m s⁻¹ in 10 s, a horizontal line until 30 s, then a straight line down to 0 at 40 s. Describe the motion of the car. (3 marks)", "It speeds up, then moves at a constant speed, then slows down.", 0, [
    "Values: it reaches 20 m s⁻¹ at 10 s, stays at 20 m s⁻¹ until 30 s and stops at 40 s.",
    "The reason the car speeds up: the driving force is bigger than the drag.",
    "The total distance travelled.",
    "Nothing: the answer is complete.",
  ], "The three stages are right, but a describe answer for 3 marks needs the numbers that go with them."),
  missing("explain-missing-c1", c, "explain", "Explain why the rate of reaction increases when the concentration of an acid is increased. (2 marks)", "There are more acid particles in the same volume.", 0, [
    "What follows from this: the particles collide more often, so more successful collisions happen each second.",
    "A value for the new rate.",
    "A statement that the reaction is exothermic.",
    "Nothing: the answer is complete.",
  ], "The cause is given. The link to the effect is missing, so only the first mark is earned."),
  missing("explain-missing-c2", c, "explain", "Explain why graphite conducts electricity. (2 marks)", "Graphite conducts electricity because it has delocalised electrons.", 0, [
    "That the delocalised electrons are free to move through the layers and carry the charge.",
    "A value for its electrical conductivity.",
    "That graphite is made of carbon only.",
    "Nothing: the answer is complete.",
  ], "The delocalised electrons are named, but the answer never says what they do. They move, and that movement carries the current."),
  missing("explain-missing-p1", p, "explain", "Explain why the resistance of a filament lamp increases as the current through it increases. (3 marks)", "The filament gets hotter, so its resistance increases.", 0, [
    "Why heat raises resistance: the ions vibrate more, so the electrons collide with them more often.",
    "The value of the resistance at each current.",
    "The equation R = V ÷ I.",
    "Nothing: the answer is complete.",
  ], "The first step (more current, hotter filament) and the effect are there. The middle step, the particle reason, is missing."),
  missing("calculate-missing-c1", c, "calculate", "Calculate the mass of magnesium oxide made when 4.8 g of magnesium burns completely in oxygen. (Ar: Mg = 24, O = 16) (3 marks)", "2Mg + O₂ → 2MgO. Moles of Mg = 4.8 ÷ 24 = 0.20 mol. Moles of MgO = 0.20 mol. Mass = 0.20 × 40 = 8.0", 0, [
    "The unit, g.",
    "A second method, to check the first.",
    "A description of the apparatus.",
    "Nothing: the answer is complete.",
  ], "The method and the number are right, but a value with no unit usually loses the final mark. The answer is 8.0 g."),
  missing("calculate-missing-p1", p, "calculate", "Calculate the power of a kettle that transfers 360 000 J of energy in 3.0 minutes. (3 marks)", "P = E ÷ t = 360 000 ÷ 3.0 = 120 000 W", 0, [
    "Converting 3.0 minutes to 180 seconds before dividing.",
    "A unit for the answer.",
    "The equation for power.",
    "A reason why power is measured in watts.",
  ], "The equation and the unit are there, but the time was not converted to seconds. P = 360 000 ÷ 180 = 2000 W."),
  missing("compare-missing-c1", c, "compare", "Compare the electrical conductivity of diamond and graphite. (2 marks)", "Graphite conducts electricity because it has delocalised electrons.", 0, [
    "The same feature for diamond: it does not conduct because it has no free electrons.",
    "A reason why graphite is soft.",
    "A diagram of both structures.",
    "Nothing: the answer is complete.",
  ], "A comparison needs both things. Only graphite is covered."),
  missing("compare-missing-p1", p, "compare", "Compare alpha and gamma radiation in terms of ionising power. (2 marks)", "Alpha radiation is strongly ionising.", 0, [
    "What gamma radiation is like: it is weakly ionising.",
    "The range of alpha radiation in air.",
    "A source that gives out both.",
    "Nothing: the answer is complete.",
  ], "Only alpha radiation is covered, so there is nothing to compare it with. The answer needs gamma radiation in the same terms."),
  missing("suggest-missing-c1", c, "suggest", "A student heats hydrated copper(II) sulfate and finds that the mass lost is less than expected. Suggest one reason. (1 mark)", "The experiment was not done properly.", 0, [
    "A specific cause, such as not heating for long enough, so some water was left.",
    "The formula of hydrated copper(II) sulfate.",
    "The colour change that should be seen.",
    "Nothing: any mention of error scores the mark.",
  ], "'Not done properly' is too vague. Suggest needs one idea that fits this experiment."),
  missing("evaluate-missing-p1", p, "evaluate", "Evaluate whether a filament lamp or an LED lamp is the better choice for a classroom. (4 marks)", "A filament lamp is cheap to buy. An LED lamp lasts longer and uses less electrical energy.", 0, [
    "A final judgement that weighs these points, for example that the LED costs more at first but is cheaper over its life.",
    "The circuit symbol for each lamp.",
    "An explanation of how each lamp makes light.",
    "Nothing: the answer is complete.",
  ], "Points on both sides are there. Evaluate also needs a verdict, and the answer stops without deciding which is better."),
  missing("plan-missing-c1", c, "plan", "Plan an investigation into how the mass of manganese(IV) oxide catalyst affects the rate of decomposition of hydrogen peroxide. (4 marks)", "Add different masses of catalyst to hydrogen peroxide and measure the volume of oxygen collected in 30 s. Repeat the experiment.", 0, [
    "What to keep the same: the volume and concentration of hydrogen peroxide, and the temperature.",
    "The equation for the decomposition.",
    "An explanation of why a catalyst speeds up the reaction.",
    "Nothing: the answer is complete.",
  ], "The variable that changes, the measurement and the repeats are there. A fair test also needs the control variables."),
  missing("plan-missing-p1", p, "plan", "Plan an investigation into how the length of a pendulum affects its period. (4 marks)", "Keep the mass of the bob and the angle of swing the same. Change the length with a metre rule and time the swing with a stopwatch.", 0, [
    "Timing a large number of swings, such as 20, and dividing, and repeating for each length.",
    "A prediction of the period for each length.",
    "An explanation of why the period depends on the length.",
    "Nothing: the answer is complete.",
  ], "A single swing is too short to time accurately by hand, because reaction time is a large fraction of it. Timing many swings and repeating reduces the error."),

  // ----- Which command word fits this answer? -----
  match("calculate-match-p1", p, "calculate", "____ the energy transferred when 0.50 kg of water is heated from 20 °C to 30 °C. (Specific heat capacity of water = 4200 J kg⁻¹ K⁻¹)", "E = m × c × Δθ = 0.50 × 4200 × 10 = 21 000 J", 1, ["Describe", "Calculate", "Name", "Sketch"], "The answer is a number built from an equation with the values substituted, and it ends with a unit."),
  match("explain-match-c1", c, "explain", "____ why sodium chloride has a high melting point.", "It has a giant lattice of oppositely charged ions held by strong electrostatic forces, so a lot of energy is needed to separate them.", 1, ["State", "Explain", "Name", "Sketch"], "The answer gives a reason, linked with 'so': strong forces, so a lot of energy. That is the shape of an explain answer."),
  match("describe-match-p1", p, "describe", "____ the motion of a car whose speed–time graph is a straight line from 0 to 20 m s⁻¹ in 10 s, followed by a horizontal line for 20 s.", "It accelerates uniformly from rest to 20 m s⁻¹ in 10 s, then travels at a constant 20 m s⁻¹ for 20 s.", 1, ["Define", "Describe", "Estimate", "Justify"], "The answer reports what happens, in order, with values. It gives no reason."),
  match("state-match-p1", p, "state", "____ the unit of power.", "Watt (W).", 0, ["State", "Explain", "Compare", "Plan"], "One word and no more: a short fact."),
  match("compare-match-c1", c, "compare", "____ the structures of diamond and graphite.", "Both are made only of carbon atoms. In diamond each atom has four covalent bonds in a rigid lattice, whereas in graphite each atom has three bonds and the atoms form layers.", 0, ["Compare", "Define", "Predict", "Name"], "'Both' and 'whereas' show the similarity and the difference, with the same feature for each substance."),
  match("evaluate-match-p1", p, "evaluate", "____ the use of solar panels to power a street light.", "Solar panels need no fuel, but they give no power at night, so a battery is needed. This is worthwhile in places far from the grid, but less so where a grid connection is available.", 0, ["Evaluate", "Name", "Predict", "Calculate"], "Strengths and weaknesses are weighed, and the answer ends with a judgement."),
  match("suggest-match-c1", c, "suggest", "____ why a student's mass of dry crystals was lower than the calculated mass.", "Some crystals may have stayed dissolved in the solution, or stuck to the filter paper.", 0, ["Suggest", "Define", "Calculate", "Name"], "The answer proposes an idea that fits this experiment. It is not a fact to recall, and other sensible ideas could also score."),
  match("deduce-match-p1", p, "deduce", "____ the resultant force on a skydiver who is falling at terminal velocity.", "At terminal velocity the speed is constant, so the acceleration is zero, so the resultant force is zero.", 0, ["Deduce", "Name", "Sketch", "Define"], "The answer works from the clue in the question (constant speed) to a conclusion that must follow."),
  match("predict-match-p1", p, "predict", "____ the acceleration of the same trolley if the force on it were doubled.", "It would double, because acceleration is directly proportional to the resultant force when the mass is constant.", 0, ["Predict", "Define", "Name", "Compare"], "The answer says what will happen, using a rule: a forward-looking statement."),
  match("plan-match-c1", c, "plan", "____ an investigation into how temperature affects the rate of reaction between sodium thiosulfate and hydrochloric acid.", "Change the temperature from 20 °C to 60 °C. Keep the volumes and concentrations the same. Time how long a cross takes to disappear. Repeat and take a mean.", 0, ["Plan", "Define", "Predict", "State"], "A method with a variable to change, a measurement, controls and repeats."),
  match("show-match-c1", c, "show", "____ that the relative formula mass of ammonia, NH₃, is 17. (Ar: N = 14, H = 1)", "14 + (3 × 1) = 14 + 3 = 17", 0, ["Show", "Describe", "Compare", "Discuss"], "The value is given in the question, and the answer is the working that reaches it."),
  match("estimate-match-p1", p, "estimate", "____ the mass of air in a classroom. (Density of air = 1.2 kg m⁻³)", "A classroom is about 8 m × 6 m × 3 m = 144 m³, roughly 150 m³. Mass ≈ 1.2 kg m⁻³ × 150 m³ ≈ 180 kg.", 0, ["Estimate", "Sketch", "Name", "Define"], "No measurements are given, so the answer uses rounded values it chooses and ends with an approximate result."),
  match("analyse-match-c1", c, "analyse", "____ the results: the mass of copper(II) carbonate falls from 5.00 g to 3.22 g when it is heated, and then does not change.", "The mass falls by 1.78 g and then stays constant. The loss is a gas that escaped (carbon dioxide), and the constant mass shows that the decomposition is complete.", 0, ["Analyse", "Name", "Define", "Sketch"], "The answer finds the pattern in the data and says what it means."),
  match("outline-match-p1", p, "outline", "____ how you would measure the speed of a trolley rolling down a slope.", "Measure the length of the slope with a ruler, release the trolley and time it with a stopwatch, then divide the distance by the time.", 0, ["Outline", "Define", "Compare", "Name"], "The main steps only, in order, with no extra detail."),

  // ----- Write an answer, then mark it -----
  write("give-write-c1", c, "give", "Give the formulae of the two products made when dilute hydrochloric acid reacts with sodium hydroxide solution.",
    [["NaCl (sodium chloride)", ["NaCl", "sodium chloride"]], ["H₂O (water)", ["H2O", "water"]]],
    "NaCl and H₂O.", "Give asks for the two formulae and nothing more: no equation and no explanation."),
  write("name-write-c1", c, "name", "In a rate experiment, magnesium reacts with dilute acid and hydrogen gas is made. Name (a) the apparatus used to measure the volume of gas collected and (b) the apparatus used to measure the time.",
    [["Gas syringe (or an upturned measuring cylinder or burette full of water)", ["gas syringe", "syringe", "measuring cylinder", "burette", "upturned", "inverted"]], ["Stopwatch (or stopclock or timer)", ["stopwatch", "stop watch", "stopclock", "stop clock", "timer", "clock"]]],
    "(a) A gas syringe. (b) A stopwatch.", "Name wants the correct name of each item, nothing else."),
  write("identify-write-c1", c, "identify", "Solution Y gives a white precipitate with silver nitrate solution after it has been acidified with nitric acid. It gives a lilac flame in a flame test. Identify the two ions in Y.",
    [["Chloride ions, Cl⁻ (white precipitate with silver nitrate)", ["chloride", "Cl-"]], ["Potassium ions, K⁺ (lilac flame)", ["potassium", "K+"]]],
    "Chloride ions (Cl⁻) and potassium ions (K⁺).", "Each piece of evidence points to one ion: the precipitate to chloride, the lilac flame to potassium."),
  write("outline-write-c1", c, "outline", "Outline how you would make pure, dry crystals of copper(II) sulfate from copper(II) oxide and dilute sulfuric acid.",
    [["Add excess copper(II) oxide to warm dilute sulfuric acid, stirring until no more dissolves", ["excess", "stir"]], ["Filter to remove the unreacted copper(II) oxide", ["filter", "remove the unreacted", "remove the excess"]], ["Heat the filtrate to evaporate some of the water", ["evaporat", "boil off", "crystallisation point", "saturated"]], ["Leave to cool so crystals form, then dry them", ["cool", "dry", "leave"]]],
    "Add excess copper(II) oxide to warm dilute sulfuric acid, stirring until no more dissolves. Filter to remove the unreacted oxide. Heat the filtrate to evaporate some of the water, then leave it to cool so that crystals form. Filter off the crystals and dry them between filter paper.",
    "Outline gives the four main stages in order. It does not need quantities or apparatus sizes."),
  write("outline-write-p1", p, "outline", "Outline how you would find the specific heat capacity of an aluminium block using an electric heater.",
    [["Measure the mass of the block with a balance", ["mass", "balance"]], ["Heat it with an electric heater for a measured time and find the energy supplied", ["heater", "joulemeter", "voltmeter", "ammeter", "energy supplied", "power"]], ["Measure the temperature rise with a thermometer", ["thermometer", "temperature rise", "temperature change", "temperature"]], ["Calculate c = E ÷ (m × Δθ)", ["÷", "divid", "c ="]]],
    "Find the mass of the block with a balance. Heat it with an electric heater for a measured time, using a joulemeter (or a voltmeter, an ammeter and a clock) to find the energy supplied. Use a thermometer to measure the temperature rise. Then calculate c = E ÷ (m × Δθ), where Δθ is the temperature rise.",
    "Outline gives the main steps in order: measure the mass, supply and measure the energy, measure the temperature rise, then calculate."),
  write("justify-write-p1", p, "justify", "A sample of a radioactive source has a count rate of 800 counts per minute at 0 min, 400 counts per minute at 10 min and 200 counts per minute at 20 min. Justify the statement that its half-life is 10 minutes.",
    [["The count rate halves from 800 to 400 in the first 10 minutes", ["800"]], ["It halves again, from 400 to 200, in the next 10 minutes", ["200"]], ["It halves in the same time each time, so the half-life is 10 minutes", ["same", "each time", "every", "constant"]]],
    "The count rate halves from 800 to 400 counts per minute in the first 10 minutes. It halves again, from 400 to 200, in the next 10 minutes. The count rate halves in the same time each time, so the half-life is 10 minutes.",
    "Justify needs the evidence (the two halvings) and the link to the conclusion (the same time each time)."),
  write("deduce-write-c1", c, "deduce", "A hydrocarbon contains 2.4 g of carbon and 0.6 g of hydrogen. Deduce its empirical formula. (Ar: C = 12, H = 1)",
    [["Moles of C = 2.4 ÷ 12 = 0.20 mol", ["0.2", "0.20"]], ["Moles of H = 0.6 ÷ 1 = 0.6 mol", ["0.6", "0.60"]], ["The ratio C : H is 1 : 3, so the empirical formula is CH₃", ["CH3", "1:3", "1 : 3"]]],
    "Moles of C = 2.4 ÷ 12 = 0.20 mol. Moles of H = 0.6 ÷ 1 = 0.6 mol. The ratio C : H is 1 : 3, so the empirical formula is CH₃.",
    "Deduce shows the chain: the data, the step that links them, and the conclusion."),
  write("derive-write-p1", p, "derive", "Derive v² = u² + 2as from v = u + at and s = ½(u + v)t.",
    [["Rearrange v = u + at to get t = (v − u) ÷ a", ["(v - u)", "(v-u)"]], ["Substitute into s = ½(u + v)t to get s = (v² − u²) ÷ 2a", ["v²", "v^2"]], ["Rearrange to give v² = u² + 2as", ["2as"]]],
    "From v = u + at, t = (v − u) ÷ a. Substitute this into s = ½(u + v)t: s = ½(u + v)(v − u) ÷ a = (v² − u²) ÷ 2a. Rearranging, v² − u² = 2as, so v² = u² + 2as.",
    "Derive needs every step written out, ending at the expression asked for."),
  write("discuss-write-c1", c, "discuss", "Discuss the advantages and disadvantages of recycling aluminium.",
    [["An advantage: it uses far less energy than extracting aluminium from its ore", ["energy"]], ["A second advantage: it saves ore and reduces waste", ["ore", "bauxite", "landfill", "waste", "resources"]], ["A disadvantage: collecting, sorting and transporting the metal costs money", ["collect", "sorted", "sorting", "transport", "costs", "cost"]]],
    "Recycling aluminium uses far less energy than extracting new metal from bauxite by electrolysis, and it saves ore and reduces waste sent to landfill. However, the used metal has to be collected, sorted and transported, which costs money and uses energy, so the benefit depends on how well this is organised.",
    "Discuss needs more than one side, each with a reason. Here that is two advantages and a disadvantage."),
  write("comment-write-p1", p, "comment", "A student times 20 swings of a pendulum three times: 28.1 s, 28.3 s and 28.2 s. Comment on the reliability of the results.",
    [["The readings agree closely (within 0.2 s, less than 1 %), so they are consistent", ["agree", "close", "consistent", "repeatab", "similar", "within"]], ["Timing many swings makes the reaction-time error small, so the mean is reliable", ["reaction time", "reaction-time", "average", "mean", "timing many"]]],
    "The three readings agree to within 0.2 s, less than 1 %, so they are consistent and repeatable. Timing 20 swings rather than one makes the reaction-time error a small fraction of the total, so the mean is reliable.",
    "Comment says what the data show (they agree) and what that means (the results are reliable)."),
  write("explain-write-p1", p, "explain", "Explain, in terms of particles, why a gas exerts a pressure on the walls of its container.",
    [["The particles move randomly and collide with the walls", ["collide", "collision", "hit", "strike"]], ["Each collision exerts a force on the wall (the particle's momentum changes)", ["force", "momentum"]], ["There are very many collisions, so the total force on each unit area is steady: that is the pressure", ["many", "unit area", "per second", "each second"]]],
    "The gas particles move randomly at high speed and collide with the walls. Each collision exerts a small force on the wall, because the momentum of the particle changes. There are very many collisions each second, so the total force on each unit area of the wall is steady: this is the pressure.",
    "Explain needs the chain: moving particles, collisions that exert force, and many of them, which together make a steady pressure."),
  write("calculate-write-c1", c, "calculate", "Calculate the volume of hydrogen made, at room temperature and pressure, when 0.12 g of magnesium reacts with excess dilute hydrochloric acid. (Ar: Mg = 24. One mole of gas occupies 24 dm³ at room temperature and pressure.)",
    [["Moles of Mg = 0.12 ÷ 24 = 0.0050 mol", ["0.005", "0.0050"]], ["Mg + 2HCl → MgCl₂ + H₂, so moles of H₂ = 0.0050 mol (1 : 1)", ["1:1", "1 : 1", "same", "MgCl2"]], ["Volume = 0.0050 × 24 = 0.12 dm³ (120 cm³)", ["120 cm", "0.12 dm", "120"]]],
    "Moles of Mg = 0.12 ÷ 24 = 0.0050 mol. Mg + 2HCl → MgCl₂ + H₂, so the ratio is 1 : 1 and moles of H₂ = 0.0050 mol. Volume = 0.0050 × 24 = 0.12 dm³, which is 120 cm³.",
    "Calculate needs the working in stages: moles of magnesium, the ratio from the equation, then the volume with its unit."),
];

export const exerciseById = (id: string) => exercises.find((exercise) => exercise.id === id);
export const exercisesForWord = (wordId: string) => exercises.filter((exercise) => exercise.word === wordId);
export const kindLabels: Record<ExerciseKind, string> = { pick: "Pick the answer", missing: "What is missing?", match: "Match the word", write: "Write and mark" };

/** The question split around its command word, so the screen can set the word in bold. */
export function highlightWord(question: string, word: string): { before: string; hit: string; after: string } {
  const found = new RegExp(`(^|[.?!]\\s+)(${word})\\b`, "i").exec(question);
  if (!found) return { before: "", hit: "", after: question };
  const start = found.index + found[1].length;
  return { before: question.slice(0, start), hit: question.slice(start, start + word.length), after: question.slice(start + word.length) };
}

// ----- Choices -----

export type ArrangedChoices = { options: string[]; answer: number; order: number[] };

/** The options in a seeded random order. `answer` is the new position of the right option; `order[newPosition]` is the authored index. */
export function arrangeChoices(exercise: ChoiceExercise, seed: number): ArrangedChoices {
  const rng = makeRng(hashSeed(exercise.id, seed));
  const order = seededShuffle(exercise.options.map((_, index) => index), rng);
  return { options: order.map((index) => exercise.options[index]), answer: order.indexOf(exercise.answer), order };
}

// ----- Written answers -----

/** Which credited points a typed answer probably earns, from key words. The student confirms every tick. */
export const suggestTicks = (exercise: WriteExercise, written: string): boolean[] => exercise.points.map((point) => point.any.some((keyword) => mentions(written, keyword)));

// ----- Progress -----

export type ExerciseRecord = { attempts: number; right: number; /** True when the latest attempt was fully right. */ last: boolean };
export type RecentResult = { id: string; ok: boolean; at: number };
export type CommandWordProgress = { exercises: Record<string, ExerciseRecord>; recent: RecentResult[] };
export const emptyCommandProgress: CommandWordProgress = { exercises: {}, recent: [] };

/** Right answers needed, on different exercises, before a word counts as mastered. */
export const masteryTarget = 2;
const recentLimit = 30;

/** Makes whatever was read from storage safe to use: damaged or out-of-date records are dropped. */
export function normaliseProgress(raw: unknown): CommandWordProgress {
  const source = (raw && typeof raw === "object" ? raw : {}) as Partial<CommandWordProgress>;
  const stored = source.exercises && typeof source.exercises === "object" ? source.exercises : {};
  const clean: Record<string, ExerciseRecord> = {};
  for (const [id, record] of Object.entries(stored)) {
    if (!exerciseById(id) || !record || typeof record !== "object") continue;
    const attempts = Number(record.attempts), right = Number(record.right);
    if (!Number.isFinite(attempts) || !Number.isFinite(right) || attempts < 1) continue;
    clean[id] = { attempts: Math.floor(attempts), right: Math.min(Math.floor(right), Math.floor(attempts)), last: Boolean(record.last) };
  }
  const recent = Array.isArray(source.recent) ? source.recent.filter((item): item is RecentResult => Boolean(item) && typeof item.id === "string" && Boolean(exerciseById(item.id)) && typeof item.ok === "boolean" && Number.isFinite(item.at)).slice(-recentLimit) : [];
  return { exercises: clean, recent };
}

/** Records one marked exercise. Unknown exercises are ignored. */
export function recordExercise(progress: CommandWordProgress, id: string, ok: boolean, at: number): CommandWordProgress {
  if (!exerciseById(id)) return progress;
  const before = progress.exercises[id] ?? { attempts: 0, right: 0, last: false };
  return {
    exercises: { ...progress.exercises, [id]: { attempts: before.attempts + 1, right: before.right + (ok ? 1 : 0), last: ok } },
    recent: [...progress.recent, { id, ok, at }].slice(-recentLimit),
  };
}

export type WordState = "new" | "practising" | "mastered";
export type WordStatus = { word: string; total: number; tried: number; rightNow: number; state: WordState };

/** Where the student stands on one word: how many of its exercises exist, were tried, and were right the last time. */
export function wordStatus(progress: CommandWordProgress, wordId: string): WordStatus {
  const own = exercisesForWord(wordId);
  const records = own.map((exercise) => progress.exercises[exercise.id]).filter((record): record is ExerciseRecord => Boolean(record));
  const rightNow = records.filter((record) => record.last).length;
  const state: WordState = own.length > 0 && rightNow >= Math.min(masteryTarget, own.length) ? "mastered" : records.length > 0 ? "practising" : "new";
  return { word: wordId, total: own.length, tried: records.length, rightNow, state };
}

export type ProgressSummary = { total: number; practised: number; mastered: number; attempts: number; right: number };

export function summarise(progress: CommandWordProgress): ProgressSummary {
  const statuses = commandWords.map((word) => wordStatus(progress, word.id));
  const records = Object.values(progress.exercises);
  return {
    total: commandWords.length,
    practised: statuses.filter((status) => status.tried > 0).length,
    mastered: statuses.filter((status) => status.state === "mastered").length,
    attempts: records.reduce((sum, record) => sum + record.attempts, 0),
    right: records.reduce((sum, record) => sum + record.right, 0),
  };
}

// ----- Sessions -----

export type SessionRequest = { subject: SkillSubject; count: number; seed: number; word?: string };

/**
 * The exercises for one sitting. For one word: all its exercises, the student's subject first. Otherwise a mixed set in the student's
 * subject: exercises never tried first, then ones last answered wrongly, then the rest, each group in a seeded order.
 */
export function buildSession(progress: CommandWordProgress, { subject, count, seed, word }: SessionRequest): Exercise[] {
  const rng: Rng = makeRng(hashSeed("session", seed, subject, word ?? "mixed"));
  if (word) {
    const own = seededShuffle(exercisesForWord(word), rng);
    return [...own.filter((exercise) => exercise.subject === subject), ...own.filter((exercise) => exercise.subject !== subject)];
  }
  const pool = exercises.filter((exercise) => exercise.subject === subject);
  const rank = (exercise: Exercise) => { const record = progress.exercises[exercise.id]; return !record ? 0 : record.last ? 2 : 1; };
  const shuffled = seededShuffle(pool, rng);
  const ranked = [0, 1, 2].flatMap((tier) => shuffled.filter((exercise) => rank(exercise) === tier));
  // Spread the words: no word twice in a mixed set until every other word in the first pass has been used.
  const taken: Exercise[] = [], seen = new Set<string>();
  for (const exercise of ranked) { if (taken.length >= count) break; if (!seen.has(exercise.word)) { taken.push(exercise); seen.add(exercise.word); } }
  for (const exercise of ranked) { if (taken.length >= count) break; if (!taken.includes(exercise)) taken.push(exercise); }
  return taken;
}
