# AGENTS.md — Refine Aesthetics CMS & POS

> Read this file at the start of every session before writing any code.

## Product Overview
Internal clinic management and POS web app for **Refine Aesthetics**.
- **Users:** Front desk, doctors/therapists, clinic manager.
- **Not a marketing website.** Keep UI compact, clinical, high-density, and operational.
- **Navigation:** Left sidebar layout (not top horizontal bar).

## Non-Negotiable Product Rules
1. **No `room` field anywhere** — not in TypeScript types, forms, tables, filters, or mock data.
2. **Appointment required fields:** `Name`, `Phone`, `Date`, and `Time` ONLY. Everything else (`provider`, `treatment`, `notes`, `patientId`) is optional and must never block saving.
3. **New patients use ONE `Name` field** — no first/last name split.
4. **Currency:** **USD (`$`)** and **KHR (`៛` / `Riel`)** (configurable per invoice/POS checkout).
5. **Date format:** `dd/mm/yyyy` for display (internal storage `YYYY-MM-DD`).
6. **Language:** English and Khmer (switchable).
7. **Business hours:** `10:00` to `20:00`.
8. **Mock data only** for now — never commit real patient data, secrets, or `.env` files.

## Engineering & Architecture Rules
- **Stack:** Vite + React + TypeScript, plain CSS with CSS custom properties (`src/styles/tokens.css`). No heavy UI frameworks.
- **Design:** Light and dark mode, left sidebar layout, warm cream/ivory surfaces (`#F7F6F1`, `#FFFFFF`), primary olive-green brand accent (`#5C6927`), royal blue operational CTAs (`#2563EB`), rose accent (`#E11D48`) for staff directory, and dark navy (`#172131`) printable invoices.
- **Data layer:** All data access goes through `src/services/` so mock data can be swapped for Supabase later without rewriting screens.
- **Appointments UI:** Custom dropdown calendar date picker (never native `<input type="date">`), and New Appointment modal with `"Existing Patient"` (searchable by name/phone) vs `"New Patient"` toggle.

## Git Workflow
- Branch: `rebuild-v1` (never commit directly to `main`).
- Commit small and often (`feat:`, `fix:`, `chore:`, `docs:`).
- Update `docs/PROGRESS.md` after every milestone.
- Do not push without telling the user.
