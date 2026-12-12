# CIA · AAI — Collaborative Intelligence Architecture

> An interactive summit web application for **Collaborative Intelligence Architecture (CIA)**, also known as **AAI**, hosted in **Phnom Penh**—exploring **artificial intelligence**, **machine learning engineering**, and **human-AI collaboration** alongside architectural photography of the host city and modern AI studios.

---

## Overview

**CIA · AAI** (`Collaborative Intelligence Architecture`) is a multi-route single-page web application built to showcase how thoughtful systems engineering and visual design come together. Rather than presenting static marketing copy, the platform combines live interactive simulations, schedule tooling, generative vector graphics, and curated photography inside a dual-theme interface anchored by deep navy (`#070D19`) and neon orange (`#FF5C1A`).

---

## Core Capabilities

- **Interactive Model Field Simulation**: Real-time HTML5 2D Canvas visualization with three switchable architectures (`Attention Graph`, `Latent Manifold`, and `CIA / AAI Loop`), pointer-responsive attention weighting, and `prefers-reduced-motion` compliance.
- **Personal Agenda & Schedule Builder**: Filter 18 sessions across 3 days and 4 tracks, inspect timetable overlaps with automatic clash detection, switch between **Timeline** and **Table** layouts, and export your personal schedule as a standard `.ics` calendar file.
- **Generative Speaker Emblems & Attention Explorer**: Procedural HiDPI vector neural topology portraits for all 10 speakers, including an interactive **Attention Heads** depth slider (`4–32` heads) on speaker detail views.
- **Vector Pass Studio**: Live badge configurator where attendees choose a track motif, adjust graph node density (`8–24` nodes), toggle bilateral symmetry, customize attendee details, and export a printable `320 × 480` `.svg` CIA · AAI pass.
- **Phnom Penh & AI Field Gallery**: Curated visual archive pairing classic urban Phnom Penh streetscapes and New Khmer modernist architecture around the conference district with AI engineering labs, complete with category filtering and an accessible lightbox inspector.
- **Interactive Venue & Capacity Explorer**: Clickable Chaktomuk Hall schematic floor plan (`Hall A`, `Studio B`, `Foyer`, `Rooftop`, `Quiet Room`, `Cloakroom`) plus an arrow-key-navigable 640-seat allocation grid.

---

## Tech Stack

| Layer | Technology | Role in Application |
| :--- | :--- | :--- |
| **Build Tool** | `Vite 8` | Fast ESM dev server, asset bundling, and raw/static resource sync |
| **Language** | `TypeScript (Strict)` | End-to-end static typing across routes, domain models, and canvas math |
| **Routing & State** | Native Hash Router + `localStorage` | Zero-overhead client routing (`#/`) with persistent theme, motion, filters, agenda, and pass config |
| **Visualizations** | HTML5 Canvas 2D + Inline SVG | HiDPI (`devicePixelRatio`-scaled) neural simulations, track motifs, floor plans, and SVG pass export |
| **Typography & CSS** | Custom CSS Variables + Google Fonts | `Plus Jakarta Sans`, `DM Sans`, and `JetBrains Mono` with Dark & Light theme palettes |
| **Icons & Media** | Custom SVG Icon Set + Generated JPGs | Hand-crafted `24×24` stroke icons paired with custom architectural and lab photography |

---

## Application Routes & Features

1. **Overview (`#/`)** — Hero diptych, live interactive Model Field canvas, Urban Phnom Penh & Tech photography gallery, scope metrics, live countdown to `15 September 2027`, four tracks, three-day programme cards, speaker previews, 5-stage **Collaborative Intelligence Architecture (CIA / AAI)** Co-Adaptation Loop, and capacity tracker.
2. **Schedule (`#/schedule`)** — Sticky multi-filter toolbar, responsive timeline grid (or mobile card stack), table view, clash highlights, and `.ics` download.
3. **Speakers (`#/speakers` & `#/speakers/:id`)** — Track filters, alphabetical or chronological sorting, bio pages, session links, and interactive attention-head topology slider.
4. **Talks (`#/talks` & `#/talks/:id`)** — Featured lab photography strip, live full-text search with diacritic-insensitive `<mark>` highlighting, sortable columns, and inline expandable abstracts.
5. **Venue (`#/venue`)** — Interactive Chaktomuk Hall schematic plan in Phnom Penh, accessibility breakdown, and surrounding urban architecture gallery.
6. **Passes (`#/tickets`)** — Real-time quantity steppers, dynamic seat-grid selection overlay, validation, preview reservation dialog, and expandable FAQ.
7. **Pass Studio (`#/badge`)** — Real-time generative neural emblem builder with instant `.svg` export.

---

## Design & Accessibility Principles

- **Dual-Theme Contrast**: Both Dark Mode (`#070D19` navy canvas) and Light Mode (`#F5F7FB` crisp slate) maintain readable WCAG AA contrast ratios across text, interactive controls, and data visualizations.
- **Motion Respect**: Honors system `prefers-reduced-motion` on first load and exposes an explicit `Motion: On / Off` toggle across the hero, mobile drawer, and footer.
- **Keyboard & Screen-Reader Ready**: Skip-to-content link, `aria-pressed` / `aria-selected` tab semantics, arrow-key navigation across tabs and the 640-seat matrix, focus-restoring native `<dialog>` modals, and live-region status announcements.
