# MapaTunAI design system

Read with `PRODUCT.md` (who it is for and how it should sound). Tokens live in
`src/app/globals.css`; shared components in `src/components/ui/`.

## Direction

A civic data site, played straight. The reference points are GOV.UK and
USAspending for plainness, Google Maps for the map, and Rappler / Inquirer data
pages for presenting numbers to the public. The site should read as a record
people can check, not as a product pitch.

- The logo's colours lead (chosen by the owner, 2026-12-15, because the
  all-white look read as bland): the home page opens on a **navy band**
  (`navy`, the logo's blue) with white text and an **amber** search button;
  page headers on the other pages are a pale navy band (`navy-50`) with navy titles.
- Below the bands: white surfaces on a cool grey canvas. Serif titles (Source Serif 4), sans for everything else (Public Sans).
- **One** accent blue (`accent`, #1556b5) for actions, links, selection and focus on
  white. On navy bands, amber takes that role (`Button variant="amber"`).
- **Each evidence source has its own colour**, used wherever the source is named:
  government record = navy (`record`), people nearby = amber (`people`),
  satellite photos = teal (`satellite`). See `src/components/landing/source-tone.ts`.
- Other colour carries data or status, never decoration.
- The brand elements are fixed: the MAPATUNAI logo image, "Mapping what's real",
  the name, and the "UA HOW 2" credit. The bridge and the 3D Philippines on the
  landing page are the only authored showpieces.

## Colour

| Token | Use |
| --- | --- |
| `accent`, `accent-hover`, `accent-50…200` | Buttons, links, selected tab/segment, focus ring, map selection |
| `navy` scale | Data marks (work done bars, timeline), dark photo bands. Same hue family as the accent |
| `amber`, `amber-hover`, `amber-ink` | The main button on navy bands; "money paid" in data. Not a button on white |
| `record*`, `people*`, `satellite*` | Evidence sources: rule/mark colour, `-ink` for text on white (AA), `-50` for tinted panels |
| `on-navy`, `on-navy-muted`, `on-navy-subtle`, `on-navy-line` | Text and dividers on navy bands (all AA). Put `on-navy` on the band so focus rings turn amber |
| `signal`, `signal-50/100` | Warning signs on a record, errors |
| `ok`, `ok-50` | Confirmed / positive states |
| `risk-*` | Warning-sign dots (project page "Warning signs in the record", map pins). Always shown with a text label. The project page lists the signs instead of a 0–100 score (owner, 2026-12-16): a score read like a verdict |
| `canvas`, `surface`, `sunken`, `line`, `line-strong` | Page, cards, wells, borders |
| `ink`, `ink-muted`, `ink-subtle` | Text, by importance. `ink-subtle` still passes AA on white |

## Type

- Two families. **Source Serif 4** (`--font-display`, optical sizes) for page and
  section titles: every `h1` and `h2` gets it from the base layer unless it is
  label-sized (`text-xs`/`text-sm`/`text-base`). **Public Sans** for body text,
  labels, buttons, figures and small headings. Titles are semibold (600) with
  slight negative tracking and `text-wrap: balance`; paragraphs use `text-wrap: pretty`.
- DPWH writes titles and company names in capitals. Show them through
  `readableCase()` (`src/lib/format.ts`), which keeps codes, Roman numerals and acronyms.
- Body text is 16px. **Form controls are 16px or larger on every screen** so
  iOS does not zoom in (checked by the e2e suite).
- Long paragraphs cap at `max-w-[65ch]`.
- Monospace (system face) only for contract IDs and coordinates. No monospace labels.
- Numbers use `tabular-nums`.

## Layout and surfaces

- Cards: `rounded-xl`, `border-line`, `bg-surface`. A surface gets a border *or*
  a shadow, not both, and cards are not nested.
- `shadow-float` is for things over the map or page (panels, popups);
  `shadow-sheet` for bottom sheets.
- Header height is `--header-h` (56px phones, 64px from `md`); anything sticky
  under it uses `top-[var(--header-total)]`, which includes the iOS safe area.
- Full-height screens use `dvh`, never `vh`.

## Components (`src/components/ui`)

- `Button` / `ButtonLink` / `buttonClass`: primary (accent), secondary, ghost,
  danger, inverse, amber and outline-inverse (the last two for navy bands). Sizes sm (40px), md (44px), lg (48px).
- `FilterChip`, `Badge`: filters and record flags.
- `SegmentedControl`: 2–4 mutually exclusive options (tabs on search, basemap, filters).
- `Field`, `selectClass`, `inputClass`: labelled controls. Selects use the
  `select-chevron` utility so iOS does not draw its grey native style.
- `Sheet`: bottom sheet on phones, dialog or side panel on desktop; focus trap,
  Escape, background `inert`.
- `SnapSheet`: the map's results list on phones (peek / half / full).
- `StatList`: numbers as a `<dl>`, one row, no icon circles, no count-up. `onNavy` for navy bands.
- `EmptyState`, `ErrorState`.
- `useGuide` / `GuideButton` (`src/components/guide/guide.tsx`): the step-by-step
  page guides on the home page and the map. First-time visitors get a small
  invitation (never an automatic takeover); "How to use" replays it. Each step
  rings one control marked `data-guide="…"`; steps whose control is not on screen
  are left out. Words live in `src/i18n/dictionaries/tour.ts`; say what to tap
  and what happens, in plain words.

## Touch and mobile

- Tap targets are at least 44px (40px for the small button size). Inline text
  links inside sentences are exempt. Checked by the e2e suite on touch devices.
- Hover styles are for pointer devices; pressed states use the `press` utility.
- Map on phones: a one-row control bar, area pickers in a sheet, results in a
  snap sheet, and a bottom card when a pin is tapped (no Mapbox popups on touch).
- Report flow: full screen on phones, action bar above the safe area,
  `inputmode`/`autocomplete` set so the phone keyboard and one-time-code autofill work.

## Motion

- State changes only, 150–250ms, `ease-out-quart` / `ease-out-expo`.
- `rise` is used once per page at most. No blur-in, sheen, tilt, ping or
  scroll-triggered fades on every section.
- Everything respects `prefers-reduced-motion`.

## Things not to bring back

Eyebrow labels above headings, monospace as a costume, glass/backdrop-blur
pills, glow blobs and dot grids, icon-in-circle stat tiles, count-up numbers,
gradient spotlight cards, the brand name in three colours inside a heading, and
fake "live" coordinates. `npx impeccable detect` flags most of these.

## Performance budget for phones

- Heavy libraries load where they are used: mapbox-gl only on the map (and the
  year-by-year satellite view), three.js only when the 3D map is opened (phones) or scrolled to (desktop).
- Map data: project names come in slices of 2,000 (`public/geo/names/`), loaded
  only for the pins on screen. Border files are rounded to 5 decimals
  (`scripts/round-boundaries.ts`; rerun after re-downloading borders).
- Images below the fold are lazy; the bridge pieces are WebP.
- **Map: first pins within 7 s** on a Pixel 7 with Lighthouse's mobile throttling
  (4× CPU, 1.6 Mbps, 150 ms). Measured 6.6 s; every pin in 16.5 s (Dec 2026).
  Check with `node e2e/perf/map-ttp.mjs` against `next start` on port 3100.
  What keeps it there:
  - `public/geo/overview.json` (~35 KB) holds the clusters for zoom 0–8 and is
    drawn first; the worker builds the same clusters (same ids) from every pin
    in the background. Both come from `npm run generate:map`; a unit test fails
    if they disagree.
  - Every pin is in `points.bin.gz` (1.9 MB): binary columns, gzipped at build
    time because hosts send binary files uncompressed.
  - The page preloads the overview and the default Mapbox style, and connects to
    Mapbox early. The map draws on `style.load`, not `load`, which also waits for
    every tile and label font.
  - The area lists wait for the map, and `region_centroids.json` (1.8 MB) for
    every pin, so neither competes with the first pins for bandwidth.

## Testing

- `npm run test:e2e`: every page on iPhone SE, iPhone 14, Pixel 7, iPad Mini and
  desktop: no sideways scroll, no console errors, no serious axe issues, tap
  sizes, input sizes, plus the main flows. All writes, emails and AI calls are
  blocked or mocked. Run them against the Neon dev branch, never production.
- `npm run test:e2e:shots`: full-page screenshots to `.impeccable/after/`.
- The mocked report-flow test runs against `next dev`; under `next start`
  outside Vercel, BotID rejects the request before the mock (set `E2E_PROD=1`
  to skip it there).

## Project page

One scroll, no tabs, in the order people ask: title and actions (Report, Show on
map, Share) → **At a glance** (money and work, warning signs, timeline) → **Ask
about this project** (AI summary, tap-to-ask questions answered from the record,
free-text questions answered by AI from the record only) → **From above**
(Before & after, or Every year from server-rendered photos, one per year with a
new picture) → **Reports from people nearby** (`#community`) → **Details and
documents**, folded away.
