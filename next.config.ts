import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  serverExternalPackages: ["ffmpeg-static"],
  outputFileTracingIncludes: {
    "/api/convert": ["./node_modules/ffmpeg-static/**/*"],
    "/api/telegram/webhook": ["./node_modules/ffmpeg-static/**/*"],
  },
};

export default nextConfig;
