import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const disallowPrivate = ["/api/", "/admin/"];

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: disallowPrivate,
      },
      {
        userAgent: [
          "GPTBot",
          "OAI-SearchBot",
          "ChatGPT-User",
          "ClaudeBot",
          "anthropic-ai",
          "PerplexityBot",
          "Google-Extended",
          "Applebot-Extended",
        ],
        allow: ["/", "/llms.txt"],
        disallow: disallowPrivate,
      },
    ],
    sitemap: "https://www.visionatrix.site/sitemap.xml",
    host: "https://www.visionatrix.site",
  };
}
