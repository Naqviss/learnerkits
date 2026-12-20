import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The app is a static export that Capacitor packs into the APK; `npm run dev` serves it live.
  ...(process.env.NODE_ENV === "production" ? { output: "export" as const } : {
    async redirects() {
      return [{ source: "/", destination: "/en", permanent: false }];
    },
  }),
  trailingSlash: process.env.NEXT_PUBLIC_APP_TARGET === "android",
  reactStrictMode: true,
  poweredByHeader: false,
};

export default nextConfig;
