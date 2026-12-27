import type {
  InventoryItem,
  ServiceDiscount,
  ServiceItem,
  StockHistoryEntry,
  StockUsageLog,
} from '../../types/clinic';
import { getTodayIso } from '../../utils/format';
import { mockCatalog, mockInventory, mockStockUsageLogs, mockTransactions } from './seed';
import { saveMockList, STORAGE_KEYS } from './storage';

const customServiceCategories: string[] = [];
const customInventoryCategories: string[] = [
  'Botox',
  'Hair Spray',
  'Skinbooster',
  'Skincare',
  'Supplement',
];

export function deductFromBatches(inv: InventoryItem, qty: number): string | undefined {
  const used = Math.max(0, qty);
  inv.stockQty = Math.max(0, inv.stockQty - used);
  if (used <= 0 || !inv.batches || inv.batches.length === 0) {
    return undefined;
  }

  // FIFO: sort oldest receivedAt first
  inv.batches.sort((a, b) => a.receivedAt.localeCompare(b.receivedAt));
  let remainingToDeduct = used;
  const usedBatches: string[] = [];

  for (const batch of inv.batches) {
    if (remainingToDeduct <= 0) break;
    if (batch.qtyRemaining <= 0) continue;
    const take = Math.min(batch.qtyRemaining, remainingToDeduct);
    batch.qtyRemaining -= take;
    remainingToDeduct -= take;
    usedBatches.push(take === used ? batch.batchNumber : `${batch.batchNumber} (${take})`);
  }

  inv.batches = inv.batches.filter((b) => b.qtyRemaining > 0);
  return usedBatches.length > 0 ? usedBatches.join(', ') : undefined;
}

export const mockInventoryService = {
  async listAll(): Promise<InventoryItem[]> {
    return [...mockInventory].map((i) => ({
      ...i,
      batches: i.batches ? i.batches.map((b) => ({ ...b })) : [],
      stockHistory: i.stockHistory ? [...i.stockHistory] : [],
    }));
  },

  async listLowStock(): Promise<InventoryItem[]> {
    return mockInventory
      .filter((i) => i.stockQty <= i.reorderLevel)
      .map((i) => ({ ...i }));
  },

  async listInventoryCategories(): Promise<string[]> {
    const fromItems = mockInventory
      .map((i) => i.category?.trim())
      .filter((c): c is string => Boolean(c));
    return Array.from(new Set([...customInventoryCategories, ...fromItems])).sort();
  },

  async addInventoryCategory(name: string): Promise<string[]> {
    const clean = name.trim();
    if (clean && !customInventoryCategories.includes(clean)) {
      customInventoryCategories.push(clean);
    }
    return this.listInventoryCategories();
  },

  async createItem(
    input: Omit<InventoryItem, 'id'> & { batchNumber?: string }
  ): Promise<InventoryItem> {
    const { batchNumber, ...rest } = input;
    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const cleanBatch = batchNumber?.trim() || undefined;
    const item: InventoryItem = {
      ...rest,
      id: `inv-${Date.now()}`,
      batches:
        rest.stockQty > 0 && cleanBatch
          ? [
              {
                id: `bat-${Date.now()}`,
                batchNumber: cleanBatch,
                qtyRemaining: rest.stockQty,
                unitCostUsd: rest.unitCostUsd,
                expiryDate: rest.expiryDate,
                receivedAt: nowStr,
              },
            ]
          : rest.batches,
      stockHistory: rest.stockQty > 0
        ? [
            {
              id: `sh-${Date.now()}`,
              dateTime: nowStr,
              qtyAdded: rest.stockQty,
              unitCostUsd: rest.unitCostUsd,
              batchNumber: cleanBatch,
              newExpiry: rest.expiryDate,
              notes: 'Initial stock',
            },
          ]
        : [],
    };
    mockInventory.unshift(item);
    saveMockList(STORAGE_KEYS.inventory, mockInventory);
    return { ...item };
  },

  async updateItem(itemId: string, patch: Partial<InventoryItem>): Promise<InventoryItem> {
    const target = mockInventory.find((i) => i.id === itemId);
    if (!target) throw new Error(`Item ${itemId} not found`);
    Object.assign(target, patch);
    saveMockList(STORAGE_KEYS.inventory, mockInventory);
    return { ...target };
  },

  async deleteItem(itemId: string): Promise<void> {
    const idx = mockInventory.findIndex((i) => i.id === itemId);
    if (idx >= 0) {
      mockInventory.splice(idx, 1);
      saveMockList(STORAGE_KEYS.inventory, mockInventory);
    }
  },

  async stockIn(
    itemId: string,
    qtyToAdd: number,
    newExpiryDate?: string,
    notes?: string,
    unitCostUsd?: number,
    batchNumber?: string
  ): Promise<InventoryItem> {
    const target = mockInventory.find((i) => i.id === itemId);
    if (!target) throw new Error(`Item ${itemId} not found`);
    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const cleanBatch = batchNumber?.trim() || undefined;
    const prevQty = target.stockQty;

    // Preserve any pre-existing unbatched stock as an older batch so FIFO deducts it first
    if (prevQty > 0 && (!target.batches || target.batches.length === 0) && cleanBatch) {
      target.batches = [
        {
          id: `bat-legacy-${Date.now()}`,
          batchNumber: 'Previous Stock',
          qtyRemaining: prevQty,
          unitCostUsd: target.unitCostUsd,
          expiryDate: target.expiryDate,
          receivedAt: '1970-01-01 00:00',
        },
      ];
    }

    target.stockQty += qtyToAdd;
    if (newExpiryDate) target.expiryDate = newExpiryDate;
    if (unitCostUsd !== undefined && Number.isFinite(unitCostUsd) && unitCostUsd >= 0) {
      target.unitCostUsd = unitCostUsd;
    }

    if (cleanBatch || (target.batches && target.batches.length > 0)) {
      const nextBatches = [...(target.batches ?? [])];
      nextBatches.push({
        id: `bat-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        batchNumber: cleanBatch ?? `B-${getTodayIso()}`,
        qtyRemaining: qtyToAdd,
        unitCostUsd: unitCostUsd !== undefined && Number.isFinite(unitCostUsd) && unitCostUsd >= 0 ? unitCostUsd : target.unitCostUsd,
        expiryDate: newExpiryDate,
        receivedAt: nowStr,
      });
      target.batches = nextBatches;
    }

    const entry: StockHistoryEntry = {
      id: `sh-${Date.now()}`,
      dateTime: nowStr,
      qtyAdded: qtyToAdd,
      unitCostUsd: unitCostUsd !== undefined && Number.isFinite(unitCostUsd) && unitCostUsd >= 0 ? unitCostUsd : undefined,
      batchNumber: cleanBatch,
      newExpiry: newExpiryDate,
      notes,
    };
    target.stockHistory = [entry, ...(target.stockHistory ?? [])];
    saveMockList(STORAGE_KEYS.inventory, mockInventory);
    return { ...target };
  },

  async updateStockHistoryEntry(
    itemId: string,
    entryId: string,
    patch: { qtyAdded: number; newExpiry?: string; notes?: string }
  ): Promise<InventoryItem> {
    const target = mockInventory.find((i) => i.id === itemId);
    if (!target) throw new Error(`Item ${itemId} not found`);
    const entry = target.stockHistory?.find((e) => e.id === entryId);
    if (entry) {
      const diff = patch.qtyAdded - entry.qtyAdded;
      target.stockQty = Math.max(0, target.stockQty + diff);
      entry.qtyAdded = patch.qtyAdded;
      entry.newExpiry = patch.newExpiry;
      entry.notes = patch.notes;
      if (patch.newExpiry) target.expiryDate = patch.newExpiry;
    }
    return { ...target };
  },

  async deleteStockHistoryEntry(itemId: string, entryId: string): Promise<InventoryItem> {
    const target = mockInventory.find((i) => i.id === itemId);
    if (!target) throw new Error(`Item ${itemId} not found`);
    const entry = target.stockHistory?.find((e) => e.id === entryId);
    if (entry) {
      // Reverse the stock that this restock entry added
      const qty = Math.max(0, entry.qtyAdded);
      target.stockQty = Math.max(0, target.stockQty - qty);
      if (target.batches && target.batches.length > 0 && qty > 0) {
        let toRemove = qty;
        const matching = entry.batchNumber
          ? target.batches.filter((b) => b.batchNumber === entry.batchNumber)
          : [];
        // Remove from the matching batch first, then from the newest batches
        const others = target.batches
          .filter((b) => !matching.includes(b))
          .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
        for (const b of [...matching, ...others]) {
          if (toRemove <= 0) break;
          const take = Math.min(b.qtyRemaining, toRemove);
          b.qtyRemaining -= take;
          toRemove -= take;
        }
        target.batches = target.batches.filter((b) => b.qtyRemaining > 0);
      }
      target.stockHistory = (target.stockHistory ?? []).filter((e) => e.id !== entryId);
      saveMockList(STORAGE_KEYS.inventory, mockInventory);
    }
    return { ...target };
  },

  async setSeasonalDiscount(
    itemId: string,
    discount: { percent: number; start: string; end: string }
  ): Promise<InventoryItem> {
    const target = mockInventory.find((i) => i.id === itemId);
    if (!target) throw new Error(`Item ${itemId} not found`);
    target.seasonalDiscountPercent = discount.percent;
    target.seasonalDiscountStart = discount.start;
    target.seasonalDiscountEnd = discount.end;
    saveMockList(STORAGE_KEYS.inventory, mockInventory);
    return { ...target };
  },

  async setInventoryDiscount(
    itemId: string,
    discount: ServiceDiscount | undefined
  ): Promise<InventoryItem> {
    const target = mockInventory.find((i) => i.id === itemId);
    if (!target) throw new Error(`Item ${itemId} not found`);
    target.discount = discount;
    target.seasonalDiscountPercent =
      discount && discount.scheme === 'percent' ? discount.value : 0;
    target.seasonalDiscountStart = discount?.hasDateRange ? discount.startDate : undefined;
    target.seasonalDiscountEnd = discount?.hasDateRange ? discount.endDate : undefined;
    saveMockList(STORAGE_KEYS.inventory, mockInventory);
    return { ...target };
  },

  async applyDiscountToInventoryCategory(
    category: string,
    discount: ServiceDiscount | undefined
  ): Promise<number> {
    let count = 0;
    const catLower = category.trim().toLowerCase();
    for (const item of mockInventory) {
      if ((item.category ?? '').trim().toLowerCase() === catLower) {
        item.discount = discount ? { ...discount } : undefined;
        item.seasonalDiscountPercent =
          discount && discount.scheme === 'percent' ? discount.value : 0;
        item.seasonalDiscountStart = discount?.hasDateRange ? discount.startDate : undefined;
        item.seasonalDiscountEnd = discount?.hasDateRange ? discount.endDate : undefined;
        count += 1;
      }
    }
    saveMockList(STORAGE_KEYS.inventory, mockInventory);
    return count;
  },

  async deductStock(
    itemId: string,
    qty: number,
    meta?: {
      sourceType?: StockUsageLog['sourceType'];
      sourceName?: string;
      invoiceNumber?: string;
      patientName?: string;
      staffName?: string;
    }
  ): Promise<InventoryItem> {
    const target = mockInventory.find((i) => i.id === itemId);
    if (!target) throw new Error(`Item ${itemId} not found`);
    const used = Math.max(0, qty);
    const batchUsed = deductFromBatches(target, used);
    saveMockList(STORAGE_KEYS.inventory, mockInventory);

    if (used > 0) {
      const now = new Date();
      const timeHm = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;
      mockStockUsageLogs.unshift({
        id: `use-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        date: getTodayIso(),
        time: timeHm,
        inventoryId: target.id,
        sku: target.sku,
        itemName: target.name,
        batchNumber: batchUsed,
        qtyUsed: used,
        remainingAfter: target.stockQty,
        sourceType: meta?.sourceType ?? 'manual',
        sourceName: meta?.sourceName ?? 'Manual Adjustment',
        invoiceNumber: meta?.invoiceNumber,
        patientName: meta?.patientName,
        staffName: meta?.staffName,
      });
      saveMockList(STORAGE_KEYS.stockUsage, mockStockUsageLogs);
    }
    return { ...target };
  },

  async listUsageLogs(): Promise<StockUsageLog[]> {
    const activeReceipts = new Set(mockTransactions.map((t) => t.receiptNumber));
    let removed = false;
    for (let i = mockStockUsageLogs.length - 1; i >= 0; i -= 1) {
      const log = mockStockUsageLogs[i];
      if (log.invoiceNumber && !activeReceipts.has(log.invoiceNumber)) {
        mockStockUsageLogs.splice(i, 1);
        removed = true;
      }
    }
    if (removed) {
      saveMockList(STORAGE_KEYS.stockUsage, mockStockUsageLogs);
    }
    return [...mockStockUsageLogs];
  },

  async deleteUsageLog(logId: string): Promise<void> {
    const idx = mockStockUsageLogs.findIndex((l) => l.id === logId);
    if (idx === -1) return;
    const log = mockStockUsageLogs[idx];
    const inv = mockInventory.find((i) => i.id === log.inventoryId);
    if (inv && log.qtyUsed > 0) {
      inv.stockQty += log.qtyUsed;
      if (log.batchNumber) {
        const firstBatchName = log.batchNumber.split(',')[0].replace(/\s*\(\d+\)$/, '').trim();
        const existingBatch = inv.batches?.find((b) => b.batchNumber === firstBatchName);
        if (existingBatch) {
          existingBatch.qtyRemaining += log.qtyUsed;
        } else {
          inv.batches = [
            {
              id: `bat-restore-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              batchNumber: firstBatchName,
              qtyRemaining: log.qtyUsed,
              unitCostUsd: inv.unitCostUsd,
              expiryDate: inv.expiryDate,
              receivedAt: `${log.date} ${log.time}`,
            },
            ...(inv.batches ?? []),
          ];
        }
      }
      saveMockList(STORAGE_KEYS.inventory, mockInventory);
    }
    mockStockUsageLogs.splice(idx, 1);
    saveMockList(STORAGE_KEYS.stockUsage, mockStockUsageLogs);
  },

  async listServiceCategories(): Promise<string[]> {
    const defaults = [
      'biostimulator',
      'botox',
      'filler',
      'hair',
      'iv therapy',
      'laser',
      'lipo injection',
      'other',
      'package',
      'prp',
      'skinbooster',
      'spa',
      'thread',
      'tirzepatide',
    ];
    const fromCatalog = mockCatalog.map((s) => s.category);
    return Array.from(new Set([...defaults, ...customServiceCategories, ...fromCatalog])).sort();
  },

  async addServiceCategory(name: string): Promise<string[]> {
    const clean = name.trim();
    if (clean && !customServiceCategories.includes(clean)) {
      customServiceCategories.push(clean);
    }
    return this.listServiceCategories();
  },

  async addServiceItem(input: Omit<ServiceItem, 'id'>): Promise<ServiceItem> {
    const srv: ServiceItem = { ...input, id: `srv-${Date.now()}` };
    mockCatalog.unshift(srv);
    saveMockList(STORAGE_KEYS.catalog, mockCatalog);
    return { ...srv };
  },

  async updateServiceItem(serviceId: string, patch: Partial<ServiceItem>): Promise<ServiceItem> {
    const target = mockCatalog.find((s) => s.id === serviceId);
    if (!target) throw new Error(`Service ${serviceId} not found`);
    Object.assign(target, patch);
    saveMockList(STORAGE_KEYS.catalog, mockCatalog);
    return { ...target };
  },

  async applyDiscountToCategory(
    category: string,
    discount: ServiceDiscount | undefined
  ): Promise<number> {
    let count = 0;
    const catLower = category.toLowerCase();
    for (const s of mockCatalog) {
      if (s.category.toLowerCase() === catLower) {
        s.discount = discount
          ? {
              ...discount,
              applicableSessions: undefined, // apply across all tiers for category bulk
            }
          : undefined;
        s.discountTitle = discount?.title;
        s.discountPercent = discount?.scheme === 'percent' ? discount.value : 0;
        s.discountStart = discount?.hasDateRange ? discount.startDate : undefined;
        s.discountEnd = discount?.hasDateRange ? discount.endDate : undefined;
        count += 1;
      }
    }
    saveMockList(STORAGE_KEYS.catalog, mockCatalog);
    return count;
  },

  async deleteServiceItem(serviceId: string): Promise<void> {
    const idx = mockCatalog.findIndex((s) => s.id === serviceId);
    if (idx >= 0) {
      mockCatalog.splice(idx, 1);
      saveMockList(STORAGE_KEYS.catalog, mockCatalog);
    }
  },
};
