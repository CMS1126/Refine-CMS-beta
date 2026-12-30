import {
  AlertTriangle,
  ArrowLeft,
  Copy,
  DollarSign,
  Download,
  EyeOff,
  ImagePlus,
  Package,
  Pen,
  Phone,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { DatePicker } from '../components/ui/DatePicker';
import { Modal } from '../components/ui/Modal';
import { PagePrivacyHiddenView, usePagePrivacyLock } from '../components/ui/PagePrivacyLock';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { services } from '../services';
import type { InventoryItem, StockUsageLog } from '../types/clinic';
import { parseSpreadsheetFile, pickField } from '../utils/excelImport';
import { formatDateDdMmYyyy, formatUsd, getTodayIso } from '../utils/format';

type MgmtTab = 'overview' | 'usage' | 'alerts';

export function InventoryManagementPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const privacyLock = usePagePrivacyLock('refine_privacy_hide_inventory');
  const { id: detailProductId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [tab, setTab] = useState<MgmtTab>('overview');
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [usageLogs, setUsageLogs] = useState<StockUsageLog[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [subcatFilter, setSubcatFilter] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | StockUsageLog['sourceType']>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [valueGroupBy, setValueGroupBy] = useState<'category' | 'subcategory'>('category');
  const [valueCategoryFilter, setValueCategoryFilter] = useState('');

  // Manual Deduct Modal
  const [deductItem, setDeductItem] = useState<InventoryItem | null>(null);
  const [deductQty, setDeductQty] = useState('1');
  const [deductReason, setDeductReason] = useState('');

  // Quick Restock Modal
  const [restockItem, setRestockItem] = useState<InventoryItem | null>(null);
  const [restockQty, setRestockQty] = useState('10');
  const [restockBy, setRestockBy] = useState<'units' | 'boxes'>('units');
  const [restockCost, setRestockCost] = useState('');
  const [restockBatch, setRestockBatch] = useState('');
  const [restockExpiry, setRestockExpiry] = useState('');
  const [restockNote, setRestockNote] = useState('');

  // Add Product Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [addSku, setAddSku] = useState('');
  const [addName, setAddName] = useState('');
  const [addBrandName, setAddBrandName] = useState('');
  const [addCategory, setAddCategory] = useState('');
  const [addSubcategory, setAddSubcategory] = useState('');
  const [addSize, setAddSize] = useState('');
  const [addUnit, setAddUnit] = useState('unit');
  const [addPackUnit, setAddPackUnit] = useState('Box');
  const [addUnitsPerBox, setAddUnitsPerBox] = useState('');
  const [addStockQty, setAddStockQty] = useState('0');
  const [addBatch, setAddBatch] = useState('');
  const [addCost, setAddCost] = useState('0');
  const [addSell, setAddSell] = useState('0');
  const [addReorder, setAddReorder] = useState('5');
  const [addSupplier, setAddSupplier] = useState('');
  const [addSupplierContact, setAddSupplierContact] = useState('');
  const [addExpiry, setAddExpiry] = useState('');
  const [addImageDataUrl, setAddImageDataUrl] = useState('');

  // Edit Product Modal
  const [editItem, setEditItem] = useState<InventoryItem | null>(null);
  const [edSku, setEdSku] = useState('');
  const [edName, setEdName] = useState('');
  const [edBrandName, setEdBrandName] = useState('');
  const [edCategory, setEdCategory] = useState('');
  const [edSubcategory, setEdSubcategory] = useState('');
  const [edSize, setEdSize] = useState('');
  const [edUnit, setEdUnit] = useState('unit');
  const [edPackUnit, setEdPackUnit] = useState('Box');
  const [edUnitsPerBox, setEdUnitsPerBox] = useState('');
  const [edCost, setEdCost] = useState('0');
  const [edSell, setEdSell] = useState('0');
  const [edReorder, setEdReorder] = useState('5');
  const [edSupplier, setEdSupplier] = useState('');
  const [edSupplierContact, setEdSupplierContact] = useState('');
  const [edExpiry, setEdExpiry] = useState('');
  const [edImageDataUrl, setEdImageDataUrl] = useState('');
  const [previewProductImg, setPreviewProductImg] = useState<string | null>(null);

  const getUnitCostPerUsageUnit = (item: InventoryItem) => {
    const perBox = item.unitsPerBox && item.unitsPerBox > 1 ? item.unitsPerBox : 1;
    return item.unitCostUsd / perBox;
  };

  const formatStockDisplay = (item: InventoryItem) => {
    const unitLabel = item.unit || 'unit';
    const packLabel = item.packUnit?.trim() || 'Box';
    if (item.unitsPerBox && item.unitsPerBox > 1) {
      const boxes = Math.floor(item.stockQty / item.unitsPerBox);
      const rem = item.stockQty % item.unitsPerBox;
      const breakdown = rem > 0 ? `${boxes} ${packLabel} + ${rem} ${unitLabel}` : `${boxes} ${packLabel}`;
      return `${item.stockQty} ${unitLabel} (${breakdown})`;
    }
    return unitLabel !== 'unit' ? `${item.stockQty} ${unitLabel}` : String(item.stockQty);
  };

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const loadData = useCallback(async () => {
    const [inv, logs, cats] = await Promise.all([
      services.inventory.listAll(),
      services.inventory.listUsageLogs(),
      services.inventory.listInventoryCategories(),
    ]);
    setInventory(inv);
    setUsageLogs(logs);
    setCategories(cats);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const lowStockItems = useMemo(
    () => inventory.filter((i) => i.stockQty <= i.reorderLevel),
    [inventory]
  );

  const subcategories = useMemo(
    () =>
      Array.from(
        new Set(
          inventory
            .filter((i) => !catFilter || i.category === catFilter)
            .map((i) => i.subcategory?.trim())
            .filter((s): s is string => Boolean(s))
        )
      ).sort(),
    [inventory, catFilter]
  );

  const filteredInventory = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventory.filter((item) => {
      if (catFilter && item.category !== catFilter) return false;
      if (subcatFilter && item.subcategory !== subcatFilter) return false;
      if (stockFilter === 'low' && item.stockQty > item.reorderLevel) return false;
      if (stockFilter === 'out' && item.stockQty > 0) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.brandName ?? '').toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        (item.category ?? '').toLowerCase().includes(q) ||
        (item.subcategory ?? '').toLowerCase().includes(q) ||
        (item.packageSize ?? '').toLowerCase().includes(q)
      );
    });
  }, [inventory, search, catFilter, subcatFilter, stockFilter]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return usageLogs.filter((log) => {
      if (sourceFilter !== 'all' && log.sourceType !== sourceFilter) return false;
      if (fromDate && log.date < fromDate) return false;
      if (toDate && log.date > toDate) return false;
      if (!q) return true;
      return (
        log.itemName.toLowerCase().includes(q) ||
        log.sku.toLowerCase().includes(q) ||
        log.sourceName.toLowerCase().includes(q) ||
        (log.patientName ?? '').toLowerCase().includes(q) ||
        (log.invoiceNumber ?? '').toLowerCase().includes(q)
      );
    });
  }, [usageLogs, sourceFilter, fromDate, toDate, search]);

  const handleManualDeduct = async (e: FormEvent) => {
    e.preventDefault();
    if (!deductItem) return;
    const qty = Math.max(1, Number(deductQty) || 1);
    await services.inventory.deductStock(deductItem.id, qty, {
      sourceType: 'manual',
      sourceName: deductReason.trim() || 'Manual Usage',
      staffName: user?.name,
    });
    const itemName = deductItem.name;
    setDeductItem(null);
    setDeductQty('1');
    setDeductReason('');
    await loadData();
    showToast(`Deducted ${qty} from ${itemName}`);
  };

  const handleQuickRestock = async (e: FormEvent) => {
    e.preventDefault();
    if (!restockItem) return;
    const rawQty = Math.max(1, Number(restockQty) || 1);
    const perBox = restockItem.unitsPerBox && restockItem.unitsPerBox > 1 ? restockItem.unitsPerBox : 1;
    const qty = restockBy === 'boxes' ? rawQty * perBox : rawQty;
    const unitLabel = restockItem.unit || 'unit';
    const packLabel = restockItem.packUnit?.trim() || 'Box';
    const defaultNote =
      restockBy === 'boxes' && perBox > 1
        ? `Restocked ${rawQty} ${packLabel} (${qty} ${unitLabel}) on ${formatDateDdMmYyyy(getTodayIso())}`
        : `Restocked on ${formatDateDdMmYyyy(getTodayIso())}`;
    const parsedCost = restockCost.trim() !== '' ? Math.max(0, Number(restockCost) || 0) : undefined;
    await services.inventory.stockIn(
      restockItem.id,
      qty,
      restockExpiry || undefined,
      restockNote.trim() || defaultNote,
      parsedCost,
      restockBatch.trim() || undefined
    );
    const itemName = restockItem.name;
    setRestockItem(null);
    setRestockQty('10');
    setRestockBy('units');
    setRestockCost('');
    setRestockBatch('');
    setRestockExpiry('');
    setRestockNote('');
    await loadData();
    showToast(`Added +${qty} ${unitLabel} to ${itemName}`);
  };

  const openEditModal = (item: InventoryItem) => {
    setEditItem(item);
    setEdSku(item.sku);
    setEdName(item.name);
    setEdBrandName(item.brandName ?? '');
    setEdCategory(item.category ?? '');
    setEdSubcategory(item.subcategory ?? '');
    setEdSize(item.packageSize ?? '');
    setEdUnit(item.unit || 'unit');
    setEdPackUnit(item.packUnit?.trim() || 'Box');
    setEdUnitsPerBox(item.unitsPerBox && item.unitsPerBox > 1 ? String(item.unitsPerBox) : '');
    setEdCost(String(item.unitCostUsd));
    setEdSell(String(item.retailPriceUsd ?? 0));
    setEdReorder(String(item.reorderLevel));
    setEdSupplier(item.supplier ?? '');
    setEdSupplierContact(item.supplierContact ?? '');
    setEdExpiry(item.expiryDate ?? '');
    setEdImageDataUrl(item.imageDataUrl ?? '');
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editItem || !edName.trim()) return;
    const parsedPerBox = Math.floor(Number(edUnitsPerBox) || 0);
    await services.inventory.updateItem(editItem.id, {
      sku: edSku.trim() || editItem.sku,
      name: edName.trim(),
      brandName: edBrandName.trim() || undefined,
      category: edCategory.trim() || undefined,
      subcategory: edSubcategory.trim() || undefined,
      packageSize: edSize.trim() || undefined,
      unit: edUnit.trim() || 'unit',
      packUnit: parsedPerBox > 1 ? edPackUnit.trim() || 'Box' : undefined,
      unitsPerBox: parsedPerBox > 1 ? parsedPerBox : undefined,
      unitCostUsd: Math.max(0, Number(edCost) || 0),
      retailPriceUsd: Math.max(0, Number(edSell) || 0),
      reorderLevel: Math.max(0, Number(edReorder) || 0),
      supplier: edSupplier.trim() || undefined,
      supplierContact: edSupplierContact.trim() || undefined,
      expiryDate: edExpiry || undefined,
      imageDataUrl: edImageDataUrl || undefined,
    });
    const updatedName = edName.trim();
    setEditItem(null);
    await loadData();
    showToast(`Updated ${updatedName}`);
  };

  const openAddModal = () => {
    setAddSku('');
    setAddName('');
    setAddBrandName('');
    setAddCategory('');
    setAddSubcategory('');
    setAddSize('');
    setAddUnit('unit');
    setAddPackUnit('Box');
    setAddUnitsPerBox('');
    setAddStockQty('0');
    setAddBatch('');
    setAddCost('0');
    setAddSell('0');
    setAddReorder('5');
    setAddSupplier('');
    setAddSupplierContact('');
    setAddExpiry('');
    setAddImageDataUrl('');
    setShowAddModal(true);
  };

  const handleCreateProduct = async (e: FormEvent) => {
    e.preventDefault();
    if (!addName.trim()) return;
    const parsedPerBox = Math.floor(Number(addUnitsPerBox) || 0);
    const created = await services.inventory.createItem({
      sku: addSku.trim() || `SKU-${Date.now().toString().slice(-5)}`,
      name: addName.trim(),
      brandName: addBrandName.trim() || undefined,
      category: addCategory.trim() || undefined,
      subcategory: addSubcategory.trim() || undefined,
      packageSize: addSize.trim() || undefined,
      unit: addUnit.trim() || 'unit',
      packUnit: parsedPerBox > 1 ? addPackUnit.trim() || 'Box' : undefined,
      unitsPerBox: parsedPerBox > 1 ? parsedPerBox : undefined,
      stockQty: Math.max(0, Number(addStockQty) || 0),
      reorderLevel: Math.max(0, Number(addReorder) || 0),
      unitCostUsd: Math.max(0, Number(addCost) || 0),
      retailPriceUsd: Math.max(0, Number(addSell) || 0),
      supplier: addSupplier.trim() || undefined,
      supplierContact: addSupplierContact.trim() || undefined,
      expiryDate: addExpiry || undefined,
      imageDataUrl: addImageDataUrl || undefined,
      batchNumber: addBatch.trim() || undefined,
    });
    setShowAddModal(false);
    await loadData();
    showToast(`Added ${created.name}`);
  };

  const handleExportStockXlsx = () => {
    const headers = [
      'SKU',
      'Product Name',
      'Brand Name',
      'Category',
      'Subcategory',
      'Purchase Unit',
      'Cost per Pack ($)',
      'Unit per Pack',
      'Base Unit',
      'Cost per Base Unit ($)',
      'Remaining Stock',
      'Reorder Level',
      'Selling Price ($)',
      'Lot #',
      'Expiry Date',
      'Supplier',
      'Supplier Contact',
      'Stock Value ($)',
    ];
    const rows = filteredInventory.map((it) => {
      const uCost = getUnitCostPerUsageUnit(it);
      const activeLots = (it.batches ?? [])
        .filter((b) => b.qtyRemaining > 0)
        .sort((a, b) => a.receivedAt.localeCompare(b.receivedAt))
        .map((b) => b.batchNumber);
      const fallbackLots =
        activeLots.length > 0
          ? activeLots
          : (it.batches ?? [])
              .sort((a, b) => a.receivedAt.localeCompare(b.receivedAt))
              .map((b) => b.batchNumber);
      const lotStr = Array.from(new Set(fallbackLots.filter(Boolean))).join(', ');

      return [
        it.sku,
        it.name,
        it.brandName ?? '',
        it.category ?? '',
        it.subcategory ?? '',
        it.packUnit?.trim() || 'Box',
        Number(it.unitCostUsd.toFixed(2)),
        it.unitsPerBox ?? 1,
        it.unit || 'unit',
        Number(uCost.toFixed(2)),
        it.stockQty,
        it.reorderLevel,
        Number((it.retailPriceUsd ?? 0).toFixed(2)),
        lotStr,
        it.expiryDate ? formatDateDdMmYyyy(it.expiryDate) : '',
        it.supplier ?? '',
        it.supplierContact ?? '',
        Number((it.stockQty * uCost).toFixed(2)),
      ];
    });
    const aoa = [headers, ...rows];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = headers.map((h, i) => ({
      wch: Math.min(40, aoa.reduce((m, r) => Math.max(m, String(r[i] ?? '').length), h.length) + 4),
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Inventory Stock');
    XLSX.writeFile(wb, `Clinic_Inventory_${getTodayIso()}.xlsx`);
    showToast('Exported Inventory Excel');
  };

  const parseExcelDateToIso = (raw: string): string | undefined => {
    const trimmed = raw.trim();
    if (!trimmed) return undefined;
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    const dmy = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (dmy) {
      const dd = dmy[1].padStart(2, '0');
      const mm = dmy[2].padStart(2, '0');
      const yyyy = dmy[3];
      return `${yyyy}-${mm}-${dd}`;
    }
    if (/^\d{5}(\.\d+)?$/.test(trimmed)) {
      const parsed = XLSX.SSF.parse_date_code(Number(trimmed));
      if (parsed && parsed.y && parsed.m && parsed.d) {
        return `${String(parsed.y).padStart(4, '0')}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
      }
    }
    return undefined;
  };

  const parseMoneyOrNumber = (raw: string): number | undefined => {
    const clean = raw.replace(/[$,\s]/g, '');
    if (!clean) return undefined;
    const n = Number(clean);
    return Number.isFinite(n) ? n : undefined;
  };

  const handleImportStockXlsx = async (file: File) => {
    const rows = await parseSpreadsheetFile(file);
    if (rows.length === 0) {
      showToast('Spreadsheet is empty');
      return;
    }
    const existingList = [...inventory];
    let createdCount = 0;
    let updatedCount = 0;

    for (const r of rows) {
      const name = pickField(r, ['Product Name', 'Product', 'Name', 'product_name']);
      if (!name) continue;

      const rawSku = pickField(r, ['SKU', 'sku']);
      const brandName = pickField(r, ['Brand Name', 'Brand', 'brand_name']) || undefined;
      const category = pickField(r, ['Category', 'category']) || undefined;
      const subcategory = pickField(r, ['Subcategory', 'subcategory']) || undefined;
      const rawPackUnit = pickField(r, ['Purchase Unit', 'Pack Unit', 'pack_unit']);
      const rawUnitsPerPack = parseMoneyOrNumber(
        pickField(r, ['Unit per Pack', 'Units per Pack', 'Units / Box', 'units_per_pack'])
      );
      const unitsPerPack = rawUnitsPerPack && rawUnitsPerPack > 1 ? Math.floor(rawUnitsPerPack) : 1;
      const baseUnit =
        pickField(r, ['Base Unit', 'Usage Unit', 'Unit', 'base_unit']) || 'unit';

      const costPerPackRaw = parseMoneyOrNumber(
        pickField(r, ['Cost per Pack ($)', 'Cost per Pack', 'Box Cost ($)', 'Cost ($)', 'unit_cost'])
      );
      const costPerBaseRaw = parseMoneyOrNumber(
        pickField(r, ['Cost per Base Unit ($)', 'Cost per Base Unit', 'Unit Cost ($)'])
      );
      const unitCostUsd =
        costPerPackRaw !== undefined
          ? Math.max(0, costPerPackRaw)
          : costPerBaseRaw !== undefined
          ? Math.max(0, costPerBaseRaw * unitsPerPack)
          : 0;

      const remainingStockRaw = parseMoneyOrNumber(
        pickField(r, ['Remaining Stock', 'Initial Stock', 'Stock', 'stock_qty'])
      );
      const stockQty = Math.max(0, remainingStockRaw ?? 0);

      const reorderRaw = parseMoneyOrNumber(
        pickField(r, ['Reorder Level', 'Reorder', 'reorder_level'])
      );
      const reorderLevel = Math.max(0, reorderRaw ?? 5);

      const sellRaw = parseMoneyOrNumber(
        pickField(r, ['Selling Price ($)', 'Selling Price', 'Retail Price ($)', 'Price'])
      );
      const retailPriceUsd = Math.max(0, sellRaw ?? 0);

      const lotStr = pickField(r, ['Lot #', 'Lot', 'Batch Number', 'Batch #', 'lot']);
      const firstLot = lotStr
        ? lotStr
            .split(',')[0]
            .trim()
        : undefined;
      const expiryDate = parseExcelDateToIso(
        pickField(r, ['Expiry Date', 'Expiry', 'expiry_date'])
      );
      const supplier = pickField(r, ['Supplier', 'supplier']) || undefined;
      const supplierContact =
        pickField(r, ['Supplier Contact', 'supplier_contact']) || undefined;

      const matched =
        (rawSku
          ? existingList.find((it) => it.sku.trim().toLowerCase() === rawSku.toLowerCase())
          : undefined) ||
        existingList.find((it) => it.name.trim().toLowerCase() === name.toLowerCase());

      if (matched) {
        await services.inventory.updateItem(matched.id, {
          sku: rawSku || matched.sku,
          name,
          brandName,
          category,
          subcategory,
          packUnit: rawPackUnit || (unitsPerPack > 1 ? 'Box' : undefined),
          unitsPerBox: unitsPerPack > 1 ? unitsPerPack : undefined,
          unit: baseUnit,
          unitCostUsd,
          stockQty,
          reorderLevel,
          retailPriceUsd,
          expiryDate,
          supplier,
          supplierContact,
        });
        updatedCount += 1;
      } else {
        const created = await services.inventory.createItem({
          sku: rawSku || `SKU-${Date.now().toString().slice(-5)}-${createdCount + 1}`,
          name,
          brandName,
          category,
          subcategory,
          packUnit: rawPackUnit || (unitsPerPack > 1 ? 'Box' : undefined),
          unitsPerBox: unitsPerPack > 1 ? unitsPerPack : undefined,
          unit: baseUnit,
          unitCostUsd,
          stockQty,
          reorderLevel,
          retailPriceUsd,
          expiryDate,
          supplier,
          supplierContact,
          batchNumber: firstLot,
        });
        existingList.push(created);
        createdCount += 1;
      }
    }

    await loadData();
    if (createdCount === 0 && updatedCount === 0) {
      showToast('No valid product rows found');
    } else {
      showToast(`Imported: ${createdCount} added, ${updatedCount} updated`);
    }
  };

  const handleExportUsageXlsx = () => {
    const headers = [
      'Date',
      'Time',
      'SKU',
      'Product',
      'Qty Used',
      'Remaining After',
      'Source Type',
      'Source / Service',
      'Invoice #',
      'Patient',
      'Staff',
    ];
    const rows = filteredLogs.map((l) => [
      formatDateDdMmYyyy(l.date),
      l.time,
      l.sku,
      l.itemName,
      l.qtyUsed,
      l.remainingAfter,
      l.sourceType,
      l.sourceName,
      l.invoiceNumber ?? '',
      l.patientName ?? '',
      l.staffName ?? '',
    ]);
    const aoa = [headers, ...rows];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = headers.map((h, colIdx) => {
      const maxLen = aoa.reduce(
        (max, r) => Math.max(max, String(r[colIdx] ?? '').length),
        h.length
      );
      return { wch: Math.min(45, maxLen + 4) };
    });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Usage Log');
    XLSX.writeFile(wb, 'Inventory_Usage_Report.xlsx');
    showToast('Usage report exported to Inventory_Usage_Report.xlsx');
  };

  const activeProduct = useMemo(
    () => (detailProductId ? inventory.find((i) => i.id === detailProductId) ?? null : null),
    [detailProductId, inventory]
  );

  const activeProductLogs = useMemo(
    () => (activeProduct ? usageLogs.filter((l) => l.inventoryId === activeProduct.id) : []),
    [activeProduct, usageLogs]
  );

  const sharedModals = (
    <>
      <datalist id="pack-unit-options">
        <option value="Box" />
        <option value="Bottle" />
        <option value="Container" />
        <option value="Pack" />
        <option value="Carton" />
        <option value="Jar" />
      </datalist>
      {/* Add Product Modal */}
      <Modal
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        title={t('Add Product')}
        size="md"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setShowAddModal(false)}>
              {t('Cancel')}
            </button>
            <button type="submit" form="mgmt-add-item-form" className="btn btn-blue">
              {t('Save')}
            </button>
          </>
        }
      >
        <form id="mgmt-add-item-form" className="form-grid-2" onSubmit={handleCreateProduct}>
          <div className="form-group">
            <label>SKU</label>
            <input
              className="input mono"
              placeholder="e.g. SKB-11"
              value={addSku}
              onChange={(e) => setAddSku(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label>{t('Product Name')} *</label>
            <input
              className="input"
              required
              placeholder="e.g. NCTF 135HA"
              value={addName}
              onChange={(e) => setAddName(e.target.value)}
            />
          </div>
          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label>{t('Brand Name')} <span style={{ fontWeight: 400, color: 'var(--text-muted)', fontSize: 11.5 }}>({t('Displayed to customers in Charge & Checkout')})</span></label>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                className="input"
                style={{ flex: 1 }}
                placeholder="Customer-facing brand name"
                value={addBrandName}
                onChange={(e) => setAddBrandName(e.target.value)}
              />
              <button
                type="button"
                className="btn"
                title={t('Same as Product Name')}
                onClick={() => setAddBrandName(addName)}
                style={{ flexShrink: 0, padding: '0 10px' }}
              >
                <Copy size={14} />
              </button>
            </div>
          </div>
          <div className="form-group">
            <label>{t('Category')}</label>
            <input
              className="input"
              placeholder="e.g. Skinbooster, Skincare, Oral"
              value={addCategory}
              onChange={(e) => setAddCategory(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label>{t('Subcategory')}</label>
            <input
              className="input"
              placeholder="e.g. Vial, Cream, Oral"
              value={addSubcategory}
              onChange={(e) => setAddSubcategory(e.target.value)}
            />
          </div>
          <div
            style={{
              gridColumn: '1 / -1',
              padding: 12,
              borderRadius: 10,
              border: '1px solid var(--border-color)',
              background: 'var(--bg-surface-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <strong style={{ fontSize: 12.5 }}>
              {t('Packaging & Cost')}
            </strong>
            <div className="form-grid-2">
              <div className="form-group">
                <label>{t('Purchase Unit')}</label>
                <input
                  className="input"
                  list="pack-unit-options"
                  placeholder="e.g. Box, Bottle, Case, Pack"
                  value={addPackUnit}
                  onChange={(e) => setAddPackUnit(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>{t('Cost per Pack ($)')}</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  className="input mono"
                  value={addCost}
                  onChange={(e) => setAddCost(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>{t('Unit per Pack')}</label>
                <input
                  type="number"
                  min="1"
                  className="input mono"
                  placeholder="1 if single item (e.g. 5, 500, 24)"
                  value={addUnitsPerBox}
                  onChange={(e) => setAddUnitsPerBox(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>{t('Base Unit')}</label>
                <input
                  className="input mono"
                  placeholder="e.g. vial, capsule, piece, mL"
                  value={addUnit}
                  onChange={(e) => setAddUnit(e.target.value)}
                />
              </div>
            </div>
            {Number(addCost) > 0 && (
              <div className="mono" style={{ fontSize: 12, color: '#059669', fontWeight: 600 }}>
                = {formatUsd(Number(addCost) / Math.max(1, Math.floor(Number(addUnitsPerBox) || 1)))} / {addUnit.trim() || 'unit'}
                {Number(addUnitsPerBox) > 1 ? ` (${Math.floor(Number(addUnitsPerBox))} ${addUnit.trim() || 'unit'} per ${addPackUnit.trim() || 'Box'})` : ''}
              </div>
            )}
          </div>
          <div className="form-group">
            <label>{t('Initial Stock')} ({addUnit.trim() || 'unit'})</label>
            <input
              type="number"
              min="0"
              className="input mono"
              value={addStockQty}
              onChange={(e) => setAddStockQty(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label>{t('Reorder Level')}</label>
            <input
              type="number"
              min="0"
              className="input mono"
              value={addReorder}
              onChange={(e) => setAddReorder(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label>{t('Selling Price ($)')}</label>
            <input
              type="number"
              step="0.01"
              min="0"
              className="input mono"
              value={addSell}
              onChange={(e) => setAddSell(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label>{t('Lot #')}</label>
            <input
              className="input mono"
              placeholder="e.g. LOT-2026-01"
              value={addBatch}
              onChange={(e) => setAddBatch(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label>{t('Expiry Date')}</label>
            <DatePicker value={addExpiry} onChange={setAddExpiry} />
          </div>
          <div className="form-group">
            <label>{t('Supplier')}</label>
            <input
              className="input"
              value={addSupplier}
              onChange={(e) => setAddSupplier(e.target.value)}
            />
          </div>
          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label>{t('Supplier Contact')}</label>
            <input
              className="input mono"
              placeholder="Phone / Telegram / Email"
              value={addSupplierContact}
              onChange={(e) => setAddSupplierContact(e.target.value)}
            />
          </div>
          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label>{t('Product Image')}</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              {addImageDataUrl && (
                <img
                  src={addImageDataUrl}
                  alt="Product preview"
                  style={{ width: 48, height: 48, borderRadius: 8, objectFit: 'cover', border: '1px solid var(--border-color)' }}
                />
              )}
              <label className="btn btn-sm" style={{ cursor: 'pointer' }}>
                <ImagePlus size={14} />
                {addImageDataUrl ? t('Change Image') : t('Upload Image')}
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') setAddImageDataUrl(reader.result);
                    };
                    reader.readAsDataURL(f);
                  }}
                />
              </label>
              {addImageDataUrl && (
                <button type="button" className="btn btn-sm" onClick={() => setAddImageDataUrl('')}>
                  {t('Remove')}
                </button>
              )}
            </div>
          </div>
        </form>
      </Modal>

      {/* Edit Product Modal */}
      <Modal
        open={Boolean(editItem)}
        onClose={() => setEditItem(null)}
        title={t('Edit')}
        subtitle={editItem?.name}
        size="md"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setEditItem(null)}>
              {t('Cancel')}
            </button>
            <button type="submit" form="mgmt-edit-item-form" className="btn btn-blue">
              {t('Save Changes')}
            </button>
          </>
        }
      >
        <form id="mgmt-edit-item-form" className="form-grid-2" onSubmit={handleSaveEdit}>
          <div className="form-group">
            <label>SKU</label>
            <input
              className="input mono"
              value={edSku}
              onChange={(e) => setEdSku(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label>{t('Product Name')} *</label>
            <input
              className="input"
              required
              value={edName}
              onChange={(e) => setEdName(e.target.value)}
            />
          </div>
          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label>{t('Brand Name')} <span style={{ fontWeight: 400, color: 'var(--text-muted)', fontSize: 11.5 }}>({t('Displayed to customers in Charge & Checkout')})</span></label>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                className="input"
                style={{ flex: 1 }}
                placeholder="Customer-facing brand name"
                value={edBrandName}
                onChange={(e) => setEdBrandName(e.target.value)}
              />
              <button
                type="button"
                className="btn"
                title={t('Same as Product Name')}
                onClick={() => setEdBrandName(edName)}
                style={{ flexShrink: 0, padding: '0 10px' }}
              >
                <Copy size={14} />
              </button>
            </div>
          </div>
          <div className="form-group">
            <label>{t('Category')}</label>
            <input
              className="input"
              placeholder="e.g. Haircare, Skincare, Oral"
              value={edCategory}
              onChange={(e) => setEdCategory(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label>{t('Subcategory')}</label>
            <input
              className="input"
              placeholder="e.g. Oral, Shampoo, Cream"
              value={edSubcategory}
              onChange={(e) => setEdSubcategory(e.target.value)}
            />
          </div>
          <div
            style={{
              gridColumn: '1 / -1',
              padding: 12,
              borderRadius: 10,
              border: '1px solid var(--border-color)',
              background: 'var(--bg-surface-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <strong style={{ fontSize: 12.5 }}>
              {t('Packaging & Cost')}
            </strong>
            <div className="form-grid-2">
              <div className="form-group">
                <label>{t('Purchase Unit')}</label>
                <input
                  className="input"
                  list="pack-unit-options"
                  placeholder="e.g. Box, Bottle, Case, Pack"
                  value={edPackUnit}
                  onChange={(e) => setEdPackUnit(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>{t('Cost per Pack ($)')}</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  className="input mono"
                  value={edCost}
                  onChange={(e) => setEdCost(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>{t('Unit per Pack')}</label>
                <input
                  type="number"
                  min="1"
                  className="input mono"
                  placeholder="1 if single item (e.g. 5, 500, 24)"
                  value={edUnitsPerBox}
                  onChange={(e) => setEdUnitsPerBox(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>{t('Base Unit')}</label>
                <input
                  className="input mono"
                  placeholder="e.g. vial, capsule, piece, mL"
                  value={edUnit}
                  onChange={(e) => setEdUnit(e.target.value)}
                />
              </div>
            </div>
            {Number(edCost) > 0 && (
              <div className="mono" style={{ fontSize: 12, color: '#059669', fontWeight: 600 }}>
                = {formatUsd(Number(edCost) / Math.max(1, Math.floor(Number(edUnitsPerBox) || 1)))} / {edUnit.trim() || 'unit'}
                {Number(edUnitsPerBox) > 1 ? ` (${Math.floor(Number(edUnitsPerBox))} ${edUnit.trim() || 'unit'} per ${edPackUnit.trim() || 'Box'})` : ''}
              </div>
            )}
          </div>
          <div className="form-group">
            <label>{t('Reorder Level')}</label>
            <input
              type="number"
              min="0"
              className="input mono"
              value={edReorder}
              onChange={(e) => setEdReorder(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label>{t('Selling Price ($)')}</label>
            <input
              type="number"
              step="0.01"
              min="0"
              className="input mono"
              value={edSell}
              onChange={(e) => setEdSell(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label>{t('Expiry Date')}</label>
            <DatePicker value={edExpiry} onChange={setEdExpiry} />
          </div>
          <div className="form-group">
            <label>{t('Supplier')}</label>
            <input
              className="input"
              value={edSupplier}
              onChange={(e) => setEdSupplier(e.target.value)}
            />
          </div>
          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label>{t('Supplier Contact')}</label>
            <input
              className="input mono"
              placeholder="Phone / Telegram / Email"
              value={edSupplierContact}
              onChange={(e) => setEdSupplierContact(e.target.value)}
            />
          </div>
          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label>{t('Product Image')}</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              {edImageDataUrl && (
                <img
                  src={edImageDataUrl}
                  alt="Product preview"
                  style={{ width: 48, height: 48, borderRadius: 8, objectFit: 'cover', border: '1px solid var(--border-color)' }}
                />
              )}
              <label className="btn btn-sm" style={{ cursor: 'pointer' }}>
                <ImagePlus size={14} />
                {edImageDataUrl ? t('Change Image') : t('Upload Image')}
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') setEdImageDataUrl(reader.result);
                    };
                    reader.readAsDataURL(f);
                  }}
                />
              </label>
              {edImageDataUrl && (
                <button type="button" className="btn btn-sm" onClick={() => setEdImageDataUrl('')}>
                  {t('Remove')}
                </button>
              )}
            </div>
          </div>
        </form>
      </Modal>

      {/* Manual Deduct Modal */}
      <Modal
        open={Boolean(deductItem)}
        onClose={() => setDeductItem(null)}
        title={t('Record Product Usage')}
        subtitle={deductItem ? `${deductItem.name} (Remaining: ${deductItem.stockQty})` : undefined}
        size="sm"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setDeductItem(null)}>
              {t('Cancel')}
            </button>
            <button type="submit" form="manual-deduct-form" className="btn btn-blue">
              {t('Deduct')}
            </button>
          </>
        }
      >
        <form
          id="manual-deduct-form"
          style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
          onSubmit={handleManualDeduct}
        >
          <div className="form-group">
            <label>{t('Qty Used')}</label>
            <input
              type="number"
              min="1"
              max={deductItem?.stockQty ?? 1}
              className="input mono"
              value={deductQty}
              onChange={(e) => setDeductQty(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label>{t('Reason / Note')}</label>
            <input
              className="input"
              placeholder="e.g. Clinic room usage, damaged vial"
              value={deductReason}
              onChange={(e) => setDeductReason(e.target.value)}
            />
          </div>
        </form>
      </Modal>

      {/* Quick Restock Modal */}
      <Modal
        open={Boolean(restockItem)}
        onClose={() => setRestockItem(null)}
        title={t('Stock In')}
        subtitle={restockItem ? `${restockItem.name} (Current: ${restockItem.stockQty})` : undefined}
        size="sm"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setRestockItem(null)}>
              {t('Cancel')}
            </button>
            <button type="submit" form="quick-restock-form" className="btn btn-blue">
              {t('Save')}
            </button>
          </>
        }
      >
        <form
          id="quick-restock-form"
          style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
          onSubmit={handleQuickRestock}
        >
          {restockItem?.unitsPerBox && restockItem.unitsPerBox > 1 && (
            <div className="form-group">
              <label>{t('Restock By')}</label>
              <div className="segmented" style={{ width: '100%' }}>
                <button
                  type="button"
                  className={`segmented-btn ${restockBy === 'boxes' ? 'active' : ''}`}
                  style={{ flex: 1 }}
                  onClick={() => {
                    setRestockBy('boxes');
                    setRestockQty('1');
                  }}
                >
                  {restockItem.packUnit?.trim() || 'Box'} (×{restockItem.unitsPerBox} {restockItem.unit || 'unit'})
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${restockBy === 'units' ? 'active' : ''}`}
                  style={{ flex: 1 }}
                  onClick={() => {
                    setRestockBy('units');
                    setRestockQty(String(restockItem.unitsPerBox));
                  }}
                >
                  {t('Units')} ({restockItem.unit || 'unit'})
                </button>
              </div>
            </div>
          )}
          <div className="form-group">
            <label>
              {t('Quantity Added')}
              {restockItem?.unitsPerBox && restockItem.unitsPerBox > 1 && restockBy === 'boxes'
                ? ` = ${(Math.max(1, Number(restockQty) || 1) * restockItem.unitsPerBox)} ${restockItem.unit || 'unit'}`
                : restockItem?.unit && restockItem.unit !== 'unit'
                  ? ` (${restockItem.unit})`
                  : ''}
            </label>
            <input
              type="number"
              min="1"
              className="input mono"
              value={restockQty}
              onChange={(e) => setRestockQty(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label>
              {restockItem?.unitsPerBox && restockItem.unitsPerBox > 1
                ? `${t('Cost')} / ${restockItem.packUnit?.trim() || 'Box'} ($)`
                : `${t('Cost')} ($)`}
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              className="input mono"
              placeholder="0.00"
              value={restockCost}
              onChange={(e) => setRestockCost(e.target.value)}
            />
            {restockItem?.unitsPerBox && restockItem.unitsPerBox > 1 && Number(restockCost) > 0 && (
              <span className="mono" style={{ fontSize: 11, color: '#059669' }}>
                = {formatUsd(Number(restockCost) / restockItem.unitsPerBox)} / {restockItem.unit || 'unit'}
              </span>
            )}
          </div>
          <div className="form-group">
            <label>{t('Batch Number')}</label>
            <input
              className="input mono"
              placeholder="e.g. B-2026-01"
              value={restockBatch}
              onChange={(e) => setRestockBatch(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label>{t('New Expiry')}</label>
            <DatePicker value={restockExpiry} onChange={setRestockExpiry} />
          </div>
          <div className="form-group">
            <label>{t('Note')}</label>
            <input
              className="input"
              placeholder="e.g. Supplier delivery"
              value={restockNote}
              onChange={(e) => setRestockNote(e.target.value)}
            />
          </div>
        </form>
      </Modal>
    </>
  );

  if (privacyLock.hidden) {
    return (
      <PagePrivacyHiddenView
        title="Inventory Information Hidden"
        lockState={privacyLock}
      />
    );
  }

  // STOCK VALUE BREAKDOWN VIEW (/inventory-management/stock-value)
  if (detailProductId === 'stock-value') {
    const totalValue = inventory.reduce(
      (s, i) => s + i.stockQty * getUnitCostPerUsageUnit(i),
      0
    );
    const palette = [
      '#2563eb',
      '#059669',
      '#d97706',
      '#7c3aed',
      '#e11d48',
      '#0891b2',
      '#65a30d',
      '#ea580c',
      '#4f46e5',
      '#be185d',
    ];
    const catMap = new Map<string, { category: string; value: number; count: number }>();
    const getGroupKey = (item: InventoryItem) =>
      valueGroupBy === 'subcategory'
        ? item.subcategory?.trim() || 'Uncategorized'
        : item.category?.trim() || 'Uncategorized';
    for (const item of inventory) {
      const cat = getGroupKey(item);
      const cur = catMap.get(cat) ?? { category: cat, value: 0, count: 0 };
      cur.value += item.stockQty * getUnitCostPerUsageUnit(item);
      cur.count += 1;
      catMap.set(cat, cur);
    }
    const catRows = Array.from(catMap.values())
      .sort((a, b) => b.value - a.value)
      .map((c, idx) => ({
        ...c,
        color: palette[idx % palette.length],
        pct: totalValue > 0 ? (c.value / totalValue) * 100 : 0,
      }));

    // Build SVG pie slices
    const cx = 110;
    const cy = 110;
    const r = 90;
    let startAngle = -Math.PI / 2;
    const slices = catRows
      .filter((c) => c.value > 0)
      .map((c) => {
        const angle = totalValue > 0 ? (c.value / totalValue) * Math.PI * 2 : 0;
        const endAngle = startAngle + angle;
        const x1 = cx + r * Math.cos(startAngle);
        const y1 = cy + r * Math.sin(startAngle);
        const x2 = cx + r * Math.cos(endAngle);
        const y2 = cy + r * Math.sin(endAngle);
        const largeArc = angle > Math.PI ? 1 : 0;
        const d =
          angle >= Math.PI * 2 - 0.0001
            ? `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z`
            : `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
        startAngle = endAngle;
        return { ...c, d };
      });

    const visibleItems = inventory
      .filter((i) => !valueCategoryFilter || getGroupKey(i) === valueCategoryFilter)
      .sort(
        (a, b) =>
          b.stockQty * getUnitCostPerUsageUnit(b) - a.stockQty * getUnitCostPerUsageUnit(a)
      );

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div>
          <button
            type="button"
            className="btn"
            onClick={() => navigate('/inventory-management')}
          >
            <ArrowLeft size={14} />
            {t('Back to Inventory Management')}
          </button>
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <div>
            <h2 className="serif" style={{ margin: 0, fontSize: 26, fontWeight: 700 }}>
              {t('Stock Value Breakdown')}
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
              {inventory.length} {t('TOTAL PRODUCTS')} · {catRows.length} {t('Category')}
            </p>
          </div>
          <div className="card" style={{ padding: '10px 18px', textAlign: 'right' }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>
              {t('STOCK VALUE')}
            </div>
            <div className="mono" style={{ fontSize: 24, fontWeight: 800, color: '#059669' }}>
              {formatUsd(totalValue)}
            </div>
          </div>
        </div>

        {/* Pie Chart + Category Legend */}
        <div
          className="card"
          style={{
            padding: 20,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: 24,
            alignItems: 'center',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            {totalValue <= 0 ? (
              <div
                style={{
                  width: 220,
                  height: 220,
                  borderRadius: '50%',
                  background: 'var(--bg-surface-subtle)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--text-muted)',
                  fontSize: 13,
                }}
              >
                $0.00
              </div>
            ) : (
              <svg width={220} height={220} viewBox="0 0 220 220">
                {slices.map((s) => (
                  <path
                    key={s.category}
                    d={s.d}
                    fill={s.color}
                    stroke="var(--bg-surface)"
                    strokeWidth={2}
                    style={{
                      cursor: 'pointer',
                      opacity:
                        !valueCategoryFilter || valueCategoryFilter === s.category ? 1 : 0.35,
                      transition: 'opacity 0.15s',
                    }}
                    onClick={() =>
                      setValueCategoryFilter((prev) =>
                        prev === s.category ? '' : s.category
                      )
                    }
                  >
                    <title>
                      {s.category}: {formatUsd(s.value)} ({s.pct.toFixed(1)}%)
                    </title>
                  </path>
                ))}
                <circle cx={cx} cy={cy} r={48} fill="var(--bg-surface)" />
                <text
                  x={cx}
                  y={cy - 4}
                  textAnchor="middle"
                  fontSize={11}
                  fontWeight={700}
                  fill="var(--text-muted)"
                >
                  TOTAL
                </text>
                <text
                  x={cx}
                  y={cy + 14}
                  textAnchor="middle"
                  fontSize={14}
                  fontWeight={800}
                  fill="var(--text-primary)"
                >
                  {formatUsd(totalValue)}
                </text>
              </svg>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
              <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-muted)' }}>
                {valueGroupBy === 'subcategory' ? t('Subcategory') : t('Category')} ({catRows.length})
              </span>
              <div className="segmented">
                <button
                  type="button"
                  className={`segmented-btn ${valueGroupBy === 'category' ? 'active' : ''}`}
                  onClick={() => {
                    setValueGroupBy('category');
                    setValueCategoryFilter('');
                  }}
                >
                  {t('Category')}
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${valueGroupBy === 'subcategory' ? 'active' : ''}`}
                  onClick={() => {
                    setValueGroupBy('subcategory');
                    setValueCategoryFilter('');
                  }}
                >
                  {t('Subcategory')}
                </button>
              </div>
            </div>
            {catRows.map((c) => {
              const active = valueCategoryFilter === c.category;
              return (
                <button
                  key={c.category}
                  type="button"
                  onClick={() =>
                    setValueCategoryFilter((prev) => (prev === c.category ? '' : c.category))
                  }
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '8px 12px',
                    borderRadius: 8,
                    border: active ? `1.5px solid ${c.color}` : '1px solid var(--border-color)',
                    background: active ? 'var(--bg-surface-subtle)' : 'var(--bg-surface)',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 3,
                        background: c.color,
                        flexShrink: 0,
                      }}
                    />
                    <span style={{ fontWeight: 600, fontSize: 13 }}>{c.category}</span>
                    <span className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      ({c.count})
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
                    <span className="mono" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {c.pct.toFixed(1)}%
                    </span>
                    <span className="mono" style={{ fontWeight: 700, fontSize: 13 }}>
                      {formatUsd(c.value)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Category Products Table */}
        <div className="card">
          <div className="card-header" style={{ flexWrap: 'wrap', gap: 8 }}>
            <h3 className="card-title">
              {valueCategoryFilter || t('All Categories')} ({visibleItems.length})
            </h3>
            {valueCategoryFilter && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setValueCategoryFilter('')}
              >
                {t('All Categories')}
              </button>
            )}
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>{t('Product Name')}</th>
                  <th>{t('Category')}</th>
                  <th style={{ textAlign: 'center' }}>{t('Remaining Stock')}</th>
                  <th style={{ textAlign: 'right' }}>{t('Cost')} ($)</th>
                  <th style={{ textAlign: 'right' }}>{t('STOCK VALUE')}</th>
                </tr>
              </thead>
              <tbody>
                {visibleItems.map((item) => (
                  <tr key={item.id}>
                    <td className="mono" style={{ fontWeight: 600 }}>{item.sku}</td>
                    <td>
                      <button
                        type="button"
                        onClick={() => navigate(`/inventory-management/${item.id}`)}
                        style={{
                          background: 'none',
                          border: 'none',
                          padding: 0,
                          color: 'var(--action-blue)',
                          fontWeight: 700,
                          cursor: 'pointer',
                          textDecoration: 'underline',
                        }}
                      >
                        {item.name}
                      </button>
                    </td>
                    <td>{item.category ?? '—'}</td>
                    <td className="mono" style={{ textAlign: 'center' }}>
                      {formatStockDisplay(item)}
                    </td>
                    <td className="mono" style={{ textAlign: 'right' }}>
                      {formatUsd(getUnitCostPerUsageUnit(item))}
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {' '}/ {item.unit || 'unit'}
                      </span>
                      {item.unitsPerBox && item.unitsPerBox > 1 && (
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          ({formatUsd(item.unitCostUsd)} / {item.packUnit?.trim() || 'Box'})
                        </div>
                      )}
                    </td>
                    <td className="mono" style={{ textAlign: 'right', fontWeight: 700, color: '#059669' }}>
                      {formatUsd(item.stockQty * getUnitCostPerUsageUnit(item))}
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

  // PRODUCT DETAIL VIEW (/inventory-management/:id)
  if (detailProductId && activeProduct) {
    const isOut = activeProduct.stockQty <= 0;
    const isLow = activeProduct.stockQty > 0 && activeProduct.stockQty <= activeProduct.reorderLevel;
    const totalUsedForProduct = activeProductLogs.reduce((s, l) => s + l.qtyUsed, 0);
    const restockHistory = activeProduct.stockHistory ?? [];

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {toast && <div className="toast-banner">{toast}</div>}

        <div>
          <button
            type="button"
            className="btn"
            onClick={() => navigate('/inventory-management')}
          >
            <ArrowLeft size={15} />
            {t('Back to Inventory Management')}
          </button>
        </div>

        {/* Product Header Card */}
        <div
          className="card"
          style={{
            padding: 20,
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 14,
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span className="badge badge-neutral mono">{activeProduct.sku}</span>
              {activeProduct.category && (
                <span className="badge badge-info">{activeProduct.category}</span>
              )}
              {activeProduct.subcategory && (
                <span className="badge badge-purple">{activeProduct.subcategory}</span>
              )}
              {activeProduct.expiryDate && (
                <span className="badge badge-warning mono">
                  {t('Expiry')}: {formatDateDdMmYyyy(activeProduct.expiryDate)}
                </span>
              )}
            </div>
            <h2 style={{ margin: '8px 0 0', fontSize: 24, fontWeight: 800 }}>
              {activeProduct.name}
            </h2>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn"
              style={{ color: '#dc2626', borderColor: 'rgba(220, 38, 38, 0.3)' }}
              onClick={async () => {
                if (
                  !window.confirm(
                    `Delete product "${activeProduct.name}" (${activeProduct.sku})?`
                  )
                ) {
                  return;
                }
                await services.inventory.deleteItem(activeProduct.id);
                navigate('/inventory-management');
              }}
            >
              <Trash2 size={14} />
              {t('Delete')}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => openEditModal(activeProduct)}
            >
              <Pen size={14} />
              {t('Edit')}
            </button>
            <button
              type="button"
              className="btn"
              disabled={activeProduct.stockQty <= 0}
              onClick={() => {
                setDeductItem(activeProduct);
                setDeductQty('1');
                setDeductReason('');
              }}
            >
              - {t('Deduct')}
            </button>
            <button
              type="button"
              className="btn btn-blue"
              onClick={() => {
                setRestockItem(activeProduct);
                if (activeProduct.unitsPerBox && activeProduct.unitsPerBox > 1) {
                  setRestockBy('boxes');
                  setRestockQty('1');
                } else {
                  setRestockBy('units');
                  setRestockQty('10');
                }
                setRestockCost(String(activeProduct.unitCostUsd ?? 0));
                setRestockBatch('');
                setRestockExpiry(activeProduct.expiryDate ?? '');
                setRestockNote('');
              }}
            >
              <Plus size={14} />
              {t('Restock')}
            </button>
          </div>
        </div>

        {/* 4 Summary Cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
            gap: 12,
          }}
        >
          <div className="card" style={{ padding: 16 }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)' }}>
              {t('Remaining Stock')}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 6 }}>
              <span
                className="mono"
                style={{
                  fontSize: 22,
                  fontWeight: 800,
                  color: isOut ? '#e11d48' : isLow ? '#d97706' : '#059669',
                }}
              >
                {formatStockDisplay(activeProduct)}
              </span>
              <span className={`badge ${isOut ? 'badge-danger' : isLow ? 'badge-warning' : 'badge-success'}`}>
                {isOut ? t('Out of Stock') : isLow ? t('Low Stock') : t('In Stock')}
              </span>
            </div>
            <div className="mono" style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
              {t('Reorder')}: {activeProduct.reorderLevel} · {t('Used (Logged)')}: {totalUsedForProduct}
            </div>
            {activeProduct.batches && activeProduct.batches.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 8 }}>
                {[...activeProduct.batches]
                  .sort((a, b) => a.receivedAt.localeCompare(b.receivedAt))
                  .map((b, idx) => (
                    <span
                      key={b.id}
                      className="badge mono"
                      style={{
                        fontSize: 11,
                        background: idx === 0 ? 'rgba(37, 99, 235, 0.12)' : 'var(--bg-surface-subtle)',
                        color: idx === 0 ? 'var(--action-blue)' : 'var(--text-secondary)',
                      }}
                    >
                      {b.batchNumber}: {b.qtyRemaining}
                    </span>
                  ))}
              </div>
            )}
          </div>

          <div className="card" style={{ padding: 16 }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)' }}>
              {t('Capsules / Size')}
            </div>
            <div className="mono" style={{ fontSize: 22, fontWeight: 800, marginTop: 6 }}>
              {activeProduct.packageSize ??
                (activeProduct.unit && activeProduct.unit !== 'unit' ? activeProduct.unit : '—')}
            </div>
          </div>

          <div className="card" style={{ padding: 16 }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)' }}>
              {t('Cost')} &amp; {t('Selling Price')}
            </div>
            <div className="mono" style={{ fontSize: 20, fontWeight: 800, marginTop: 6, color: 'var(--action-blue)' }}>
              {t('Sell')}: {formatUsd(activeProduct.retailPriceUsd ?? 0)}
            </div>
            <div className="mono" style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 4 }}>
              {activeProduct.unitsPerBox && activeProduct.unitsPerBox > 1
                ? `${t('Cost')}: ${formatUsd(activeProduct.unitCostUsd)} / ${activeProduct.packUnit?.trim() || 'Box'} (${formatUsd(getUnitCostPerUsageUnit(activeProduct))} / ${activeProduct.unit || 'unit'})`
                : `${t('Cost')}: ${formatUsd(activeProduct.unitCostUsd)}`}
            </div>
          </div>

          <div className="card" style={{ padding: 16 }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)' }}>
              {t('Supplier & Contact')}
            </div>
            <div style={{ fontSize: 16, fontWeight: 700, marginTop: 6 }}>
              {activeProduct.supplier ?? '—'}
            </div>
            <div
              className="mono"
              style={{
                fontSize: 12.5,
                color: 'var(--text-muted)',
                marginTop: 4,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <Phone size={12} />
              {activeProduct.supplierContact ?? '—'}
            </div>
          </div>
        </div>

        {/* Used Log Table */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">{t('Product Usage Log')} ({activeProductLogs.length})</h3>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>{t('Date & Time')}</th>
                  <th>{t('Batch Number')}</th>
                  <th style={{ textAlign: 'center' }}>{t('Qty Used')}</th>
                  <th style={{ textAlign: 'center' }}>{t('Remaining After')}</th>
                  <th>{t('Source')}</th>
                  <th>{t('Invoice #')}</th>
                  <th>{t('Patient')}</th>
                  <th style={{ textAlign: 'right' }}>{t('Action')}</th>
                </tr>
              </thead>
              <tbody>
                {activeProductLogs.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)' }}>
                      {t('No product usage recorded yet.')}
                    </td>
                  </tr>
                ) : (
                  activeProductLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="mono">{formatDateDdMmYyyy(log.date)} · {log.time}</td>
                      <td className="mono">{log.batchNumber ?? '—'}</td>
                      <td className="mono" style={{ textAlign: 'center', fontWeight: 700, color: '#dc2626' }}>
                        -{log.qtyUsed}
                      </td>
                      <td className="mono" style={{ textAlign: 'center', fontWeight: 700 }}>
                        {log.remainingAfter}
                      </td>
                      <td>
                        <span className="badge badge-neutral">{log.sourceName}</span>
                      </td>
                      <td className="mono">{log.invoiceNumber ?? '—'}</td>
                      <td>{log.patientName ?? '—'}</td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className="btn btn-icon btn-sm"
                          title={t('Delete')}
                          style={{ color: '#dc2626' }}
                          onClick={async () => {
                            if (
                              !window.confirm(
                                `Delete this usage log (-${log.qtyUsed})? ${log.qtyUsed} will be restored to stock.`
                              )
                            ) {
                              return;
                            }
                            await services.inventory.deleteUsageLog(log.id);
                            await loadData();
                            showToast(`Deleted usage log (+${log.qtyUsed} restored)`);
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Restock History Table */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">{t('Restock History')} ({restockHistory.length})</h3>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>{t('Date & Time')}</th>
                  <th>{t('Batch Number')}</th>
                  <th style={{ textAlign: 'center' }}>{t('Quantity Added')}</th>
                  <th style={{ textAlign: 'right' }}>{t('Cost')} ($)</th>
                  <th>{t('New Expiry')}</th>
                  <th>{t('Notes')}</th>
                  <th style={{ textAlign: 'right' }}>{t('Action')}</th>
                </tr>
              </thead>
              <tbody>
                {restockHistory.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)' }}>
                      {t('No restock history recorded yet.')}
                    </td>
                  </tr>
                ) : (
                  restockHistory.map((h) => (
                    <tr key={h.id}>
                      <td className="mono">{h.dateTime}</td>
                      <td className="mono">{h.batchNumber ?? '—'}</td>
                      <td className="mono" style={{ textAlign: 'center', fontWeight: 700, color: '#059669' }}>
                        +{h.qtyAdded}
                      </td>
                      <td className="mono" style={{ textAlign: 'right' }}>
                        {h.unitCostUsd !== undefined ? formatUsd(h.unitCostUsd) : '—'}
                      </td>
                      <td className="mono">{h.newExpiry ? formatDateDdMmYyyy(h.newExpiry) : '—'}</td>
                      <td>{h.notes ?? '—'}</td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className="btn btn-icon btn-sm"
                          title={t('Delete')}
                          style={{ color: '#dc2626' }}
                          onClick={async () => {
                            if (
                              !window.confirm(
                                `Delete this restock record (+${h.qtyAdded})? The ${h.qtyAdded} added will be removed from stock.`
                              )
                            ) {
                              return;
                            }
                            await services.inventory.deleteStockHistoryEntry(activeProduct.id, h.id);
                            await loadData();
                            showToast(`Deleted restock record (-${h.qtyAdded})`);
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {sharedModals}
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {toast && <div className="toast-banner">{toast}</div>}

      {/* 3 KPI Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: 14,
        }}
      >
        <div
          className="card fin-kpi-card"
          style={{ padding: '16px 20px', borderTop: '3px solid #5c6927' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-muted)', fontSize: 12, fontWeight: 700, letterSpacing: '0.05em' }}>
            <Package size={15} style={{ color: '#5c6927' }} />
            {t('TOTAL PRODUCTS')}
          </div>
          <div className="mono" style={{ fontSize: 26, fontWeight: 800, lineHeight: 1.15, marginTop: 6 }}>
            {inventory.length}
          </div>
        </div>

        <div
          className="card fin-kpi-card"
          role="button"
          tabIndex={0}
          onClick={() => {
            setValueCategoryFilter('');
            navigate('/inventory-management/stock-value');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              setValueCategoryFilter('');
              navigate('/inventory-management/stock-value');
            }
          }}
          style={{
            padding: '16px 20px',
            cursor: 'pointer',
            borderTop: '3px solid #059669',
          }}
          title={t('Stock Value Breakdown')}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, color: 'var(--text-muted)', fontSize: 12, fontWeight: 700, letterSpacing: '0.05em' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <DollarSign size={15} style={{ color: '#059669' }} />
              {t('STOCK VALUE')}
            </span>
            <span style={{ fontSize: 12, fontWeight: 700, color: '#059669' }}>View →</span>
          </div>
          <div className="mono" style={{ fontSize: 26, fontWeight: 800, lineHeight: 1.15, marginTop: 6, color: '#059669' }}>
            {formatUsd(inventory.reduce((s, i) => s + i.stockQty * getUnitCostPerUsageUnit(i), 0))}
          </div>
        </div>

        <div
          className="card fin-kpi-card"
          style={{ padding: '16px 20px', borderTop: '3px solid #e11d48' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-muted)', fontSize: 12, fontWeight: 700, letterSpacing: '0.05em' }}>
            <AlertTriangle size={15} style={{ color: '#e11d48' }} />
            {t('LOW / OUT OF STOCK')}
          </div>
          <div className="mono" style={{ fontSize: 26, fontWeight: 800, lineHeight: 1.15, marginTop: 6, color: '#e11d48' }}>
            {lowStockItems.length}
          </div>
        </div>
      </div>

      {/* Sub-Tabs + Actions */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <div className="tabs-strip" role="tablist">
          <button
            type="button"
            className={`tab-btn ${tab === 'overview' ? 'active' : ''}`}
            onClick={() => setTab('overview')}
          >
            {t('Stock & Remaining')} ({inventory.length})
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'usage' ? 'active' : ''}`}
            onClick={() => setTab('usage')}
          >
            {t('Product Usage Log')} ({usageLogs.length})
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'alerts' ? 'active' : ''}`}
            onClick={() => setTab('alerts')}
          >
            {t('Low Stock Alerts')} ({lowStockItems.length})
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn" onClick={privacyLock.lock}>
            <EyeOff size={14} />
            {t('Hide')}
          </button>
          <button type="button" className="btn btn-blue" onClick={openAddModal}>
            <Plus size={14} />
            {t('Add Product')}
          </button>
          {tab === 'overview' && (
            <>
              <label className="btn" style={{ cursor: 'pointer' }}>
                <Upload size={14} />
                {t('Import')}
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  style={{ display: 'none' }}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    await handleImportStockXlsx(file);
                  }}
                />
              </label>
              <button type="button" className="btn" onClick={handleExportStockXlsx}>
                <Download size={14} />
                {t('Export')}
              </button>
            </>
          )}
          {tab === 'usage' && (
            <button type="button" className="btn btn-blue" onClick={handleExportUsageXlsx}>
              <Download size={14} />
              {t('Export')}
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: STOCK & REMAINING */}
      {tab === 'overview' && (
        <div className="card">
          <div className="card-body">
            <div className="toolbar" style={{ marginBottom: 14 }}>
              <div className="toolbar-left" style={{ flexWrap: 'wrap' }}>
                <div className="search-box" style={{ minWidth: 260 }}>
                  <Search size={14} />
                  <input
                    className="search-input"
                    placeholder={t('Search items by name, SKU or type...')}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <select
                  className="select"
                  style={{ width: 170 }}
                  value={catFilter}
                  onChange={(e) => {
                    setCatFilter(e.target.value);
                    setSubcatFilter('');
                  }}
                >
                  <option value="">{t('All Categories')}</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                {subcategories.length > 0 && (
                  <select
                    className="select"
                    style={{ width: 160 }}
                    value={subcatFilter}
                    onChange={(e) => setSubcatFilter(e.target.value)}
                  >
                    <option value="">{t('All Subcategories')}</option>
                    {subcategories.map((sc) => (
                      <option key={sc} value={sc}>
                        {sc}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="segmented">
                {(
                  [
                    { id: 'all', label: t('All') },
                    { id: 'low', label: t('Low Stock') },
                    { id: 'out', label: t('Out of Stock') },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`segmented-btn ${stockFilter === s.id ? 'active' : ''}`}
                    onClick={() => setStockFilter(s.id)}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th style={{ width: '1%', whiteSpace: 'nowrap' }}>SKU</th>
                    <th style={{ width: '1%', whiteSpace: 'nowrap' }}>{t('Category')}</th>
                    <th style={{ width: '1%', whiteSpace: 'nowrap' }}>{t('Subcategory')}</th>
                    <th style={{ width: 56, textAlign: 'center' }}>{t('Image')}</th>
                    <th>{t('Product Name')}</th>
                    <th>{t('Brand Name')}</th>
                    <th style={{ width: '1%', textAlign: 'center', whiteSpace: 'nowrap' }}>{t('Remaining Stock')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredInventory.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ textAlign: 'center', padding: 36, color: 'var(--text-muted)' }}>
                        {t('No products found matching your filter.')}
                      </td>
                    </tr>
                  ) : (
                    filteredInventory.map((item) => {
                      const isOut = item.stockQty <= 0;
                      const isLow = item.stockQty > 0 && item.stockQty <= item.reorderLevel;
                      return (
                        <tr key={item.id}>
                          <td className="mono" style={{ width: '1%', fontSize: 12.5, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                            {item.sku}
                          </td>
                          <td style={{ width: '1%', whiteSpace: 'nowrap' }}>
                            {item.category ? (
                              <span className="badge badge-neutral" style={{ textTransform: 'capitalize' }}>
                                {item.category}
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td style={{ width: '1%', whiteSpace: 'nowrap', color: 'var(--text-muted)' }}>
                            {item.subcategory ?? '—'}
                          </td>
                          <td style={{ width: 56, textAlign: 'center' }}>
                            {item.imageDataUrl ? (
                              <img
                                src={item.imageDataUrl}
                                alt={item.name}
                                onClick={() => setPreviewProductImg(item.imageDataUrl!)}
                                style={{
                                  width: 36,
                                  height: 36,
                                  borderRadius: 8,
                                  objectFit: 'cover',
                                  border: '1px solid var(--border-color)',
                                  cursor: 'pointer',
                                  display: 'block',
                                  margin: '0 auto',
                                }}
                              />
                            ) : (
                              <div
                                style={{
                                  width: 36,
                                  height: 36,
                                  borderRadius: 8,
                                  background: 'var(--bg-surface-subtle)',
                                  border: '1px solid var(--border-color)',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  color: 'var(--text-muted)',
                                }}
                              >
                                <Package size={15} />
                              </div>
                            )}
                          </td>
                          <td>
                            <button
                              type="button"
                              className="patient-link"
                              onClick={() => navigate(`/inventory-management/${item.id}`)}
                            >
                              {item.name}
                            </button>
                          </td>
                          <td>
                            {item.brandName ? (
                              <span style={{ fontWeight: 500 }}>{item.brandName}</span>
                            ) : (
                              <span style={{ color: 'var(--text-muted)' }}>—</span>
                            )}
                          </td>
                          <td style={{ width: '1%', textAlign: 'center', whiteSpace: 'nowrap' }}>
                            <span
                              className={`badge mono ${
                                isOut ? 'badge-danger' : isLow ? 'badge-warning' : 'badge-success'
                              }`}
                            >
                              {formatStockDisplay(item)}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PRODUCT USAGE LOG */}
      {tab === 'usage' && (
        <div className="card">
          <div className="card-body">
            <div className="toolbar" style={{ marginBottom: 14 }}>
              <div className="toolbar-left" style={{ flexWrap: 'wrap' }}>
                <div className="search-box" style={{ minWidth: 220 }}>
                  <Search size={14} />
                  <input
                    className="search-input"
                    placeholder={t('Search product, service, invoice, patient…')}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <select
                  className="select"
                  style={{ width: 170 }}
                  value={sourceFilter}
                  onChange={(e) =>
                    setSourceFilter(e.target.value as 'all' | StockUsageLog['sourceType'])
                  }
                >
                  <option value="all">{t('All Sources')}</option>
                  <option value="service_bundle">{t('Service Bundle')}</option>
                  <option value="direct_pos">{t('POS Sale')}</option>
                  <option value="manual">{t('Manual')}</option>
                </select>
                <div style={{ width: 145 }}>
                  <DatePicker value={fromDate} onChange={setFromDate} placeholder="From dd/mm/yyyy" />
                </div>
                <div style={{ width: 145 }}>
                  <DatePicker value={toDate} onChange={setToDate} placeholder="To dd/mm/yyyy" />
                </div>
              </div>
            </div>

            <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>{t('Date & Time')}</th>
                  <th>{t('Product')}</th>
                  <th style={{ textAlign: 'center' }}>{t('Qty Used')}</th>
                  <th style={{ textAlign: 'center' }}>{t('Remaining After')}</th>
                  <th>{t('Source')}</th>
                  <th>{t('Invoice #')}</th>
                  <th>{t('Patient')}</th>
                  <th style={{ textAlign: 'right' }}>{t('Action')}</th>
                </tr>
              </thead>
              <tbody>
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: 36, color: 'var(--text-muted)' }}>
                      {t('No product usage recorded yet. Charge a bundled service or POS item to see automatic deductions here.')}
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="mono" style={{ fontSize: 12.5 }}>
                        {formatDateDdMmYyyy(log.date)} · {log.time}
                      </td>
                      <td>
                        <div style={{ fontWeight: 700 }}>{log.itemName}</div>
                        <div className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                          {log.sku}
                        </div>
                      </td>
                      <td className="mono" style={{ textAlign: 'center', fontWeight: 700, color: '#dc2626' }}>
                        -{log.qtyUsed}
                      </td>
                      <td className="mono" style={{ textAlign: 'center', fontWeight: 700 }}>
                        {log.remainingAfter}
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            log.sourceType === 'service_bundle'
                              ? 'badge-purple'
                              : log.sourceType === 'direct_pos'
                              ? 'badge-info'
                              : 'badge-neutral'
                          }`}
                        >
                          {log.sourceName}
                        </span>
                      </td>
                      <td className="mono" style={{ fontSize: 12.5 }}>
                        {log.invoiceNumber ?? '—'}
                      </td>
                      <td>{log.patientName ?? '—'}</td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className="btn btn-icon btn-sm"
                          title={t('Delete')}
                          style={{ color: '#dc2626' }}
                          onClick={async () => {
                            if (
                              !window.confirm(
                                `Delete this usage log (-${log.qtyUsed} ${log.itemName})? ${log.qtyUsed} will be restored to stock.`
                              )
                            ) {
                              return;
                            }
                            await services.inventory.deleteUsageLog(log.id);
                            await loadData();
                            showToast(`Deleted usage log (+${log.qtyUsed} restored)`);
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: LOW STOCK ALERTS */}
      {tab === 'alerts' && (
        <div className="card">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>{t('Product')}</th>
                  <th style={{ textAlign: 'center' }}>{t('Remaining Stock')}</th>
                  <th style={{ textAlign: 'center' }}>{t('Reorder')}</th>
                  <th>{t('Supplier')}</th>
                  <th style={{ textAlign: 'right' }}>{t('Actions')}</th>
                </tr>
              </thead>
              <tbody>
                {lowStockItems.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: 36, color: 'var(--text-muted)' }}>
                      {t('All products are above reorder levels.')}
                    </td>
                  </tr>
                ) : (
                  lowStockItems.map((item) => (
                    <tr key={item.id}>
                      <td className="mono" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {item.sku}
                      </td>
                      <td style={{ fontWeight: 700 }}>{item.name}</td>
                      <td style={{ textAlign: 'center' }}>
                        <span className={`badge mono ${item.stockQty <= 0 ? 'badge-danger' : 'badge-warning'}`}>
                          {item.stockQty} {item.unit}
                        </span>
                      </td>
                      <td className="mono" style={{ textAlign: 'center' }}>
                        {item.reorderLevel}
                      </td>
                      <td>{item.supplier ?? '—'}</td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className="btn btn-sm btn-blue"
                          onClick={() => {
                            setRestockItem(item);
                            if (item.unitsPerBox && item.unitsPerBox > 1) {
                              setRestockBy('boxes');
                              setRestockQty('1');
                            } else {
                              setRestockBy('units');
                              setRestockQty('10');
                            }
                            setRestockCost(String(item.unitCostUsd ?? 0));
                            setRestockBatch('');
                            setRestockNote('');
                          }}
                        >
                          <Plus size={12} />
                          {t('Restock')}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {sharedModals}
      {previewProductImg && (
        <Modal
          open={Boolean(previewProductImg)}
          onClose={() => setPreviewProductImg(null)}
          title={t('Product Image')}
          size="md"
        >
          <img
            src={previewProductImg}
            alt="Product preview"
            style={{ width: '100%', maxHeight: '70vh', objectFit: 'contain', borderRadius: 8, display: 'block' }}
          />
        </Modal>
      )}
    </div>
  );
}
