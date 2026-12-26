# Development Progress (`rebuild-v1`)

## Current Status
- **Active Branch:** `rebuild-v1`
- **Completed:** All 8 reference modules aligned with left-sidebar navigation, warm cream/olive `#5C6927` theme, and USD/KHR currency.
- **Next:** Supabase backend integration (`src/services/`)

---

## Architecture Summary (Matched to Reference App + Left Sidebar)
1. **Login (`/login`):** `Refine Aesthetics` card, warm cream-to-sage gradient, clickable demo credentials.
2. **Dashboard (`/`) — Patient Directory:** No separate Patients tab; Dashboard IS the searchable Patient Directory (`All` / `Package` / `Due Balance` filters, `+ Register Patient`, Pin, `Notes`, `Appt`, `Bal`, `Charge`, `Inv History`, `View Details` → `/patient/:id` with 8 sub-tabs, `Delete`).
3. **Appointments (`/appointments`):** List & Calendar (`Day` 10:00–20:00, `Week`, `Month`), provider & 7-status filters, inline Notes modal, New Appointment modal (`Existing Patient` vs `New Patient`, custom `DatePicker`, no `room` field).
4. **Invoices (`/invoices`):** Invoices Directory & New Checkout (POS) with split payments, discounts, staff commission tag, USD/KHR toggle, and dark-navy printable receipt.
5. **StaffList (`/staff` & `/staff/:id/performance`):** Rose-accent Staff Directory, `+ Add Staff`, Staff Performance KPIs, and Role RBAC Permissions modal.
6. **Services (`/services`):** Aesthetic services & products catalog + `+ Add Service`.
7. **Inventory (`/inventory`):** Stock levels, expiry dates (`dd/mm/yyyy`), low-stock alerts, `Stock In`, `Deduct`, `+ Add Item`.
8. **Reports (`/reports`):** Revenue & Top Treatments, Staff Performance & Package Liabilities.
9. **Settings (`/settings`):** Clinic Information, Business & Invoice Configuration, and Patient Details UI Visibility toggles.
