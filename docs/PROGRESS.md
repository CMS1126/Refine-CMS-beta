# Development Progress (`rebuild-v1`)

## Current Status
- **Active Branch:** `rebuild-v1`
- **Completed:** M0, M1 (App Shell), M2 (Dashboard), M3 (Patients), M4 (Appointments), M5 (POS & Invoices), M6 (Packages & Staff), M7 (Inventory & Services), M8 (Reports & Settings)
- **Next:** Supabase backend integration (swap `src/services/mock/*` for Supabase queries)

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
- **Done:** `mockPosService` and `PosPage` with New Checkout (catalog, cart, discount, staff commission tag, split payments, USD/KHR toggle, dark-navy receipt) and Invoices Directory.

### M6 — Packages & Memberships + Staff Directory
- **Done:** `mockPackageService` and `PackagesPage` with prepaid session balances, 1-click session deduction, package assignment modal, and rose-accent Staff Directory tab.

### M7 — Inventory & Services Catalog
- **Done:** `mockInventoryService` and `InventoryPage` with stock levels, expiry tracking (`dd/mm/yyyy`), low-stock alerts, `Stock In`, `Deduct`, `+ Add Item`, and Services Catalog tab.

### M8 — Reports & Clinic Settings
- **Done:** `mockReportService` and `ReportsPage` with Revenue & Top Treatments, Staff Performance & Package Liabilities, and Clinic Settings.
