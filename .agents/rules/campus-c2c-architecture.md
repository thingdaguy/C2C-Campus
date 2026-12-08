# CampusC2C (`tmdt-ck`) — Agent Architecture & Coding Rules

## 1. Project Overview
- **Project:** CampusC2C — Sàn TMĐT Trao đổi & Mua bán Giáo trình, Thiết bị học tập sinh viên HCMUTE (Môn Thương mại điện tử `ECOM430984`, Đề tài B5).
- **Stack:** Next.js 16 (App Router, Turbopack), React 19, TypeScript (strict), Tailwind CSS v4.
- **Current Data Layer:** JSON mock data (`src/data/*.json`) behind repository interfaces so Prisma/PostgreSQL can be swapped in later without touching UI, pages, or services.

---

## 2. Directory Tree (`src/`)

```text
tmdt-ck/
├── .agents/
│   ├── rules/
│   │   └── campus-c2c-architecture.md   # Project rules (this file)
│   └── skills/                          # Pre-installed Frontend & Backend skills
│       ├── backend-dev-guidelines/
│       ├── frontend-design/
│       ├── vercel-react-best-practices/
│       └── web-design-guidelines/
├── CONTRIBUTING.md                      # Git branching, Conventional Commits, PR workflow
├── public/
│   └── campus-logo.svg                  # Generated Fraunces wordmark logo
└── src/
    ├── app/                             # Routing ONLY (thin SSR pages & thin API routes)
    │   ├── api/
    │   │   ├── health/route.ts          # GET /api/health
    │   │   └── listings/route.ts        # GET /api/listings
    │   ├── admin/bi/page.tsx            # /admin/bi (BI Dashboard & Security Logs)
    │   ├── checkout/[listingId]/page.tsx# /checkout/[listingId]
    │   ├── mon/[courseCode]/page.tsx    # /mon/[courseCode] (SEO Course Catalog)
    │   ├── tin/[slug]/page.tsx          # /tin/[slug] (Listing Detail + Meetup Map)
    │   ├── globals.css                  # Tailwind v4 @theme inline color & font tokens
    │   ├── layout.tsx                   # Fraunces + Plus Jakarta Sans + JetBrains Mono
    │   └── page.tsx                     # / (Home & SSR search/filter)
    ├── components/                      # Pure UI components (grouped by domain)
    │   ├── bi/AdminBIPanels.tsx
    │   ├── catalog/{FilterPillBar,ListingCard,ListingGrid,ReferralBanner}.tsx
    │   ├── checkout/CheckoutInteractive.tsx   # Minimal "use client" island
    │   ├── detail/{MeetupMapBox,SellerTrustCard}.tsx
    │   └── layout/Navbar.tsx
    ├── config/
    │   └── campus.config.ts             # Campus zones & referral campaign constants
    ├── data/                            # JSON mock data (prototype phase)
    │   └── {analytics,courses,listings,meetingPoints,orders,users}.json
    ├── lib/
    │   └── http/api-response.ts         # AppError, ok(), fail(), handleApiError()
    ├── modules/                         # Business logic & data access (Express-style layers)
    │   ├── courses/{course.schema,course.repository,course.service}.ts
    │   ├── listings/{listing.schema,listing.repository,listing.service}.ts
    │   ├── orders/{order.schema,order.repository,order.service}.ts
    │   └── telemetry/{telemetry.schema,telemetry.repository,telemetry.service}.ts
    └── types/                           # Shared TypeScript domain interfaces & enums
        └── {enums,index,listing,order,telemetry,user}.ts
```

---

## 3. Non-Negotiable Architecture Rules

1. **SSR-First, Minimum CSR:**
   - All `src/app/**/page.tsx` files are **Server Components**. Read `params`/`searchParams` on the server and call `*.service.ts` directly.
   - Search & filtering MUST stay URL-driven (`<form method="GET">` + `<Link href="/?...">`) with zero client-side filter state.
   - Only add `"use client"` for small interactive islands where strictly required (e.g., `CheckoutInteractive.tsx`).

2. **NO Server Actions (`"use server"`):**
   - **Never** create `"use server"` actions. All mutations (`POST`, `PATCH`, `DELETE`) and client-triggered data calls MUST go through REST API endpoints under `src/app/api/**/route.ts`.

3. **Strict 4-Layer Separation (`schema` → `repository` → `service` → `route.ts` / `page.tsx`):**
   - `*.schema.ts`: Input validation/parsing and repository interface definitions.
   - `*.repository.ts`: Data access ONLY (reads/writes `src/data/*.json` now, Prisma later). Zero business logic.
   - `*.service.ts`: Pure business logic, shared by both SSR `page.tsx` and API `route.ts`.
   - `src/app/api/**/route.ts`: Thin controllers ONLY — parse request → validate via `*.schema.ts` → call `*.service.ts` → return `ok()` / `handleApiError()` from `@/lib/http/api-response`.
   - **Never** import `src/data/*.json` directly inside `app/` or `components/`.

4. **UI, Theme & Typography Rules:**
   - **Always use semantic Tailwind `@theme` tokens** defined in `src/app/globals.css` (`bg-canvas`, `bg-surface-subtle`, `bg-brand`, `text-brand`, `bg-brand-secondary`, `text-brand-muted`, `border-brand-border`, `bg-brand-soft`). **Never** hardcode hex colors inside components.
   - **Palette (Underwater Dream + Semantic):** Canvas `#F6F9FB`, Primary `#166088`, Secondary `#4A6FA5`, Muted `#4F6D7A`, Border `#C0D6DF`, Soft `#DBE9EE`, plus semantic green (`.edu.vn` verified / `FREE_SHARE` / completed) and semantic red (`HIGH` risk / reset filter).
   - **Fonts:** `Fraunces` (`font-display`) for `h1` & `campus.` logo; `Plus Jakarta Sans` (`font-sans`) for UI; `JetBrains Mono` (`font-mono`) for codes.
   - **Visual Restraint:** Keep Airbnb/Finexy-style whitespace, borderless product cards with max 3 clean lines below the cover, and avoid AI-slop tells (excessive nested boxes, `→` arrows on buttons, ALL-CAPS eyebrows).
   - **Visual References:** Before building or redesigning any UI screen, read `.agents/references/INDEX.md` and inspect the matching reference PNG/JPG files in `.agents/references/`.

5. **Git & Branch-Before-Code (Mandatory):**
   - **ALWAYS create/switch to a feature branch BEFORE editing any code** (`git branch --show-current` — if currently on `main`, immediately run `git checkout -b <type>/<short-name>` such as `feature/...`, `fix/...`, `refactor/...`, `docs/...` before writing code).
   - **Never** code or push directly on `main`.
   - Follow `CONTRIBUTING.md` (English branch names, PR titles, and Conventional Commits `<type>(<scope>): <description>`).
   - Run `npm run build` in `tmdt-ck/` to verify TypeScript and Next.js production build before committing.

---

## 4. Reference Documents & Team Context
- **Diagrams:** `../diagrams/campus-c2c-class-diagram.png` (`.drawio` source) & `../diagrams/campus-c2c-ui-wireframe.png`.
- **UI References:** `.agents/references/INDEX.md` (15 curated real-world UI screenshots).
- **Team (3 members, ECOM430984):**
  - Nguyễn Phước Thịnh (`24110339`, GitHub `thingdaguy`, `nguyenthinhdaguy565@gmail.com`)
  - Hồ Công Phong (`24110301`, GitHub `cpngmaika`, `phongutevippro@gmail.com`)
  - Nguyễn Văn Cường (`24110175`, GitHub `NVCsoixam`, `trochoisinhtu78@gmail.com`)
