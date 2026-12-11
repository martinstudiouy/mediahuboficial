import type { MetadataRoute } from "next";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://mediahub-iglesias.netlify.app";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/app", "/present", "/stage", "/remote", "/auth", "/invite", "/api"] },
    sitemap: `${SITE}/sitemap.xml`,
  };
}
