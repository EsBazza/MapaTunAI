# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Three primary audiences, all confirmed by the owner (2026-12-14):

- **Residents near a project.** Ordinary Filipinos checking a road, bridge, dike or school building in their own barangay or town. They are mostly on a phone, often on prepaid mobile data and sometimes standing at the site. Their jobs are to find the project, see whether the record matches what they see, and file a report with a photo.
- **Journalists and researchers.** People investigating a contractor, a province or a pattern of projects. They work mostly on desktop. Their jobs are to search, compare, follow a contractor across projects, and cite the official source.
- **Civil society and LGU watchdogs.** NGOs, student groups and local officials who monitor public works in an area. They want an area-level view and evidence they can bring to a meeting or a formal request.

## Product Purpose

MapaTunAI puts the government's own record for each DPWH public-works contract next to two independent checks:
- what people near the site report, with photos, from people who verified an email address;
- what satellite imagery shows before and after.

Where the three disagree, a project shows warning signs. Examples: paid with little work done, past the deadline, or no visible change from above.

Success means a resident can go from "is this project real?" to an answer, or a report, in a minute on a phone. It also means a journalist can trust and cite what they find.

## Positioning

MapaTunAI is not a copy of the government portal. It places three independent sources side by side for about 246,000 contracts, with each project's location resolved and labelled by how sure we are.

## Operating Context

- **Data:** DPWH transparency records and contract documents, imported in batch.
- **Satellite:** Esri Wayback imagery.
- **Reports:** Email-code-verified citizen reports with photos (Vercel Blob). A report is published as soon as it is submitted, and there is no moderation queue by design. AI triage adds a severity label only.
- **AI:** AI summaries and a satellite reading, with an English/Filipino toggle.
- **Hosting:** Vercel (Singapore functions) and Neon Postgres. Pushing to `main` deploys production.

## Capabilities and Constraints

- **Pages:**
  - national map with clusters and drill-down from region to province to city;
  - project page (record, money versus work, timeline, satellite before/after, AI summary, citizen reports);
  - contractor registry;
  - search;
  - landing page.
- **Location:** every project has one resolved location with a quality label (exact GPS, approximate, or unconfirmed). About 33k projects have no confirmed pin and must never be shown as if they did.
- **Reports:** reporters must be within 15 km of the project. The public sees only a distance band, never the exact distance.
- **Language:** English and Filipino. Today only the report flow and the AI summary are bilingual.
- **Bandwidth:** low bandwidth is a real constraint. The map data is large and many users are on mobile data.
- **No admin panel:** no admin or moderation UI.

## Brand Commitments

These are fixed:
- The name **MapaTunAI** (the logo writes it MAPATUNAI).
- The logo image (`public/MAPATUNAI.png`, `public/MAPATUNAI-light.png`).
- The tagline **"Mapping what's real"**.
- The credit **"built by UA HOW 2"**.

The owner did not mark the current colour palette as fixed. New colours still have to sit comfortably next to the logo.

**Look:** chosen 2026-12-14 on the impeccable decision page: the category standard, played straight and finished well.
- **Craft bar:** Google Maps (map-first mobile UX), Linear/Stripe (product polish), GOV.UK/USAspending (plain, accessible public data) and Rappler/Inquirer data pages (credible local journalism).
- **Must not:** be mistaken for an official government site, or feel playful, dark or "hacker", or like a generic startup template.

**Voice:** careful and evidence-first. Say "warning sign", "possible ghost project" and "the record says". Always name the source, and never accuse a person or company outright. Write in plain language a non-expert can follow.

## Evidence on Hand

- Real project, contractor and money figures from the database.
- Real satellite imagery through the app's API.
- Real citizen reports, once filed.
- Hero bridge artwork in `public/hero/`.

There are no testimonials, press mentions, partner logos or user counts. Do not invent any.

## Product Principles

1. **Show the source.** Every number and every warning sign says where it came from.
2. **Signal, not verdict.** We point to mismatches; readers draw conclusions.
3. **Honest about uncertainty.** An approximate or unconfirmed location, old imagery and AI readings are labelled as such.
4. **Phone at the site first.** Reporting and checking a project must work one-handed on a cheap Android phone over mobile data.
5. **Local relevance.** People care about their own barangay and town. Make it easy to get there.

## Accessibility & Inclusion

- Aim for WCAG 2.2 AA.
- Colour is never the only signal: risk and warning levels always carry a text label.
- Respect reduced motion.
- Text must stay readable in bright outdoor light on a phone.
- Filipino copy runs longer than English, so layouts must allow for it.
