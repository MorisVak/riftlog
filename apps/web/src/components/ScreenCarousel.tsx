"use client";

import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PhoneFrame } from "./PhoneFrame";
import type { ScreenshotName } from "./screenshots.generated";

export type Screen = { shot: ScreenshotName; caption: string };

const arrowClass =
  "flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface text-ink-primary transition-colors hover:border-accent";

/**
 * App screens in a row to swipe through, centered on the page: whole phones
 * only on wider screens (four, three on a tablet), and on a phone the next one
 * peeks in. Plain sideways scrolling with snapping; the arrows turn a full page.
 */
export function ScreenCarousel({ title, screens }: { title: string; screens: Screen[] }) {
  const row = useRef<HTMLUListElement>(null);

  const turn = (direction: 1 | -1) => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    row.current?.scrollBy({
      left: direction * row.current.clientWidth,
      behavior: still ? "auto" : "smooth",
    });
  };

  return (
    <section aria-label={title} className="mx-auto w-full max-w-6xl pb-14 pt-14 sm:px-8 lg:pb-20">
      <h2 className="px-5 font-display text-xl font-semibold text-ink-primary sm:px-0 sm:text-center sm:text-2xl">
        {title}
      </h2>
      <ul
        ref={row}
        tabIndex={0}
        aria-label="App screens"
        className="mt-6 flex snap-x snap-mandatory scroll-px-5 gap-5 overflow-x-auto px-5 [scrollbar-width:none] sm:scroll-px-0 sm:px-0 [&::-webkit-scrollbar]:hidden"
      >
        {screens.map(({ shot, caption }) => (
          <li
            key={shot}
            className="w-60 shrink-0 snap-start sm:w-[calc((100%-2.5rem)/3)] lg:w-[calc((100%-3.75rem)/4)]"
          >
            <PhoneFrame shot={shot} alt={`Riftlog: ${caption}`} />
            <p className="mt-3 text-center font-display text-sm font-medium text-ink-secondary">
              {caption}
            </p>
          </li>
        ))}
      </ul>
      <div className="mt-6 hidden justify-center gap-3 sm:flex">
        <button type="button" aria-label="Previous screens" onClick={() => turn(-1)} className={arrowClass}>
          <ChevronLeft size={20} />
        </button>
        <button type="button" aria-label="Next screens" onClick={() => turn(1)} className={arrowClass}>
          <ChevronRight size={20} />
        </button>
      </div>
    </section>
  );
}
