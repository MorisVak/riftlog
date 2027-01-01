import Image from "next/image";
import heroPainting from "../../assets/brand/hero-wide.jpg";
import { HeroPhone } from "./HeroPhone";
import { HeroScene } from "./HeroScene";
import { Platforms } from "./Platforms";

export function Hero() {
  return (
    <section id="top" className="relative -mt-16 overflow-hidden pt-16">
      {/* The owner's painting, in a slightly wider copy
          (`scripts/hero-wide.mjs`), so it fills the hero from edge to edge:
          no blurred sides, no zooming in. Dimmed so the copy reads, more on
          phones, where the copy sits right on it. It fades out at the
          bottom into the site's sky (`SkyBackdrop`), so no line shows. */}
      <div
        aria-hidden
        className="hero-art pointer-events-none absolute inset-x-0 top-0 h-[31rem] opacity-90 lg:h-full"
      >
        <Image
          src={heroPainting}
          alt=""
          fill
          preload
          placeholder="blur"
          sizes="(min-width: 1024px) 100vw, 1000px"
          className="object-cover object-left-top opacity-75 lg:object-center"
        />
        <HeroScene />
      </div>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_bottom,transparent_11rem,color-mix(in_srgb,var(--color-background)_45%,transparent)_17rem,color-mix(in_srgb,var(--color-background)_85%,transparent)_24rem,color-mix(in_srgb,var(--color-background)_80%,transparent)_31rem,transparent_58rem)] lg:opacity-85 lg:bg-[radial-gradient(ellipse_42%_55%_at_30%_50%,var(--color-background)_30%,transparent_80%)]"
      />

      <div className="relative z-[1] mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-12 px-5 pb-16 pt-[clamp(10.5rem,27svh,14.5rem)] sm:px-8 lg:grid-cols-2 lg:gap-8 lg:pb-24 lg:pt-24">
        {/* A soft dark halo around the letters (not a box), so the copy
            reads over the painting without hiding it. */}
        <div className="hero-copy flex flex-col items-start">
          <span className="animate-rise inline-flex items-center rounded-full border border-border bg-surface px-4 py-1.5 font-display text-xs font-medium uppercase tracking-widest text-accent-soft">
            A free, fan-made companion for Riftbound
          </span>

          <h1
            style={{ animationDelay: "80ms" }}
            className="animate-rise mt-6 font-display text-[clamp(2.1rem,10.3vw,2.5rem)] font-bold leading-[1.05] tracking-tight text-ink-primary sm:text-6xl lg:text-5xl xl:text-6xl"
          >
            Keep score.
            <br />
            Log every match.
            <br />
            <span className="text-accent-soft">Track your decks.</span>
          </h1>

          <p
            style={{ animationDelay: "160ms" }}
            className="animate-rise mt-6 max-w-xl font-display text-lg leading-relaxed text-ink-primary/85"
          >
            Score your in-person Riftbound games on one phone, then look back at
            every match and every deck you played.
          </p>

          <div
            style={{ animationDelay: "240ms" }}
            className="animate-rise mt-9"
          >
            <Platforms />
          </div>
        </div>

        <div
          style={{ animationDelay: "200ms" }}
          className="animate-rise flex justify-center lg:justify-end"
        >
          <HeroPhone />
        </div>
      </div>
    </section>
  );
}
