---
name: tmt-frontend-engineering
description: Use when building or changing TMT web screens in apps/web — pages, features, forms, tables, services, theme, help text.
---

# TMT frontend engineering (apps/web)

Authoritative detail: `apps/web/CLAUDE.md` and `docs/conventions.md` (Web section).

- Next.js 16 App Router, React 19, shadcn/ui (new-york) + Tailwind v4, TanStack Query, react-hook-form
  - shared Zod schema, lucide-react, sonner, cmdk, recharts. No second UI system.
- `src/app` routes only; `src/features/<feature>` pages/dialogs/tables/tests;
  `src/components/common` shared pieces; `src/lib` routes, status colours.
- **All API calls live in `src/services/`** (one client, one file per resource, keys in `keys.ts`;
  only `services/client.ts` calls `fetch`; no axios). No `fetch` in components.
- **No constant lists for backend-owned data**: use `useOptions()`; controls stay disabled until it
  loads. Text and colours for showing a value stay in the web.
- Permissions via `useProject().can(...)` (same matrix as the server, for UI only: the server decides).
- Desktop first. Every page has the help (i) and Thai text; UI text in English in code.
- Theme tokens ("New design" colours since 2026-12-03) in `src/app/globals.css`; see `apps/web/CLAUDE.md` "Theme". `docs/mockups/theme-b/` is history only.
- **Screen work must be compared with the approved mockup**: screenshot the real page, put it
  beside the mockup, report remaining differences.

## Verify

`pnpm --filter @tmt/web test`, `pnpm typecheck`, `pnpm lint`. Use `renderWithProviders()` and
`mockApi`; import Jest globals from `@jest/globals`.
