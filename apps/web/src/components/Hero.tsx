import Image from "next/image";
import heroBackground from "../../assets/brand/hero-background.jpg";
import { HeroPhone } from "./HeroPhone";
import { WaitlistForm } from "./WaitlistForm";
import { Platforms } from "./Platforms";

export function Hero() {
  return (
    <section id="top" className="relative overflow-hidden">
      {/* The owner's painting, a little larger than the hero (125% of its
          height, so on most screens it spans the width and only a sliver
          of blur shows at the sides) and dimmed so the copy reads (more on phones, where the copy
          sits right on it). Behind it the same painting, blurred across the
          whole hero and dimmed as much, so its colours carry on past its
          edges; the sharp copy fades into that on an eased curve
          (`.hero-art-fade`), so no edge shows. At the bottom both fade into
          the site's sky (`SkyBackdrop`), and one shade sits behind the
          copy. */}
      {/* Both art layers fade out together at the hero's bottom
          (`.hero-art-settle`): the zoomed painting runs past the hero, and
          cut off there it was a hard line. */}
      <div aria-hidden className="hero-art-settle pointer-events-none absolute inset-0">
        <Image
          src={heroBackground}
          alt=""
          fill
          sizes="320px"
          quality={50}
          className="scale-125 object-cover opacity-30 blur-3xl lg:opacity-40"
        />
        <div className="hero-art-fade absolute left-0 top-0 aspect-[1920/1358] h-136 lg:left-1/2 lg:top-1/2 lg:h-[125%] lg:-translate-x-1/2 lg:-translate-y-1/2">
          {/* Inset a few pixels inside the faded box: the box sits on a
              half pixel, and Chrome lets an image's own edge bleed past
              the mask there as a 1px line. Narrower screens: the box starts
              at the hero's top left corner, so only its right edge (on
              tablets, inside the screen) needs it. */}
          <div className="absolute inset-y-0 left-0 right-1 lg:inset-1">
            <Image
              src={heroBackground}
              alt=""
              fill
              preload
              placeholder="blur"
              sizes="(min-width: 1024px) 1500px, 900px"
              className="object-cover opacity-35 lg:opacity-75"
            />
          </div>
        </div>
      </div>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_60%_at_50%_35%,var(--color-background)_25%,transparent_80%)] opacity-85 lg:bg-[radial-gradient(ellipse_42%_55%_at_30%_50%,var(--color-background)_30%,transparent_80%)]"
      />

      <div className="relative mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-12 px-5 py-16 sm:px-8 lg:grid-cols-2 lg:gap-8 lg:py-24">
        {/* A soft dark halo around the letters (not a box), so the copy
            reads over the painting without hiding it. */}
        <div className="hero-copy flex flex-col items-start">
          <span className="animate-rise inline-flex items-center rounded-full border border-border bg-surface px-4 py-1.5 font-display text-xs font-medium uppercase tracking-widest text-accent-soft">
            A free, fan-made companion for Riftbound
          </span>

          <h1
            style={{ animationDelay: "80ms" }}
            className="animate-rise mt-6 font-display text-[2.5rem] font-bold leading-[1.05] tracking-tight text-ink-primary sm:text-6xl"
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
            id="waitlist-hero"
            style={{ animationDelay: "240ms" }}
            className="animate-rise mt-9 w-full"
          >
            <WaitlistForm />
          </div>

          <div
            style={{ animationDelay: "320ms" }}
            className="animate-rise mt-7"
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
