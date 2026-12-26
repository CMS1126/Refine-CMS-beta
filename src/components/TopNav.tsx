"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Calendar,
  BarChart3,
  FileText,
  LayoutDashboard,
  LogOut,
  Package,
  Settings,
  Sparkles,
  Users,
} from "lucide-react";
import { logoutAction } from "@/app/actions/auth";
import type { SessionPayload } from "@/lib/jwt";
import { cn } from "@/lib/format";
import { useLanguage } from "./LanguageProvider";
import { LanguageToggle } from "./LanguageToggle";

export function TopNav({ user }: { user: SessionPayload }) {
  const pathname = usePathname();
  const { t } = useLanguage();

  const links = [
    { href: "/dashboard", label: t.navDashboard, icon: LayoutDashboard },
    { href: "/appointments", label: t.navAppointments, icon: Calendar },
    { href: "/invoices", label: t.navInvoices, icon: FileText },
    { href: "/services", label: t.navServices, icon: Sparkles },
    { href: "/inventory", label: t.navInventory, icon: Package },
    { href: "/staff", label: t.navStaff, icon: Users },
    { href: "/reports", label: t.navReports, icon: BarChart3 },
    { href: "/settings", label: t.navSettings, icon: Settings },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6 overflow-x-auto">
          <Link
            href="/dashboard"
            className="flex shrink-0 items-center gap-2 font-semibold text-royal-700"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-royal-600 text-sm font-bold text-white">
              C
            </span>
            <span className="hidden sm:inline">{t.appTitle}</span>
          </Link>

          <nav className="flex items-center gap-1">
            {links.map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors",
                    active
                      ? "bg-royal-50 text-royal-700"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <LanguageToggle />
          <div className="hidden text-right md:block">
            <div className="text-xs font-medium text-slate-900">{user.name}</div>
            <div className="text-[11px] text-slate-500">{user.role}</div>
          </div>
          <form action={logoutAction}>
            <button
              type="submit"
              title={t.signOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.signOut}</span>
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
