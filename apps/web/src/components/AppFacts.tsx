import { APP_STORE_URL } from "@/lib/store";
import { SITE_URL } from "@/lib/site";

const FACTS = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebSite", name: "Riftlog", url: `${SITE_URL}/` },
    {
      "@type": "MobileApplication",
      name: "Riftlog",
      url: `${SITE_URL}/`,
      installUrl: APP_STORE_URL,
      image: `${SITE_URL}/icon.png`,
      description:
        "A free, fan-made Riftbound companion app: score tracker, match history and decks.",
      operatingSystem: "iOS",
      applicationCategory: "UtilitiesApplication",
      offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
    },
  ],
};

/** What the page is about, for search engines (not shown). Only facts, no ratings. */
export function AppFacts() {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(FACTS).replace(/</g, "\\u003c"),
      }}
    />
  );
}
