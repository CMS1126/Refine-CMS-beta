import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import { mockStaff } from '../services/mock/seed';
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
    email: 'refine',
    password: 'refinebeta',
    user: {
      id: 'stf-master',
      name: 'Refine Master',
      email: 'refine',
      role: 'admin',
      roleLabel: 'Master Admin',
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
    const normalizedPhone = email.replace(/[\s-]/g, '');

    const match = DEMO_ACCOUNTS.find(
      (acc) => acc.email.toLowerCase() === normalized && acc.password === password
    );

    if (match) {
      setUser(match.user);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(match.user));
      return { ok: true };
    }

    const staffMatch = mockStaff.find((s) => {
      if (!s.active || !s.password) return false;
      const sPhone = (s.phone ?? '').replace(/[\s-]/g, '');
      const sEmail = (s.email ?? '').trim().toLowerCase();
      return (
        (sPhone === normalizedPhone || (sEmail && sEmail === normalized)) &&
        s.password === password
      );
    });

    if (staffMatch) {
      const staffUser: AuthUser = {
        id: staffMatch.id,
        name: staffMatch.name,
        email: staffMatch.email ?? staffMatch.phone ?? '',
        role: staffMatch.role,
        roleLabel: staffMatch.specialty ?? staffMatch.role,
      };
      setUser(staffUser);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(staffUser));
      return { ok: true };
    }

    return {
      ok: false,
      error: 'Invalid account/phone or password.',
    };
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
