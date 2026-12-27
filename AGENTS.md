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

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
