"use client";

import { useEffect, useRef, useState } from "react";
import { startHeroScene } from "./pitScene";

const FILES = ["art", "mask", "crack", "float", "plate"].map(
  (name) => `/hero/${name}.avif`,
);

/**
 * The hero's painting, moving. It fades in over the still picture once it's
 * ready; that picture simply stays when motion is reduced, WebGL is missing
 * or the device is too slow. Paused while off screen.
 */
export function HeroScene() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    // Tailwind's `lg`: below it the picture is anchored to the creature.
    const narrow = matchMedia("(max-width: 1023px)");
    const anchor = () => (narrow.matches ? 0 : 0.5);
    let scene: ReturnType<typeof startHeroScene> = null;
    try {
      scene = startHeroScene(canvas, FILES, {
        small: narrow.matches,
        anchor: anchor(),
        onReady: () => setReady(true),
        onFail: () => setReady(false),
      });
    } catch {
      // A graphics driver that can't run it: the still picture stays.
    }
    const onChange = () => scene?.setAnchor(anchor());
    narrow.addEventListener("change", onChange);
    return () => {
      narrow.removeEventListener("change", onChange);
      scene?.stop();
    };
  }, []);

  return (
    <canvas
      ref={ref}
      className={`absolute inset-0 size-full transition-opacity duration-1000 ${ready ? "opacity-100" : "opacity-0"}`}
    />
  );
}
