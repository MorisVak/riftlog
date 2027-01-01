import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/** Everything may be read; unlisted pages say so themselves (`index: false`). */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
