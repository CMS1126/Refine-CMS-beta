# Clinic CMS — Aesthetic Clinic Management System

Next.js 15 (App Router) · TypeScript · Tailwind CSS · Prisma (SQLite → MySQL) · Lucide icons

## Quick start (local)

```bash
npm install
npm run db:migrate      # creates prisma/dev.db, applies migrations, runs seed
npm run dev             # http://localhost:3000
```

> On Windows PowerShell with script execution disabled, use `npm.cmd` / `npx.cmd`.

### Seeded logins

| Role | Email | Password |
|---|---|---|
| Admin | `admin@clinic.local` | `Admin@12345` |
| Doctor | `dara.sok@clinic.local` / `sreymom.chan@clinic.local` | `Staff@12345` |
| Therapist / Reception | `sophea.lim@clinic.local` / `bopha.keo@clinic.local` | `Staff@12345` |

**Change these before going live.** Re-seed any time with `npm run db:seed` (wipes data).

## Structure

```
prisma/
  schema.prisma          # all models (User, Patient, PatientNote, Service, Package,
                         # PatientPackage, Appointment, Invoice, InvoiceItem, Payment, InventoryItem)
  seed.ts                # staff, services, packages, inventory, 8 Cambodian patients
src/
  middleware.ts          # route protection (JWT cookie check)
  app/
    actions/auth.ts      # login / logout server actions
    login/               # Staff login page
    (app)/               # authenticated area with TopNav
      dashboard/         # stats, patients + balances, upcoming appointments
      appointments/ invoices/ staff/ services/ inventory/ reports/ settings/
  components/            # TopNav, LanguageToggle, LanguageProvider, Badge, ComingSoon
  lib/                   # prisma client, session (jose), i18n (EN/KM), formatting
```

## Auth

- Passwords hashed with bcrypt (cost 12); login equalises timing for unknown emails.
- Session = HS256 JWT in an `httpOnly`, `sameSite=lax` cookie (`secure` in production), 8h expiry.
- `middleware.ts` redirects unauthenticated requests to `/login`; the `(app)` layout re-verifies server-side.

## Language (EN / KM)

Stored in a `lang` cookie so server components render in the chosen language. Add strings to
`src/lib/i18n.ts` — the `km` dictionary is type-checked against `en`, so missing keys fail the build.

## Deploying to Hostinger (Node.js Web App + MySQL)

1. In `prisma/schema.prisma` change `provider = "sqlite"` → `provider = "mysql"`.
2. Delete `prisma/migrations/` (it contains SQLite SQL) and regenerate against a MySQL DB:
   `npx prisma migrate dev --name init` (locally against a MySQL instance).
3. In Hostinger set environment variables:
   - `DATABASE_URL="mysql://USER:PASSWORD@HOST:3306/DBNAME"`
   - `AUTH_SECRET` — a new random 48+ char string
   - `NODE_ENV=production`
4. Build command: `npm run build` · Start command: `npm start`.
5. Apply migrations on the server: `npx prisma migrate deploy` (optionally `npm run db:seed` once).
