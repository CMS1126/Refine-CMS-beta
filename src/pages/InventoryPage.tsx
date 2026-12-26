import {
  AlertTriangle,
  Download,
  Gift,
  History,
  Package,
  Plus,
  Printer,
  RefreshCcw,
  Search,
  SquarePen,
  Trash2,
  Upload,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { DatePicker } from '../components/ui/DatePicker';
import { Modal } from '../components/ui/Modal';
import { services } from '../services';
import type { InventoryItem, ServiceItem } from '../types/clinic';
import { parseSpreadsheetFile, pickField } from '../utils/excelImport';
import { formatDateDdMmYyyy, formatUsd } from '../utils/format';

interface InventoryPageProps {
  initialTab?: 'inventory' | 'services';
}

export function InventoryPage({ initialTab = 'inventory' }: InventoryPageProps) {
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [catalog, setCatalog] = useState<ServiceItem[]>([]);
  const [serviceCats, setServiceCats] = useState<string[]>([]);
  const [inventoryCats, setInventoryCats] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  // Add/Edit Service Modal
  const [srvModalOpen, setSrvModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<ServiceItem | null>(null);
  const [srvName, setSrvName] = useState('');
  const [srvCat, setSrvCat] = useState('other');
  const [srvPrice, setSrvPrice] = useState('');
  const [srvDesc, setSrvDesc] = useState('');

  // Nested Add Category Modal (Services)
  const [addCatOpen, setAddCatOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');

  // Discount & Package Modal (Services)
  const [pkgTarget, setPkgTarget] = useState<{
    service: ServiceItem;
    includeDiscount: boolean;
  } | null>(null);
  const [discTitle, setDiscTitle] = useState('');
  const [discStart, setDiscStart] = useState('');
  const [discEnd, setDiscEnd] = useState('');
  const [discPct, setDiscPct] = useState('0');
  const [bundledSrvIds, setBundledSrvIds] = useState<string[]>([]);
  const [bundledInvIds, setBundledInvIds] = useState<string[]>([]);

  // Inventory: Category List Modal
  const [invCatModalOpen, setInvCatModalOpen] = useState(false);
  const [newInvCat, setNewInvCat] = useState('');

  // Inventory: Add/Edit Item Modal
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [newSku, setNewSku] = useState('');
  const [newName, setNewName] = useState('');
  const [newItemCat, setNewItemCat] = useState('');
  const [newStock, setNewStock] = useState('0');
  const [newReorder, setNewReorder] = useState('5');
  const [newCost, setNewCost] = useState('0');
  const [newSell, setNewSell] = useState('0');
  const [newSupplier, setNewSupplier] = useState('');
  const [newExpiry, setNewExpiry] = useState('');

  // Inventory: Stock In Modal
  const [stockInItem, setStockInItem] = useState<InventoryItem | null>(null);
  const [addQty, setAddQty] = useState('1');
  const [stockInExpiry, setStockInExpiry] = useState('');
  const [stockInNotes, setStockInNotes] = useState('');

  // Inventory: Stock History Modal + Edit Stock Entry Modal
  const [historyItem, setHistoryItem] = useState<InventoryItem | null>(null);
  const [historyDateFilter, setHistoryDateFilter] = useState('');
  const [editHistEntry, setEditHistEntry] = useState<{
    id: string;
    qtyAdded: number;
    newExpiry?: string;
    notes?: string;
  } | null>(null);

  // Inventory: Seasonal Discount Modal
  const [seasonalItem, setSeasonalItem] = useState<InventoryItem | null>(null);
  const [seasPct, setSeasPct] = useState('10');
  const [seasStart, setSeasStart] = useState('');
  const [seasEnd, setSeasEnd] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const loadData = useCallback(async () => {
    const [inv, cat, sCats, iCats] = await Promise.all([
      services.inventory.listAll(),
      services.catalog.listActive(),
      services.inventory.listServiceCategories(),
      services.inventory.listInventoryCategories(),
    ]);
    setInventory(inv);
    setCatalog(cat);
    setServiceCats(sCats);
    setInventoryCats(iCats);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    setSearch('');
    setCatFilter('');
  }, [initialTab]);

  const filteredServices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalog.filter((c) => {
      if (catFilter && c.category.toLowerCase() !== catFilter.toLowerCase()) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        (c.description ?? '').toLowerCase().includes(q)
      );
    });
  }, [catalog, search, catFilter]);

  const filteredInventory = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventory.filter((i) => {
      if (catFilter && (i.category ?? '').toLowerCase() !== catFilter.toLowerCase()) return false;
      if (!q) return true;
      return (
        i.name.toLowerCase().includes(q) ||
        i.sku.toLowerCase().includes(q) ||
        (i.category ?? '').toLowerCase().includes(q)
      );
    });
  }, [inventory, search, catFilter]);

  const openAddService = () => {
    setEditingService(null);
    setSrvName('');
    setSrvCat('other');
    setSrvPrice('');
    setSrvDesc('');
    setSrvModalOpen(true);
  };

  const openEditService = (srv: ServiceItem) => {
    setEditingService(srv);
    setSrvName(srv.name);
    setSrvCat(srv.category);
    setSrvPrice(String(srv.priceUsd));
    setSrvDesc(srv.description ?? '');
    setSrvModalOpen(true);
  };

  const handleSaveService = async (e: FormEvent) => {
    e.preventDefault();
    if (!srvName.trim()) return;
    if (editingService) {
      await services.inventory.updateServiceItem(editingService.id, {
        name: srvName.trim(),
        category: srvCat,
        priceUsd: Math.max(0, Number(srvPrice) || 0),
        description: srvDesc.trim() || undefined,
      });
      showToast('Service updated');
    } else {
      await services.inventory.addServiceItem({
        name: srvName.trim(),
        category: srvCat,
        priceUsd: Math.max(0, Number(srvPrice) || 0),
        description: srvDesc.trim() || undefined,
        active: true,
      });
      showToast('Service added');
    }
    setSrvModalOpen(false);
    await loadData();
  };

  const openPkgModal = (service: ServiceItem, includeDiscount: boolean) => {
    setPkgTarget({ service, includeDiscount });
    setDiscTitle(service.discountTitle ?? '');
    setDiscStart(service.discountStart ?? '');
    setDiscEnd(service.discountEnd ?? '');
    setDiscPct(String(service.discountPercent ?? 0));
    setBundledSrvIds(service.bundledServiceIds ?? []);
    setBundledInvIds(service.bundledInventoryIds ?? []);
  };

  const handleSavePkg = async (e: FormEvent) => {
    e.preventDefault();
    if (!pkgTarget) return;
    await services.inventory.updateServiceItem(pkgTarget.service.id, {
      ...(pkgTarget.includeDiscount
        ? {
            discountTitle: discTitle.trim() || undefined,
            discountStart: discStart || undefined,
            discountEnd: discEnd || undefined,
            discountPercent: Number(discPct) || 0,
          }
        : {}),
      bundledServiceIds: bundledSrvIds,
      bundledInventoryIds: bundledInvIds,
    });
    setPkgTarget(null);
    await loadData();
    showToast(pkgTarget.includeDiscount ? 'Discount & package saved' : 'Package saved');
  };

  const openAddItem = () => {
    setEditingItem(null);
    setNewSku('');
    setNewName('');
    setNewItemCat('');
    setNewStock('0');
    setNewReorder('5');
    setNewCost('0');
    setNewSell('0');
    setNewSupplier('');
    setNewExpiry('');
    setItemModalOpen(true);
  };

  const openEditItem = (item: InventoryItem) => {
    setEditingItem(item);
    setNewSku(item.sku);
    setNewName(item.name);
    setNewItemCat(item.category ?? '');
    setNewStock(String(item.stockQty));
    setNewReorder(String(item.reorderLevel));
    setNewCost(String(item.unitCostUsd));
    setNewSell(String(item.retailPriceUsd ?? 0));
    setNewSupplier(item.supplier ?? '');
    setNewExpiry(item.expiryDate ?? '');
    setItemModalOpen(true);
  };

  const handleSaveItem = async (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const payload = {
      sku: newSku.trim() || `SKU-${Date.now().toString().slice(-4)}`,
      name: newName.trim(),
      category: newItemCat || undefined,
      unit: editingItem?.unit ?? 'unit',
      stockQty: Math.max(0, Number(newStock) || 0),
      reorderLevel: Math.max(0, Number(newReorder) || 0),
      unitCostUsd: Math.max(0, Number(newCost) || 0),
      retailPriceUsd: Math.max(0, Number(newSell) || 0),
      supplier: newSupplier.trim() || undefined,
      expiryDate: newExpiry || undefined,
    };
    if (editingItem) {
      await services.inventory.updateItem(editingItem.id, payload);
      showToast('Item updated');
    } else {
      await services.inventory.createItem(payload);
      showToast('Item added');
    }
    setItemModalOpen(false);
    await loadData();
  };

  const handleStockIn = async (e: FormEvent) => {
    e.preventDefault();
    if (!stockInItem) return;
    const qty = Math.max(1, Number(addQty) || 1);
    await services.inventory.stockIn(
      stockInItem.id,
      qty,
      stockInExpiry || undefined,
      stockInNotes.trim() || undefined
    );
    setStockInItem(null);
    await loadData();
    showToast(`Added ${qty} to ${stockInItem.name}`);
  };

  const exportCsv = (filename: string, rows: string[][]) => {
    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  // SERVICES VIEW
  if (initialTab === 'services') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {toast && <div className="toast-banner">{toast}</div>}

        <div className="card">
          <div className="card-body">
            <div className="toolbar">
              <div className="toolbar-left">
                <select
                  className="select"
                  style={{ width: 190 }}
                  aria-label="Filter by service category"
                  value={catFilter}
                  onChange={(e) => setCatFilter(e.target.value)}
                >
                  <option value="">All Categories</option>
                  {serviceCats.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <div className="search-box" style={{ maxWidth: 260 }}>
                  <Search size={14} />
                  <input
                    className="search-input"
                    placeholder="Search services..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    exportCsv('Clinic_Services.csv', [
                      ['Name', 'Category', 'Price USD', 'Description'],
                      ...catalog.map((s) => [s.name, s.category, String(s.priceUsd), s.description ?? '']),
                    ]);
                    showToast('Services exported successfully');
                  }}
                >
                  <Download size={14} />
                  Export
                </button>
                <label className="btn" style={{ cursor: 'pointer' }}>
                  <Upload size={14} />
                  Import
                  <input
                    type="file"
                    accept=".csv,.xlsx,.xls"
                    style={{ display: 'none' }}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const rows = await parseSpreadsheetFile(file);
                      let imported = 0;
                      for (const r of rows) {
                        const name = pickField(r, ['Name', 'Service Name', 'name', 'service_name']);
                        if (!name) continue;
                        const category = pickField(r, ['Category', 'category']) || 'other';
                        const price = Number(pickField(r, ['Price USD', 'Price', 'Base Price', 'price'])) || 0;
                        const description = pickField(r, ['Description', 'description']) || undefined;
                        await services.inventory.addServiceItem({
                          name,
                          category,
                          priceUsd: price,
                          description,
                          active: true,
                        });
                        imported += 1;
                      }
                      await loadData();
                      e.target.value = '';
                      showToast(`Imported ${imported} service(s) from ${file.name}`);
                    }}
                  />
                </label>
                <button type="button" className="btn btn-blue" onClick={openAddService}>
                  <Plus size={14} />
                  Add Service
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th>Discount</th>
                  <th>Package</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredServices.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <div style={{ fontWeight: 700 }}>{s.name}</div>
                      {s.description && (
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          {s.description}
                        </div>
                      )}
                    </td>
                    <td>
                      <span className="badge badge-neutral" style={{ textTransform: 'capitalize' }}>
                        {s.category}
                      </span>
                    </td>
                    <td className="mono" style={{ fontWeight: 700, color: 'var(--action-blue)' }}>
                      {formatUsd(s.priceUsd)}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-sm btn-blue-outline"
                        onClick={() => openPkgModal(s, true)}
                      >
                        <Gift size={13} />
                        Discount
                        {s.discountPercent ? ` (-${s.discountPercent}%)` : ''}
                      </button>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-sm btn-blue-outline"
                        onClick={() => openPkgModal(s, false)}
                      >
                        <Package size={13} />
                        Package
                      </button>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: 4 }}>
                        <button
                          type="button"
                          className="btn btn-icon-circle blue"
                          title="Edit Service"
                          onClick={() => openEditService(s)}
                        >
                          <SquarePen size={15} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-icon-circle red"
                          title="Delete Service"
                          onClick={async () => {
                            await services.inventory.deleteServiceItem(s.id);
                            await loadData();
                            showToast(`Deleted ${s.name}`);
                          }}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Add / Edit Service Modal */}
        <Modal
          open={srvModalOpen}
          onClose={() => setSrvModalOpen(false)}
          title={editingService ? 'Edit Service' : 'Add New Service'}
          size="sm"
          footer={
            <>
              <button type="button" className="btn" onClick={() => setSrvModalOpen(false)}>
                Cancel
              </button>
              <button type="submit" form="srv-form" className="btn btn-blue">
                {editingService ? 'Update Service' : 'Save Service'}
              </button>
            </>
          }
        >
          <form id="srv-form" style={{ display: 'flex', flexDirection: 'column', gap: 12 }} onSubmit={handleSaveService}>
            <div className="form-group">
              <label>Name *</label>
              <input
                className="input"
                required
                placeholder="e.g. Pico Laser Brightening"
                value={srvName}
                onChange={(e) => setSrvName(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>Category</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <select className="select" value={srvCat} onChange={(e) => setSrvCat(e.target.value)}>
                  {serviceCats.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn btn-icon btn-blue-outline"
                  title="Add new category"
                  onClick={() => {
                    setNewCatName('');
                    setAddCatOpen(true);
                  }}
                >
                  <Plus size={15} />
                </button>
              </div>
            </div>
            <div className="form-group">
              <label>Base Price ($)</label>
              <input
                type="number"
                step="0.01"
                className="input mono"
                placeholder="0.00"
                value={srvPrice}
                onChange={(e) => setSrvPrice(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>Description (Optional)</label>
              <textarea
                className="textarea"
                rows={3}
                placeholder="Service details and notes..."
                value={srvDesc}
                onChange={(e) => setSrvDesc(e.target.value)}
              />
            </div>
          </form>
        </Modal>

        {/* Nested Add Category Modal */}
        <Modal
          open={addCatOpen}
          onClose={() => setAddCatOpen(false)}
          title="Add Category"
          size="sm"
          footer={
            <>
              <button type="button" className="btn" onClick={() => setAddCatOpen(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-blue"
                onClick={async () => {
                  if (!newCatName.trim()) return;
                  const updated = await services.inventory.addServiceCategory(newCatName.trim());
                  setServiceCats(updated);
                  setSrvCat(newCatName.trim());
                  setAddCatOpen(false);
                }}
              >
                Add
              </button>
            </>
          }
        >
          <div className="form-group">
            <label>Category Name</label>
            <input
              className="input"
              placeholder="e.g. Thread Lift"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
            />
          </div>
        </Modal>

        {/* Discount & Package / Package Modal */}
        <Modal
          open={Boolean(pkgTarget)}
          onClose={() => setPkgTarget(null)}
          title={pkgTarget?.includeDiscount ? 'Discount & Package' : 'Package'}
          subtitle={pkgTarget ? `Base service: ${pkgTarget.service.name}` : undefined}
          size="md"
          footer={
            <>
              <button type="button" className="btn" onClick={() => setPkgTarget(null)}>
                Cancel
              </button>
              <button type="submit" form="pkg-form" className="btn btn-blue">
                Save
              </button>
            </>
          }
        >
          <form id="pkg-form" style={{ display: 'flex', flexDirection: 'column', gap: 14 }} onSubmit={handleSavePkg}>
            {pkgTarget?.includeDiscount && (
              <div className="form-grid-2">
                <div className="form-group">
                  <label>Discount Title</label>
                  <input
                    className="input"
                    placeholder="e.g. Holiday Promo"
                    value={discTitle}
                    onChange={(e) => setDiscTitle(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>Discount (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    className="input mono"
                    value={discPct}
                    onChange={(e) => setDiscPct(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>Start Date</label>
                  <DatePicker value={discStart} onChange={setDiscStart} placeholder="dd/mm/yyyy" />
                </div>
                <div className="form-group">
                  <label>End Date</label>
                  <DatePicker value={discEnd} onChange={setDiscEnd} placeholder="dd/mm/yyyy" />
                </div>
              </div>
            )}

            <div className="form-grid-2">
              <div className="card" style={{ padding: 12, maxHeight: 240, overflowY: 'auto' }}>
                <strong style={{ fontSize: 12.5, display: 'block', marginBottom: 8 }}>
                  Included Services
                </strong>
                {catalog
                  .filter((c) => c.id !== pkgTarget?.service.id)
                  .map((c) => (
                    <label key={c.id} className="checkbox-row" style={{ marginBottom: 6, fontWeight: 500 }}>
                      <input
                        type="checkbox"
                        checked={bundledSrvIds.includes(c.id)}
                        onChange={(e) =>
                          setBundledSrvIds((prev) =>
                            e.target.checked ? [...prev, c.id] : prev.filter((id) => id !== c.id)
                          )
                        }
                      />
                      {c.name}
                    </label>
                  ))}
              </div>
              <div className="card" style={{ padding: 12, maxHeight: 240, overflowY: 'auto' }}>
                <strong style={{ fontSize: 12.5, display: 'block', marginBottom: 8 }}>
                  Inventory Items (Auto-deducted)
                </strong>
                {inventory.map((i) => (
                  <label key={i.id} className="checkbox-row" style={{ marginBottom: 6, fontWeight: 500 }}>
                    <input
                      type="checkbox"
                      checked={bundledInvIds.includes(i.id)}
                      onChange={(e) =>
                        setBundledInvIds((prev) =>
                          e.target.checked ? [...prev, i.id] : prev.filter((id) => id !== i.id)
                        )
                      }
                    />
                    {i.name} (Stock {i.stockQty})
                  </label>
                ))}
              </div>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  // INVENTORY VIEW
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {toast && <div className="toast-banner">{toast}</div>}

      <div className="card">
        <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="toolbar">
            <div>
              <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>Inventory &amp; POS Items</h2>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                Manage supplies and products available for sale ·{' '}
                <strong className="mono">{inventory.length} ITEMS LISTED</strong>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  exportCsv('Clinic_Inventory.csv', [
                    ['SKU', 'Name', 'Category', 'Stock', 'Reorder', 'Cost', 'Sell', 'Supplier', 'Expiry'],
                    ...inventory.map((i) => [
                      i.sku,
                      i.name,
                      i.category ?? '',
                      String(i.stockQty),
                      String(i.reorderLevel),
                      String(i.unitCostUsd),
                      String(i.retailPriceUsd ?? 0),
                      i.supplier ?? '',
                      i.expiryDate ?? '',
                    ]),
                  ]);
                  showToast('Inventory exported successfully');
                }}
              >
                <Download size={14} />
                Export
              </button>
              <label className="btn" style={{ cursor: 'pointer' }}>
                <Upload size={14} />
                Import Data
                <input
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  style={{ display: 'none' }}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const rows = await parseSpreadsheetFile(file);
                    let imported = 0;
                    for (const r of rows) {
                      const name = pickField(r, ['Name', 'Item Name', 'name', 'item_name']);
                      if (!name) continue;
                      const sku = pickField(r, ['SKU', 'sku']) || '—';
                      const category = pickField(r, ['Category', 'category']) || undefined;
                      const stockQty = Number(pickField(r, ['Stock', 'Stock Count', 'stock_qty'])) || 0;
                      const reorderLevel = Number(pickField(r, ['Reorder', 'Low Stock Alert', 'reorder_level'])) || 1;
                      const unitCostUsd = Number(pickField(r, ['Cost', 'Unit Cost', 'unit_cost'])) || 0;
                      const retailPriceUsd = Number(pickField(r, ['Sell', 'Selling Price', 'retail_price'])) || 0;
                      const supplier = pickField(r, ['Supplier', 'supplier']) || undefined;
                      const expiryDate = pickField(r, ['Expiry', 'Expiry Date', 'expiry_date']) || undefined;
                      await services.inventory.createItem({
                        sku,
                        name,
                        category,
                        unit: 'unit',
                        stockQty,
                        reorderLevel,
                        unitCostUsd,
                        retailPriceUsd,
                        supplier,
                        expiryDate,
                      });
                      imported += 1;
                    }
                    await loadData();
                    e.target.value = '';
                    showToast(`Imported ${imported} inventory item(s) from ${file.name}`);
                  }}
                />
              </label>
              <button type="button" className="btn btn-blue" onClick={openAddItem}>
                <Plus size={14} />
                Add Item
              </button>
            </div>
          </div>

          <div className="toolbar">
            <div className="toolbar-left">
              <button
                type="button"
                className="btn"
                onClick={() => setInvCatModalOpen(true)}
              >
                <Package size={14} />
                Category List
              </button>
              <select
                className="select"
                style={{ width: 190 }}
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
              >
                <option value="">All Categories</option>
                {inventoryCats.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <div className="search-box" style={{ maxWidth: 320 }}>
                <Search size={14} />
                <input
                  className="search-input"
                  placeholder="Search items by name, SKU or type..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>SKU</th>
                <th>Item Details</th>
                <th>Seasonal Discount</th>
                <th style={{ background: 'rgba(243, 244, 246, 0.7)' }}>Stock Count</th>
                <th>Pricing</th>
                <th>Supplier</th>
                <th style={{ background: 'rgba(255, 247, 237, 0.7)' }}>New Expiry</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredInventory.map((item) => {
                const isLow = item.stockQty <= item.reorderLevel;
                return (
                  <tr key={item.id}>
                    <td className="mono" style={{ fontWeight: 600, color: '#4b5563' }}>
                      {item.sku}
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div
                          style={{
                            width: 42,
                            height: 42,
                            borderRadius: 12,
                            background: '#f9fafb',
                            border: '1px solid var(--border-color)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#9ca3af',
                            flexShrink: 0,
                          }}
                        >
                          <Package size={18} />
                        </div>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            {isLow && (
                              <span title="Low Stock Warning" style={{ color: '#f43f5e', display: 'inline-flex' }}>
                                <AlertTriangle size={14} />
                              </span>
                            )}
                            <span style={{ fontWeight: 700 }}>{item.name}</span>
                            <button
                              type="button"
                              className="btn btn-icon-circle"
                              style={{ color: '#4f46e5', width: 26, height: 26 }}
                              title="Stock history"
                              onClick={() => {
                                setHistoryItem(item);
                                setHistoryDateFilter('');
                              }}
                            >
                              <History size={14} />
                            </button>
                          </div>
                          {item.category && (
                            <span className="badge badge-neutral" style={{ fontSize: 10, marginTop: 3 }}>
                              {item.category}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{
                          background: '#fff1f2',
                          color: '#be123c',
                          borderColor: '#fecdd3',
                        }}
                        onClick={() => {
                          setSeasonalItem(item);
                          setSeasPct(String(item.seasonalDiscountPercent ?? 10));
                          setSeasStart(item.seasonalDiscountStart ?? '');
                          setSeasEnd(item.seasonalDiscountEnd ?? '');
                        }}
                      >
                        <Gift size={13} />
                        Seasonal Discount
                      </button>
                      {item.seasonalDiscountPercent ? (
                        <div style={{ fontSize: 11, fontWeight: 700, color: '#f43f5e', marginTop: 3 }}>
                          -{item.seasonalDiscountPercent}% until{' '}
                          {item.seasonalDiscountEnd ? formatDateDdMmYyyy(item.seasonalDiscountEnd) : '—'}
                        </div>
                      ) : null}
                    </td>
                    <td style={{ background: 'rgba(243, 244, 246, 0.35)' }}>
                      <span className={`badge ${isLow ? 'badge-danger' : 'badge-info'} mono`}>
                        {item.stockQty} in stock
                      </span>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 3 }}>
                        Reorder at {item.reorderLevel}
                      </div>
                    </td>
                    <td className="mono">
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        Cost: {formatUsd(item.unitCostUsd)}
                      </div>
                      <div style={{ fontWeight: 700, color: '#4338ca' }}>
                        Sell: {formatUsd(item.retailPriceUsd ?? 0)}
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 12.5 }}>{item.supplier || '—'}</span>
                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{
                            background: '#ecfdf5',
                            color: '#047857',
                            borderColor: '#a7f3d0',
                          }}
                          onClick={() => {
                            setStockInItem(item);
                            setAddQty('5');
                            setStockInExpiry(item.expiryDate ?? '');
                            setStockInNotes('');
                          }}
                        >
                          <RefreshCcw size={12} />
                          Stock In
                        </button>
                      </div>
                    </td>
                    <td
                      className="mono"
                      style={{
                        background: 'rgba(255, 247, 237, 0.35)',
                        color: '#ea580c',
                        fontWeight: 700,
                      }}
                    >
                      {item.expiryDate ? formatDateDdMmYyyy(item.expiryDate) : '—'}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: 4 }}>
                        <button
                          type="button"
                          className="btn btn-icon-circle blue"
                          title="Edit Item Details"
                          onClick={() => openEditItem(item)}
                        >
                          <SquarePen size={15} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-icon-circle red"
                          title="Delete Item"
                          onClick={async () => {
                            await services.inventory.deleteItem(item.id);
                            await loadData();
                            showToast(`Deleted ${item.name}`);
                          }}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Category List Modal */}
      <Modal
        open={invCatModalOpen}
        onClose={() => setInvCatModalOpen(false)}
        title="Inventory Categories"
        subtitle="All inventory categories including categories assigned to items"
        size="sm"
        footer={
          <button type="button" className="btn" onClick={() => setInvCatModalOpen(false)}>
            Close
          </button>
        }
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {inventoryCats.map((c) => (
            <span key={c} className="badge badge-neutral">
              {c}
            </span>
          ))}
        </div>
        <form
          style={{ display: 'flex', gap: 8, marginTop: 8 }}
          onSubmit={async (e) => {
            e.preventDefault();
            if (!newInvCat.trim()) return;
            const updated = await services.inventory.addInventoryCategory(newInvCat.trim());
            setInventoryCats(updated);
            setNewInvCat('');
          }}
        >
          <input
            className="input"
            required
            placeholder="New category name"
            value={newInvCat}
            onChange={(e) => setNewInvCat(e.target.value)}
          />
          <button type="submit" className="btn btn-blue">
            Add
          </button>
        </form>
      </Modal>

      {/* Add / Edit Item Modal */}
      <Modal
        open={itemModalOpen}
        onClose={() => setItemModalOpen(false)}
        title={editingItem ? 'Edit Item Details' : 'Add New Item'}
        size="md"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setItemModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="inv-item-form" className="btn btn-blue">
              Save Item
            </button>
          </>
        }
      >
        <form id="inv-item-form" className="form-grid-2" onSubmit={handleSaveItem}>
          <div className="form-group">
            <label>SKU</label>
            <input className="input mono" placeholder="e.g. A-001" value={newSku} onChange={(e) => setNewSku(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Item Name *</label>
            <input className="input" required value={newName} onChange={(e) => setNewName(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Category Type</label>
            <select className="select" value={newItemCat} onChange={(e) => setNewItemCat(e.target.value)}>
              <option value="">Select Category</option>
              {inventoryCats.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label>{editingItem ? 'Current Stock *' : 'Initial Stock *'}</label>
            <input type="number" min="0" required className="input mono" value={newStock} onChange={(e) => setNewStock(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Low Stock Alert</label>
            <input type="number" min="0" className="input mono" value={newReorder} onChange={(e) => setNewReorder(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Unit Cost ($)</label>
            <input type="number" step="0.01" className="input mono" value={newCost} onChange={(e) => setNewCost(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Selling Price ($)</label>
            <input type="number" step="0.01" className="input mono" value={newSell} onChange={(e) => setNewSell(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Supplier / Vendor</label>
            <input className="input" value={newSupplier} onChange={(e) => setNewSupplier(e.target.value)} />
          </div>
          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label>Expiry Date</label>
            <DatePicker value={newExpiry} onChange={setNewExpiry} placeholder="dd/mm/yyyy" />
          </div>
        </form>
      </Modal>

      {/* Stock In Modal */}
      <Modal
        open={Boolean(stockInItem)}
        onClose={() => setStockInItem(null)}
        title="Stock In"
        subtitle={stockInItem ? `${stockInItem.name} (Current: ${stockInItem.stockQty})` : undefined}
        size="sm"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setStockInItem(null)}>
              Cancel
            </button>
            <button type="submit" form="stock-in-form" className="btn btn-emerald">
              Confirm Stock
            </button>
          </>
        }
      >
        <form id="stock-in-form" style={{ display: 'flex', flexDirection: 'column', gap: 12 }} onSubmit={handleStockIn}>
          <div className="form-group">
            <label>Quantity to Add *</label>
            <input type="number" min="1" required className="input mono" value={addQty} onChange={(e) => setAddQty(e.target.value)} />
          </div>
          <div className="form-group">
            <label>New Expiry Date *</label>
            <DatePicker value={stockInExpiry} onChange={setStockInExpiry} />
          </div>
          <div className="form-group">
            <label>Notes (Optional)</label>
            <textarea className="textarea" rows={2} placeholder="Batch number, condition, etc..." value={stockInNotes} onChange={(e) => setStockInNotes(e.target.value)} />
          </div>
        </form>
      </Modal>

      {/* Stock History Modal */}
      <Modal
        open={Boolean(historyItem)}
        onClose={() => setHistoryItem(null)}
        title="Stock History"
        subtitle={historyItem ? `${historyItem.name} · Current Stock: ${historyItem.stockQty}` : undefined}
        size="lg"
        footer={
          <button type="button" className="btn" onClick={() => setHistoryItem(null)}>
            Close
          </button>
        }
      >
        {historyItem && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ width: 170 }}>
                <DatePicker value={historyDateFilter} onChange={setHistoryDateFilter} placeholder="Filter date" />
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn btn-sm" onClick={() => window.print()}>
                  <Printer size={13} />
                  Print
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-emerald"
                  onClick={() => {
                    const target = historyItem;
                    setHistoryItem(null);
                    setStockInItem(target);
                    setAddQty('5');
                    setStockInExpiry(target.expiryDate ?? '');
                    setStockInNotes('');
                  }}
                >
                  <Plus size={13} />
                  Add Stock
                </button>
              </div>
            </div>

            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Date &amp; Time</th>
                    <th>Quantity</th>
                    <th>New Expiry Date</th>
                    <th>Notes</th>
                    <th style={{ textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {(historyItem.stockHistory ?? []).filter((h) =>
                    historyDateFilter ? h.dateTime.startsWith(historyDateFilter) : true
                  ).length === 0 ? (
                    <tr>
                      <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                        No stock additions found.
                      </td>
                    </tr>
                  ) : (
                    (historyItem.stockHistory ?? [])
                      .filter((h) => (historyDateFilter ? h.dateTime.startsWith(historyDateFilter) : true))
                      .map((entry) => (
                        <tr key={entry.id}>
                          <td className="mono">{entry.dateTime}</td>
                          <td className="mono" style={{ fontWeight: 700, color: '#047857' }}>
                            +{entry.qtyAdded}
                          </td>
                          <td className="mono" style={{ fontWeight: 700, color: '#ea580c' }}>
                            {entry.newExpiry ? formatDateDdMmYyyy(entry.newExpiry) : '—'}
                          </td>
                          <td>{entry.notes ?? '—'}</td>
                          <td style={{ textAlign: 'right' }}>
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => setEditHistEntry({ ...entry })}
                            >
                              <SquarePen size={13} />
                              Edit
                            </button>
                          </td>
                        </tr>
                      ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Modal>

      {/* Edit Stock History Entry Modal */}
      <Modal
        open={Boolean(editHistEntry)}
        onClose={() => setEditHistEntry(null)}
        title="Edit Stock"
        size="sm"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setEditHistEntry(null)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-emerald"
              onClick={async () => {
                if (!historyItem || !editHistEntry) return;
                const updated = await services.inventory.updateStockHistoryEntry(
                  historyItem.id,
                  editHistEntry.id,
                  editHistEntry
                );
                setHistoryItem(updated);
                setEditHistEntry(null);
                await loadData();
                showToast('Stock history updated');
              }}
            >
              Update Stock
            </button>
          </>
        }
      >
        {editHistEntry && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="form-group">
              <label>Quantity to Add *</label>
              <input
                type="number"
                min="1"
                className="input mono"
                value={editHistEntry.qtyAdded}
                onChange={(e) =>
                  setEditHistEntry({ ...editHistEntry, qtyAdded: Number(e.target.value) || 1 })
                }
              />
            </div>
            <div className="form-group">
              <label>New Expiry Date</label>
              <DatePicker
                value={editHistEntry.newExpiry ?? ''}
                onChange={(val) => setEditHistEntry({ ...editHistEntry, newExpiry: val })}
              />
            </div>
            <div className="form-group">
              <label>Notes</label>
              <textarea
                className="textarea"
                rows={2}
                value={editHistEntry.notes ?? ''}
                onChange={(e) => setEditHistEntry({ ...editHistEntry, notes: e.target.value })}
              />
            </div>
          </div>
        )}
      </Modal>

      {/* Seasonal Discount Modal */}
      <Modal
        open={Boolean(seasonalItem)}
        onClose={() => setSeasonalItem(null)}
        title="Seasonal Discount"
        subtitle={seasonalItem?.name}
        size="sm"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setSeasonalItem(null)}>
              Cancel
            </button>
            <button type="submit" form="seas-form" className="btn" style={{ background: '#e11d48', color: '#fff', borderColor: '#e11d48' }}>
              Save
            </button>
          </>
        }
      >
        <form
          id="seas-form"
          style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
          onSubmit={async (e) => {
            e.preventDefault();
            if (!seasonalItem) return;
            await services.inventory.setSeasonalDiscount(seasonalItem.id, {
              percent: Number(seasPct) || 0,
              start: seasStart,
              end: seasEnd,
            });
            setSeasonalItem(null);
            await loadData();
            showToast('Seasonal discount saved');
          }}
        >
          <div className="form-group">
            <label>Discount Percentage (%) *</label>
            <input type="number" min="0" max="100" step="0.1" required className="input mono" value={seasPct} onChange={(e) => setSeasPct(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Start Date *</label>
            <DatePicker value={seasStart} onChange={setSeasStart} />
          </div>
          <div className="form-group">
            <label>End Date *</label>
            <DatePicker value={seasEnd} onChange={setSeasEnd} />
          </div>
        </form>
      </Modal>
    </div>
  );
}
