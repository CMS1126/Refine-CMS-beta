import { Badge } from "@/components/Badge";
import { formatCurrency } from "@/lib/format";
import { getServerI18n } from "@/lib/lang-server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function ServicesPage() {
  const [{ lang, t }, services, packages] = await Promise.all([
    getServerI18n(),
    prisma.service.findMany({ orderBy: { code: "asc" } }),
    prisma.package.findMany({ orderBy: { code: "asc" } }),
  ]);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">{t.navServices}</h1>
        <Badge variant="royal">
          {t.recordsCount}: {services.length + packages.length}
        </Badge>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-soft">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50 text-xs font-medium uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">{t.patientCode}</th>
                <th className="px-5 py-3">{t.service}</th>
                <th className="px-5 py-3">Category</th>
                <th className="px-5 py-3">Duration</th>
                <th className="px-5 py-3 text-right">Price</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {services.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/80">
                  <td className="px-5 py-3 font-mono text-xs text-slate-500">
                    {s.code}
                  </td>
                  <td className="px-5 py-3 font-medium text-slate-900">
                    {lang === "km" && s.nameKm ? s.nameKm : s.name}
                  </td>
                  <td className="px-5 py-3">
                    <Badge variant="slate">{s.category}</Badge>
                  </td>
                  <td className="px-5 py-3 text-slate-600">{s.durationMin} min</td>
                  <td className="px-5 py-3 text-right font-semibold text-slate-900">
                    {formatCurrency(s.price)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {packages.map((pkg) => (
          <div
            key={pkg.id}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-soft"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs text-slate-500">{pkg.code}</span>
              <Badge variant="royal">{pkg.totalSessions} sessions</Badge>
            </div>
            <h2 className="mt-2 text-base font-semibold text-slate-900">
              {lang === "km" && pkg.nameKm ? pkg.nameKm : pkg.name}
            </h2>
            {pkg.description && (
              <p className="mt-1 text-sm text-slate-500">{pkg.description}</p>
            )}
            <div className="mt-4 flex items-center justify-between text-sm">
              <span className="text-slate-500">Valid {pkg.validityDays} days</span>
              <span className="text-lg font-bold text-royal-700">
                {formatCurrency(pkg.price)}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
