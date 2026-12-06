import { readFile } from "node:fs/promises";
import path from "node:path";

export async function brandImageData(dark = false) {
  const name = dark ? "learnerkits-logo-dark.svg" : "learnerkits-logo.svg";
  const image = await readFile(path.join(process.cwd(), "public", name));
  return `data:image/svg+xml;base64,${image.toString("base64")}`;
}
