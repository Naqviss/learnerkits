import { brandImageData } from "@/lib/seo/brand-image";
import { getShareCard, shareCards, shareCardSvg } from "@/lib/seo/share-card";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return shareCards().map(({ key }) => ({ file: `${key}.jpg` }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const card = file.endsWith(".jpg") && getShareCard(file.slice(0, -4));
  if (!card) return new Response("Not found", { status: 404 });

  const { default: sharp } = await import("sharp");
  const svg = shareCardSvg(card, await brandImageData());
  const image = await sharp(Buffer.from(svg)).flatten({ background: "#ffffff" }).jpeg({ quality: 86 }).toBuffer();
  return new Response(new Uint8Array(image), { headers: { "content-type": "image/jpeg" } });
}
