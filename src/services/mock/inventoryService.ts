import type { InventoryItem, ServiceItem, StockHistoryEntry } from '../../types/clinic';
import { mockCatalog, mockInventory } from './seed';

const customServiceCategories: string[] = [];
const customInventoryCategories: string[] = [
  'Botox',
  'Hair Spray',
  'Skinbooster',
  'Skincare',
  'Supplement',
];

export const mockInventoryService = {
  async listAll(): Promise<InventoryItem[]> {
    return [...mockInventory].map((i) => ({
      ...i,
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

  async createItem(input: Omit<InventoryItem, 'id'>): Promise<InventoryItem> {
    const item: InventoryItem = {
      ...input,
      id: `inv-${Date.now()}`,
      stockHistory: input.stockQty > 0
        ? [
            {
              id: `sh-${Date.now()}`,
              dateTime: new Date().toISOString().slice(0, 16).replace('T', ' '),
              qtyAdded: input.stockQty,
              newExpiry: input.expiryDate,
              notes: 'Initial stock',
            },
          ]
        : [],
    };
    mockInventory.unshift(item);
    return { ...item };
  },

  async updateItem(itemId: string, patch: Partial<InventoryItem>): Promise<InventoryItem> {
    const target = mockInventory.find((i) => i.id === itemId);
    if (!target) throw new Error(`Item ${itemId} not found`);
    Object.assign(target, patch);
    return { ...target };
  },

  async deleteItem(itemId: string): Promise<void> {
    const idx = mockInventory.findIndex((i) => i.id === itemId);
    if (idx >= 0) mockInventory.splice(idx, 1);
  },

  async stockIn(
    itemId: string,
    qtyToAdd: number,
    newExpiryDate?: string,
    notes?: string
  ): Promise<InventoryItem> {
    const target = mockInventory.find((i) => i.id === itemId);
    if (!target) throw new Error(`Item ${itemId} not found`);
    target.stockQty += qtyToAdd;
    if (newExpiryDate) target.expiryDate = newExpiryDate;
    const entry: StockHistoryEntry = {
      id: `sh-${Date.now()}`,
      dateTime: new Date().toISOString().slice(0, 16).replace('T', ' '),
      qtyAdded: qtyToAdd,
      newExpiry: newExpiryDate,
      notes,
    };
    target.stockHistory = [entry, ...(target.stockHistory ?? [])];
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

  async setSeasonalDiscount(
    itemId: string,
    discount: { percent: number; start: string; end: string }
  ): Promise<InventoryItem> {
    const target = mockInventory.find((i) => i.id === itemId);
    if (!target) throw new Error(`Item ${itemId} not found`);
    target.seasonalDiscountPercent = discount.percent;
    target.seasonalDiscountStart = discount.start;
    target.seasonalDiscountEnd = discount.end;
    return { ...target };
  },

  async deductStock(itemId: string, qty: number): Promise<InventoryItem> {
    const target = mockInventory.find((i) => i.id === itemId);
    if (!target) throw new Error(`Item ${itemId} not found`);
    target.stockQty = Math.max(0, target.stockQty - qty);
    return { ...target };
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
    return { ...srv };
  },

  async updateServiceItem(serviceId: string, patch: Partial<ServiceItem>): Promise<ServiceItem> {
    const target = mockCatalog.find((s) => s.id === serviceId);
    if (!target) throw new Error(`Service ${serviceId} not found`);
    Object.assign(target, patch);
    return { ...target };
  },

  async deleteServiceItem(serviceId: string): Promise<void> {
    const idx = mockCatalog.findIndex((s) => s.id === serviceId);
    if (idx >= 0) mockCatalog.splice(idx, 1);
  },
};
