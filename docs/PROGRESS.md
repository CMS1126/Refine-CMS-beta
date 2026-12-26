# Development Progress (`rebuild-v1`)

## Current Status
- **Active Branch:** `rebuild-v1`
- **Completed:** M0 (Repo & Foundation), M1 (App Shell), M2 (Dashboard), Login & Reference Theme/Currency Alignment
- **Next:** M3 (Patients Directory & 8-Tab Patient Details), M4 (Appointments), M5 (Invoices / POS), M6 (StaffList & Performance), M7 (Services & Inventory), M8 (Reports & Settings)

---

## Milestone Log

### M0 — Repo & Foundation
- **Done:**
  - Created `rebuild-v1` branch.
  - Added `.gitignore`, `.env.example`, `README.md`, `AGENTS.md`, and `docs/PROGRESS.md`.
  - Scaffolded Vite + React + TypeScript project with `react-router-dom` and `lucide-react`.

### M1 & M2 — App Shell, Login & Dashboard
- **Done:**
  - Built `AuthContext` + `LoginPage` with warm cream-to-sage gradient, `Refine Aesthetics` monogram badge, `#5C6927` olive CTA, and clickable demo credentials.
  - Built `AppShell` with **left sidebar** navigation, `Header` (date, active staff badge, light/dark toggle, sign out), and `ThemeContext`.
  - Built `DashboardPage` with Today's Appointments, Revenue Today (`USD $` / `KHR ៛` toggle), Low Stock Alerts, and Follow-ups Due.
- **Decisions:**
  - Adopted the reference **Refine Aesthetics** warm cream (`#F7F6F1`) + olive-green (`#5C6927`) + operational blue (`#2563EB`) palette, while keeping navigation on the left sidebar.
  - Switched currency to **USD (`$`)** and **KHR (`៛`)** (`1 USD = 4,100 KHR`), English-only UI.
