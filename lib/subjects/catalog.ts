import { practicalLabs } from "@/lib/simulations/practical/catalog";
import { mathLabCards } from "@/lib/seo/simulation-content/math-labs";
import { chemistryCoursePublished, courseLabs, courseSimulationCards } from "@/lib/simulations/chemistry/course/catalog";

export const subjectSlugs = ["space", "physics", "geography", "environmental-science", "biology", "chemistry", "mathematics"] as const;
export type SubjectSlug = (typeof subjectSlugs)[number];

// Keep hidden subjects in the catalog so their work can resume without data loss.
// Remove a slug from this set when it is ready to be published again.
// Subjects in local testing show on `npm run dev` only; production builds keep them hidden.
// Nothing is in local testing now. Biology was, until its page content was written (December 2026).
const localTestingSubjects: readonly SubjectSlug[] = [];
const showLocalTesting = process.env.NODE_ENV === "development";
export const hiddenSubjectSlugs: ReadonlySet<SubjectSlug> = new Set<SubjectSlug>(showLocalTesting ? [] : localTestingSubjects);
export const visibleSubjectSlugs = subjectSlugs.filter((slug) => !hiddenSubjectSlugs.has(slug));
// Published for visitors and linked internally, but kept out of Google: the subject page and its
// simulation pages carry a googlebot noindex and stay out of the sitemap and llms.txt (Bing may list
// them; they are in /sitemap-bing.xml). Mathematics went live in
// November 2026 during the recovery from the September 2026 spam-update demotion, so it is kept out
// of search until the existing pages recover. Remove a slug to open its pages to search.
export const unlistedSubjectSlugs: ReadonlySet<SubjectSlug> = new Set(["mathematics"]);
export const indexedSubjectSlugs = visibleSubjectSlugs.filter((slug) => !unlistedSubjectSlugs.has(slug));
export const isSubjectIndexed = (slug: SubjectSlug) => !unlistedSubjectSlugs.has(slug);
// Single simulation pages kept out of Google only (googlebot noindex, out of the sitemap and llms.txt;
// Bing may still list them, from /sitemap-bing.xml). These investigation labs went live in one batch on 2026-11-22, during the
// recovery, and their text has not been reviewed by a person; several also overlap older labs. Remove a
// slug once a person has reviewed and rewritten that page.
export const unlistedSimulationSlugs: ReadonlySet<string> = new Set([
  "iupac-inorganic-nomenclature", "iupac-organic-nomenclature",
  "fluid-dynamics-simulator", "water-impact-simulator", "planet-collision-simulator", "projectile-target-simulator", "pendulum-wave-designer",
  "food-chain-simulator", "population-ecosystem-simulator", "deforestation-simulator", "ocean-pollution-simulator", "carbon-footprint-simulator",
  "animated-world-map", "country-border-simulator", "population-growth-map", "climate-zones-map", "natural-disaster-map",
]);
// Temporarily unpublished simulations remain implemented and can be restored here.
export const hiddenSimulationSlugs: ReadonlySet<string> = new Set([...(chemistryCoursePublished ? [] : courseLabs.map((lab) => lab.slug))]);

export type SimulationCard = {
  slug: string;
  title: string;
  concepts: string;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  duration: string;
  kind: string;
  outcome: string;
  seoTarget?: string;
  opportunity?: "Very High" | "High" | "Medium" | "Medium–High";
  featured?: boolean;
  visualMode?: "3d" | "simulation" | "game" | "graph";
};

export type SubjectDefinition = {
  slug: SubjectSlug;
  labelKey: SubjectSlug;
  eyebrow: string;
  headline: string;
  description: string;
  prompt: string;
  concepts: string[];
  gradeBand: string;
  learningObjectives: string[];
  simulations: SimulationCard[];
};

const fullSubjectsCatalog: Record<SubjectSlug, SubjectDefinition> = {
  space: {
    slug: "space",
    labelKey: "space",
    eyebrow: "Space & Astronomy",
    headline: "Pilot spacecraft. Read the sky. Understand gravity.",
    description: "Explore motion on planetary scales through missions and visual models where light, gravity, seasons, and orbital motion become observable.",
    prompt: "How do position, velocity, gravity, and light change what we observe in space?",
    concepts: ["Gravity", "Orbits", "Light & shadow", "Planetary motion"],
    gradeBand: "Grades 7–12",
    learningObjectives: ["Relate force, mass, and acceleration", "Explain orbital and seasonal patterns", "Use visual evidence and telemetry to test predictions"],
    simulations: [
      { slug: "moon-landing", title: "Moon Landing", concepts: "Gravity · thrust · mass · velocity", difficulty: "Intermediate", duration: "8–15 min", kind: "Flight lab", outcome: "Balance thrust and gravity to achieve a controlled lunar landing.", visualMode: "3d" },
      { slug: "orbital-rescue", title: "Orbital Rescue", concepts: "Orbits · delta-v · energy · rendezvous", difficulty: "Advanced", duration: "10–20 min", kind: "Mission simulator", outcome: "Plan burns and interpret orbital telemetry to rendezvous safely.", visualMode: "3d" },
      { slug: "moon-phases-3d", title: "Moon Phases 3D Simulator", concepts: "Moon phases · sunlight · orbit position · viewing angle", difficulty: "Beginner", duration: "5–10 min", kind: "3D simulation", outcome: "Explain why the Moon appears to change phase as its orbital position changes.", seoTarget: "moon phases simulator 3D", opportunity: "Very High", featured: true, visualMode: "3d" },
      { slug: "solar-eclipse-3d", title: "Solar Eclipse 3D Simulator", concepts: "Eclipses · umbra · penumbra · alignment", difficulty: "Beginner", duration: "5–10 min", kind: "3D simulation", outcome: "Predict when a Moon–Earth–Sun alignment can produce a solar eclipse.", seoTarget: "solar eclipse simulator", opportunity: "Very High", visualMode: "3d" },
      { slug: "escape-velocity", title: "Escape Velocity Simulator", concepts: "Gravity · orbital energy · launch speed · escape velocity", difficulty: "Intermediate", duration: "6–12 min", kind: "Interactive simulation", outcome: "Compare circular-orbit and escape speeds for different planets and altitudes.", seoTarget: "escape velocity simulator", opportunity: "Very High", featured: true, visualMode: "simulation" },
      { slug: "gravity-slingshot", title: "Gravity Slingshot Challenge", concepts: "Gravity assist · velocity · trajectory · momentum exchange", difficulty: "Advanced", duration: "8–15 min", kind: "Game + simulation", outcome: "Use a planetary flyby to redirect a spacecraft and change its heliocentric speed.", seoTarget: "gravity slingshot game", opportunity: "High", visualMode: "game" },
      { slug: "keplers-laws-orbit", title: "Kepler's Laws Orbit Simulator", concepts: "Ellipses · orbital period · swept area · semi-major axis", difficulty: "Intermediate", duration: "7–12 min", kind: "3D simulation", outcome: "Connect orbit shape and orbital speed with Kepler’s three laws.", seoTarget: "Kepler's laws simulator", opportunity: "Very High", visualMode: "3d" },
      { slug: "earth-seasons-tilt", title: "Earth Seasons & Tilt Simulator", concepts: "Axial tilt · seasons · sunlight angle · orbit", difficulty: "Beginner", duration: "6–10 min", kind: "3D simulation", outcome: "Explain why Earth’s axial tilt changes sunlight angle and day length across seasons.", seoTarget: "Earth tilt seasons simulator", opportunity: "Very High", featured: true, visualMode: "3d" },
      { slug: "satellite-orbit-builder", title: "Satellite Orbit Builder", concepts: "Altitude · orbital velocity · inclination · period", difficulty: "Intermediate", duration: "8–15 min", kind: "Game + 3D", outcome: "Build a stable satellite orbit by balancing altitude, direction, and velocity.", seoTarget: "satellite orbit simulator", opportunity: "High", visualMode: "3d" },
      { slug: "planet-size-comparison-3d", title: "Planet Size Comparison 3D", concepts: "Planet radius · scale · volume · relative size", difficulty: "Beginner", duration: "4–8 min", kind: "3D explorer", outcome: "Compare planetary radii and volumes using a common visual scale.", seoTarget: "planet size comparison 3D", opportunity: "High", visualMode: "3d" },
      { slug: "black-hole-orbit", title: "Black Hole Orbit Simulator", concepts: "Gravity · orbital speed · event horizon · accretion", difficulty: "Advanced", duration: "8–15 min", kind: "3D simulation", outcome: "Explore how stronger gravity changes the speed and shape of nearby orbits.", seoTarget: "black hole orbit simulator", opportunity: "High", visualMode: "3d" },
      { slug: "mars-landing-challenge", title: "Mars Landing Challenge", concepts: "Mars gravity · drag · thrust · descent", difficulty: "Advanced", duration: "10–18 min", kind: "Physics game + 3D", outcome: "Manage atmospheric braking and powered descent to land safely on Mars.", seoTarget: "Mars landing simulator game", opportunity: "Medium–High", visualMode: "game" },
    ],
  },
  physics: {
    slug: "physics",
    labelKey: "physics",
    eyebrow: "Physics & Engineering",
    headline: "Turn forces, motion, and energy into something you can manipulate.",
    description: "Build intuition by changing measurable variables and seeing equations become motion, current, waves, fields, and structures.",
    prompt: "Which variable changes the physical outcome most, and why?",
    concepts: ["Motion", "Forces", "Energy", "Engineering"],
    gradeBand: "Grades 6–12",
    learningObjectives: ["Predict motion from initial conditions", "Connect forces and energy to measurable change", "Use equations as models, not memorized rules"],
    simulations: [
      ...practicalLabs["physics"],
      { slug: "projectile-lab", title: "Projectile Lab", concepts: "Velocity · angle · gravity · trajectory", difficulty: "Beginner", duration: "5–10 min", kind: "Motion lab", outcome: "Predict how launch speed and angle change range and flight time.", visualMode: "simulation" },
      { slug: "circuit-builder", title: "Circuit Builder", concepts: "Voltage · resistance · current · power", difficulty: "Beginner", duration: "5–10 min", kind: "Electricity lab", outcome: "Use Ohm’s law to explain changes in current and power.", visualMode: "simulation" },
      { slug: "inclined-plane-friction", title: "Inclined Plane & Friction Simulator", concepts: "Normal force · friction · slope angle · acceleration", difficulty: "Intermediate", duration: "6–12 min", kind: "3D simulation", outcome: "Predict when an object will slide and calculate its acceleration on an incline.", seoTarget: "inclined plane friction simulator", opportunity: "Very High", featured: true, visualMode: "3d" },
      { slug: "momentum-collision", title: "Momentum Collision Simulator", concepts: "Momentum · impulse · elasticity · collisions", difficulty: "Intermediate", duration: "6–12 min", kind: "3D simulation", outcome: "Test conservation of momentum across elastic and inelastic collisions.", seoTarget: "momentum collision simulator", opportunity: "Very High", featured: true, visualMode: "3d" },
      { slug: "ray-optics-lens", title: "Ray Optics & Lens Simulator", concepts: "Convex lens · concave lens · focal length · image distance", difficulty: "Intermediate", duration: "7–12 min", kind: "Interactive simulation", outcome: "Trace principal rays and predict image position, size, and orientation.", seoTarget: "lens ray diagram simulator", opportunity: "Very High", visualMode: "simulation" },
      { slug: "newtons-laws-force-lab", title: "Newton's Laws Force Lab", concepts: "Net force · mass · acceleration · action-reaction", difficulty: "Beginner", duration: "6–10 min", kind: "3D simulation", outcome: "Use force diagrams to explain acceleration with Newton’s laws.", seoTarget: "Newton's laws simulator", opportunity: "High", visualMode: "3d" },
      { slug: "simple-machines-challenge", title: "Simple Machines Challenge", concepts: "Levers · pulleys · mechanical advantage · work", difficulty: "Beginner", duration: "7–12 min", kind: "Educational game", outcome: "Choose machine configurations that reduce required input force.", seoTarget: "simple machines game online", opportunity: "High", visualMode: "game" },
      { slug: "wave-interference", title: "Wave Interference Lab", concepts: "Frequency · amplitude · phase · superposition", difficulty: "Intermediate", duration: "6–12 min", kind: "Simulation", outcome: "Predict constructive and destructive interference from wave phase and frequency.", seoTarget: "wave interference simulator", opportunity: "Medium", visualMode: "simulation" },
      { slug: "pendulum-physics", title: "Pendulum Physics Lab", concepts: "Period · length · gravity · amplitude", difficulty: "Beginner", duration: "5–10 min", kind: "Simulation", outcome: "Determine which variables affect a pendulum’s period.", seoTarget: "pendulum simulator online", opportunity: "Medium", visualMode: "simulation" },
      { slug: "energy-track-challenge", title: "Energy Track Challenge", concepts: "Kinetic energy · potential energy · friction · conservation", difficulty: "Intermediate", duration: "7–12 min", kind: "Physics game", outcome: "Design a track that converts potential and kinetic energy to reach a target.", seoTarget: "kinetic potential energy game", opportunity: "High", visualMode: "game" },
      { slug: "electromagnet-3d", title: "Electromagnet 3D Lab", concepts: "Current · turns · magnetic field · solenoid", difficulty: "Intermediate", duration: "7–12 min", kind: "3D simulation", outcome: "Explore how current and coil turns affect electromagnet field strength.", seoTarget: "electromagnet simulator", opportunity: "Very High", visualMode: "3d" },
      { slug: "bridge-builder-challenge", title: "Bridge Builder Physics Challenge", concepts: "Compression · tension · load · structure", difficulty: "Intermediate", duration: "10–20 min", kind: "Engineering game", outcome: "Balance structural forces to support a load with limited material.", seoTarget: "bridge building physics game", opportunity: "High", visualMode: "game" },
    ],
  },
  geography: {
    slug: "geography",
    labelKey: "geography",
    eyebrow: "Geography & Earth",
    headline: "Read Earth as a moving, changing system.",
    description: "Work with tectonics, weather, water, and hazards to connect maps and landscapes with the processes operating beneath and above them.",
    prompt: "How do slow Earth-system processes create visible patterns and sudden hazards?",
    concepts: ["Tectonics", "Weather", "Water systems", "Hazards"],
    gradeBand: "Grades 6–10",
    learningObjectives: ["Interpret Earth processes across different time scales", "Use observations to locate and explain geologic events", "Connect energy and flow to changing landscapes"],
    simulations: [
      ...practicalLabs["geography"],
      { slug: "seismic-wave-lab", title: "Seismic Wave Lab", concepts: "P-waves · S-waves · distance · arrival time", difficulty: "Intermediate", duration: "6–12 min", kind: "Earth lab", outcome: "Use wave-arrival evidence to reason about earthquake distance.", visualMode: "simulation" },
      { slug: "plate-motion-lab", title: "Plate Motion Lab", concepts: "Plate speed · direction · geologic time · displacement", difficulty: "Beginner", duration: "5–10 min", kind: "Tectonics lab", outcome: "Connect slow plate motion with large geologic changes over time.", visualMode: "simulation" },
      { slug: "volcano-eruption-3d", title: "Volcano Eruption 3D Simulator", concepts: "Magma pressure · gas · viscosity · eruption style", difficulty: "Intermediate", duration: "7–12 min", kind: "3D simulation", outcome: "Relate magma properties and gas pressure to different eruption behaviors.", seoTarget: "volcano eruption simulator", opportunity: "Very High", visualMode: "3d" },
      { slug: "earthquake-epicenter-finder", title: "Earthquake Epicenter Finder", concepts: "P-waves · S-waves · triangulation · epicenter", difficulty: "Intermediate", duration: "8–15 min", kind: "Educational game", outcome: "Use three seismic stations to triangulate an earthquake epicenter.", seoTarget: "earthquake epicenter game", opportunity: "Very High", featured: true, visualMode: "game" },
      { slug: "plate-tectonics-3d", title: "Plate Tectonics 3D Explorer", concepts: "Divergent · convergent · transform · subduction", difficulty: "Beginner", duration: "7–12 min", kind: "3D simulation", outcome: "Compare plate-boundary motion and the landforms each boundary can create.", seoTarget: "plate tectonics simulator 3D", opportunity: "Very High", visualMode: "3d" },
      { slug: "tsunami-3d", title: "Tsunami 3D Simulator", concepts: "Seafloor displacement · wave speed · depth · run-up", difficulty: "Intermediate", duration: "7–12 min", kind: "3D simulation", outcome: "Explore how ocean depth and seafloor displacement influence tsunami propagation.", seoTarget: "tsunami simulator", opportunity: "High", visualMode: "3d" },
      { slug: "hurricane-simulator", title: "Hurricane Simulator", concepts: "Sea temperature · pressure · wind · Coriolis effect", difficulty: "Intermediate", duration: "7–12 min", kind: "Simulation", outcome: "Investigate how ocean heat and atmospheric conditions influence hurricane strength.", seoTarget: "hurricane simulator for students", opportunity: "Very High", visualMode: "simulation" },
      { slug: "weather-front-simulator", title: "Weather Front Simulator", concepts: "Air masses · fronts · temperature · precipitation", difficulty: "Beginner", duration: "6–10 min", kind: "Interactive simulation", outcome: "Predict weather changes as warm and cold air masses interact.", seoTarget: "weather fronts simulator", opportunity: "Very High", visualMode: "simulation" },
      { slug: "river-erosion", title: "River Erosion Simulator", concepts: "Flow speed · sediment · slope · erosion", difficulty: "Beginner", duration: "6–10 min", kind: "3D simulation", outcome: "Explain how flow speed and slope change erosion and sediment transport.", seoTarget: "erosion simulator", opportunity: "Very High", visualMode: "3d" },
      { slug: "rock-cycle-challenge", title: "Rock Cycle Challenge", concepts: "Igneous · sedimentary · metamorphic · processes", difficulty: "Beginner", duration: "6–10 min", kind: "Educational game", outcome: "Trace how rocks transform through melting, cooling, pressure, weathering, and deposition.", seoTarget: "rock cycle game", opportunity: "High", visualMode: "game" },
      { slug: "water-cycle-adventure", title: "Water Cycle Adventure", concepts: "Evaporation · condensation · precipitation · runoff", difficulty: "Beginner", duration: "6–10 min", kind: "Educational game", outcome: "Follow water through atmosphere, land, organisms, and oceans.", seoTarget: "water cycle game", opportunity: "Medium", visualMode: "game" },
      { slug: "ocean-currents-3d", title: "Ocean Currents 3D Simulator", concepts: "Temperature · salinity · density · circulation", difficulty: "Intermediate", duration: "7–12 min", kind: "3D simulation", outcome: "Relate temperature and salinity differences to global ocean circulation.", seoTarget: "ocean currents simulator", opportunity: "Very High", featured: true, visualMode: "3d" },
    ],
  },
  "environmental-science": {
    slug: "environmental-science",
    labelKey: "environmental-science",
    eyebrow: "Environmental Science & Climate",
    headline: "Model a changing planet. Design solutions that hold up.",
    description: "Investigate climate, carbon, oceans, pollution, biodiversity, clean energy, and resilient cities through interactive environmental science simulations with measurable outcomes.",
    prompt: "How do connected Earth systems respond when people change emissions, land, energy, and adaptation choices?",
    concepts: ["Climate systems", "Pollution", "Ecosystems", "Sustainability"],
    gradeBand: "Grades 6–12",
    learningObjectives: ["Trace cause and effect across environmental systems", "Interpret evidence from simplified quantitative models", "Compare mitigation, conservation, and adaptation strategies"],
    simulations: [
      ...practicalLabs["environmental-science"],
      { slug:"greenhouse-effect-simulator", title:"Greenhouse Effect Simulator", concepts:"Carbon dioxide · methane · albedo · radiative forcing", difficulty:"Intermediate", duration:"7–12 min", kind:"Climate simulation", outcome:"Explore how greenhouse gases and planetary reflectivity influence Earth's energy balance and modeled warming.", seoTarget:"greenhouse effect simulator", opportunity:"Very High", featured:true, visualMode:"simulation" },
      { slug:"carbon-cycle-simulator", title:"Carbon Cycle Simulator", concepts:"Emissions · carbon sinks · atmosphere · net zero", difficulty:"Intermediate", duration:"8–14 min", kind:"Systems simulation", outcome:"Balance emissions and carbon sinks to see how atmospheric CO₂ changes over three decades.", seoTarget:"carbon cycle simulator", opportunity:"Very High", featured:true, visualMode:"simulation" },
      { slug:"sea-level-rise-simulator", title:"Sea Level Rise Simulator", concepts:"Thermal expansion · ice melt · warming · coastal risk", difficulty:"Intermediate", duration:"7–12 min", kind:"Coastal simulation", outcome:"Compare thermal expansion, land-ice melt, and local subsidence in a simplified sea-level scenario.", seoTarget:"sea level rise simulator", opportunity:"Very High", visualMode:"simulation" },
      { slug:"ocean-acidification-simulator", title:"Ocean Acidification Simulator", concepts:"Ocean pH · carbon dioxide · carbonate · chemical equilibrium", difficulty:"Intermediate", duration:"7–12 min", kind:"Ocean chemistry lab", outcome:"Investigate how carbon dioxide changes surface-water pH, hydrogen ions, and carbonate availability.", seoTarget:"ocean acidification simulator", opportunity:"Very High", featured:true, visualMode:"simulation" },
      { slug:"renewable-energy-grid-simulator", title:"Renewable Energy Grid Simulator", concepts:"Solar · wind · storage · reliability · emissions", difficulty:"Advanced", duration:"10–18 min", kind:"Clean energy game", outcome:"Build a reliable low-carbon electricity mix by balancing demand, renewable generation, storage, and backup.", seoTarget:"renewable energy grid simulator", opportunity:"Very High", featured:true, visualMode:"game" },
      { slug:"air-pollution-smog-simulator", title:"Air Pollution & Smog Simulator", concepts:"PM2.5 · ozone · emissions · wind · inversion", difficulty:"Intermediate", duration:"7–12 min", kind:"Air quality simulation", outcome:"Compare daily particulate and ozone concentrations under changing emissions, wind, and mixing-layer conditions.", seoTarget:"air pollution simulator", opportunity:"High", visualMode:"simulation" },
      { slug:"deforestation-water-cycle-simulator", title:"Deforestation & Water Cycle Simulator", concepts:"Forest cover · infiltration · runoff · soil erosion", difficulty:"Intermediate", duration:"8–14 min", kind:"Watershed simulation", outcome:"Observe how forest loss, rainfall, slope, and soil compaction affect runoff, infiltration, and erosion.", seoTarget:"deforestation water cycle simulation", opportunity:"High", visualMode:"simulation" },
      { slug:"biodiversity-habitat-fragmentation", title:"Biodiversity & Habitat Fragmentation Game", concepts:"Habitat loss · fragmentation · corridors · patch occupancy", difficulty:"Intermediate", duration:"8–15 min", kind:"Conservation game", outcome:"Explore how habitat area, fragmentation, corridors, and environmental stress affect modeled patch occupancy.", seoTarget:"habitat fragmentation game", opportunity:"High", visualMode:"game" },
      { slug:"urban-heat-island-simulator", title:"Urban Heat Island Simulator", concepts:"Tree canopy · cool roofs · pavement · stormwater", difficulty:"Beginner", duration:"7–12 min", kind:"Sustainable city lab", outcome:"Redesign an urban neighborhood to reduce heat exposure and stormwater runoff.", seoTarget:"urban heat island simulator", opportunity:"Very High", visualMode:"simulation" },
      { slug:"climate-resilience-city-builder", title:"Climate Resilience City Builder", concepts:"Adaptation · flooding · heat · storms · budget", difficulty:"Advanced", duration:"10–18 min", kind:"Resilience strategy game", outcome:"Allocate a limited adaptation budget and compare stormwater storage, street flooding, building exposure, and heat.", seoTarget:"climate resilience game", opportunity:"High", visualMode:"game" },
    ],
  },
  biology: {
    slug: "biology",
    labelKey: "biology",
    eyebrow: "Biology & Ecosystems",
    headline: "Watch living systems change from cells to ecosystems.",
    description: "Experiment with transport, genetics, physiology, populations, and ecosystems to see how living systems regulate, reproduce, and adapt.",
    prompt: "How do structure, information, and feedback keep living systems working?",
    concepts: ["Cells", "Genetics", "Physiology", "Ecosystems"],
    gradeBand: "Grades 6–12",
    learningObjectives: ["Connect cell structures to biological functions", "Explain how information flows from DNA to traits", "Interpret feedback and selection in living systems"],
    simulations: [
      { slug: "population-growth", title: "Population Growth", concepts: "Growth rate · carrying capacity · limiting factors", difficulty: "Beginner", duration: "5–10 min", kind: "Ecology lab", outcome: "Explain why population growth slows near carrying capacity.", visualMode: "graph" },
      { slug: "predator-prey", title: "Predator–Prey Dynamics", concepts: "Feedback · cycles · competition · stability", difficulty: "Intermediate", duration: "8–12 min", kind: "Ecosystem lab", outcome: "Interpret how predator and prey populations influence each other over time.", visualMode: "graph" },
      { slug: "animal-cell-3d", title: "Animal Cell 3D Explorer", concepts: "Organelles · cell structure · function · scale", difficulty: "Beginner", duration: "6–10 min", kind: "3D simulation", outcome: "Identify major animal-cell organelles and connect each structure with its function.", seoTarget: "animal cell 3D interactive", opportunity: "High", visualMode: "3d" },
      { slug: "cell-membrane-transport", title: "Cell Membrane Transport Lab", concepts: "Diffusion · osmosis · facilitated diffusion · active transport", difficulty: "Intermediate", duration: "8–15 min", kind: "Simulation + game", outcome: "Predict molecule movement from concentration, permeability, channels, and ATP availability.", seoTarget: "cell membrane transport game", opportunity: "Very High", featured: true, visualMode: "game" },
      { slug: "mitosis-challenge", title: "Mitosis Challenge", concepts: "Cell cycle · chromosomes · mitosis · cytokinesis", difficulty: "Beginner", duration: "6–10 min", kind: "Educational game", outcome: "Sequence mitosis stages and track chromosome behavior through cell division.", seoTarget: "mitosis game online", opportunity: "Medium", visualMode: "game" },
      { slug: "dna-replication", title: "DNA Replication Challenge", concepts: "Base pairing · helicase · polymerase · semiconservative replication", difficulty: "Intermediate", duration: "8–12 min", kind: "3D game", outcome: "Build complementary DNA strands while following the direction and rules of replication.", seoTarget: "DNA replication game", opportunity: "Very High", visualMode: "game" },
      { slug: "protein-synthesis", title: "Protein Synthesis Game", concepts: "Transcription · translation · codons · amino acids", difficulty: "Intermediate", duration: "8–15 min", kind: "Educational game", outcome: "Translate genetic information from DNA to mRNA to an amino-acid sequence.", seoTarget: "protein synthesis game", opportunity: "Very High", featured: true, visualMode: "game" },
      { slug: "human-heart-3d", title: "Human Heart 3D Simulator", concepts: "Chambers · valves · pulmonary flow · systemic flow", difficulty: "Intermediate", duration: "7–12 min", kind: "3D simulation", outcome: "Trace blood through the heart, lungs, and body while relating valves to one-way flow.", seoTarget: "heart blood flow simulator 3D", opportunity: "High", visualMode: "3d" },
      { slug: "human-body-3d", title: "Human Body 3D Explorer", concepts: "Anatomy · organs · body systems", difficulty: "Beginner", duration: "8–12 min", kind: "3D simulation", outcome: "Explore the skeleton and major organs, then identify each structure by its function.", seoTarget: "interactive human body 3D anatomy", opportunity: "High", visualMode: "3d" },
      { slug: "natural-selection", title: "Natural Selection Simulator", concepts: "Variation · selection pressure · fitness · allele frequency", difficulty: "Intermediate", duration: "8–15 min", kind: "Simulation", outcome: "Observe how environmental selection changes trait frequencies over generations.", seoTarget: "natural selection simulator", opportunity: "Very High", visualMode: "simulation" },
      { slug: "food-web-builder", title: "Food Web Builder", concepts: "Producers · consumers · trophic levels · energy flow", difficulty: "Beginner", duration: "7–12 min", kind: "Ecosystem game", outcome: "Build a stable food web and predict how removing a species affects the network.", seoTarget: "food web builder game", opportunity: "High", visualMode: "game" },
      { slug: "photosynthesis-lab", title: "Photosynthesis Lab", concepts: "Light · carbon dioxide · temperature · glucose production", difficulty: "Intermediate", duration: "7–12 min", kind: "Simulation", outcome: "Investigate limiting factors that control photosynthesis rate.", seoTarget: "photosynthesis simulator", opportunity: "Very High", visualMode: "simulation" },
      { slug: "immune-system-defense", title: "Immune System Defense", concepts: "Pathogens · innate response · antibodies · memory cells", difficulty: "Intermediate", duration: "10–18 min", kind: "Strategy game", outcome: "Coordinate immune defenses and compare fast innate responses with specific adaptive immunity.", seoTarget: "immune system game", opportunity: "Very High", visualMode: "game" },
    ],
  },
  chemistry: {
    slug: "chemistry",
    labelKey: "chemistry",
    eyebrow: "Chemistry",
    headline: "Change conditions and see matter respond.",
    description: "Explore atoms, periodic trends, matter, reactions, energy, electrochemistry, organic molecules, and biochemistry through interactive particle and laboratory models.",
    prompt: "How does changing matter at the particle level change what we measure?",
    concepts: ["Atomic structure", "Matter", "Reactions", "Energy", "Organic chemistry", "Biochemistry"],
    gradeBand: "Grades 8–12",
    learningObjectives: ["Relate molecular structure to observable properties", "Use quantitative evidence to reason about reactions and solutions", "Connect particle-level models with laboratory measurements"],
    simulations: [
      { slug: "gas-law-lab", title: "Gas Law Lab", concepts: "Pressure · volume · temperature · moles", difficulty: "Beginner", duration: "5–10 min", kind: "Matter lab", outcome: "Predict pressure and volume changes using the ideal gas relationship.", visualMode: "simulation" },
      { slug: "reaction-rate-lab", title: "Reaction Rate Lab", concepts: "Collision theory · activation energy · catalysts · surface area · reaction-rate graphs", difficulty: "Intermediate", duration: "7–12 min", kind: "Kinetics lab", outcome: "Explain how temperature and concentration influence reaction speed.", visualMode: "graph" },
      { slug: "molecular-geometry-3d", title: "Molecular Geometry 3D Explorer", concepts: "VSEPR · bond angles · lone pairs · molecular shape", difficulty: "Intermediate", duration: "7–12 min", kind: "3D simulation", outcome: "Predict and inspect molecular shapes from electron groups and lone pairs.", seoTarget: "molecular geometry simulator 3D", opportunity: "Very High", featured: true, visualMode: "3d" },
      { slug: "molecule-builder-3d", title: "Molecule Builder 3D", concepts: "Atoms · valence · bonds · molecular models", difficulty: "Beginner", duration: "8–15 min", kind: "3D game", outcome: "Build and edit 3D structures with all 118 elements, multiple bonds, and live valence guidance.", seoTarget: "build molecules game", opportunity: "High", featured: true, visualMode: "game" },
      { slug: "chemical-bonding", title: "Chemical Bonding Challenge", concepts: "Ionic · covalent · electronegativity · valence electrons", difficulty: "Intermediate", duration: "7–12 min", kind: "Game", outcome: "Classify and construct bonds from valence electrons and electronegativity differences.", seoTarget: "chemical bonding game", opportunity: "High", visualMode: "game" },
      { slug: "acid-base-ph", title: "Acid–Base & pH Simulator", concepts: "pH · dissociation · strong and weak acids · strong and weak bases", difficulty: "Intermediate", duration: "7–12 min", kind: "Simulation", outcome: "Relate hydrogen-ion concentration to pH and acid–base strength.", seoTarget: "pH simulator acids bases", opportunity: "Very High", visualMode: "simulation" },
      { slug: "neutralization-station", title: "Neutralization Station", concepts: "Moles · acid–base · endpoint · indicators", difficulty: "Beginner", duration: "7–12 min", kind: "Chemistry game", outcome: "Use particle and mole evidence to reach a neutral endpoint without overshooting.", seoTarget: "acid base neutralization game", opportunity: "High", featured: true, visualMode: "3d" },
      { slug: "titration-simulator", title: "Titration Simulator", concepts: "Equivalence point · indicator · concentration · neutralization", difficulty: "Advanced", duration: "10–18 min", kind: "Interactive simulation", outcome: "Determine an unknown concentration from titration volume and stoichiometry.", seoTarget: "acid base titration simulator", opportunity: "Very High", visualMode: "simulation" },
      { slug: "states-of-matter-3d", title: "States of Matter 3D Lab", concepts: "Particles · phase change · temperature · pressure", difficulty: "Beginner", duration: "6–10 min", kind: "3D simulation", outcome: "Compare particle motion and spacing in solids, liquids, and gases.", seoTarget: "states of matter particle simulator", opportunity: "High", visualMode: "3d" },
      { slug: "solubility-curve", title: "Solubility Curve Simulator", concepts: "Solubility · temperature · saturation · crystallization", difficulty: "Intermediate", duration: "7–12 min", kind: "Simulation", outcome: "Read and manipulate solubility curves to predict saturation and crystal formation.", seoTarget: "solubility curve simulator", opportunity: "Very High", featured: true, visualMode: "graph" },
      { slug: "limiting-reagent", title: "Limiting Reagent Challenge", concepts: "Stoichiometry · mole ratios · limiting reactant · excess reactant · percentage yield", difficulty: "Advanced", duration: "8–15 min", kind: "Chemistry game", outcome: "Identify the limiting reactant and predict product yield from mole ratios.", seoTarget: "limiting reagent game", opportunity: "Very High", visualMode: "game" },
      { slug: "balance-equation", title: "Balancing Chemical Equations", concepts: "Conservation of mass · coefficients · atoms · reactions", difficulty: "Beginner", duration: "5–10 min", kind: "Chemistry game", outcome: "Balance chemical equations by changing coefficients until every atom, and in ionic equations the charge, is conserved.", seoTarget: "balancing chemical equations practice", opportunity: "Medium", visualMode: "game" },
      { slug: "iupac-inorganic-nomenclature", title: "IUPAC Nomenclature of Inorganic Compounds", concepts: "Ionic compounds · oxidation states · molecular prefixes", difficulty: "Beginner", duration: "5 min", kind: "Naming practice", outcome: "Use a chemical formula to name salts and binary molecular compounds.", visualMode: "game" },
      { slug: "iupac-organic-nomenclature", title: "IUPAC Nomenclature of Organic Compounds", concepts: "Parent chains · substituents · functional groups", difficulty: "Beginner", duration: "5 min", kind: "Naming practice", outcome: "Read condensed structures and use chain length, numbering, and suffixes to name organic compounds.", visualMode: "game" },
      { slug: "periodic-table-hunt", title: "Interactive Periodic Table", concepts: "118 elements · groups · periods · families · periodic trends · element properties", difficulty: "Beginner", duration: "5–20 min", kind: "Interactive explorer", outcome: "Explore all 118 elements, compare properties, and investigate periodic families and trends.", seoTarget: "interactive periodic table for students", opportunity: "High", featured: true, visualMode: "game" },
      ...courseSimulationCards,
    ],
  },
  mathematics: {
    slug: "mathematics",
    labelKey: "mathematics",
    eyebrow: "Mathematics",
    headline: "See abstract relationships move, rotate, and reshape.",
    description: "Manipulate geometry, probability, functions, calculus, and transformations so mathematical relationships become observable objects.",
    prompt: "What stays invariant when a mathematical representation changes?",
    concepts: ["Fractions", "Algebra", "Geometry", "Statistics", "Functions", "Calculus"],
    gradeBand: "Grades 5–12",
    learningObjectives: ["Connect symbolic, graphical, and geometric representations", "Interpret how parameters transform mathematical objects", "Use visual evidence to explain rates, area, and probability"],
    simulations: [
      { slug: "vector-lab", title: "Vector Playground", concepts: "Magnitude · direction · components · addition", difficulty: "Beginner", duration: "5–10 min", kind: "Vector lab", outcome: "Build and add vectors by reasoning from components and direction.", visualMode: "graph" },
      { slug: "function-explorer", title: "Function Explorer", concepts: "Quadratics · coefficients · roots · graphs", difficulty: "Beginner", duration: "5–10 min", kind: "Graph lab", outcome: "Connect quadratic coefficients with graph shape, position, and roots.", visualMode: "graph" },
      { slug: "geometry-slice-3d", title: "3D Geometry Slice Explorer", concepts: "Cross sections · solids · planes · geometry", difficulty: "Intermediate", duration: "7–12 min", kind: "3D simulation", outcome: "Predict the 2D cross section created when a plane slices a 3D solid.", seoTarget: "cross sections of 3D shapes interactive", opportunity: "Very High", visualMode: "3d" },
      { slug: "pythagorean-puzzle", title: "Pythagorean Theorem Puzzle", concepts: "Right triangles · squares · distance · a²+b²=c²", difficulty: "Beginner", duration: "6–10 min", kind: "Math game", outcome: "Use area and distance relationships to solve right-triangle puzzles.", seoTarget: "Pythagorean theorem game", opportunity: "High", visualMode: "game" },
      { slug: "unit-circle-challenge", title: "Unit Circle Challenge", concepts: "Radians · sine · cosine · coordinates", difficulty: "Intermediate", duration: "7–12 min", kind: "Math game", outcome: "Connect angles with unit-circle coordinates, sine, and cosine.", seoTarget: "unit circle game", opportunity: "High", visualMode: "game" },
      { slug: "quadratic-transformation", title: "Quadratic Transformation Challenge", concepts: "Vertex form · translations · stretches · reflections", difficulty: "Intermediate", duration: "7–12 min", kind: "Graph game", outcome: "Match target parabolas by changing quadratic transformation parameters.", seoTarget: "quadratic transformation game", opportunity: "Very High", visualMode: "graph" },
      { slug: "slope-intercept-challenge", title: "Slope Intercept Challenge", concepts: "Slope · intercept · linear equations · graphing", difficulty: "Beginner", duration: "6–10 min", kind: "Graph game", outcome: "Build linear equations that match target lines from slope and intercept clues.", seoTarget: "slope intercept game", opportunity: "High", visualMode: "graph" },
      { slug: "geometry-transformation", title: "Geometry Transformation Game", concepts: "Translation · rotation · reflection · dilation", difficulty: "Beginner", duration: "7–12 min", kind: "Interactive game", outcome: "Apply transformations to move a figure onto a target while preserving specified properties.", seoTarget: "transformations geometry game", opportunity: "High", visualMode: "game" },
      { slug: "probability-experiment", title: "Probability Experiment Lab", concepts: "Experimental probability · theoretical probability · sample size · randomness", difficulty: "Beginner", duration: "6–12 min", kind: "Simulation", outcome: "Compare experimental and theoretical probability as the number of trials increases.", seoTarget: "probability simulator dice coins", opportunity: "Very High", visualMode: "simulation" },
      { slug: "derivative-tangent", title: "Derivative & Tangent Simulator", concepts: "Derivative · slope · tangent line · rate of change", difficulty: "Advanced", duration: "8–15 min", kind: "Simulation", outcome: "Connect the derivative at a point with the slope of the tangent line.", seoTarget: "derivative tangent line simulator", opportunity: "Very High", visualMode: "graph" },
      { slug: "area-under-curve", title: "Area Under Curve Explorer", concepts: "Riemann sums · definite integral · rectangles · area", difficulty: "Advanced", duration: "8–15 min", kind: "Simulation", outcome: "Approximate area with Riemann sums and observe convergence toward a definite integral.", seoTarget: "Riemann sum simulator", opportunity: "Very High", visualMode: "graph" },
      { slug: "matrix-transformation", title: "Matrix Transformation Visualizer", concepts: "Matrices · linear transformations · basis vectors · determinant", difficulty: "Advanced", duration: "8–15 min", kind: "2D/3D simulation", outcome: "Visualize how a 2×2 matrix rotates, scales, shears, and reflects the plane.", seoTarget: "matrix transformation visualizer", opportunity: "Very High", featured: true, visualMode: "3d" },
      // Interactive labs (components/subjects/mathematics/labs); cards live in lib/seo/simulation-content/math-labs.
      ...mathLabCards,
    ],
  },
};

// All public consumers (localized listings, search, related labs, routes, and sitemap)
// share this filtered catalog so unpublished activities cannot leak into discovery.
export const subjectsCatalog = Object.fromEntries(subjectSlugs.map((slug) => [slug, {
  ...fullSubjectsCatalog[slug],
  simulations: fullSubjectsCatalog[slug].simulations.filter((simulation) => !hiddenSimulationSlugs.has(simulation.slug)),
}])) as Record<SubjectSlug, SubjectDefinition>;

export function isSubjectSlug(value: string): value is SubjectSlug {
  return (subjectSlugs as readonly string[]).includes(value);
}

export function isVisibleSubjectSlug(value: string): value is SubjectSlug {
  return isSubjectSlug(value) && !hiddenSubjectSlugs.has(value);
}

export function getSubjectForSimulation(slug: string): SubjectDefinition | undefined {
  return Object.values(subjectsCatalog).find((subject) => subject.simulations.some((simulation) => simulation.slug === slug));
}

export function getSimulationCard(slug: string): SimulationCard | undefined {
  return getSubjectForSimulation(slug)?.simulations.find((simulation) => simulation.slug === slug);
}

export const allSimulations = subjectSlugs.flatMap((slug) => subjectsCatalog[slug].simulations);
/** Live simulations across every published subject (hidden subjects excluded). */
export const liveSimulationCount = () => visibleSubjectSlugs.reduce((count, slug) => count + subjectsCatalog[slug].simulations.length, 0);
/**
 * The site-wide total as shown in copy: rounded down to the hundred with a plus ("100+") so the
 * wording does not change every time a lab is added. Per-subject counts and structured-data
 * numbers stay exact.
 */
export function simulationCountLabel(count = liveSimulationCount()) {
  return count >= 100 ? `${Math.floor(count / 100) * 100}+` : String(count);
}
export const featuredSimulations = allSimulations.filter((simulation) => simulation.featured);
