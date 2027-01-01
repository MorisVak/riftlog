import type { Metadata } from "next";
import { AppFacts } from "@/components/AppFacts";
import { SiteHeader } from "@/components/SiteHeader";
import { Hero } from "@/components/Hero";
import { FaceOff } from "@/components/FaceOff";
import { AfterSection, BeforeSection, TableSection } from "@/components/Sections";
import { HowYouPlay } from "@/components/HowYouPlay";
import { ComingLater } from "@/components/ComingLater";
import { DownloadCta } from "@/components/DownloadCta";
import { SupportBand } from "@/components/SupportBand";
import { SiteFooter } from "@/components/SiteFooter";
import { APP_STORE_ID } from "@/lib/store";

/** Safari on iPhone shows Apple's app banner above the page. */
export const metadata: Metadata = {
  itunes: { appId: APP_STORE_ID },
  alternates: { canonical: "/" },
};

export default function Home() {
  return (
    <>
      <AppFacts />
      <SiteHeader />
      <main className="flex flex-1 flex-col">
        <Hero />
        <FaceOff />
        <BeforeSection />
        <TableSection />
        <AfterSection />
        <HowYouPlay />
        <ComingLater />
        <SupportBand />
        <DownloadCta />
      </main>
      <SiteFooter />
    </>
  );
}
