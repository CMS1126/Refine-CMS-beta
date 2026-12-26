# Development Progress (`rebuild-v1`)

## Current Status
- **Active Branch:** `rebuild-v1`
- **Completed:** M0 (Repo & Foundation), M1 (App Shell), M2 (Dashboard), M3 (Patients Directory & 8-Tab Patient Details), M4 (Appointments List & Calendar)
- **Next:** M5 (POS / Invoices & Checkout), M6 (Packages & StaffList), M7 (Services & Inventory), M8 (Reports & Settings)

---

## Milestone Log

### M0 — Repo & Foundation
- **Done:** Created `rebuild-v1` branch, `.gitignore`, `.env.example`, `README.md`, `AGENTS.md`, `docs/PROGRESS.md`, Vite + React + TypeScript scaffold.

### M1 & M2 — App Shell, Login & Dashboard
- **Done:** `AuthContext` + `LoginPage` (`Refine Aesthetics` warm cream/olive `#5C6927`), `AppShell` with left sidebar, `ThemeContext`, and `DashboardPage` with USD/KHR toggle.

### M3 — Patients Directory & 8-Tab Patient Details
- **Done:** `Modal`, custom `DatePicker` (`dd/mm/yyyy`), `mockPatientService`, `PatientsPage`, and `PatientDetailPage` with 4 summary cards and all 8 sub-tabs + dark-navy printable invoice modal.

### M4 — Appointments (List & Calendar)
- **Done:**
  - Extended `mockAppointmentService` with `listAll`, `updateNotes`, and `remove`.
  - Built `AppointmentsPage` (`/appointments`) with **List View** and **Calendar View** (`Day` 10:00–20:00, `Week`, `Month`), provider filter, 7-status color filter & legend, and inline Notes modal.
  - Built **New Appointment** modal with `"Existing Patient"` (searchable dropdown by name/phone) vs `"New Patient"` (single `Name` field) toggle, custom dropdown calendar `DatePicker`, and only `Name`, `Phone`, `Date`, `Time` required (no `room` field anywhere).
