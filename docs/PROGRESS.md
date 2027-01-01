# Development Progress (`rebuild-v1`)

## Current Status
- **Active Branch:** `rebuild-v1`
- **Completed:** Signature `#5C6927` & White luxury clinical UI, unified `Inter` (+ `Kantumruy Pro`) typography, live-resizable sidebar Clinic Logo, English + Khmer bilingual UI (`LanguageContext`), complete `localStorage` persistence across all collections, Staff Management inside Settings, Checkout tab (USD/KHR split payments & change calculator), Patient Medical History, Notebook, Laboratory blood-test checklist tab, Sessions tracker, multi-session Services with per-session Package Contents & XLSX export/import, consolidated Inventory Management (box-to-unit tracking, FIFO batch numbers, product detail view, expiry dates, XLSX export, clickable Stock Value breakdown with Category/Subcategory pie chart), Reports (Clinic Dashboard Daily/Weekly/Monthly views, COGS tab, and Financial Statement P&L with MoM trends, 6-month chart & Excel/Print export), Subscription plans (`1m` $30, `3m` 5% off, `6m` 10% off, `1y` 15% off) with dedicated KHQR (`PUTHYRO THAO`) & Credit/Debit Checkout page, and full 11-suite E2E stress-test verification.
- **Next:** Supabase backend integration (`src/services/`)

---

## Architecture Summary (Full Reference Parity + Left Sidebar)
1. **Login (`/login`):** Cream-to-sage gradient with blurred olive/gold orbs, overlapping monogram badge, phone/lock inputs, `#5C6927` `Sign In to Dashboard` CTA, and footer (`Refine Aesthetics Management System v1.3 · Designed by Krupeth.com`).
2. **Shell:** Left sidebar with pink/lilac active nav pill (`Dashboard`, `Appointments`, `Invoices`, `StaffList`, `Services`, `Inventory`, `Reports`, `Settings`) and top header with user avatar pill, dark/light toggle, and `Logout`.
3. **Dashboard (`/`) — Patient Directory:** Squircle patient avatars, `All` / `Package` / `Due Balance` filters, `+ Register Patient` (auto `P00XX`, DOB + calculated age, Telegram ID, Package toggle), Pin, colored quick-action pills (`Notes` with count & Notebook edit/done/delete, `Appt`, `Bal` green/red -> Receive Payment with `Received By` & `Save Invoice Only`, `Charge`, `Inv History`, `Share` -> Telegram modal, `View`, `Delete`).
4. **Patient Details (`/patient/:id`):** Edit Patient button, 4 summary cards (`Original Price & Balance (Discounted)`), colored quick actions (`Invoice History` gray, `Prescription` green, `Patient Record` cyan, `Charge/Bill` blue) controlled by Settings UI visibility toggles, and 8 tabs with `Add Treatment`, `Delete Treatment`, `Edit Note`, `Print All Invoices`, `Create Invoice`, `Pay`, and `Delete Invoice & Refund`.
5. **Appointments (`/appointments`):** List & Calendar (`Day` 10:00–20:00, `Week`, `Month`), provider & status filters, inline Notes modal, New Appointment modal (`Name`, `Phone`, `Date`, `Time` required; no `room` field).
6. **Invoices (`/invoices`):** Invoices Directory & POS Checkout with split payments, discounts, commission tag, USD/KHR toggle, and printable receipt.
7. **StaffList (`/staff` & `/staff/:id/performance`):** Rose-themed staff cards, `+ Add Staff` modal (phone, email, password, role, commission), Staff Performance 5 KPIs (`Patients`, `Invoices`, `Paid Amt Total`, `Total Commission`, `Total Income`), Recent Invoices, and `Role` RBAC Permissions modal.
8. **Services (`/services`):** 16 aesthetic categories, Export/Import, `+ Add Service` + nested `Add Category`, `Discount & Package` modal, `Package` modal, `Edit`, and `Delete`.
9. **Inventory (`/inventory`):** `Category List` modal, category filter, `Export`/`Import Data`, `Stock History` modal + `Edit Stock`, `Seasonal Discount`, `Stock In`, `Edit`, and `Delete`.
10. **Reports (`/reports`):** `Refresh Data` + 3 tabs: `Dashboard` (olive/cream `Clinic Dashboard` with 4 KPIs & 3 ranked lists), `Monthly Overview` (6 KPIs + Day/Month/Year breakdown), and `All Invoices Report` (4 summary pills, filters, PDF, 11-column table with expandable `Payment History`).
11. **Settings (`/settings`):** Quick Overview (`Total Customers`, `Inv History`), Clinic Info + Logo upload, Business Config, 10 UI Visibility toggles, Export/Import Patients, and sticky `Save All Settings`.
