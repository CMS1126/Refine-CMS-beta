import type { InventoryItem, ServiceItem } from '../../types/clinic';
import { mockCatalog, mockInventory } from './seed';

export const mockInventoryService = {
  async listAll(): Promise<InventoryItem[]> {
    return [...mockInventory].map((i) => ({ ...i }));
  },

  async listLowStock(): Promise<InventoryItem[]> {
    return mockInventory
      .filter((i) => i.stockQty <= i.reorderLevel)
      .map((i) => ({ ...i }));
  },

  async createItem(input: Omit<InventoryItem, 'id'>): Promise<InventoryItem> {
    const item: InventoryItem = { ...input, id: `inv-${Date.now()}` };
    mockInventory.unshift(item);
    return { ...item };
  },

  async stockIn(
    itemId: string,
    qtyToAdd: number,
    newExpiryDate?: string
  ): Promise<InventoryItem> {
    const target = mockInventory.find((i) => i.id === itemId);
    if (!target) throw new Error(`Item ${itemId} not found`);
    target.stockQty += qtyToAdd;
    if (newExpiryDate) target.expiryDate = newExpiryDate;
    return { ...target };
  },

  async deductStock(itemId: string, qty: number): Promise<InventoryItem> {
    const target = mockInventory.find((i) => i.id === itemId);
    if (!target) throw new Error(`Item ${itemId} not found`);
    target.stockQty = Math.max(0, target.stockQty - qty);
    return { ...target };
  },

  async addServiceItem(input: Omit<ServiceItem, 'id'>): Promise<ServiceItem> {
    const srv: ServiceItem = { ...input, id: `srv-${Date.now()}` };
    mockCatalog.unshift(srv);
    return { ...srv };
  },
};
