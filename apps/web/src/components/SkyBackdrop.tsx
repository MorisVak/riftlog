import Image from "next/image";
import sky from "../../assets/sky.webp";

/**
 * The whole site sits under the hero painting's sky (`assets/sky.webp`,
 * generated from the painting by `pnpm icons`): fixed behind every page,
 * dimmed into the page colour so text keeps its contrast. It stays put
 * while the page scrolls, so every section shares one sky and the hero's
 * painting melts into it.
 */
export function SkyBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
      <Image
        src={sky}
        alt=""
        fill
        sizes="100vw"
        className="object-cover opacity-20"
      />
      {/* Darker toward the bottom of the screen, like the painting's sky
          over its wall. */}
      <div className="absolute inset-0 bg-linear-to-b from-transparent to-background/60" />
    </div>
  );
}
