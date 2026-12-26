import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import { PlaceholderPage } from './pages/PlaceholderPage';

function AppRoutes() {
  const { user } = useAuth();

  if (!user) {
    return <LoginPage />;
  }

  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<DashboardPage />} />
        <Route
          path="/patients"
          element={
            <PlaceholderPage
              title="Patients"
              milestone="Milestone 3"
              description="Searchable patient directory, profile, allergies, consent status, package balances, and treatment history timeline."
            />
          }
        />
        <Route
          path="/appointments"
          element={
            <PlaceholderPage
              title="Appointments"
              milestone="Milestone 4"
              description="Day and week calendar (10:00–20:00), provider filter, status colors, custom dropdown calendar date picker, and Existing/New patient booking modal."
            />
          }
        />
        <Route
          path="/pos"
          element={
            <PlaceholderPage
              title="POS / Checkout"
              milestone="Milestone 5"
              description="Cart for treatments, packages, and products with split payment (cash, card, transfer), discounts, receipt, and staff commission tag."
            />
          }
        />
        <Route
          path="/packages"
          element={
            <PlaceholderPage
              title="Packages & Memberships"
              milestone="Milestone 6"
              description="Prepaid session balances that automatically deduct when linked treatments are marked completed."
            />
          }
        />
        <Route
          path="/inventory"
          element={
            <PlaceholderPage
              title="Inventory"
              milestone="Milestone 7"
              description="Stock levels, expiry tracking, low-stock alerts, and automatic consumption deduction."
            />
          }
        />
        <Route
          path="/reports"
          element={
            <PlaceholderPage
              title="Reports"
              milestone="Milestone 8"
              description="Daily and monthly revenue (THB), top treatments, staff performance, and package liabilities."
            />
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
