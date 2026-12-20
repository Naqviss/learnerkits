import { copyFileSync, rmSync } from "node:fs";

// Capacitor opens out/index.html: make it the app's Home screen.
const out = new URL("../out/", import.meta.url);
// Next also copies locally ignored campaign files from public/.
rmSync(new URL("images/social/", out), { recursive: true, force: true });
const android = process.env.NEXT_PUBLIC_APP_TARGET === "android";
copyFileSync(new URL(android ? "en/index.html" : "en.html", out), new URL("index.html", out));
