---
version: 1
slug: "src-app-page-tsx"
primary_target: "src/app/page.tsx"
related_targets: ["src/app/map/page.tsx","src/app/projects/[id]/page.tsx","src/app/search/page.tsx","src/app/contractors/page.tsx"]
---

# Surface brief: MapaTunAI site-wide redesign

**Scope:** every route.
- `/` is Persuade mode.
- `/map`, `/projects/[id]`, `/search` and `/contractors` are Operate mode.

**Audience:** residents on phones at or near a site, journalists on desktop, watchdog groups.

**Job:** find a project near me, see whether the record matches reality, report it.

**Proof:**
- the live totals;
- one real flagged project (record, satellite and citizen side by side).

**Constraints:**
- never look like an official government site;
- not playful, not dark or "hacker", not a generic startup template;
- light theme;
- low bandwidth;
- EN/FIL.

**Pinned by the user:**
- keep the broken-bridge rebuild interaction and the 3D Philippines;
- the logo, the name, the tagline "Mapping what's real" and the UA HOW 2 credit.

## Direction contract

**THESIS:** Use the category standard for public data, played straight at Google Maps / Stripe / GOV.UK finish: white pages, one sans, one blue accent and a map that does real work. It refuses decoration standing in for credibility: no eyebrow labels, glass, glows, gradient cards or count-up theatre. Credibility comes from real numbers with their sources.

**OWN-WORLD:**
- **Surfaces:** white, with a cool grey-50 ground for app chrome and hairline grey-200 borders. Elevation is a single soft shadow, used only on floating map panels and sheets.
- **Ink:** near-black slate.
- **Accent:** one blue (#1556b5), used only for primary actions, links, selection and focus.
- **Status colours:** green, amber and red, used only for data and status, always with a text label.
- **Type:** Public Sans only, with a 1.2 scale ratio and tabular numerals.
- **Shapes:** 8 px radius on controls, 12 px on cards; pills only for chips.
- **Icons:** lucide at 1.75 stroke.

**STORY:** A visitor sees what MapaTunAI does in one line, types their town or a contract ID (or taps Near me), and lands on a project. On the project page they see the record, the satellite photos and the citizen reports side by side, and can file a report from their phone in under a minute.

**FIRST VIEWPORT (`/`):**
- **Desktop:** a two-column hero. On the left: H1 "Mapping what's real", one sentence of subcopy and a working search (place, project or contract ID) with "Near me". On the right: the Philippines map (3D on desktop, the flat SVG on phones). Below: a row of three live totals, each naming its source and sync date.
- **Phones:** headline, then search full width, then totals, then the map.
- **Below the fold:** one real flagged project as a three-source comparison, then regions as a dense list, then the closing section, where the bridge rebuild lives.

**FORM:** the category standard (canon), chosen by the user on the decision page. `seed: 99344c8a707a5d78`; the canon card won over the assigned topo-sheet direction.

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"

## Open decisions
- Light basemap for `/map` as the default (Google Maps reference), with satellite as a toggle.
