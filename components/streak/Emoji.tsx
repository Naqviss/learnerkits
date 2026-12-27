// The streak flame: Microsoft Fluent Emoji (3D), MIT licence: see public/emoji/LICENSE.txt and the licences page.
// Bundled as images so they look the same on every phone and work offline.
export type EmojiName = "flame" | "coldflame";

export function Emoji({ name, size = 24, className }: { name: EmojiName; size?: number; className?: string }) {
  // A streak that is not lit is the same flame, drained of colour.
  const cold = name === "coldflame";
  return <img src={`/emoji/${cold ? "flame" : name}.webp`} alt="" width={size} height={size} draggable={false} className={className}
    style={cold ? { filter: "grayscale(1)", opacity: 0.55 } : undefined} />;
}
