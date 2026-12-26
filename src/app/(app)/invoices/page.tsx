import { Badge } from "@/components/Badge";
import { formatCurrency, formatDate } from "@/lib/format";
import { getServerI18n } from "@/lib/lang-server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function InvoicesPage() {
  const [{ lang, t }, invoices] = await Promise.all([
    getServerI18n(),
    prisma.invoice.findMany({
      include: { patient: true, items: true },
      orderBy: { issuedAt: "desc" },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">{t.navInvoices}</h1>
        <Badge variant="royal">
          {t.recordsCount}: {invoices.length}
        </Badge>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-soft">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50 text-xs font-medium uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Invoice #</th>
                <th className="px-5 py-3">{t.patientName}</th>
                <th className="px-5 py-3">Date</th>
                <th className="px-5 py-3 text-right">Total</th>
                <th className="px-5 py-3 text-right">Paid</th>
                <th className="px-5 py-3">{t.status}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-slate-50/80">
                  <td className="px-5 py-3 font-mono text-xs font-medium text-royal-700">
                    {inv.invoiceNumber}
                  </td>
                  <td className="px-5 py-3 font-medium text-slate-900">
                    {lang === "km" && inv.patient.fullNameKm
                      ? inv.patient.fullNameKm
                      : inv.patient.fullName}
                  </td>
                  <td className="px-5 py-3 text-slate-600">
                    {formatDate(inv.issuedAt)}
                  </td>
                  <td className="px-5 py-3 text-right font-medium text-slate-900">
                    {formatCurrency(inv.total)}
                  </td>
                  <td className="px-5 py-3 text-right text-slate-600">
                    {formatCurrency(inv.paidAmount)}
                  </td>
                  <td className="px-5 py-3">
                    <Badge
                      variant={
                        inv.status === "PAID"
                          ? "green"
                          : inv.status === "PARTIAL"
                          ? "amber"
                          : "red"
                      }
                    >
                      {inv.status}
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
