# Development Progress (`rebuild-v1`)

## Current Status
- **Active Branch:** `rebuild-v1`
- **Completed:** M0 (Repo & Foundation)
- **Next:** M1 (App Shell) & M2 (Dashboard)

---

## Milestone Log

### M0 — Repo & Foundation
- **Done:**
  - Created `rebuild-v1` branch.
  - Added `.gitignore`, `.env.example`, `README.md`, `AGENTS.md`, and `docs/PROGRESS.md`.
  - Scaffolded Vite + React + TypeScript project with `react-router-dom` and `lucide-react`.
- **Decisions:**
  - Plain CSS with CSS custom properties (`src/styles/tokens.css`, `src/styles/global.css`) instead of Tailwind or component libraries.
  - Neutral slate palette with one teal accent (`#0F766E` light / `#2DD4BF` dark).
  - Service layer (`src/services/`) uses async interfaces so mock implementations can be swapped for Supabase later without changing UI components.
