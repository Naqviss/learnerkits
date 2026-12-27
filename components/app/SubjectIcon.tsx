import type { SubjectSlug } from "@/lib/subjects/catalog";

/** Microsoft Fluent Emoji (3D), MIT licence: see public/emoji/LICENSE.txt. */
export function SubjectIcon({ subject, size = 32 }: { subject: SubjectSlug; size?: number }) {
  return <img src={`/emoji/subjects/${subject}.webp`} alt="" width={size} height={size} draggable={false} />;
}
