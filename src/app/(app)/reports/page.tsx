import { ComingSoon } from "@/components/ComingSoon";
import { formatCurrency } from "@/lib/format";
import { getServerI18n } from "@/lib/lang-server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const [{ t }, invoices, payments] = await Promise.all([
    getServerI18n(),
    prisma.invoice.aggregate({ _sum: { total: true, paidAmount: true } }),
    prisma.payment.count(),
  ]);

  const billed = invoices._sum.total ?? 0;
  const collected = invoices._sum.paidAmount ?? 0;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">{t.navReports}</h1>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-soft">
          <div className="text-sm text-slate-500">Total Billed</div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {formatCurrency(billed)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-soft">
          <div className="text-sm text-slate-500">Total Collected</div>
          <div className="mt-2 text-2xl font-bold text-emerald-700">
            {formatCurrency(collected)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-soft">
          <div className="text-sm text-slate-500">Recorded Payments</div>
          <div className="mt-2 text-2xl font-bold text-royal-700">{payments}</div>
        </div>
      </div>

      <ComingSoon title={t.comingSoonTitle} description={t.comingSoonDesc} />
    </div>
  );
}
