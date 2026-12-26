import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import type { StaffRole } from '../types/clinic';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  roleLabel: string;
}

export interface DemoAccount {
  email: string;
  password: string;
  user: AuthUser;
}

export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    email: 'frontdesk@refineclinic.th',
    password: 'clinic1234',
    user: {
      id: 'stf-4',
      name: 'Khun Mint T.',
      email: 'frontdesk@refineclinic.th',
      role: 'front_desk',
      roleLabel: 'Front Desk',
    },
  },
  {
    email: 'doctor@refineclinic.th',
    password: 'clinic1234',
    user: {
      id: 'stf-1',
      name: 'Dr. Nattapong S.',
      email: 'doctor@refineclinic.th',
      role: 'doctor',
      roleLabel: 'Doctor',
    },
  },
  {
    email: 'manager@refineclinic.th',
    password: 'clinic1234',
    user: {
      id: 'stf-5',
      name: 'Khun Fern R.',
      email: 'manager@refineclinic.th',
      role: 'manager',
      roleLabel: 'Manager',
    },
  },
];

interface AuthContextValue {
  user: AuthUser | null;
  login: (email: string, password: string) => { ok: boolean; error?: string };
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);
const STORAGE_KEY = 'refine_clinic_auth_user';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as AuthUser) : null;
    } catch {
      return null;
    }
  });

  const login = (email: string, password: string) => {
    const normalized = email.trim().toLowerCase();
    const match = DEMO_ACCOUNTS.find(
      (acc) => acc.email.toLowerCase() === normalized && acc.password === password
    );

    if (!match) {
      return {
        ok: false,
        error: 'Invalid email or password. Use one of the clinic demo credentials below.',
      };
    }

    setUser(match.user);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(match.user));
    return { ok: true };
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem(STORAGE_KEY);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
