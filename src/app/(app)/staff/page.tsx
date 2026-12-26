import { Badge } from "@/components/Badge";
import { getServerI18n } from "@/lib/lang-server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function StaffPage() {
  const [{ lang, t }, staff] = await Promise.all([
    getServerI18n(),
    prisma.user.findMany({
      orderBy: [{ role: "asc" }, { name: "asc" }],
    }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">{t.navStaff}</h1>
        <Badge variant="royal">
          {t.recordsCount}: {staff.length}
        </Badge>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {staff.map((member) => (
          <div
            key={member.id}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-soft"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {lang === "km" && member.nameKm ? member.nameKm : member.name}
                </h2>
                <p className="text-xs text-slate-500">{member.email}</p>
              </div>
              <Badge variant="royal">{member.role}</Badge>
            </div>
            <div className="mt-4 space-y-1 text-sm text-slate-600">
              <div>{member.specialty ?? "—"}</div>
              <div>{member.phone ?? "—"}</div>
            </div>
            <div className="mt-4">
              <Badge variant={member.active ? "green" : "slate"}>
                {member.active ? t.active : t.inactive}
              </Badge>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
