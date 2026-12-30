import type { Metadata } from "next";
import { PrivacyPolicy } from "@/components/PrivacyPolicy";

export const metadata: Metadata = {
  title: "Privacy Policy",
  alternates: { canonical: "/privacy" },
  description: "What information Riftlog handles, why, and which services are involved.",
};

export default function PrivacyPage() {
  return <PrivacyPolicy />;
}
