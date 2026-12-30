import type { Metadata } from "next";
import { RiotStatements } from "@/components/RiotStatements";
import { SupportWays } from "@/components/SupportWays";

export const metadata: Metadata = {
  title: "Support Riftlog",
  alternates: { canonical: "/support" },
  robots: { index: false },
};

/** What the Android app opens: no menu and no payment link (see SupportWays). */
export default function SupportFromAndroidPage() {
  return (
    <>
      <SupportWays inAndroidApp />
      <footer className="mx-auto w-full max-w-3xl space-y-3 px-5 pb-14 sm:px-8">
        <RiotStatements />
      </footer>
    </>
  );
}
