import { Badge } from "@/components/Badge";
import { formatCurrency } from "@/lib/format";
import { getServerI18n } from "@/lib/lang-server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function InventoryPage() {
  const [{ lang, t }, items] = await Promise.all([
    getServerI18n(),
    prisma.inventoryItem.findMany({ orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">{t.navInventory}</h1>
        <Badge variant="royal">
          {t.recordsCount}: {items.length}
        </Badge>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-soft">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50 text-xs font-medium uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">SKU</th>
                <th className="px-5 py-3">Item</th>
                <th className="px-5 py-3">Category</th>
                <th className="px-5 py-3 text-right">Stock</th>
                <th className="px-5 py-3 text-right">Unit Cost</th>
                <th className="px-5 py-3">{t.status}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item) => {
                const isLow = item.quantity <= item.reorderLevel;
                return (
                  <tr key={item.id} className="hover:bg-slate-50/80">
                    <td className="px-5 py-3 font-mono text-xs text-slate-500">
                      {item.sku}
                    </td>
                    <td className="px-5 py-3 font-medium text-slate-900">
                      {lang === "km" && item.nameKm ? item.nameKm : item.name}
                    </td>
                    <td className="px-5 py-3 text-slate-600">{item.category}</td>
                    <td className="px-5 py-3 text-right text-slate-700">
                      {item.quantity} {item.unit}
                    </td>
                    <td className="px-5 py-3 text-right text-slate-600">
                      {formatCurrency(item.unitCost)}
                    </td>
                    <td className="px-5 py-3">
                      <Badge variant={isLow ? "red" : "green"}>
                        {isLow ? t.lowStock : t.inStock}
                      </Badge>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
