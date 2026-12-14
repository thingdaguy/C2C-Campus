# DESIGN.md — CampusC2C (`tmdt-ck`) · v2 Editorial Edition

## 1. Visual Anchors & Aesthetic Breakthrough
- **Primary Reference Anchors:**
  - `italian-restaurant_build-directly_gpt-6-astra_3.png` — Deep nocturnal navy masthead (`#112534`), warm ochre/brass hero block (`#ECD077`), crisp warm paper canvas (`#FAF7F0`), hairline-ruled catalog & menu ledger, grounded dark footer.
  - `italian-restaurant_build-directly_claude-opus-5-5_3.png` — Tactile cartographic map framing, structured service tables, generous editorial spacing.
  - `vintage-moto-forum_build-directly_gpt-6-astra_1.png` — Real workshop photography paired with warm cream paper (`#F3F0E7`), dark charcoal-navy bands, and crisp 1px structural rules.
  - `05_airbnb_marketplace_home.png` & `15_stripe_checkout.png` — URL-driven discovery search & asymmetric 2-column checkout precision.

---

## 2. Aesthetic Thesis & Surface Rhythm
- **Thesis:** *Academic Nocturne & Warm Paper* — Instead of floating gray-blue boxes on a pale canvas, CampusC2C alternates **Deep Nocturnal Marine (`#112534`)** framing bands, **Warm Editorial Brass (`#ECD077`)** focal blocks, and **Warm Academic Paper (`#FAF7F0`)** discovery surfaces separated by `1px` parchment hairlines (`#DDD6C7`). Every listing displays **real local photography** (`public/images/listings/*.jpg`) rather than wireframe shapes, anchored by `Fraunces` display typography (`-0.03em` tracking) and `JetBrains Mono` academic identifiers.

---

## 3. Color Tokens (`src/app/globals.css` `@theme inline`)
All components MUST use semantic `@theme` Tailwind classes or CSS variables — never hardcoded hex values.

| Token | Value | Role |
| :--- | :--- | :--- |
| `--background` (`bg-canvas`) | `#FAF7F0` | Warm academic paper page background |
| `--surface` (`bg-surface`) | `#FFFFFF` | Elevated crisp white panels, checkout & BI cards |
| `--surface-subtle` (`bg-surface-subtle`) | `#F2EDE2` | Warm parchment band, table headers, subtle strips |
| `--surface-muted` (`bg-surface-muted`) | `#E8E0D0` | Track bases & warm structural fills |
| `--nocturne` (`bg-nocturne` / `text-nocturne`) | `#112534` | Deep nocturnal marine header, hero band, dark footer |
| `--nocturne-soft` (`bg-nocturne-soft`) | `#183449` | Elevated surface/search bar inside dark bands |
| `--brass` (`bg-brass` / `text-brass`) | `#ECD077` | Editorial warm brass hero block & masthead accent |
| `--foreground` (`text-foreground`) | `#142330` | Primary dark ink |
| `--ink-secondary` (`text-ink-secondary`) | `#4B5965` | Body prose & secondary metadata |
| `--brand` (`bg-brand` / `text-brand`) | `#166088` | Campus Marine interactive accent & BI highlights |
| `--brand-hover` (`bg-brand-hover`) | `#0E4666` | Hover state for primary buttons |
| `--brand-secondary` (`bg-brand-secondary`) | `#3B6D8C` | Mid-intensity marine chart/network tone |
| `--brand-border` (`border-brand-border`) | `#DDD6C7` | Warm parchment `1px` structural hairline |
| `--brand-soft` (`bg-brand-soft`) | `#E6EEF2` | Soft marine wash for active tags |
| `--success` / `--success-soft` | `#146C4D` / `#E7F4EE` | Verified `.edu.vn`, free share, paid status |
| `--warning` / `--warning-soft` | `#9A5B13` / `#FDF3E3` | Pending payment / medium risk |
| `--danger` / `--danger-soft` | `#A62639` / `#FCEBEF` | High risk alerts / clear filter |

---

## 4. Banded Homepage Blueprint (`/`)
1. **Band 1 (`bg-nocturne`):** Slim top nav (`campus.` in brass italic `Fraunces` + navigation links + student pass) → Split Editorial Hero (`7fr` real warm library photograph `/images/hero-library.jpg` + `5fr` `bg-brass` editorial welcome block with `Fraunces` `<h1>` & referral pass) → Integrated dark search bar strip (`<form method="GET" action="/">`).
2. **Band 2 (`bg-canvas` `#FAF7F0`):** Editorial catalog header (`Kệ trao đổi học kỳ này.`) + clean hairline category & faculty filters (minimal pill bloat) + 4-column **real photography** `ListingGrid` (`rounded-xl`, `1px` parchment hairline, concise 3-line editorial metadata).
3. **Band 3 (`bg-surface` `#FFFFFF`):** Hairline-ruled **Danh mục học phần (`The Course Index`)** — 2-column editorial ledger of all 8 courses with faculty & peak semester week (`tabular-nums`).
4. **Band 4 (`bg-surface-subtle` `#F2EDE2`):** Campus Pickup & Trust Band — *"Hẹn gặp ngay tại trường."* editorial rules on left + Campus Meetup Ledger on right.
5. **Band 5 (`bg-nocturne`):** Grounded deep marine footer.
