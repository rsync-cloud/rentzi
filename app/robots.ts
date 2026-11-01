import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://ferndrive.co.nz";

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/admin/",
          "/api/",
          "/booking/",
          "/account/",
          "/login",
          "/signup",
          "/forgot-password",
          "/reset-password",
          "/review/",
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
};
