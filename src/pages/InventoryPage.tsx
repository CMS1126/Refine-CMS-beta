import { AlertTriangle, Minus, PackagePlus, Plus, Search } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { DatePicker } from '../components/ui/DatePicker';
import { Modal } from '../components/ui/Modal';
import { services } from '../services';
import type { InventoryItem, ServiceCategory, ServiceItem } from '../types/clinic';
import { formatDateDdMmYyyy, formatUsd } from '../utils/format';

export function InventoryPage({
  initialTab = 'inventory',
}: {
  initialTab?: 'inventory' | 'services';
}) {
  const [tab, setTab] = useState<'inventory' | 'services'>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [catalog, setCatalog] = useState<ServiceItem[]>([]);
  const [search, setSearch] = useState('');

  // Add Item Modal
  const [addOpen, setAddOpen] = useState(false);
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('vial');
  const [qty, setQty] = useState('10');
  const [reorder, setReorder] = useState('5');
  const [costUsd, setCostUsd] = useState('50');
  const [expiry, setExpiry] = useState('');

  // Stock In Modal
  const [stockInItem, setStockInItem] = useState<InventoryItem | null>(null);
  const [addQty, setAddQty] = useState('5');
  const [newExpiry, setNewExpiry] = useState('');

  // Add Service Modal
  const [srvOpen, setSrvOpen] = useState(false);
  const [srvName, setSrvName] = useState('');
  const [srvCat, setSrvCat] = useState<ServiceCategory>('treatment');
  const [srvPrice, setSrvPrice] = useState('100');

  const loadData = useCallback(async () => {
    const [inv, cat] = await Promise.all([
      services.inventory.listAll(),
      services.catalog.listActive(),
    ]);
    setItems(inv);
    setCatalog(cat);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.name.toLowerCase().includes(q) || i.sku.toLowerCase().includes(q)
    );
  }, [items, search]);

  const handleAddItem = async (e: FormEvent) => {
    e.preventDefault();
    if (!sku.trim() || !name.trim()) return;
    await services.inventory.createItem({
      sku: sku.trim().toUpperCase(),
      name: name.trim(),
      unit: unit.trim() || 'unit',
      stockQty: Number(qty) || 0,
      reorderLevel: Number(reorder) || 0,
      unitCostUsd: Number(costUsd) || 0,
      expiryDate: expiry || undefined,
    });
    setAddOpen(false);
    setSku('');
    setName('');
    setExpiry('');
    await loadData();
  };

  const handleStockIn = async (e: FormEvent) => {
    e.preventDefault();
    if (!stockInItem) return;
    await services.inventory.stockIn(
      stockInItem.id,
      Math.max(1, Number(addQty) || 1),
      newExpiry || undefined
    );
    setStockInItem(null);
    await loadData();
  };

  const handleAddService = async (e: FormEvent) => {
    e.preventDefault();
    if (!srvName.trim()) return;
    await services.inventory.addServiceItem({
      name: srvName.trim(),
      category: srvCat,
      priceUsd: Number(srvPrice) || 0,
      active: true,
    });
    setSrvOpen(false);
    setSrvName('');
    await loadData();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="toolbar">
        <div className="toolbar-left">
          <div className="segmented">
            <button
              type="button"
              className={`segmented-btn ${tab === 'inventory' ? 'active' : ''}`}
              onClick={() => setTab('inventory')}
            >
              Inventory Stock ({items.length})
            </button>
            <button
              type="button"
              className={`segmented-btn ${tab === 'services' ? 'active' : ''}`}
              onClick={() => setTab('services')}
            >
              Services Catalog ({catalog.length})
            </button>
          </div>

          {tab === 'inventory' && (
            <div className="search-box" style={{ maxWidth: 260 }}>
              <Search size={14} />
              <input
                className="search-input"
                placeholder="Search SKU or item name…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          )}
        </div>

        {tab === 'inventory' ? (
          <button
            type="button"
            className="btn btn-blue"
            onClick={() => setAddOpen(true)}
          >
            <Plus size={15} />
            Add Item
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-blue"
            onClick={() => setSrvOpen(true)}
          >
            <Plus size={15} />
            Add Service
          </button>
        )}
      </div>

      {tab === 'inventory' && (
        <div className="card">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Item</th>
                  <th>Stock</th>
                  <th>Unit Cost</th>
                  <th>Expiry</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map((item) => {
                  const isLow = item.stockQty <= item.reorderLevel;
                  return (
                    <tr key={item.id}>
                      <td className="mono">{item.sku}</td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{item.name}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          Reorder at {item.reorderLevel} {item.unit}
                        </div>
                      </td>
                      <td>
                        <span
                          className={`badge mono ${
                            isLow ? 'badge-danger' : 'badge-success'
                          }`}
                        >
                          {isLow && <AlertTriangle size={11} />}
                          {item.stockQty} {item.unit}
                        </span>
                      </td>
                      <td className="mono">{formatUsd(item.unitCostUsd)}</td>
                      <td className="mono">
                        {item.expiryDate
                          ? formatDateDdMmYyyy(item.expiryDate)
                          : '—'}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => {
                              setStockInItem(item);
                              setAddQty('5');
                              setNewExpiry(item.expiryDate ?? '');
                            }}
                          >
                            <PackagePlus size={13} />
                            Stock In
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm"
                            disabled={item.stockQty === 0}
                            onClick={async () => {
                              await services.inventory.deductStock(item.id, 1);
                              await loadData();
                            }}
                            title="Deduct 1 unit"
                          >
                            <Minus size={12} />
                            Deduct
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
      )}

      {tab === 'services' && (
        <div className="card">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Service / Product Name</th>
                  <th>Category</th>
                  <th>Base Price (USD)</th>
                  <th>Duration</th>
                </tr>
              </thead>
              <tbody>
                {catalog.map((srv) => (
                  <tr key={srv.id}>
                    <td style={{ fontWeight: 600 }}>{srv.name}</td>
                    <td>
                      <span className="badge badge-teal">{srv.category}</span>
                    </td>
                    <td className="mono">{formatUsd(srv.priceUsd)}</td>
                    <td className="mono">
                      {srv.durationMinutes ? `${srv.durationMinutes} min` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Inventory Item Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Inventory Item"
        size="sm"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setAddOpen(false)}>Cancel</button>
            <button type="submit" form="inv-add-form" className="btn btn-blue">Save Item</button>
          </>
        }
      >
        <form id="inv-add-form" onSubmit={handleAddItem} className="form-grid-2">
          <div className="form-group"><label>SKU *</label><input className="input mono" value={sku} onChange={(e) => setSku(e.target.value)} required /></div>
          <div className="form-group"><label>Unit</label><input className="input" value={unit} onChange={(e) => setUnit(e.target.value)} /></div>
          <div className="form-group" style={{ gridColumn: '1 / -1' }}><label>Item Name *</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} required /></div>
          <div className="form-group"><label>Initial Stock</label><input type="number" min="0" className="input mono" value={qty} onChange={(e) => setQty(e.target.value)} /></div>
          <div className="form-group"><label>Reorder Level</label><input type="number" min="0" className="input mono" value={reorder} onChange={(e) => setReorder(e.target.value)} /></div>
          <div className="form-group"><label>Unit Cost (USD)</label><input type="number" min="0" step="0.01" className="input mono" value={costUsd} onChange={(e) => setCostUsd(e.target.value)} /></div>
          <div className="form-group"><label>Expiry Date</label><DatePicker value={expiry} onChange={setExpiry} /></div>
        </form>
      </Modal>

      {/* Stock In Modal */}
      <Modal
        open={Boolean(stockInItem)}
        onClose={() => setStockInItem(null)}
        title={`Stock In · ${stockInItem?.name ?? ''}`}
        size="sm"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setStockInItem(null)}>Cancel</button>
            <button type="submit" form="stock-in-form" className="btn btn-blue">Confirm Stock In</button>
          </>
        }
      >
        <form id="stock-in-form" onSubmit={handleStockIn} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="form-group"><label>Quantity to Add *</label><input type="number" min="1" className="input mono" value={addQty} onChange={(e) => setAddQty(e.target.value)} required /></div>
          <div className="form-group"><label>New Expiry Date</label><DatePicker value={newExpiry} onChange={setNewExpiry} /></div>
        </form>
      </Modal>

      {/* Add Service Modal */}
      <Modal
        open={srvOpen}
        onClose={() => setSrvOpen(false)}
        title="Add Service / Product"
        size="sm"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setSrvOpen(false)}>Cancel</button>
            <button type="submit" form="srv-add-form" className="btn btn-blue">Save Service</button>
          </>
        }
      >
        <form id="srv-add-form" onSubmit={handleAddService} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="form-group"><label>Name *</label><input className="input" value={srvName} onChange={(e) => setSrvName(e.target.value)} required /></div>
          <div className="form-grid-2">
            <div className="form-group">
              <label>Category</label>
              <select className="select" value={srvCat} onChange={(e) => setSrvCat(e.target.value as ServiceCategory)}>
                <option value="treatment">Treatment</option>
                <option value="package">Package</option>
                <option value="product">Product</option>
              </select>
            </div>
            <div className="form-group"><label>Base Price (USD)</label><input type="number" min="0" step="0.01" className="input mono" value={srvPrice} onChange={(e) => setSrvPrice(e.target.value)} /></div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
