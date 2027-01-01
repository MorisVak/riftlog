import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/** Every page search engines may list. Pages with `index: false` stay out. */
const PAGES = [
  "/",
  "/support",
  "/contact",
  "/privacy",
  "/terms",
  "/legal-notice",
  "/delete-account",
];

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map((page) => ({ url: new URL(page, SITE_URL).href }));
}
