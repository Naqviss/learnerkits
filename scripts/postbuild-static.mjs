import { copyFileSync, rmSync } from "node:fs";

// Serve the kit at the site root on static hosts as well as its canonical URL.
const out = new URL("../out/", import.meta.url);
// Next also copies locally ignored campaign files from public/.
rmSync(new URL("images/social/", out), { recursive: true, force: true });
const home = process.env.NEXT_PUBLIC_APP_TARGET === "android" ? "en/index.html" : "en/molecule-kit.html";
copyFileSync(new URL(home, out), new URL("index.html", out));
