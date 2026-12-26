# Refine Clinic CMS & POS

Internal clinic management and point-of-sale (POS) web application for an aesthetic clinic in Bangkok, built for front desk staff, therapists/doctors, and clinic managers.

## Tech Stack
- **Frontend:** Vite + React + TypeScript
- **Styling:** Plain CSS with CSS custom properties (light & dark mode)
- **Icons:** `lucide-react`
- **Data Layer:** Modular async services in `src/services/` (currently mock data, structured for future Supabase integration)

## Prerequisites
- **Node.js** 20+ (tested on Node 22)
- **npm** 10+

## Getting Started (Fresh Computer)

1. **Clone the repository and switch to `rebuild-v1`:**
   ```bash
   git clone https://github.com/CMS1126/Refine-CMS-beta.git
   cd Refine-CMS-beta
   git checkout rebuild-v1
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables (optional for mock mode):**
   ```bash
   cp .env.example .env
   ```

4. **Run the development server:**
   ```bash
   npm run dev
   ```

5. **Type-check and build for production:**
   ```bash
   npm run build
   ```
   To preview the production build locally:
   ```bash
   npm run preview
   ```
