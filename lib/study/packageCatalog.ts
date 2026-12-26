import type { StudySubject } from "@/lib/content/types";
import type { StudyPackage } from "./packages";

// Ready-made packages for students who are not studying for a board exam. Each one is a curated, ordered list of real
// topics (concept ids from content/<subject>/manifest.json) with the reason each topic is in it. They are LearnerKits' own
// suggestions: none is tied to a university, a course or an exam body, so a student should compare one with their own course
// outline. tests/study-packages.test.ts proves every id exists, none repeats, and no package is empty.

export type ReadyTopic = {
  /** A concept id in content/<subject>/manifest.json. */
  id: string;
  /** Why this topic is here, in one sentence a student can act on. */
  why: string;
};

export type ReadyPackage = {
  /** A stable id (matches packageSlugPattern), so saving the same package twice never makes a copy. */
  id: string;
  subject: StudySubject;
  name: string;
  /** Who it suits, in a few words. */
  forWho: string;
  /** One paragraph: what the package covers and how it is ordered. */
  description: string;
  /** In the order they are studied. */
  topics: ReadyTopic[];
};

export const readyPackages: readonly ReadyPackage[] = [
  {
    id: "chemistry-university-bridge",
    subject: "chemistry",
    name: "University chemistry bridge",
    forWho: "Starting a chemistry, biochemistry or similar degree",
    description: "Twelve topics that most first-year chemistry courses lean on straight away: amount-of-substance calculations first, then structure and bonding, then energy, equilibrium and rates, then acids and the notation of organic mechanisms. They are written at AS depth, with pH and Ka at A2 depth, so they suit someone who has met chemistry before and wants it firm before lectures start.",
    topics: [
      { id: "as-mole-formulae-equations", why: "Every later calculation starts from amount of substance, so this is the one skill worth making automatic before anything else." },
      { id: "as-solutions-and-gases", why: "Concentration, titration and gas-volume calculations turn the mole into the numbers you meet in practical work." },
      { id: "as-orbitals-electron-configuration", why: "Electron configurations explain the Periodic Table and bonding, and they come back with transition metals." },
      { id: "as-shapes-vsepr", why: "The rules for predicting a molecule's shape and bond angles from its electron pairs are used again in every organic topic." },
      { id: "as-intermolecular-forces", why: "London forces, dipoles and hydrogen bonding explain boiling points and solubility, including why water behaves so unusually." },
      { id: "as-enthalpy-changes", why: "It introduces enthalpy and calorimetry, the language that energy questions are asked in." },
      { id: "as-hess-law", why: "Hess's law lets you work out enthalpy changes that cannot be measured directly, and it builds straight on the topic before it." },
      { id: "as-equilibria", why: "Dynamic equilibrium and Le Chatelier's principle sit behind acids, solubility and industrial chemistry." },
      { id: "as-kinetics", why: "Rates, collision theory and activation energy answer the other half of 'will this happen' after energetics." },
      { id: "as-acids-bases-bronsted", why: "The proton-transfer view of acids and bases, with conjugate pairs, is what pH and buffer work rests on." },
      { id: "a2-acid-base-ph", why: "pH, Ka and Kw calculations are a common stumbling block, and this is where the previous topic turns into numbers." },
      { id: "as-reaction-types-mechanisms", why: "Curly arrows, bond fission, electrophiles and nucleophiles are the notation organic mechanisms are written in, so learning them early makes the organic course readable." },
    ],
  },
  {
    id: "chemistry-organic-essentials",
    subject: "chemistry",
    name: "Organic chemistry essentials",
    forWho: "Pharmacy, biochemistry, or an organic unit that feels weak",
    description: "A path through organic chemistry in the order the ideas depend on each other: how to name and draw compounds, how to read a mechanism, then the main functional groups one at a time, finishing with the deeper mechanisms, mirror-image isomers and benzene. It stays at AS depth until the last three topics, which are A2 depth and assume the earlier ones.",
    topics: [
      { id: "as-organic-nomenclature", why: "You cannot read or write organic chemistry without the naming rules and the different kinds of formula." },
      { id: "as-isomerism", why: "It shows how one molecular formula can be several different compounds, and it introduces cis-trans isomerism." },
      { id: "as-reaction-types-mechanisms", why: "Curly arrows, radicals, electrophiles and nucleophiles are the vocabulary every later mechanism uses." },
      { id: "as-alkenes", why: "Electrophilic addition is the first full mechanism most students meet, and carbocation stability decides the major product." },
      { id: "as-halogenoalkanes", why: "Nucleophilic substitution and elimination of halogenoalkanes are how many functional groups are swapped for others." },
      { id: "as-alcohols", why: "Oxidation, esterification and dehydration show how one functional group leads on to several more." },
      { id: "as-carbonyl-compounds", why: "Aldehydes and ketones introduce nucleophilic addition and the tests that tell them apart." },
      { id: "as-carboxylic-acids-esters", why: "Acid reactions and esterification close the loop from alcohols and explain why ester formation is reversible." },
      { id: "as-nitrogen-compounds", why: "Amines act as bases and nucleophiles, and nitriles lengthen a carbon chain by one atom." },
      { id: "a2-advanced-mechanisms", why: "SN1 and SN2 and nucleophilic addition revisited with rate equations, intermediates and what happens to the shape of the product." },
      { id: "a2-optical-isomerism", why: "Chiral centres and mirror-image isomers matter for how drug molecules are made and tested." },
      { id: "a2-arenes", why: "Benzene's delocalised ring explains why it substitutes instead of adding, which sets it apart from the alkenes." },
    ],
  },
  {
    id: "chemistry-calculations-from-scratch",
    subject: "chemistry",
    name: "Chemical calculations from scratch",
    forWho: "Anyone whose chemistry calculations have never quite clicked",
    description: "Five topics that take you from reading a mass off the Periodic Table to finding an unknown concentration from a titration. Each one uses the one before it, so work through them in order. They are at IGCSE depth, which makes this the gentlest place to start and the smallest package size.",
    topics: [
      { id: "relative-masses", why: "Reading Ar from the Periodic Table and adding up Mr, brackets and hydrated salts included, is the first step of every calculation." },
      { id: "mole-and-mass", why: "n = m / Mr and the Avogadro constant are the core of the whole topic, so they come right after relative masses." },
      { id: "reacting-masses", why: "Mole ratios from a balanced equation let you predict how much product you can make or how much reactant you need." },
      { id: "solution-concentration", why: "Concentration in mol/dm3 and g/dm3 and dilution extend the mole idea from solids to solutions." },
      { id: "titration-calculations", why: "It uses n = c x V and the mole ratio together to find an unknown concentration, which is the usual final test of the earlier four." },
    ],
  },
  {
    id: "chemistry-health-science-foundation",
    subject: "chemistry",
    name: "Chemistry for health science foundations",
    forWho: "Nursing, midwifery, paramedic or other health-science foundation years with some chemistry",
    description: "A general grounding in the chemistry that health-science courses tend to assume: atoms and bonds, amounts and concentrations, acids and pH, and the groups that organic molecules are built from. It is chosen by LearnerKits, not taken from any one course, so check it against your own course outline before you rely on it.",
    topics: [
      { id: "atomic-structure", why: "Protons, neutrons, electrons and isotopes are the vocabulary the rest of chemistry is written in." },
      { id: "ionic-bonding", why: "It explains what ions are and how ionic compounds behave when they dissolve." },
      { id: "covalent-bonding", why: "Many small molecules that matter in the body, such as water and carbon dioxide, are held together by shared pairs of electrons." },
      { id: "as-intermolecular-forces", why: "Hydrogen bonding explains why water has the properties it has, which comes up whenever biology and chemistry meet." },
      { id: "mole-and-mass", why: "Moles (n = m / Mr) are how chemists count particles, and the concentration and dilution calculations in the next topic depend on them." },
      { id: "solution-concentration", why: "Concentration and dilution are the chemistry behind making up and diluting solutions." },
      { id: "acids-bases-ph", why: "The pH scale, strong and weak acids and indicators come up in body chemistry and in everyday products." },
      { id: "acid-reactions", why: "Neutralisation, including its use in indigestion remedies, shows what an acid does to a base in practice." },
      { id: "homologous-series", why: "Functional groups such as alcohols and carboxylic acids are the building blocks that larger organic molecules share." },
    ],
  },
  {
    id: "chemistry-materials-and-electrochemistry",
    subject: "chemistry",
    name: "Materials and electrochemistry for engineers",
    forWho: "Engineering foundation and first-year students",
    description: "What engineers need to know about why materials behave as they do and how electrical energy and chemistry swap places. It begins with metals, giant structures and polymers, moves to corrosion, then to redox and cells, and ends with electrode potentials, which is the most demanding topic in the package.",
    topics: [
      { id: "metallic-bonding", why: "A lattice of ions in a sea of electrons explains why metals conduct and can be shaped." },
      { id: "giant-covalent-structures", why: "Diamond, graphite and silicon dioxide show how structure decides hardness and conductivity." },
      { id: "metal-properties-alloys", why: "It connects the properties of metals to their uses and explains why alloys such as steel are harder than pure metals." },
      { id: "polymers", why: "Addition and condensation polymers cover plastics and fibres such as nylon and PET, the other main family of engineering materials." },
      { id: "corrosion", why: "Rusting, barrier methods and sacrificial protection are the standard answer to how a metal part is kept in service." },
      { id: "redox-basics", why: "Oxidation and reduction as electron transfer is the idea that cells and electrolysis are built on." },
      { id: "cells-and-fuel-cells", why: "Simple cells and hydrogen fuel cells show how a spontaneous reaction produces a voltage." },
      { id: "a2-electrode-potentials", why: "Standard electrode potentials let you calculate a cell's voltage and predict whether a reaction will go, so this comes last." },
    ],
  },
  {
    id: "chemistry-analysis-and-spectroscopy",
    subject: "chemistry",
    name: "Analysis and spectroscopy",
    forWho: "Analytical or forensic science, or any course with an instrument-analysis module",
    description: "Six ways chemists identify what is in a sample, from the simple tests and paper chromatography through to mass spectrometry, infrared and NMR. The order moves from methods you can do on a bench to methods that need an instrument and data tables.",
    topics: [
      { id: "tests-for-ions-and-gases", why: "The standard bench tests for cations, anions and gases are the starting point for identifying an unknown." },
      { id: "chromatography", why: "Paper chromatography and Rf values introduce separating a mixture by how far each part moves." },
      { id: "a2-chromatography", why: "TLC, gas and liquid chromatography extend the same idea to instruments, using retention time and peak area." },
      { id: "as-mass-spectrometry", why: "It gives the relative molecular mass of a compound and, from the fragments, clues to its structure." },
      { id: "as-infrared-spectroscopy", why: "Infrared absorptions identify the bonds, and so the functional groups, in a molecule." },
      { id: "a2-nmr-spectroscopy", why: "NMR shows the environments of the carbon and hydrogen atoms, which is often what settles a structure, so it comes last." },
    ],
  },
  {
    id: "physics-mechanics-essentials",
    subject: "physics",
    name: "Mechanics essentials",
    forWho: "Anyone who wants motion, forces and energy to make sense",
    description: "Eight topics that take you from vectors to power, each building on the last: how to describe motion, what makes it change, and how energy accounts for it. They are at IGCSE depth, so they suit a first course or a restart, and the calculations are done in full.",
    topics: [
      { id: "phy-scalars-vectors", why: "Direction matters in almost all of mechanics, so you meet vectors and how to add them before anything else." },
      { id: "phy-speed-distance-time-graphs", why: "Speed and distance-time graphs are the simplest way to describe motion, and graph gradients come back all the way through." },
      { id: "phy-acceleration-speed-time-graphs", why: "Acceleration and speed-time graphs add changing speed, and the area under the graph gives the distance." },
      { id: "phy-mass-weight-free-fall", why: "Separating mass from weight, and g from the idea of a force, makes Newton's laws easier to use correctly." },
      { id: "phy-forces-newtons-laws", why: "Resultant force and F = ma explain why motion changes, which is what the first three topics only described." },
      { id: "phy-momentum-impulse", why: "Momentum and impulse give a second way to solve collision and explosion problems and link force to time." },
      { id: "phy-work-kinetic-gpe", why: "Work done, kinetic energy and gravitational potential energy let you solve motion problems without finding the time." },
      { id: "phy-power", why: "Power is energy transferred per second, and it joins mechanics to the electricity topics that follow in most courses." },
    ],
  },
  {
    id: "physics-electricity-from-scratch",
    subject: "physics",
    name: "Electricity from scratch",
    forWho: "Beginners in circuits, and anyone who learned the rules without the reasons",
    description: "Nine topics that start from what electric charge is and finish with mains safety. You meet charge, current and potential difference as ideas first, then resistance and circuit rules, then power and the practical side. They are at IGCSE depth and the calculations are worked in full.",
    topics: [
      { id: "phy-static-electricity", why: "Charge, attraction and repulsion are the idea that current and potential difference are built on." },
      { id: "phy-current-charge", why: "I = Q / t and the difference between conventional current and electron flow come before any circuit rule." },
      { id: "phy-emf-potential-difference", why: "Potential difference as energy per unit charge explains what a voltmeter reads and what a cell does." },
      { id: "phy-resistance-ohms-law", why: "R = V / I and the I-V graphs of a resistor, lamp and diode are the core of circuit analysis." },
      { id: "phy-circuit-diagrams-components", why: "You need the standard symbols and the habit of reading a diagram before the series and parallel rules can be applied." },
      { id: "phy-series-parallel-circuits", why: "The current, p.d. and resistance rules for series and parallel circuits are what most circuit questions test." },
      { id: "phy-sensors-potential-divider", why: "Thermistors, light-dependent resistors and potential dividers apply the circuit rules to sensors." },
      { id: "phy-electrical-energy-power", why: "P = IV and the cost of electricity turn circuit ideas into the numbers on a bill." },
      { id: "phy-mains-safety", why: "Fuses, earthing and wiring close the package with why the rules matter in the home." },
    ],
  },
  {
    id: "physics-engineering-foundation",
    subject: "physics",
    name: "Physics for an engineering foundation year",
    forWho: "Engineering foundation and first-year students",
    description: "Twelve topics at AS and A2 depth that engineering courses commonly draw on: measurement and uncertainty, mechanics and materials, circuits, then oscillations, capacitors and induction. They are ordered so each group has what it needs from the one before, and it is a general selection rather than any one university's module list.",
    topics: [
      { id: "phy-as-errors-uncertainties", why: "Any measurement in an engineering lab comes with an uncertainty, and combining uncertainties is a skill you use from the first practical." },
      { id: "phy-as-kinematics-suvat", why: "The equations of motion are the base for projectiles, vehicles and every later dynamics problem." },
      { id: "phy-as-newtons-laws-momentum", why: "Newton's laws with momentum, free-body diagrams and connected objects are the working tools of dynamics." },
      { id: "phy-as-equilibrium", why: "Equilibrium needs zero resultant force and zero resultant moment, which is how beams, hanging loads and ladders are analysed." },
      { id: "phy-as-work-energy-power", why: "Work, energy and power at constant speed link forces to the energy a machine has to supply." },
      { id: "phy-as-stress-strain-young-modulus", why: "Stress, strain and the Young modulus describe how a material stretches under load, the first step in choosing one." },
      { id: "phy-as-resistance-resistivity-iv", why: "Resistivity connects a wire's material and shape to its resistance, and I-V characteristics describe components." },
      { id: "phy-as-kirchhoff-resistor-networks", why: "Kirchhoff's laws are the general method for any circuit that series-and-parallel shortcuts cannot solve." },
      { id: "phy-a2-shm", why: "Simple harmonic motion is the model for vibrating parts, springs, pendulums and many sensors." },
      { id: "phy-a2-damping-resonance", why: "Damping and resonance explain why structures and machines shake, and how that is controlled." },
      { id: "phy-a2-capacitance-energy", why: "Capacitors store energy and appear in timing, smoothing and power circuits." },
      { id: "phy-a2-electromagnetic-induction-laws", why: "Faraday's and Lenz's laws explain generators, transformers and induction, so this ends the package." },
    ],
  },
  {
    id: "physics-radiation-and-medical",
    subject: "physics",
    name: "Radiation and medical physics foundation",
    forWho: "Radiography, nuclear medicine, nursing or health-physics foundation years",
    description: "Nine topics on what radiation is, how it is detected and kept safe, and how waves and radiation are used for imaging. It runs from the electromagnetic spectrum and the three types of nuclear radiation to ultrasound, X-ray CT and PET. The last three are A2 depth and assume the earlier topics. It is a general selection, not any one course's list.",
    topics: [
      { id: "phy-electromagnetic-spectrum", why: "X-rays and gamma rays are part of the spectrum, and knowing the order and properties of the whole range comes first." },
      { id: "phy-alpha-beta-gamma", why: "The three kinds of nuclear radiation differ in charge, penetration and danger, which decides how each is used and shielded." },
      { id: "phy-background-detection-count-rate", why: "Background radiation and detectors such as the Geiger-Muller tube explain what a count rate means." },
      { id: "phy-half-life", why: "Half-life tells you how long a source stays active, which matters for both safety and choosing a medical tracer." },
      { id: "phy-radiation-safety-uses", why: "It covers irradiation versus contamination and the time, distance and shielding rules used in medicine and industry." },
      { id: "phy-sound-ultrasound", why: "Ultrasound is sound above the range of hearing, and the basics of waves in a medium come before the imaging topic." },
      { id: "phy-a2-ultrasound-imaging", why: "Pulse-echo scanning, A-scans, B-scans and the use of coupling gel explain how an ultrasound image is built." },
      { id: "phy-a2-x-rays-ct", why: "X-ray production, attenuation and CT show how an image is built from many absorption measurements." },
      { id: "phy-a2-pet-scanning", why: "PET combines a short-lived radioactive tracer with positron annihilation, so it uses the half-life and radiation ideas from earlier in the package." },
    ],
  },
  {
    id: "physics-waves-light-and-sound",
    subject: "physics",
    name: "Waves, light and sound",
    forWho: "Anyone who wants waves explained from the basics up to interference",
    description: "Nine topics on how waves behave, starting with what a wave is, then reflection and refraction of light and lenses, then sound, and ending with the AS-level ideas of progressive waves, diffraction, stationary waves and double-slit interference. The first five are IGCSE depth and the last four are AS depth.",
    topics: [
      { id: "phy-wave-properties", why: "Amplitude, wavelength, frequency and v = f x wavelength are used in every wave topic that follows." },
      { id: "phy-reflection-plane-mirrors", why: "The law of reflection and ray diagrams are the simplest case of drawing how light travels." },
      { id: "phy-refraction-tir", why: "Refraction, refractive index and total internal reflection explain lenses and optical fibres." },
      { id: "phy-thin-lenses", why: "Ray diagrams for converging lenses use refraction to locate real and virtual images." },
      { id: "phy-sound-ultrasound", why: "Sound is a longitudinal wave, which gives a second example to compare with light." },
      { id: "phy-as-progressive-waves", why: "Phase, phase difference and intensity put the basic wave ideas into a form that interference needs." },
      { id: "phy-as-diffraction", why: "Diffraction shows that waves spread through gaps and round obstacles, and how much depends on wavelength." },
      { id: "phy-as-stationary-waves", why: "Stationary waves on strings and in pipes explain musical instruments and resonance." },
      { id: "phy-as-interference-double-slit", why: "Superposition and Young's double-slit experiment are the main evidence that light behaves as a wave." },
    ],
  },
  {
    id: "physics-thermal-physics",
    subject: "physics",
    name: "Thermal physics: from particles to the first law",
    forWho: "Anyone who wants heat, temperature and gases to connect",
    description: "Seven topics that follow one idea from the particle model to the first law of thermodynamics: what temperature means in terms of particles, how much energy it takes to heat or melt something, how gases behave, and how that adds up to internal energy. The first four are IGCSE depth and the last three are A2 depth.",
    topics: [
      { id: "phy-particle-model-brownian", why: "It gives the evidence that matter is made of moving particles and links temperature to their average kinetic energy." },
      { id: "phy-specific-heat-capacity", why: "Specific heat capacity says how much energy it takes to change a temperature, which is the first calculation in thermal physics." },
      { id: "phy-latent-heat-state-changes", why: "Latent heat covers energy that changes the state of a substance with no change in temperature." },
      { id: "phy-gas-pressure-temperature-volume", why: "The Kelvin scale and Boyle's law set up the way gases respond to changes, before the ideal gas equation." },
      { id: "phy-a2-ideal-gas-equation", why: "pV = nRT pulls the separate gas laws into one equation." },
      { id: "phy-a2-kinetic-theory", why: "Kinetic theory derives the pressure of a gas from the motion of its molecules and links temperature to their kinetic energy." },
      { id: "phy-a2-internal-energy-first-law", why: "Internal energy and the first law of thermodynamics account for where all the energy goes, so they sit at the end." },
    ],
  },
];

export const readyPackagesFor = (subject: StudySubject): ReadyPackage[] => readyPackages.filter((pack) => pack.subject === subject);
export const findReadyPackage = (id: string): ReadyPackage | undefined => readyPackages.find((pack) => pack.id === id);

/** The saved copy of a ready-made package. Its id is the catalog id, so saving it twice replaces the first copy. */
export function readyToStudyPackage(ready: ReadyPackage, now: Date = new Date()): StudyPackage {
  return { id: ready.id, name: ready.name, subject: ready.subject, conceptIds: ready.topics.map((topic) => topic.id), custom: false, createdAt: now.toISOString() };
}
