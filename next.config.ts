import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  ...(process.env.NODE_ENV === "production" ? { output: "export" as const } : {
    async redirects() {
      return [{ source: "/", destination: "/en/molecule-kit", permanent: false }];
    },
  }),
  trailingSlash: process.env.NEXT_PUBLIC_APP_TARGET === "android",
  reactStrictMode: true,
  poweredByHeader: false,
};

export default nextConfig;
