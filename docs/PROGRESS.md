# Development Progress (`rebuild-v1`)

## Current Status
- **Active Branch:** `rebuild-v1`
- **Completed:** M0 (Repo & Foundation), M1 (App Shell), M2 (Dashboard), M3 (Patients Directory & 8-Tab Patient Details)
- **Next:** M4 (Appointments List & Calendar + Existing/New Patient Modal)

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
  - Built `AppShell` with **left sidebar** navigation, `Header`, and `ThemeContext`.
  - Built `DashboardPage` with Today's Appointments, Revenue Today (`USD $` / `KHR ៛` toggle), Low Stock Alerts, and Follow-ups Due.

### M3 — Patients Directory & 8-Tab Patient Details
- **Done:**
  - Built reusable `Modal` and custom dropdown `DatePicker` (`dd/mm/yyyy`, never native `<input type="date">`).
  - Implemented `mockPatientService` in `src/services/mock/patientService.ts`.
  - Built `PatientsPage` (`/patients`): search by name/phone/ID, `All` vs `Package` filter, `Due Balance` toggle, `+ Register Patient` modal (single Name field), Pin/Unpin, Patient Notebook modal, Quick Schedule Appointment modal (no `room` field), and Receive Payment modal (USD/KHR).
  - Built `PatientDetailPage` (`/patients/:id`): 4 summary cards, quick-action bar, and all 8 sub-tabs (`Medical History / Notes`, `Treatment History`, `Clinical Records`, `Invoices` with dark-navy `#172131` printable view, `Deposits`, `Prescriptions`, `Appointments`, `Documents`).
