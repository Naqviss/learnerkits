import { subjectsCatalog, visibleSubjectSlugs } from "@/lib/subjects/catalog";

// Link-preview images (og:image / twitter:image) for pages that have no picture of their own.
// Each card is a 1200×630 JPEG rendered at build time by app/images/share/[file]/route.ts. JPEG,
// not WebP or SVG, because WhatsApp, LinkedIn and some chat apps do not show other formats.
export const shareCardSize = { width: 1200, height: 630 } as const;

export type ShareCard = { key: string; eyebrow: string; title: string; subtitle: string };

const brandCard: ShareCard = {
  key: "learnerkits",
  eyebrow: "Free interactive science",
  title: "Science simulations, virtual labs and exam prep",
  subtitle: "Predict, experiment and explain with free browser labs for space, physics, Earth science, chemistry and more.",
};

const sectionCards: ShareCard[] = [
  { key: "simulations", eyebrow: "Simulation library", title: "Explore interactive science simulations", subtitle: "Choose a lab, change a variable and compare your results." },
  { key: "subjects", eyebrow: "Subjects", title: "Find a lab by subject", subtitle: "Explore physics, chemistry, biology, mathematics, space, geography and environmental science." },
  { key: "articles", eyebrow: "Science articles", title: "Science concepts and classroom experiments", subtitle: "Read worked examples and teaching guides, then try the linked simulations." },
  { key: "molecule-kit", eyebrow: "Chemistry", title: "Explore the 3D Molecule Kit", subtitle: "Investigate bonding and molecular shape with interactive models." },
  { key: "help", eyebrow: "Help center", title: "Help using LearnerKits", subtitle: "Find guidance for learning, teaching and using your workspace." },
  { key: "exam-prep", eyebrow: "Exam prep", title: "Science exam prep by exam board", subtitle: "Cambridge, Edexcel, AQA and IB topics with short lessons, interactive labs and practice questions." },
  { key: "mock-exams", eyebrow: "Mock exams", title: "Timed science mock exams", subtitle: "Original exam-style multiple-choice questions with instant marking and worked explanations." },
  { key: "teacher-kit", eyebrow: "Teacher kit", title: "Science lesson planning and classroom tools", subtitle: "Plan lessons, build question papers and set interactive labs for your class." },
  { key: "pricing", eyebrow: "Plans", title: "LearnerKits plans and pricing", subtitle: "Free science simulations for everyone, with Premium tools for learners and teachers." },
  { key: "molecules", eyebrow: "Chemistry reference", title: "VSEPR shapes chart with 3D molecules", subtitle: "Molecular geometry, bond angles, hybridization and polarity, each with a model you can rotate." },
];

const simulationCards = (): ShareCard[] => visibleSubjectSlugs.flatMap((slug) => subjectsCatalog[slug].simulations.map((simulation) => ({
  key: `simulation-${simulation.slug}`,
  eyebrow: `${subjectsCatalog[slug].eyebrow} · ${simulation.kind}`,
  title: simulation.title,
  subtitle: simulation.outcome,
})));

export const shareCards = (): ShareCard[] => [brandCard, ...sectionCards, ...simulationCards()];
export const getShareCard = (key: string) => shareCards().find((card) => card.key === key);
// Article previews: the existing 1200×630 WebP social image, re-encoded as JPEG at build time.
export const articleShareImagePath = (socialSrc: string) => `/images/share/article-${socialSrc.split("/").pop()!.replace(/-social\.webp$/, "")}.jpg`;

// Site-relative paths; lib/seo/metadata.ts adds the origin.
export const shareCardPath = (key: string) => `/images/share/${key}.jpg`;
export const shareCardAlt = (card: ShareCard) => `${card.title}: ${card.subtitle}`;
export const brandShareCard = brandCard;

// Picks the card for an English page path, or undefined to use the default brand card.
export function shareCardForPath(path: string): ShareCard | undefined {
  const [first, second] = path.split("/").filter(Boolean);
  if (path === "/guides/environmental-city-builder") return getShareCard("simulation-climate-resilience-city-builder");
  if ((first === "simulations" || first === "guides") && second) return getShareCard(`simulation-${second}`);
  if (!second || first === "exam-prep") return sectionCards.find((card) => card.key === first);
  return undefined;
}

const escapeXml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Greedy word wrap using an average glyph width for Arial; long text ends with an ellipsis.
function wrap(text: string, size: number, maxWidth: number, maxLines: number, bold: boolean) {
  const perChar = size * (bold ? .58 : .52);
  const limit = Math.floor(maxWidth / perChar);
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (next.length <= limit) { line = next; continue; }
    if (line) lines.push(line);
    line = word;
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = `${kept[maxLines - 1].replace(/[\s,.;:–-]+\S*$/, "")}…`;
    return kept;
  }
  return lines;
}

export function shareCardSvg(card: ShareCard, logo = "/learnerkits-logo.svg") {
  const { width, height } = shareCardSize;
  const left = 80, textWidth = width - left * 2;
  const titleSize = card.title.length > 48 ? 58 : card.title.length > 30 ? 66 : 76;
  const titleLines = wrap(card.title, titleSize, textWidth, 3, true);
  const subtitleLines = wrap(card.subtitle, 30, textWidth, titleLines.length > 2 ? 1 : 2, false);
  let y = 278;
  const title = titleLines.map((line, i) => `<text x="${left}" y="${y + i * titleSize * 1.12}" font-size="${titleSize}" font-weight="700" fill="#191b26">${escapeXml(line)}</text>`).join("");
  y += (titleLines.length - 1) * titleSize * 1.12 + 62;
  const subtitle = subtitleLines.map((line, i) => `<text x="${left}" y="${y + i * 42}" font-size="30" fill="#4b5873">${escapeXml(line)}</text>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`
    + `<rect width="${width}" height="${height}" fill="#fafbff"/>`
    + `<rect x="0" y="0" width="${width}" height="10" fill="#3352dc"/>`
    + `<path d="M905 630 1200 335V465L1035 630Z" fill="#e9edff"/>`
    + `<path d="m1090 630 110-110v46l-64 64Z" fill="#cbd4ff"/>`
    + `<g font-family="Arial, Helvetica, sans-serif">`
    + `<image href="${logo}" x="${left}" y="56" width="368" height="50"/>`
    + `<text x="${left}" y="196" font-size="24" font-weight="700" letter-spacing="2.5" fill="#3352dc">${escapeXml(card.eyebrow.toUpperCase())}</text>`
    + title + subtitle
    + `<text x="${left}" y="${height - 52}" font-size="26" font-weight="700" fill="#3352dc">learnerkits.com</text>`
    + `</g></svg>`;
}
