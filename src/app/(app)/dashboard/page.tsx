import { Calendar, DollarSign, Package, Users } from "lucide-react";
import { Badge, type BadgeVariant } from "@/components/Badge";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { getServerI18n } from "@/lib/lang-server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";

export const dynamic = "force-dynamic";

function statusVariant(status: string): BadgeVariant {
  switch (status) {
    case "CONFIRMED":
    case "COMPLETED":
      return "green";
    case "PENDING":
      return "amber";
    case "CANCELLED":
    case "NO_SHOW":
      return "red";
    default:
      return "slate";
  }
}

export default async function DashboardPage() {
  const [session, { lang, t }, patients, appointments, inventory] =
    await Promise.all([
      requireSession(),
      getServerI18n(),
      prisma.patient.findMany({
        orderBy: { createdAt: "desc" },
      }),
      prisma.appointment.findMany({
        where: {
          scheduledAt: { gte: new Date(Date.now() - 12 * 3600000) },
          status: { notIn: ["CANCELLED"] },
        },
        include: {
          patient: true,
          staff: true,
          service: true,
        },
        orderBy: { scheduledAt: "asc" },
        take: 10,
      }),
      prisma.inventoryItem.findMany(),
    ]);

  const totalBalance = patients.reduce((sum, p) => sum + p.balance, 0);
  const lowStockCount = inventory.filter(
    (item) => item.quantity <= item.reorderLevel
  ).length;

  const stats = [
    {
      label: t.totalPatients,
      value: String(patients.length),
      icon: Users,
      accent: "bg-royal-50 text-royal-600",
    },
    {
      label: t.upcomingAppointments,
      value: String(appointments.length),
      icon: Calendar,
      accent: "bg-emerald-50 text-emerald-600",
    },
    {
      label: t.outstandingBalance,
      value: formatCurrency(totalBalance),
      icon: DollarSign,
      accent: "bg-amber-50 text-amber-600",
    },
    {
      label: t.lowStockItems,
      value: String(lowStockCount),
      icon: Package,
      accent: "bg-rose-50 text-rose-600",
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {t.welcomeBack}, {session.name}
        </h1>
        <p className="mt-1 text-sm text-slate-500">{t.dashboardOverview}</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-soft"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-500">
                  {stat.label}
                </span>
                <span className={`rounded-lg p-2 ${stat.accent}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-3 text-2xl font-bold text-slate-900">
                {stat.value}
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Patients + Balances */}
        <section className="rounded-xl border border-slate-200 bg-white shadow-soft">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">
              {t.patientsAndBalances}
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50 text-xs font-medium uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">{t.patientCode}</th>
                  <th className="px-5 py-3">{t.patientName}</th>
                  <th className="px-5 py-3">{t.phone}</th>
                  <th className="px-5 py-3 text-right">{t.balance}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {patients.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-5 py-6 text-center text-slate-500"
                    >
                      {t.noPatients}
                    </td>
                  </tr>
                ) : (
                  patients.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/80">
                      <td className="px-5 py-3 font-mono text-xs text-slate-500">
                        {p.code}
                      </td>
                      <td className="px-5 py-3 font-medium text-slate-900">
                        {lang === "km" && p.fullNameKm
                          ? p.fullNameKm
                          : p.fullName}
                      </td>
                      <td className="px-5 py-3 text-slate-600">{p.phone}</td>
                      <td className="px-5 py-3 text-right">
                        <Badge variant={p.balance > 0 ? "amber" : "green"}>
                          {formatCurrency(p.balance)}
                        </Badge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Upcoming Appointments */}
        <section className="rounded-xl border border-slate-200 bg-white shadow-soft">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">
              {t.upcomingSchedule}
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50 text-xs font-medium uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">{t.patientName}</th>
                  <th className="px-5 py-3">{t.service}</th>
                  <th className="px-5 py-3">{t.dateTime}</th>
                  <th className="px-5 py-3">{t.status}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {appointments.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-5 py-6 text-center text-slate-500"
                    >
                      {t.noAppointments}
                    </td>
                  </tr>
                ) : (
                  appointments.map((appt) => (
                    <tr key={appt.id} className="hover:bg-slate-50/80">
                      <td className="px-5 py-3 font-medium text-slate-900">
                        <div>
                          {lang === "km" && appt.patient.fullNameKm
                            ? appt.patient.fullNameKm
                            : appt.patient.fullName}
                        </div>
                        <div className="text-xs font-normal text-slate-500">
                          {lang === "km" && appt.staff.nameKm
                            ? appt.staff.nameKm
                            : appt.staff.name}
                        </div>
                      </td>
                      <td className="px-5 py-3 text-slate-700">
                        {lang === "km" && appt.service.nameKm
                          ? appt.service.nameKm
                          : appt.service.name}
                      </td>
                      <td className="px-5 py-3 text-slate-600">
                        {formatDateTime(appt.scheduledAt)}
                      </td>
                      <td className="px-5 py-3">
                        <Badge variant={statusVariant(appt.status)}>
                          {appt.status}
                        </Badge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
