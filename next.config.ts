import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingRoot: __dirname,
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [{ protocol: "https", hostname: "*.supabase.co" }],
  },
  allowedDevOrigins: ["*.ngrok-free.app"],
};

export default nextConfig;

// import type { NextConfig } from "next";

// const nextConfig: NextConfig = {
//   outputFileTracingRoot: __dirname,
//   images: {
//     formats: ["image/avif", "image/webp"],
//     remotePatterns: [
//       { protocol: "https", hostname: "*.supabase.co" },
//     ],
//   },
// };

// export default nextConfig;
