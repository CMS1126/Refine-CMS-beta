# Development Progress (`rebuild-v1`)

## Current Status
- **Active Branch:** `rebuild-v1`
- **Completed:** M0, M1, M2, M3 (Patients), M4 (Appointments), M5 (POS / Checkout & Invoices)
- **Next:** M6 (Packages & Memberships), M7 (Inventory), M8 (Reports & Staff/Settings)

---

## Milestone Log

### M0 — Repo & Foundation
- **Done:** Created `rebuild-v1` branch, `.gitignore`, `.env.example`, `README.md`, `AGENTS.md`, `docs/PROGRESS.md`, Vite + React + TypeScript scaffold.

### M1 & M2 — App Shell, Login & Dashboard
- **Done:** `AuthContext` + `LoginPage` (`Refine Aesthetics` warm cream/olive `#5C6927`), `AppShell` with left sidebar, `ThemeContext`, and `DashboardPage` with USD/KHR toggle.

### M3 — Patients Directory & 8-Tab Patient Details
- **Done:** `Modal`, custom `DatePicker` (`dd/mm/yyyy`), `mockPatientService`, `PatientsPage`, and `PatientDetailPage` with 4 summary cards and all 8 sub-tabs + dark-navy printable invoice modal.

### M4 — Appointments (List & Calendar)
- **Done:** `AppointmentsPage` with List & Calendar (`Day` 10:00–20:00, `Week`, `Month`), provider & status filters, inline Notes modal, and New Appointment modal (`Existing Patient` vs `New Patient` toggle, custom `DatePicker`, no `room` field).

### M5 — POS / Checkout & Invoices Directory
- **Done:**
  - Implemented `mockPosService` (`listAll`, `listTodayTransactions`, `createCheckout`).
  - Built `PosPage` (`/pos`) with **New Checkout (POS)** (catalog filter, cart, discount, staff commission tag, split payments across Cash/ABA/ACLEDA/Wing/Card, USD/KHR currency toggle, dark-navy receipt modal) and **Invoices Directory** (search, paid/partial filter, view receipt).
