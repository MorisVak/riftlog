import type { Metadata } from "next";
import { PrivacyPolicy } from "@/components/PrivacyPolicy";

export const metadata: Metadata = {
  title: "Privacy Policy",
  alternates: { canonical: "/privacy" },
  robots: { index: false },
};

/** What the Android app opens: no menu, so no way to the coffee link. */
export default function PrivacyFromAndroidPage() {
  return <PrivacyPolicy inAndroidApp />;
}
