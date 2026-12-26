import { Badge } from "@/components/Badge";
import { formatDateTime } from "@/lib/format";
import { getServerI18n } from "@/lib/lang-server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AppointmentsPage() {
  const [{ lang, t }, appointments] = await Promise.all([
    getServerI18n(),
    prisma.appointment.findMany({
      include: { patient: true, staff: true, service: true },
      orderBy: { scheduledAt: "asc" },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">{t.navAppointments}</h1>
        <Badge variant="royal">
          {t.recordsCount}: {appointments.length}
        </Badge>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-soft">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50 text-xs font-medium uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">{t.dateTime}</th>
                <th className="px-5 py-3">{t.patientName}</th>
                <th className="px-5 py-3">{t.service}</th>
                <th className="px-5 py-3">{t.practitioner}</th>
                <th className="px-5 py-3">{t.room}</th>
                <th className="px-5 py-3">{t.status}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {appointments.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50/80">
                  <td className="px-5 py-3 text-slate-700">
                    {formatDateTime(a.scheduledAt)}
                  </td>
                  <td className="px-5 py-3 font-medium text-slate-900">
                    {lang === "km" && a.patient.fullNameKm
                      ? a.patient.fullNameKm
                      : a.patient.fullName}
                  </td>
                  <td className="px-5 py-3 text-slate-700">
                    {lang === "km" && a.service.nameKm
                      ? a.service.nameKm
                      : a.service.name}
                  </td>
                  <td className="px-5 py-3 text-slate-600">
                    {lang === "km" && a.staff.nameKm ? a.staff.nameKm : a.staff.name}
                  </td>
                  <td className="px-5 py-3 text-slate-500">{a.room ?? "—"}</td>
                  <td className="px-5 py-3">
                    <Badge
                      variant={
                        a.status === "CONFIRMED" || a.status === "COMPLETED"
                          ? "green"
                          : a.status === "PENDING"
                          ? "amber"
                          : "red"
                      }
                    >
                      {a.status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
