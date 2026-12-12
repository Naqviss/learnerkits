import { moleculeKitLabs, moleculeKitSimSlugs } from "@/lib/seo/molecule-kit-content";

export const shareCardSize = { width: 1200, height: 630 } as const;

export type ShareCard = { key: string; eyebrow: string; title: string; subtitle: string };

export const brandShareCard: ShareCard = {
  key: "molecule-kit",
  eyebrow: "Chemistry",
  title: "Explore the 3D Molecule Kit",
  subtitle: "Build molecules and investigate bonding and molecular shape with interactive models.",
};

export const shareCards = (): ShareCard[] => [
  brandShareCard,
  { key: "molecules", eyebrow: "Chemistry reference", title: "VSEPR shapes chart with 3D molecules", subtitle: "Compare molecular geometry, bond angles, hybridization, and polarity." },
  ...moleculeKitSimSlugs.map((slug) => ({
    key: `simulation-${slug}`,
    eyebrow: moleculeKitLabs[slug].kind,
    title: moleculeKitLabs[slug].title,
    subtitle: moleculeKitLabs[slug].outcome,
  })),
];

export const getShareCard = (key: string) => shareCards().find((card) => card.key === key);
export const shareCardPath = (key: string) => `/images/share/${key}.jpg`;
export const shareCardAlt = (card: ShareCard) => `${card.title}: ${card.subtitle}`;

export function shareCardForPath(path: string): ShareCard | undefined {
  const [section, slug] = path.split("/").filter(Boolean);
  return getShareCard(section === "simulations" && slug ? `simulation-${slug}` : section);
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
