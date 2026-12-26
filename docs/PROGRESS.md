# Development Progress (`rebuild-v1`)

## Current Status
- **Active Branch:** `rebuild-v1`
- **Completed:** M0 (Repo & Foundation), M1 (App Shell), M2 (Dashboard)
- **Next:** M3 (Patients)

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

### M1 — App Shell
- **Done:**
  - Built `AppShell`, `Sidebar`, `Header`, and `ThemeContext` (light/dark mode persisted in `localStorage`).
  - Configured `react-router-dom` routes for all 7 modules (`/`, `/patients`, `/appointments`, `/pos`, `/packages`, `/inventory`, `/reports`).
  - Added clinic hours (`10:00 – 20:00`), `THB (฿)` currency indicator, `dd/mm/yyyy` Bangkok date, and staff role view selector in header.

### M2 — Dashboard
- **Done:**
  - Implemented `DashboardPage` backed by `services.dashboard`, `services.appointments`, `services.staff`, and `services.catalog`.
  - Added 4 KPI cards: Today's Appointments, Revenue Today (`THB`), Low Stock Alerts, and Follow-ups Due.
  - Added Today's Appointments table with inline status updates (7 statuses, no `room` field).
  - Added Low Stock Alerts list and Follow-ups Due list with "Done" completion action.
  - Verified `npm run build` and live preview in light and dark modes.
