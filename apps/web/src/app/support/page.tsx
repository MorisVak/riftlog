import type { Metadata } from "next";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { SupportWays } from "@/components/SupportWays";

export const metadata: Metadata = {
  title: "Support Riftlog",
  alternates: { canonical: "/support" },
  description: "How to support Riftlog, a fan-made companion app for Riftbound.",
};

export default function SupportPage() {
  return (
    <>
      <SiteHeader />
      <SupportWays />
      <SiteFooter />
    </>
  );
}
