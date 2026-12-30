/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,jsx,ts,tsx}', './components/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      // Design typefaces (loaded in app/_layout.tsx via @expo-google-fonts).
      // `font-display` → Space Grotesk for UI/headings; `font-mono` → IBM Plex
      // Mono for numerals (scores). Use the SemiBold faces by default and the
      // Medium/Bold faces via the explicit family classes below.
      fontFamily: {
        display: ['SpaceGrotesk_600SemiBold'],
        'display-bold': ['SpaceGrotesk_700Bold'],
        'display-medium': ['SpaceGrotesk_500Medium'],
        mono: ['IBMPlexMono_600SemiBold'],
        'mono-medium': ['IBMPlexMono_500Medium'],
      },
      colors: {
        // Base & surface (darkest → lightest)
        background: '#0D1B2A',
        surface: '#18223A',
        elevated: '#222D47',
        // Brightened from the original #2E3C56: at that value a hairline on
        // `surface` was nearly invisible, so cards and dividers had no edge.
        // Same hue, ~35% lighter — still a step below `ink-tertiary`, which is
        // text and stays the brighter of the two.
        border: '#3E506E',

        // Accent — periwinkle (single brand accent)
        // Translucent accent fills: use opacity, e.g. bg-accent/15
        accent: {
          DEFAULT: '#8B93D9',
          strong: '#6D74C4',
          soft: '#A6ADE6',
          deep: '#14182B',
        },

        // Text ramp (named `ink` to avoid `text-text-*` class collisions)
        ink: {
          primary: '#E4E5F2',
          secondary: '#868FB0',
          tertiary: '#5E6788',
        },

        // Result states. Per result: base / text / tint / deep
        //   base  → colored left bar, badge fill, solid indicator
        //   text  → result text on a dark background
        //   tint  → muted row/cell highlight on surface
        //   deep  → faint full-bleed background wash
        // Result color is NEVER the only signal — always pair with a
        // W/L/D letter badge and a colored left bar.
        win: {
          DEFAULT: '#22C55E',
          text: '#4ADE80',
          tint: '#385041',
          deep: '#052E13',
        },
        loss: {
          DEFAULT: '#EF4444',
          text: '#FB8181',
          tint: '#573D3D',
          deep: '#2A0606',
        },
        draw: {
          DEFAULT: '#C6A864',
          text: '#D8C290',
          tint: '#524D42',
          deep: '#2B2102',
        },

        // Scoring actions on the play board — HOW a point was taken (conquer a
        // battlefield / hold it / a special). Deliberately their own family:
        // these describe an action, while win/loss/draw describe a result, and
        // the two must stay separable. `tint` is the dark button fill.
        conquer: {
          DEFAULT: '#34D399',
          tint: '#15352A',
        },
        hold: {
          DEFAULT: '#E0B94A',
          tint: '#3A3018',
        },
        special: {
          DEFAULT: '#E879C7',
          tint: '#3A1B31',
        },

        // The chosen champion in a decklist: a gold frame on its art plus a
        // "Chosen" chip. Its own token — gold elsewhere means a draw or a hold.
        chosen: {
          DEFAULT: '#E3B341',
          tint: '#3A3017',
        },

        // The match clock with half the time left (yellow) and a third left
        // (orange). Its own pair: gold means a draw or a hold. Overtime is
        // the loss red.
        'clock-half': '#F5DC5B',
        'clock-third': '#F58A3C',

        // A banned card and an illegal deck (Riot's ban list): the "Banned"
        // pill on a card, the "Illegal" badge on a deck. Its own family — red
        // elsewhere means a loss (result) or a cut card (deck changes). Always
        // with an icon and the word, never color alone.
        banned: {
          DEFAULT: '#F05252',
          text: '#FF8A8A',
          tint: '#3D1416',
        },

        // The foil sheen on rare-and-better card art (`components/deck/foil.tsx`
        // mirrors these as gradient stops). Decorative only: rarity is also
        // named in the card sheet's rarity chip.
        foil: {
          pink: '#FF0080',
          gold: '#FFC800',
          green: '#00FF80',
          cyan: '#00C8FF',
          violet: '#8000FF',
        },

        // Keyword badges in card text ("TANK", "GANKING"), colored as on the
        // printed cards: four groups. Never color alone — the badge always
        // spells the keyword. `lime` takes dark text, the others light.
        keyword: {
          teal: '#1EA289',
          pink: '#C9346C',
          lime: '#99B330',
          gray: '#6B6F70',
        },

        // Card types in a deck's stats (energy curve, might). Picked to stay
        // apart for color-blind players; every bar also has its number, and
        // the key names them.
        'type-unit': '#4C8DEB',
        'type-spell': '#C2619E',
        'type-gear': '#C08A2E',

        // Deck changes between versions — a card added / increased (`added`)
        // or cut / reduced (`cut`), shown in the decklist's "Show changes"
        // mode. Their own family: a deck edit isn't a result or a scoring
        // action. Never color alone — rows also carry +n / −n / New /
        // Removed, and cut cards are struck through. `tint` is the row wash.
        added: {
          DEFAULT: '#4ADE80',
          tint: '#1C3326',
        },
        cut: {
          DEFAULT: '#FB8181',
          tint: '#3A2222',
        },

        // Riftbound's six domains (card color identities), for deck views:
        // domain chips and the rune proportion bar. Their own family again —
        // a domain is an identity, not a result or a scoring action. Base is
        // the solid / text color on a dark ground; `tint` is the dark chip
        // fill. Domain color is never the only signal: chips carry the name.
        domain: {
          fury: { DEFAULT: '#E5484D', tint: '#3A1A1D' },
          calm: { DEFAULT: '#3FB27F', tint: '#15332A' },
          mind: { DEFAULT: '#4C8DEB', tint: '#172A45' },
          body: { DEFAULT: '#E8883A', tint: '#3A2716' },
          chaos: { DEFAULT: '#9D6CE6', tint: '#2A1D42' },
          order: { DEFAULT: '#E6C35C', tint: '#3A3219' },
        },
      },

      // Periwinkle accent glow under the major accent buttons (design CTAs).
      // The accent rgba lives here in the design-system source, mirroring the
      // `accent` color token. `card` is the larger glow for the home Start
      // card; `btn` is the lighter glow for pill CTAs (setup start, board END,
      // between-games continue, match-complete done).
      boxShadow: {
        'accent-card': '0px 8px 28px 2px rgba(139, 147, 217, 0.6)',
        'accent-btn': '0px 3px 10px 0px rgba(139, 147, 217, 0.28)',
      },
    },
  },
  plugins: [],
};
