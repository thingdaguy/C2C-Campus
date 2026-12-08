# AGENTS.md — CampusC2C (`tmdt-ck`)

Read `.agents/rules/campus-c2c-architecture.md` and `CONTRIBUTING.md` before making any changes.

## Quick Summary for AI Agents
- **Architecture:** Next.js App Router (SSR-first, minimum CSR) + Modular Layered Backend in `src/modules/<feature>/` (`*.schema.ts`, `*.repository.ts`, `*.service.ts`).
- **Mutations / APIs:** **No Server Actions (`"use server"`).** Use REST endpoints in `src/app/api/**/route.ts` with `ok()` / `handleApiError()` from `@/lib/http/api-response`.
- **Theme:** Use `@theme inline` tokens from `src/app/globals.css` (`bg-canvas`, `bg-brand`, `text-brand`, `bg-brand-soft`, `border-brand-border`, etc.) — never hardcode hex colors in components.
- **Installed Skills (`.agents/skills/`):**
  - Frontend: `frontend-design`, `vercel-react-best-practices`, `web-design-guidelines`
  - Backend: `backend-dev-guidelines`
- **Git Branch Rule (Mandatory):** Before editing any code, check `git branch --show-current`. If on `main`, create a new branch first (`git checkout -b feature/<name>` / `fix/...` / `refactor/...` / `docs/...`) per `CONTRIBUTING.md`. Never code directly on `main`.
- **Verify:** Always run `npm run build` before finishing or opening a PR.
