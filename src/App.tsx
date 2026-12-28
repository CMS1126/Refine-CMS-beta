import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { ThemeProvider } from './context/ThemeContext';
import { ActivationPage } from './pages/ActivationPage';
import { AppointmentsPage } from './pages/AppointmentsPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { InventoryManagementPage } from './pages/InventoryManagementPage';
import { InventoryPage } from './pages/InventoryPage';
import { LoginPage } from './pages/LoginPage';
import { PatientDetailPage } from './pages/PatientDetailPage';
import { PatientsPage } from './pages/PatientsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { StaffPage } from './pages/StaffPage';
import { checkActivation } from './services/licenseService';

function AppRoutes() {
  const { user } = useAuth();
  const [activationChecked, setActivationChecked] = useState(false);
  const [activated, setActivated] = useState(false);
  const [activationReason, setActivationReason] = useState<string | undefined>(undefined);

  useEffect(() => {
    void checkActivation().then((res) => {
      setActivated(res.activated);
      setActivationReason(res.reason);
      setActivationChecked(true);
    });
  }, []);

  if (!activationChecked) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
        Verifying license...
      </div>
    );
  }

  if (!activated) {
    return (
      <ActivationPage
        initialReason={activationReason}
        onActivated={() => {
          setActivated(true);
          setActivationReason(undefined);
        }}
      />
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<PatientsPage />} />
        <Route path="/patient/:id" element={<PatientDetailPage />} />
        <Route path="/appointments" element={<AppointmentsPage />} />
        <Route path="/invoices" element={<Navigate to="/reports?tab=invoices" replace />} />
        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/hr" element={<StaffPage />} />
        <Route path="/staff" element={<Navigate to="/hr" replace />} />
        <Route path="/staff/:id/performance" element={<StaffPage />} />
        <Route path="/services" element={<InventoryPage initialTab="services" />} />
        <Route path="/inventory" element={<Navigate to="/inventory-management" replace />} />
        <Route path="/inventory-management" element={<InventoryManagementPage />} />
        <Route path="/inventory-management/:id" element={<InventoryManagementPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export function App() {
  return (
    <LanguageProvider>
      <ThemeProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </LanguageProvider>
  );
}

export default App;
