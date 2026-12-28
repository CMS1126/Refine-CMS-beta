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
import * as XLSX from 'xlsx';
import { DatePicker } from '../components/ui/DatePicker';
import { Modal } from '../components/ui/Modal';
import { useLanguage } from '../context/LanguageContext';
import { services } from '../services';
import type {
  BundledInventoryEntry,
  BundledServiceEntry,
  DiscountSchemeType,
  InventoryItem,
  ServiceDiscount,
  ServiceItem,
  ServiceSessionTier,
} from '../types/clinic';
import {
  computeDiscountForPrice,
  formatDiscountBadgeSummary,
  formatInventoryDiscountBadgeSummary,
  getDiscountStatus,
  getNormalizedDiscount,
  getNormalizedInventoryDiscount,
} from '../utils/discounts';
import { parseSpreadsheetFile, pickField } from '../utils/excelImport';
import { formatDateDdMmYyyy, formatUsd, getTodayIso } from '../utils/format';

interface InventoryPageProps {
  initialTab?: 'inventory' | 'services';
}

export function InventoryPage({ initialTab = 'inventory' }: InventoryPageProps) {
  const { t } = useLanguage();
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
  const [srvTiers, setSrvTiers] = useState<ServiceSessionTier[]>([{ sessions: 1, priceUsd: 0 }]);
  const [srvDesc, setSrvDesc] = useState('');

  // Nested Add Category Modal (Services)
  const [addCatOpen, setAddCatOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');

  // Service Discount Modal (Services)
  const [discTarget, setDiscTarget] = useState<ServiceItem | null>(null);
  const [discScheme, setDiscScheme] = useState<DiscountSchemeType>('percent');
  const [discTitle, setDiscTitle] = useState('');
  const [discVal, setDiscVal] = useState('10');
  const [discBuySess, setDiscBuySess] = useState('3');
  const [discBonusSess, setDiscBonusSess] = useState('1');
  const [discBonusRewards, setDiscBonusRewards] = useState<NonNullable<ServiceDiscount['bonusRewards']>>([]);
  const [rewardKind, setRewardKind] = useState<'service' | 'inventory'>('service');
  const [rewardItemId, setRewardItemId] = useState('');
  const [rewardQty, setRewardQty] = useState('1');
  const [discSessionsScope, setDiscSessionsScope] = useState<number[]>([]);
  const [discHasDates, setDiscHasDates] = useState(false);
  const [discStart, setDiscStart] = useState('');
  const [discEnd, setDiscEnd] = useState('');
  const [discApplyCategory, setDiscApplyCategory] = useState(false);
  const [bundledServices, setBundledServices] = useState<BundledServiceEntry[]>([]);
  const [bundledInventory, setBundledInventory] = useState<BundledInventoryEntry[]>([]);
  const [pickBundleSrvId, setPickBundleSrvId] = useState('');
  const [pickBundleSrvSess, setPickBundleSrvSess] = useState('1');
  const [pickBundleInvId, setPickBundleInvId] = useState('');
  const [pickBundleInvQty, setPickBundleInvQty] = useState('1');
  const [pkgTierIdx, setPkgTierIdx] = useState<number | null>(null);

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
  const [stockInCost, setStockInCost] = useState('');
  const [stockInBatch, setStockInBatch] = useState('');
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
  const [seasScheme, setSeasScheme] = useState<'percent' | 'fixed_usd' | 'promo_price'>('percent');
  const [seasTitle, setSeasTitle] = useState('');
  const [seasVal, setSeasVal] = useState('10');
  const [seasHasDates, setSeasHasDates] = useState(false);
  const [seasStart, setSeasStart] = useState('');
  const [seasEnd, setSeasEnd] = useState('');
  const [seasApplyCategory, setSeasApplyCategory] = useState(false);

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
    setSrvTiers([{ sessions: 1, priceUsd: 0 }]);
    setSrvDesc('');
    setBundledServices([]);
    setBundledInventory([]);
    setPickBundleSrvId('');
    setPickBundleSrvSess('1');
    setPickBundleInvId('');
    setPickBundleInvQty('1');
    setSrvModalOpen(true);
  };

  const openSeasonalDiscountModal = (item: InventoryItem) => {
    const existing = getNormalizedInventoryDiscount(item);
    setSeasonalItem(item);
    setSeasApplyCategory(false);
    if (existing) {
      setSeasScheme(
        existing.scheme === 'fixed_usd' || existing.scheme === 'promo_price'
          ? existing.scheme
          : 'percent'
      );
      setSeasTitle(existing.title ?? '');
      setSeasVal(String(existing.value ?? 10));
      setSeasHasDates(Boolean(existing.hasDateRange));
      setSeasStart(existing.startDate ?? getTodayIso());
      setSeasEnd(existing.endDate ?? addDays(getTodayIso(), 30));
    } else {
      setSeasScheme('percent');
      setSeasTitle('');
      setSeasVal('10');
      setSeasHasDates(false);
      setSeasStart(getTodayIso());
      setSeasEnd(addDays(getTodayIso(), 30));
    }
  };

  const draftSeasDiscountObject = useMemo((): ServiceDiscount => {
    return {
      active: true,
      scheme: seasScheme,
      title: seasTitle.trim() || undefined,
      value: Math.max(0, Number(seasVal) || 0),
      hasDateRange: seasHasDates,
      startDate: seasHasDates ? seasStart || undefined : undefined,
      endDate: seasHasDates ? seasEnd || undefined : undefined,
    };
  }, [seasScheme, seasTitle, seasVal, seasHasDates, seasStart, seasEnd]);

  const handleSaveSeasonalDiscount = async (e: FormEvent) => {
    e.preventDefault();
    if (!seasonalItem) return;
    if ((Number(seasVal) || 0) <= 0) {
      await handleClearSeasonalDiscount();
      return;
    }
    if (seasApplyCategory && seasonalItem.category) {
      const count = await services.inventory.applyDiscountToInventoryCategory(
        seasonalItem.category,
        draftSeasDiscountObject
      );
      setSeasonalItem(null);
      await loadData();
      showToast(`Discount applied to ${count} items in "${seasonalItem.category}"`);
      return;
    }
    await services.inventory.setInventoryDiscount(seasonalItem.id, draftSeasDiscountObject);
    setSeasonalItem(null);
    await loadData();
    showToast(`Discount saved for ${seasonalItem.name}`);
  };

  const handleClearSeasonalDiscount = async () => {
    if (!seasonalItem) return;
    if (seasApplyCategory && seasonalItem.category) {
      const count = await services.inventory.applyDiscountToInventoryCategory(
        seasonalItem.category,
        undefined
      );
      setSeasonalItem(null);
      await loadData();
      showToast(`Cleared discounts across ${count} items in "${seasonalItem.category}"`);
      return;
    }
    await services.inventory.setInventoryDiscount(seasonalItem.id, undefined);
    setSeasonalItem(null);
    await loadData();
    showToast(`Discount removed from ${seasonalItem.name}`);
  };

  const openTierPackage = (idx: number) => {
    const tier = srvTiers[idx];
    if (!tier) return;
    setBundledServices((tier.bundledServices ?? []).map((b) => ({ ...b })));
    setBundledInventory((tier.bundledInventory ?? []).map((b) => ({ ...b })));
    setPickBundleSrvId('');
    setPickBundleSrvSess('1');
    setPickBundleInvId('');
    setPickBundleInvQty('1');
    setPkgTierIdx(idx);
  };

  const saveTierPackage = () => {
    if (pkgTierIdx === null) return;
    const finalServices =
      pickBundleSrvId && !bundledServices.some((b) => b.serviceId === pickBundleSrvId)
        ? [
            ...bundledServices,
            { serviceId: pickBundleSrvId, sessions: Math.max(1, Math.round(Number(pickBundleSrvSess) || 1)) },
          ]
        : bundledServices;
    const finalInventory =
      pickBundleInvId && !bundledInventory.some((b) => b.inventoryId === pickBundleInvId)
        ? [
            ...bundledInventory,
            { inventoryId: pickBundleInvId, qty: Math.max(1, Math.round(Number(pickBundleInvQty) || 1)) },
          ]
        : bundledInventory;
    const idx = pkgTierIdx;
    setSrvTiers((prev) =>
      prev.map((x, i) =>
        i === idx
          ? {
              ...x,
              bundledServices: finalServices.length > 0 ? finalServices : undefined,
              bundledInventory: finalInventory.length > 0 ? finalInventory : undefined,
            }
          : x
      )
    );
    setPkgTierIdx(null);
  };

  const openEditService = (srv: ServiceItem) => {
    setEditingService(srv);
    setSrvName(srv.name);
    setSrvCat(srv.category);
    const legacyServices: BundledServiceEntry[] =
      srv.bundledServices && srv.bundledServices.length > 0
        ? srv.bundledServices
        : (srv.bundledServiceIds ?? []).map((id) => ({ serviceId: id, sessions: 1 }));
    const legacyInventory: BundledInventoryEntry[] =
      srv.bundledInventory && srv.bundledInventory.length > 0
        ? srv.bundledInventory
        : (srv.bundledInventoryIds ?? []).map((id) => ({ inventoryId: id, qty: 1 }));
    const baseTiers: ServiceSessionTier[] =
      srv.sessionTiers && srv.sessionTiers.length > 0
        ? srv.sessionTiers.map((t) => ({ ...t }))
        : [{ sessions: 1, priceUsd: srv.priceUsd }];
    // Migrate old service-level package contents into each session option once
    setSrvTiers(
      baseTiers.map((tier) => {
        if (tier.bundledServices?.length || tier.bundledInventory?.length) return tier;
        if (legacyServices.length === 0 && legacyInventory.length === 0) return tier;
        const sess = Math.max(1, Math.round(Number(tier.sessions) || 1));
        return {
          ...tier,
          bundledServices: legacyServices.length > 0 ? legacyServices.map((b) => ({ ...b })) : undefined,
          bundledInventory:
            legacyInventory.length > 0
              ? legacyInventory.map((b) => ({
                  inventoryId: b.inventoryId,
                  qty: b.qtyBySessions?.[sess] ?? b.qty * sess,
                }))
              : undefined,
        };
      })
    );
    setSrvDesc(srv.description ?? '');
    setBundledServices([]);
    setBundledInventory([]);
    setPickBundleSrvId('');
    setPickBundleSrvSess('1');
    setPickBundleInvId('');
    setPickBundleInvQty('1');
    setSrvModalOpen(true);
  };

  const handleSaveService = async (e: FormEvent) => {
    e.preventDefault();
    if (!srvName.trim()) return;
    const finalBundledServices: BundledServiceEntry[] = [];
    const finalBundledInventory: BundledInventoryEntry[] = [];

    const cleanedTiers = srvTiers
      .map((t) => ({
        ...t,
        sessions: Math.max(1, Math.round(Number(t.sessions) || 1)),
        priceUsd: Math.max(0, Number(t.priceUsd) || 0),
      }))
      .sort((a, b) => a.sessions - b.sessions);
    const basePrice = cleanedTiers[0]?.priceUsd ?? 0;

    if (editingService) {
      await services.inventory.updateServiceItem(editingService.id, {
        name: srvName.trim(),
        category: srvCat,
        priceUsd: basePrice,
        sessionTiers: cleanedTiers,
        description: srvDesc.trim() || undefined,
        bundledServices: finalBundledServices,
        bundledInventory: finalBundledInventory,
        bundledServiceIds: finalBundledServices.map((b) => b.serviceId),
        bundledInventoryIds: finalBundledInventory.map((b) => b.inventoryId),
      });
      showToast('Service updated');
    } else {
      await services.inventory.addServiceItem({
        name: srvName.trim(),
        category: srvCat,
        priceUsd: basePrice,
        sessionTiers: cleanedTiers,
        description: srvDesc.trim() || undefined,
        bundledServices: finalBundledServices,
        bundledInventory: finalBundledInventory,
        bundledServiceIds: finalBundledServices.map((b) => b.serviceId),
        bundledInventoryIds: finalBundledInventory.map((b) => b.inventoryId),
        active: true,
      });
      showToast('Service added');
    }
    setSrvModalOpen(false);
    await loadData();
  };

  const addDays = (iso: string, days: number): string => {
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(y, m - 1, d + days);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
      dt.getDate()
    ).padStart(2, '0')}`;
  };

  const openDiscountModal = (service: ServiceItem) => {
    const existing = getNormalizedDiscount(service);
    setDiscTarget(service);
    setDiscApplyCategory(false);
    if (existing) {
      setDiscScheme(existing.scheme);
      setDiscTitle(existing.title ?? '');
      setDiscVal(String(existing.value ?? 10));
      setDiscBuySess(String(existing.buySessions ?? 3));
      setDiscBonusSess(String(existing.bonusSessions ?? 1));
      setDiscBonusRewards(existing.bonusRewards ?? []);
      setRewardKind('service');
      setRewardItemId('');
      setRewardQty('1');
      setDiscSessionsScope(existing.applicableSessions ?? []);
      setDiscHasDates(Boolean(existing.hasDateRange));
      setDiscStart(existing.startDate ?? getTodayIso());
      setDiscEnd(existing.endDate ?? addDays(getTodayIso(), 30));
    } else {
      setDiscScheme('percent');
      setDiscTitle('');
      setDiscVal('10');
      setDiscBuySess(
        service.sessionTiers && service.sessionTiers.length > 1
          ? String(service.sessionTiers[1]?.sessions ?? 3)
          : '1'
      );
      setDiscBonusSess('1');
      setDiscBonusRewards([]);
      setRewardKind('service');
      setRewardItemId('');
      setRewardQty('1');
      setDiscSessionsScope([]);
      setDiscHasDates(false);
      setDiscStart(getTodayIso());
      setDiscEnd(addDays(getTodayIso(), 30));
    }
  };

  const draftDiscountObject = useMemo((): ServiceDiscount => {
    return {
      active: true,
      scheme: discScheme,
      title: discTitle.trim() || undefined,
      value: Math.max(0, Number(discVal) || 0),
      buySessions: discScheme === 'bonus_sessions' ? Math.max(1, Number(discBuySess) || 1) : undefined,
      bonusSessions: undefined,
      bonusRewards:
        discScheme === 'bonus_sessions' && discBonusRewards.length > 0
          ? discBonusRewards
          : undefined,
      applicableSessions: discSessionsScope.length > 0 ? [...discSessionsScope] : undefined,
      hasDateRange: discHasDates,
      startDate: discHasDates ? discStart || undefined : undefined,
      endDate: discHasDates ? discEnd || undefined : undefined,
    };
  }, [
    discScheme,
    discTitle,
    discVal,
    discBuySess,
    discBonusSess,
    discBonusRewards,
    discSessionsScope,
    discHasDates,
    discStart,
    discEnd,
  ]);

  const handleSaveDiscount = async (e: FormEvent) => {
    e.preventDefault();
    if (!discTarget) return;
    if (discScheme !== 'bonus_sessions' && (Number(discVal) || 0) <= 0) {
      await handleClearDiscount();
      return;
    }

    if (discApplyCategory) {
      const updatedCount = await services.inventory.applyDiscountToCategory(
        discTarget.category,
        draftDiscountObject
      );
      setDiscTarget(null);
      await loadData();
      showToast(`Discount applied to ${updatedCount} services in "${discTarget.category}"`);
      return;
    }

    await services.inventory.updateServiceItem(discTarget.id, {
      discount: draftDiscountObject,
      discountTitle: draftDiscountObject.title,
      discountPercent:
        draftDiscountObject.scheme === 'percent' ? draftDiscountObject.value : 0,
      discountStart: draftDiscountObject.hasDateRange
        ? draftDiscountObject.startDate
        : undefined,
      discountEnd: draftDiscountObject.hasDateRange
        ? draftDiscountObject.endDate
        : undefined,
    });
    setDiscTarget(null);
    await loadData();
    showToast(`Discount saved for ${discTarget.name}`);
  };

  const handleClearDiscount = async () => {
    if (!discTarget) return;
    if (discApplyCategory) {
      const count = await services.inventory.applyDiscountToCategory(
        discTarget.category,
        undefined
      );
      setDiscTarget(null);
      await loadData();
      showToast(`Cleared discounts across ${count} services in "${discTarget.category}"`);
      return;
    }
    await services.inventory.updateServiceItem(discTarget.id, {
      discount: undefined,
      discountTitle: undefined,
      discountPercent: 0,
      discountStart: undefined,
      discountEnd: undefined,
    });
    setDiscTarget(null);
    await loadData();
    showToast(`Discount removed from ${discTarget.name}`);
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
    const parsedCost = stockInCost.trim() !== '' ? Math.max(0, Number(stockInCost) || 0) : undefined;
    await services.inventory.stockIn(
      stockInItem.id,
      qty,
      stockInExpiry || undefined,
      stockInNotes.trim() || undefined,
      parsedCost,
      stockInBatch.trim() || undefined
    );
    setStockInItem(null);
    setStockInCost('');
    setStockInBatch('');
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
                  <option value="">{t('All Categories')}</option>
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
                    placeholder={t('Search services...')}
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
                    const sortedCatalog = [...catalog].sort((a, b) =>
                      a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
                    );

                    const sessionNums = Array.from(
                      new Set(
                        sortedCatalog.flatMap((s) =>
                          s.sessionTiers && s.sessionTiers.length > 0
                            ? s.sessionTiers.map((t) => t.sessions)
                            : [1]
                        )
                      )
                    ).sort((a, b) => a - b);

                    const headers = [
                      'Name',
                      'Category',
                      ...sessionNums.map((n) =>
                        n === 1 ? '1 Session (USD)' : `${n} Sessions (USD)`
                      ),
                      'Description',
                    ];

                    const rows = sortedCatalog.map((s) => {
                      const tierMap = new Map<number, number>();
                      if (s.sessionTiers && s.sessionTiers.length > 0) {
                        s.sessionTiers.forEach((t) => tierMap.set(t.sessions, t.priceUsd));
                      } else {
                        tierMap.set(1, s.priceUsd);
                      }
                      return [
                        s.name,
                        s.category,
                        ...sessionNums.map((n) =>
                          tierMap.has(n) ? tierMap.get(n)! : ''
                        ),
                        s.description ?? '',
                      ];
                    });

                    const aoa = [headers, ...rows];
                    const ws = XLSX.utils.aoa_to_sheet(aoa);
                    for (let rIdx = 1; rIdx < aoa.length; rIdx += 1) {
                      for (let cIdx = 2; cIdx < 2 + sessionNums.length; cIdx += 1) {
                        const addr = XLSX.utils.encode_cell({ r: rIdx, c: cIdx });
                        const cell = ws[addr];
                        if (cell && cell.t === 'n') {
                          cell.z = '$#,##0.00';
                        }
                      }
                    }
                    ws['!cols'] = headers.map((h, colIdx) => {
                      const maxLen = aoa.reduce((max, row) => {
                        const cell = row[colIdx];
                        const len = cell === undefined || cell === null ? 0 : String(cell).length;
                        return Math.max(max, len);
                      }, h.length);
                      return { wch: Math.min(60, maxLen + 4) };
                    });
                    const wb = XLSX.utils.book_new();
                    XLSX.utils.book_append_sheet(wb, ws, 'Services');
                    XLSX.writeFile(wb, 'Clinic_Services.xlsx');
                    showToast('Services exported to Clinic_Services.xlsx');
                  }}
                >
                  <Download size={14} />
                  {t('Export')}
                </button>
                <label className="btn" style={{ cursor: 'pointer' }}>
                  <Upload size={14} />
                  {t('Import')}
                  <input
                    type="file"
                    accept=".csv,.xlsx,.xls"
                    style={{ display: 'none' }}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const rows = await parseSpreadsheetFile(file);
                      const knownCats = [...serviceCats];
                      let imported = 0;
                      for (const r of rows) {
                        const name = pickField(r, ['Name', 'Service Name', 'name', 'service_name']);
                        if (!name) continue;
                        const rawCat = pickField(r, ['Category', 'category']).trim();
                        let category = 'other';
                        if (rawCat) {
                          const matched = knownCats.find(
                            (c) => c.toLowerCase() === rawCat.toLowerCase()
                          );
                          if (matched) {
                            category = matched;
                          } else {
                            await services.inventory.addServiceCategory(rawCat);
                            knownCats.push(rawCat);
                            category = rawCat;
                          }
                        }

                        const parsedTiers: ServiceSessionTier[] = [];
                        for (const [colKey, colVal] of Object.entries(r)) {
                          const m = colKey.trim().match(/^(\d+)\s*session/i);
                          if (!m) continue;
                          const rawNum = String(colVal ?? '').trim();
                          if (rawNum === '') continue;
                          const priceVal = Number(rawNum.replace(/[$,]/g, ''));
                          if (!Number.isNaN(priceVal) && priceVal >= 0) {
                            parsedTiers.push({
                              sessions: Number(m[1]),
                              priceUsd: priceVal,
                            });
                          }
                        }
                        parsedTiers.sort((a, b) => a.sessions - b.sessions);

                        const fallbackPrice =
                          Number(
                            pickField(r, ['Price USD', 'Price', 'Base Price', 'price']).replace(
                              /[$,]/g,
                              ''
                            )
                          ) || 0;
                        const basePrice =
                          parsedTiers.length > 0 ? parsedTiers[0].priceUsd : fallbackPrice;
                        const description = pickField(r, ['Description', 'description']) || undefined;

                        await services.inventory.addServiceItem({
                          name,
                          category,
                          priceUsd: basePrice,
                          sessionTiers: parsedTiers.length > 0 ? parsedTiers : undefined,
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
                  {t('Add Service')}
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
                  <th>{t('Name')}</th>
                  <th>{t('Category')}</th>
                  <th>{t('Price')}</th>
                  <th>{t('Discount')}</th>
                  <th style={{ textAlign: 'right' }}>{t('Actions')}</th>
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
                      {(() => {
                        const tiersWithPkg = (s.sessionTiers ?? []).filter(
                          (tr) => (tr.bundledServices?.length ?? 0) > 0 || (tr.bundledInventory?.length ?? 0) > 0
                        );
                        if (tiersWithPkg.length === 0) return null;
                        return (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 3, marginTop: 4 }}>
                            {tiersWithPkg.map((tr) => (
                              <div key={tr.sessions} style={{ display: 'flex', flexWrap: 'wrap', gap: 4, alignItems: 'center' }}>
                                <span className="mono" style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text-muted)' }}>
                                  {tr.sessions} {t('Sess')}:
                                </span>
                                {(tr.bundledServices ?? []).map((b) => {
                                  const ref = catalog.find((c) => c.id === b.serviceId);
                                  if (!ref) return null;
                                  return (
                                    <span key={b.serviceId} className="badge badge-info" style={{ fontSize: 10.5 }}>
                                      {ref.name} ({b.sessions} sess)
                                    </span>
                                  );
                                })}
                                {(tr.bundledInventory ?? []).map((b) => {
                                  const inv = inventory.find((it) => it.id === b.inventoryId);
                                  if (!inv) return null;
                                  return (
                                    <span key={b.inventoryId} className="badge badge-purple" style={{ fontSize: 10.5 }}>
                                      {inv.name} ×{b.qty}
                                    </span>
                                  );
                                })}
                              </div>
                            ))}
                          </div>
                        );
                      })()}
                    </td>
                    <td>
                      <span className="badge badge-neutral" style={{ textTransform: 'capitalize' }}>
                        {s.category}
                      </span>
                    </td>
                    <td className="mono" style={{ fontWeight: 700, color: 'var(--action-blue)' }}>
                      {(() => {
                        const activeDisc = getNormalizedDiscount(s);
                        if (s.sessionTiers && s.sessionTiers.length > 1) {
                          return (
                            <select
                              className="select mono"
                              style={{
                                height: 'auto',
                                padding: '6px 10px',
                                lineHeight: 1.4,
                                fontSize: 13,
                                minWidth: 215,
                                fontWeight: 700,
                                color: 'var(--action-blue)',
                              }}
                              defaultValue={String(s.sessionTiers[0].sessions)}
                            >
                              {s.sessionTiers.map((tier) => {
                                const calc = computeDiscountForPrice(
                                  activeDisc,
                                  tier.priceUsd,
                                  tier.sessions
                                );
                                const label =
                                  calc.isActive && calc.savedUsd > 0
                                    ? `${tier.sessions} ${
                                        tier.sessions === 1 ? 'Session' : 'Sessions'
                                      } — ${formatUsd(calc.finalPriceUsd)} (was ${formatUsd(
                                        tier.priceUsd
                                      )})`
                                    : calc.isActive && calc.bonusSessions > 0
                                    ? `${tier.sessions} + ${calc.bonusSessions} Free — ${formatUsd(
                                        tier.priceUsd
                                      )}`
                                    : `${tier.sessions} ${
                                        tier.sessions === 1 ? 'Session' : 'Sessions'
                                      } — ${formatUsd(tier.priceUsd)}`;
                                return (
                                  <option key={tier.sessions} value={tier.sessions}>
                                    {label}
                                  </option>
                                );
                              })}
                            </select>
                          );
                        }
                        const singleCalc = computeDiscountForPrice(activeDisc, s.priceUsd, 1);
                        if (singleCalc.isActive && singleCalc.savedUsd > 0) {
                          return (
                            <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
                              <span style={{ color: '#059669', fontWeight: 800 }}>
                                {formatUsd(singleCalc.finalPriceUsd)}
                              </span>
                              <span
                                style={{
                                  textDecoration: 'line-through',
                                  color: 'var(--text-muted)',
                                  fontSize: 12,
                                  fontWeight: 500,
                                }}
                              >
                                {formatUsd(s.priceUsd)}
                              </span>
                            </div>
                          );
                        }
                        return formatUsd(s.priceUsd);
                      })()}
                    </td>
                    <td>
                      {(() => {
                        const badge = formatDiscountBadgeSummary(s);
                        if (badge.status === 'active') {
                          return (
                            <button
                              type="button"
                              className="btn btn-sm"
                              style={{
                                background: 'rgba(16, 185, 129, 0.12)',
                                borderColor: 'rgba(16, 185, 129, 0.4)',
                                color: '#047857',
                                fontWeight: 700,
                              }}
                              onClick={() => openDiscountModal(s)}
                            >
                              <Gift size={13} />
                              {badge.summary}
                            </button>
                          );
                        }
                        if (badge.status === 'scheduled') {
                          return (
                            <button
                              type="button"
                              className="btn btn-sm"
                              style={{
                                background: 'rgba(245, 158, 11, 0.12)',
                                borderColor: 'rgba(245, 158, 11, 0.4)',
                                color: '#b45309',
                                fontWeight: 600,
                              }}
                              onClick={() => openDiscountModal(s)}
                            >
                              <Gift size={13} />
                              {t('Scheduled')}: {badge.summary}
                            </button>
                          );
                        }
                        if (badge.status === 'expired') {
                          return (
                            <button
                              type="button"
                              className="btn btn-sm"
                              style={{ color: 'var(--text-muted)' }}
                              onClick={() => openDiscountModal(s)}
                            >
                              <Gift size={13} />
                              {t('Expired')} · {badge.summary}
                            </button>
                          );
                        }
                        return (
                          <button
                            type="button"
                            className="btn btn-sm btn-blue-outline"
                            onClick={() => openDiscountModal(s)}
                          >
                            <Gift size={13} />
                            {t('Discount')}
                          </button>
                        );
                      })()}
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
          size="lg"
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
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label>Sessions &amp; Prices ($)</label>
                <button
                  type="button"
                  className="btn btn-sm btn-blue-outline"
                  onClick={() => {
                    const last = srvTiers[srvTiers.length - 1]?.sessions ?? 0;
                    const nextSess = last === 1 ? 3 : last === 3 ? 5 : last + 1;
                    setSrvTiers((prev) => [...prev, { sessions: nextSess, priceUsd: 0 }]);
                  }}
                >
                  <Plus size={12} />
                  Add Session
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {srvTiers.map((tier, idx) => {
                  const pkgCount =
                    (tier.bundledServices?.length ?? 0) + (tier.bundledInventory?.length ?? 0);
                  return (
                    <div
                      key={idx}
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: 8,
                        alignItems: 'center',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <input
                          type="number"
                          min="1"
                          max="50"
                          className="input mono"
                          style={{ width: 58, padding: '0 6px', textAlign: 'center' }}
                          value={tier.sessions}
                          onChange={(e) =>
                            setSrvTiers((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, sessions: Number(e.target.value) || 1 } : x
                              )
                            )
                          }
                        />
                        <span style={{ fontSize: 12, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                          {tier.sessions === 1 ? 'session' : 'sessions'}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <span className="mono" style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-muted)' }}>
                          $
                        </span>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          className="input mono"
                          style={{ width: 92, padding: '0 8px' }}
                          placeholder="0.00"
                          value={tier.priceUsd || ''}
                          onChange={(e) =>
                            setSrvTiers((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, priceUsd: Number(e.target.value) || 0 } : x
                              )
                            )
                          }
                        />
                      </div>
                      <button
                        type="button"
                        className={`btn btn-sm ${pkgCount > 0 ? 'btn-blue-outline' : ''}`}
                        onClick={() => openTierPackage(idx)}
                        title={t('Package Contents (Bundled Services & Inventory)')}
                      >
                        <Package size={12} />
                        {t('Package Contents')}
                        {pkgCount > 0 ? ` (${pkgCount})` : ''}
                      </button>
                      <button
                        type="button"
                        className="btn btn-icon btn-sm"
                        disabled={srvTiers.length <= 1}
                        onClick={() =>
                          setSrvTiers((prev) => prev.filter((_, i) => i !== idx))
                        }
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  );
                })}
              </div>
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

        {/* Per-Session Package Contents Modal */}
        <Modal
          open={pkgTierIdx !== null}
          onClose={() => setPkgTierIdx(null)}
          title={`${t('Package Contents (Bundled Services & Inventory)')} \u2014 ${pkgTierIdx !== null ? Number(srvTiers[pkgTierIdx]?.sessions) || 1 : 1} ${t('Sess')}`}
          subtitle={srvName}
          size="lg"
          footer={
            <>
              <button type="button" className="btn" onClick={() => setPkgTierIdx(null)}>
                Cancel
              </button>
              <button type="button" className="btn btn-blue" onClick={saveTierPackage}>
                {t('Save Package')}
              </button>
            </>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div
              className="card"
              style={{
                padding: 14,
                background: 'var(--bg-surface-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13.5, fontWeight: 700 }}>
                  <Package size={15} />
                  {t('Package Contents (Bundled Services & Inventory)')}
                </div>
                <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                  {t('Auto-deducts stock & tracks included sessions when charged')}
                </span>
              </div>

              <div className="form-grid-2">
                {/* Bundled Services Picker */}
                <div
                  style={{
                    padding: 10,
                    borderRadius: 10,
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-surface)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <label style={{ fontSize: 12, fontWeight: 700 }}>
                    {t('Included Services (e.g. YF PN+ 1x, PICO 3x)')}
                  </label>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <select
                      className="select"
                      style={{ flex: 1, minWidth: 0 }}
                      value={pickBundleSrvId}
                      onChange={(e) => {
                        const id = e.target.value;
                        setPickBundleSrvId(id);
                        const found = catalog.find((c) => c.id === id);
                        if (found?.sessionTiers?.length) {
                          setPickBundleSrvSess(String(found.sessionTiers[0].sessions));
                        } else {
                          setPickBundleSrvSess('1');
                        }
                      }}
                    >
                      <option value="">{t('-- Select Service --')}</option>
                      {catalog
                        .filter(
                          (c) =>
                            c.id !== editingService?.id &&
                            !bundledServices.some((b) => b.serviceId === c.id)
                        )
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                    </select>
                    {(() => {
                      const selectedSub = catalog.find((c) => c.id === pickBundleSrvId);
                      const subTiers = selectedSub?.sessionTiers ?? [];
                      const isPreset = subTiers.some(
                        (tr) => String(tr.sessions) === pickBundleSrvSess
                      );
                      if (subTiers.length > 1) {
                        return (
                          <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                            <select
                              className="select mono"
                              style={{ width: 92, padding: '0 6px' }}
                              title="Sessions"
                              value={isPreset ? pickBundleSrvSess : '__custom__'}
                              onChange={(e) => {
                                if (e.target.value === '__custom__') {
                                  setPickBundleSrvSess('10');
                                } else {
                                  setPickBundleSrvSess(e.target.value);
                                }
                              }}
                            >
                              {subTiers.map((tr) => (
                                <option key={tr.sessions} value={String(tr.sessions)}>
                                  {tr.sessions} {t('Sess')}
                                </option>
                              ))}
                              <option value="__custom__">{t('Custom')}</option>
                            </select>
                            {!isPreset && (
                              <input
                                type="number"
                                min="1"
                                max="100"
                                className="input mono"
                                style={{ width: 58, padding: '0 6px', textAlign: 'center' }}
                                title="Custom sessions"
                                value={pickBundleSrvSess}
                                onChange={(e) => setPickBundleSrvSess(e.target.value)}
                              />
                            )}
                          </div>
                        );
                      }
                      return (
                        <input
                          type="number"
                          min="1"
                          max="100"
                          className="input mono"
                          style={{ width: 64, padding: '0 8px', textAlign: 'center' }}
                          title="Sessions"
                          value={pickBundleSrvSess}
                          onChange={(e) => setPickBundleSrvSess(e.target.value)}
                        />
                      );
                    })()}
                    <button
                      type="button"
                      className="btn btn-sm btn-blue"
                      disabled={!pickBundleSrvId}
                      onClick={() => {
                        if (!pickBundleSrvId) return;
                        const sess = Math.max(1, Math.round(Number(pickBundleSrvSess) || 1));
                        setBundledServices((prev) => [
                          ...prev,
                          { serviceId: pickBundleSrvId, sessions: sess },
                        ]);
                        setPickBundleSrvId('');
                        setPickBundleSrvSess('1');
                      }}
                    >
                      <Plus size={13} />
                      {t('Add')}
                    </button>
                  </div>

                  {bundledServices.length === 0 ? (
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', padding: '4px 0' }}>
                      {t('No services linked yet.')}
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {bundledServices.map((b) => {
                        const srvObj = catalog.find((c) => c.id === b.serviceId);
                        return (
                          <div
                            key={b.serviceId}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: 8,
                              padding: '6px 8px',
                              borderRadius: 8,
                              background: 'var(--bg-surface-subtle)',
                              border: '1px solid var(--border-color)',
                              fontSize: 12.5,
                            }}
                          >
                            <span style={{ fontWeight: 600 }}>
                              {srvObj?.name ?? b.serviceId}
                            </span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <input
                                type="number"
                                min="1"
                                max="50"
                                className="input mono"
                                style={{ width: 58, height: 28, padding: '0 6px', textAlign: 'center' }}
                                value={b.sessions}
                                onChange={(e) => {
                                  const next = Math.max(1, Number(e.target.value) || 1);
                                  setBundledServices((prev) =>
                                    prev.map((x) =>
                                      x.serviceId === b.serviceId ? { ...x, sessions: next } : x
                                    )
                                  );
                                }}
                              />
                              <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                                {t('sessions')}
                              </span>
                              <button
                                type="button"
                                className="btn btn-icon btn-sm"
                                onClick={() =>
                                  setBundledServices((prev) =>
                                    prev.filter((x) => x.serviceId !== b.serviceId)
                                  )
                                }
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Bundled Inventory Products Picker */}
                <div
                  style={{
                    padding: 10,
                    borderRadius: 10,
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-surface)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <label style={{ fontSize: 12, fontWeight: 700 }}>
                    {t('Included Inventory Products (Auto-deducted)')}
                  </label>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <select
                      className="select"
                      style={{ flex: 1, minWidth: 0 }}
                      value={pickBundleInvId}
                      onChange={(e) => setPickBundleInvId(e.target.value)}
                    >
                      <option value="">{t('-- Select Product --')}</option>
                      {inventory
                        .filter((it) => !bundledInventory.some((b) => b.inventoryId === it.id))
                        .map((it) => (
                          <option key={it.id} value={it.id}>
                            {it.name} (Stock: {it.stockQty})
                          </option>
                        ))}
                    </select>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      className="input mono"
                      style={{ width: 64, padding: '0 8px', textAlign: 'center' }}
                      title="Qty to deduct"
                      value={pickBundleInvQty}
                      onChange={(e) => setPickBundleInvQty(e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn btn-sm btn-blue"
                      disabled={!pickBundleInvId}
                      onClick={() => {
                        if (!pickBundleInvId) return;
                        const qty = Math.max(1, Math.round(Number(pickBundleInvQty) || 1));
                        setBundledInventory((prev) => [
                          ...prev,
                          { inventoryId: pickBundleInvId, qty },
                        ]);
                        setPickBundleInvId('');
                        setPickBundleInvQty('1');
                      }}
                    >
                      <Plus size={13} />
                      {t('Add')}
                    </button>
                  </div>

                  {bundledInventory.length === 0 ? (
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', padding: '4px 0' }}>
                      {t('No inventory products linked yet.')}
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {bundledInventory.map((b) => {
                        const invObj = inventory.find((it) => it.id === b.inventoryId);
                        return (
                          <div
                            key={b.inventoryId}
                            style={{
                              display: 'flex',
                              flexWrap: 'wrap',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: 8,
                              padding: '6px 8px',
                              borderRadius: 8,
                              background: 'var(--bg-surface-subtle)',
                              border: '1px solid var(--border-color)',
                              fontSize: 12.5,
                            }}
                          >
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontWeight: 600 }}>
                                {invObj?.name ?? b.inventoryId}
                              </div>
                              <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                                Stock: {invObj?.stockQty ?? 0} {invObj?.unit ?? 'unit'}
                              </div>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <input
                                type="number"
                                min="1"
                                max="100"
                                className="input mono"
                                style={{ width: 58, height: 28, padding: '0 6px', textAlign: 'center' }}
                                value={b.qty}
                                onChange={(e) => {
                                  const next = Math.max(1, Number(e.target.value) || 1);
                                  setBundledInventory((prev) =>
                                    prev.map((x) =>
                                      x.inventoryId === b.inventoryId ? { ...x, qty: next } : x
                                    )
                                  );
                                }}
                              />
                              <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                                {t('qty')}
                              </span>
                              <button
                                type="button"
                                className="btn btn-icon btn-sm"
                                onClick={() =>
                                  setBundledInventory((prev) =>
                                    prev.filter((x) => x.inventoryId !== b.inventoryId)
                                  )
                                }
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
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

        {/* Service Discount Modal */}
        <Modal
          open={Boolean(discTarget)}
          onClose={() => setDiscTarget(null)}
          title="Service Discount"
          subtitle={discTarget ? `${discTarget.name} (${discTarget.category})` : undefined}
          size="xl"
          footer={
            <>
              {discTarget && getNormalizedDiscount(discTarget) && (
                <button
                  type="button"
                  className="btn btn-danger-outline"
                  style={{ marginRight: 'auto' }}
                  onClick={() => void handleClearDiscount()}
                >
                  <Trash2 size={14} />
                  {t('Remove Discount')}
                </button>
              )}
              <button type="button" className="btn" onClick={() => setDiscTarget(null)}>
                {t('Cancel')}
              </button>
              <button type="submit" form="srv-discount-form" className="btn btn-blue">
                {t('Save Discount')}
              </button>
            </>
          }
        >
          {discTarget && (
            <form
              id="srv-discount-form"
              style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
              onSubmit={handleSaveDiscount}
            >
              {/* 1. Discount Scheme Selector */}
              <div className="form-group">
                <label>{t('Discount Scheme')}</label>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                    gap: 8,
                  }}
                >
                  {(
                    [
                      {
                        id: 'percent',
                        title: t('Percentage Off (%)'),
                        desc: t('e.g. 10%, 20%, 30% off'),
                      },
                      {
                        id: 'fixed_usd',
                        title: t('Fixed Amount Off ($)'),
                        desc: t('e.g. $20, $50, $100 off'),
                      },
                      {
                        id: 'promo_price',
                        title: t('Special Promo Price ($)'),
                        desc: t('Set exact sale price'),
                      },
                      {
                        id: 'bonus_sessions',
                        title: t('Free Bonus Sessions'),
                        desc: t('Buy X get +Y free sessions'),
                      },
                    ] as const
                  ).map((opt) => {
                    const active = discScheme === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setDiscScheme(opt.id);
                          if (opt.id === 'percent' && Number(discVal) > 100) {
                            setDiscVal('15');
                          } else if (opt.id === 'promo_price') {
                            const base = discTarget.priceUsd;
                            setDiscVal(String(Math.max(0, Math.round(base * 0.85))));
                          }
                        }}
                        style={{
                          textAlign: 'left',
                          padding: '10px 12px',
                          borderRadius: 10,
                          cursor: 'pointer',
                          border: active
                            ? '1.5px solid var(--action-blue)'
                            : '1px solid var(--border-color)',
                          background: active
                            ? 'rgba(37, 99, 235, 0.08)'
                            : 'var(--bg-surface)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <div
                          style={{
                            fontWeight: 700,
                            fontSize: 13,
                            color: active ? 'var(--action-blue)' : 'var(--text-primary)',
                          }}
                        >
                          {opt.title}
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                          {opt.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Scheme Value */}
              {discScheme === 'percent' && (
                <div className="form-group">
                  <label>{t('Discount Percentage')}</label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    step="0.5"
                    className="input mono"
                    style={{ width: 160, fontWeight: 700, fontSize: 15 }}
                    value={discVal}
                    onChange={(e) => setDiscVal(e.target.value)}
                  />
                </div>
              )}

              {discScheme === 'fixed_usd' && (
                <div className="form-group">
                  <label>{t('Amount Off ($ USD)')}</label>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      className="input mono"
                      style={{ width: 130, fontWeight: 700 }}
                      value={discVal}
                      onChange={(e) => setDiscVal(e.target.value)}
                    />
                    <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                      {[10, 20, 30, 50, 100, 150].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          className={`btn btn-sm mono ${
                            Number(discVal) === amt ? 'btn-blue' : ''
                          }`}
                          onClick={() => setDiscVal(String(amt))}
                        >
                          -${amt}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {discScheme === 'promo_price' && (
                <div className="form-group">
                  <label>
                    {t('Special Promo Price ($ USD)')} ·{' '}
                    <span className="mono" style={{ color: 'var(--text-muted)', fontWeight: 500 }}>
                      Base {formatUsd(discTarget.priceUsd)}
                    </span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="input mono"
                    style={{ maxWidth: 180, fontWeight: 700 }}
                    value={discVal}
                    onChange={(e) => setDiscVal(e.target.value)}
                  />
                </div>
              )}

              {discScheme === 'bonus_sessions' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div className="form-group">
                    <label>{t('Minimum Sessions Bought')}</label>
                    <input
                      type="number"
                      min="1"
                      max="50"
                      className="input mono"
                      style={{ maxWidth: 200 }}
                      value={discBuySess}
                      onChange={(e) => setDiscBuySess(e.target.value)}
                    />
                  </div>

                  {/* Multi-Reward Picker (Services + Inventory) */}
                  <div
                    style={{
                      padding: 12,
                      borderRadius: 10,
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-surface-subtle)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                    }}
                  >
                    <strong style={{ fontSize: 12.5 }}>{t('Free Services or Inventory Products')}</strong>
                    <div style={{ display: 'grid', gridTemplateColumns: '130px 1fr 80px auto', gap: 8, alignItems: 'center' }}>
                      <select
                        className="select"
                        value={rewardKind}
                        onChange={(e) => {
                          setRewardKind(e.target.value as 'service' | 'inventory');
                          setRewardItemId('');
                        }}
                      >
                        <option value="service">Service</option>
                        <option value="inventory">Inventory</option>
                      </select>
                      <select
                        className="select"
                        value={rewardItemId}
                        onChange={(e) => setRewardItemId(e.target.value)}
                      >
                        <option value="">
                          {rewardKind === 'service' ? 'Select service...' : 'Select inventory item...'}
                        </option>
                        {rewardKind === 'service'
                          ? catalog
                              .slice()
                              .sort((a, b) => a.name.localeCompare(b.name))
                              .map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name} ({c.category})
                                </option>
                              ))
                          : inventory
                              .slice()
                              .sort((a, b) => a.name.localeCompare(b.name))
                              .map((inv) => (
                                <option key={inv.id} value={inv.id}>
                                  {inv.name} (Stock: {inv.stockQty} {inv.unit})
                                </option>
                              ))}
                      </select>
                      <input
                        type="number"
                        min="1"
                        className="input mono"
                        placeholder="Qty"
                        value={rewardQty}
                        onChange={(e) => setRewardQty(e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        disabled={!rewardItemId}
                        onClick={() => {
                          const itemName =
                            rewardKind === 'service'
                              ? catalog.find((c) => c.id === rewardItemId)?.name
                              : inventory.find((i) => i.id === rewardItemId)?.name;
                          if (!itemName) return;
                          setDiscBonusRewards((prev) => [
                            ...prev,
                            {
                              id: `rew-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                              kind: rewardKind,
                              itemId: rewardItemId,
                              itemName,
                              qty: Math.max(1, Number(rewardQty) || 1),
                            },
                          ]);
                          setRewardItemId('');
                          setRewardQty('1');
                        }}
                      >
                        <Plus size={13} />
                        Add
                      </button>
                    </div>

                    {discBonusRewards.length > 0 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {discBonusRewards.map((r) => (
                          <div
                            key={r.id}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              padding: '6px 10px',
                              borderRadius: 8,
                              background: 'var(--bg-surface)',
                              border: '1px solid var(--border-color)',
                              fontSize: 12.5,
                            }}
                          >
                            <div>
                              <span className={`badge ${r.kind === 'service' ? 'badge-info' : 'badge-warning'}`} style={{ marginRight: 8, fontSize: 10.5 }}>
                                {r.kind === 'service' ? 'Service' : 'Inventory'}
                              </span>
                              <strong>{r.itemName}</strong>
                              <span className="mono" style={{ marginLeft: 8, color: '#059669', fontWeight: 700 }}>
                                × {r.qty} {r.kind === 'service' ? (r.qty === 1 ? 'session' : 'sessions') : 'qty'}
                              </span>
                            </div>
                            <button
                              type="button"
                              className="btn btn-sm btn-danger-outline"
                              onClick={() =>
                                setDiscBonusRewards((prev) => prev.filter((x) => x.id !== r.id))
                              }
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 3. Promo Title */}
              <div className="form-group">
                <label>{t('Promo / Campaign Label (Optional)')}</label>
                <input
                  className="input"
                  placeholder="e.g. Holiday Promo, VIP Member, Flash Sale"
                  value={discTitle}
                  onChange={(e) => setDiscTitle(e.target.value)}
                />
              </div>

              {/* 4. Applicable Session Tiers (only when service has multiple tiers) */}
              {discTarget.sessionTiers && discTarget.sessionTiers.length > 1 && (
                <div className="form-group">
                  <label>{t('Applies To Sessions')}</label>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className={`btn btn-sm ${discSessionsScope.length === 0 ? 'btn-blue' : ''}`}
                      onClick={() => setDiscSessionsScope([])}
                    >
                      {t('All Session Tiers')}
                    </button>
                    {discTarget.sessionTiers.map((tier) => {
                      const selected = discSessionsScope.includes(tier.sessions);
                      return (
                        <button
                          key={tier.sessions}
                          type="button"
                          className={`btn btn-sm mono ${selected ? 'btn-blue' : ''}`}
                          onClick={() =>
                            setDiscSessionsScope((prev) =>
                              prev.includes(tier.sessions)
                                ? prev.filter((n) => n !== tier.sessions)
                                : [...prev, tier.sessions]
                            )
                          }
                        >
                          {tier.sessions} {tier.sessions === 1 ? 'Session' : 'Sessions'}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 5. Schedule / Validity */}
              <div
                style={{
                  padding: 12,
                  borderRadius: 10,
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-surface-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <strong style={{ fontSize: 13 }}>{t('Promotion Period')}</strong>
                  <div className="segmented">
                    <button
                      type="button"
                      className={`segmented-btn ${!discHasDates ? 'active' : ''}`}
                      onClick={() => setDiscHasDates(false)}
                    >
                      {t('Always Active')}
                    </button>
                    <button
                      type="button"
                      className={`segmented-btn ${discHasDates ? 'active' : ''}`}
                      onClick={() => {
                        setDiscHasDates(true);
                        if (!discStart) setDiscStart(getTodayIso());
                        if (!discEnd) setDiscEnd(addDays(getTodayIso(), 30));
                      }}
                    >
                      {t('Date Range')}
                    </button>
                  </div>
                </div>

                {discHasDates && (
                  <>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {[
                        { label: t('Today Only'), days: 0 },
                        { label: t('7 Days'), days: 7 },
                        { label: t('14 Days'), days: 14 },
                        { label: t('30 Days'), days: 30 },
                      ].map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          className="btn btn-sm"
                          onClick={() => {
                            const today = getTodayIso();
                            setDiscStart(today);
                            setDiscEnd(addDays(today, preset.days));
                          }}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                    <div className="form-grid-2">
                      <div className="form-group">
                        <label>{t('Start Date')}</label>
                        <DatePicker value={discStart} onChange={setDiscStart} placeholder="dd/mm/yyyy" />
                      </div>
                      <div className="form-group">
                        <label>{t('End Date')}</label>
                        <DatePicker value={discEnd} onChange={setDiscEnd} placeholder="dd/mm/yyyy" />
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* 6. Live Price Preview */}
              <div
                style={{
                  padding: 12,
                  borderRadius: 10,
                  border: '1px solid rgba(16, 185, 129, 0.35)',
                  background: 'rgba(16, 185, 129, 0.07)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: 12.5, color: '#047857' }}>
                    {t('Live Price Preview')}
                  </strong>
                  {(() => {
                    const st = getDiscountStatus(draftDiscountObject);
                    return (
                      <span
                        className={`badge ${
                          st === 'active'
                            ? 'badge-success'
                            : st === 'scheduled'
                            ? 'badge-warning'
                            : 'badge-neutral'
                        }`}
                      >
                        {st === 'active'
                          ? t('ACTIVE')
                          : st === 'scheduled'
                          ? t('SCHEDULED')
                          : st === 'expired'
                          ? t('EXPIRED')
                          : t('INACTIVE')}
                      </span>
                    );
                  })()}
                </div>

                {(discTarget.sessionTiers && discTarget.sessionTiers.length > 0
                  ? discTarget.sessionTiers
                  : [{ sessions: 1, priceUsd: discTarget.priceUsd }]
                ).map((tier) => {
                  const preview = computeDiscountForPrice(
                    draftDiscountObject,
                    tier.priceUsd,
                    tier.sessions,
                    discHasDates && discStart ? discStart : getTodayIso()
                  );
                  return (
                    <div
                      key={tier.sessions}
                      className="mono"
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: 13,
                      }}
                    >
                      <span>
                        {tier.sessions} {tier.sessions === 1 ? 'Session' : 'Sessions'}
                      </span>
                      {preview.isActive && preview.savedUsd > 0 ? (
                        <span>
                          <span style={{ textDecoration: 'line-through', color: 'var(--text-muted)', marginRight: 8 }}>
                            {formatUsd(tier.priceUsd)}
                          </span>
                          <strong style={{ color: '#047857' }}>
                            {formatUsd(preview.finalPriceUsd)}
                          </strong>
                          <span style={{ fontSize: 11.5, color: '#059669', marginLeft: 6 }}>
                            (Save {formatUsd(preview.savedUsd)})
                          </span>
                        </span>
                      ) : preview.isActive && preview.bonusSessions > 0 ? (
                        <span>
                          <strong>{formatUsd(tier.priceUsd)}</strong>
                          <span style={{ color: '#047857', fontWeight: 700, marginLeft: 8 }}>
                            → {tier.sessions + preview.bonusSessions} Sessions (+{preview.bonusSessions} Free)
                          </span>
                        </span>
                      ) : preview.isActive &&
                        draftDiscountObject.bonusRewards &&
                        draftDiscountObject.bonusRewards.length > 0 ? (
                        <span style={{ textAlign: 'right' }}>
                          <strong>{formatUsd(tier.priceUsd)}</strong>
                          <span style={{ color: '#047857', fontWeight: 700, marginLeft: 8, fontSize: 11.5 }}>
                            → Free:{' '}
                            {draftDiscountObject.bonusRewards
                              .map((r) => `${r.itemName} (${r.qty}${r.kind === 'service' ? 's' : 'x'})`)
                              .join(', ')}
                          </span>
                        </span>
                      ) : (
                        <span style={{ color: 'var(--text-muted)' }}>{formatUsd(tier.priceUsd)}</span>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* 7. Optional Category Bulk Apply */}
              <label
                className="checkbox-row"
                style={{
                  padding: '8px 10px',
                  borderRadius: 8,
                  border: '1px dashed var(--border-color)',
                  fontSize: 12.5,
                }}
              >
                <input
                  type="checkbox"
                  checked={discApplyCategory}
                  onChange={(e) => setDiscApplyCategory(e.target.checked)}
                />
                <span>
                  {t('Also apply to all services in category')}{' '}
                  <strong style={{ textTransform: 'capitalize' }}>
                    &ldquo;{discTarget.category}&rdquo;
                  </strong>
                </span>
              </label>
            </form>
          )}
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
              <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>{t('Inventory & POS Items')}</h2>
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
                  placeholder={t('Search items by name, SKU or type...')}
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
                <th>{t('Item Details')}</th>
                <th>{t('Seasonal Discount')}</th>
                <th>{t('Stock Count')}</th>
                <th>{t('Pricing')}</th>
                <th>{t('Supplier')}</th>
                <th>{t('New Expiry')}</th>
                <th style={{ textAlign: 'right' }}>{t('Actions')}</th>
              </tr>
            </thead>
            <tbody>
              {filteredInventory.map((item) => {
                const isLow = item.stockQty <= item.reorderLevel;
                return (
                  <tr key={item.id}>
                    <td className="mono" style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>
                      {item.sku}
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div
                          style={{
                            width: 42,
                            height: 42,
                            borderRadius: 12,
                            background: 'var(--bg-surface-subtle)',
                            border: '1px solid var(--border-color)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: 'var(--text-muted)',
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
                      {(() => {
                        const badge = formatInventoryDiscountBadgeSummary(item);
                        if (badge.status === 'active') {
                          return (
                            <button
                              type="button"
                              className="btn btn-sm"
                              style={{
                                background: 'rgba(16, 185, 129, 0.12)',
                                borderColor: 'rgba(16, 185, 129, 0.4)',
                                color: '#047857',
                                fontWeight: 700,
                              }}
                              onClick={() => openSeasonalDiscountModal(item)}
                            >
                              <Gift size={13} />
                              {badge.summary}
                            </button>
                          );
                        }
                        if (badge.status === 'scheduled') {
                          return (
                            <button
                              type="button"
                              className="btn btn-sm"
                              style={{
                                background: 'rgba(245, 158, 11, 0.12)',
                                borderColor: 'rgba(245, 158, 11, 0.4)',
                                color: '#b45309',
                                fontWeight: 600,
                              }}
                              onClick={() => openSeasonalDiscountModal(item)}
                            >
                              <Gift size={13} />
                              {t('Scheduled')}: {badge.summary}
                            </button>
                          );
                        }
                        if (badge.status === 'expired') {
                          return (
                            <button
                              type="button"
                              className="btn btn-sm"
                              style={{ color: 'var(--text-muted)' }}
                              onClick={() => openSeasonalDiscountModal(item)}
                            >
                              <Gift size={13} />
                              {t('Expired')} · {badge.summary}
                            </button>
                          );
                        }
                        return (
                          <button
                            type="button"
                            className="btn btn-sm btn-blue-outline"
                            onClick={() => openSeasonalDiscountModal(item)}
                          >
                            <Gift size={13} />
                            {t('Discount')}
                          </button>
                        );
                      })()}
                    </td>
                    <td>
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
                      {(() => {
                        const sellBase = item.retailPriceUsd ?? 0;
                        const calc = computeDiscountForPrice(
                          getNormalizedInventoryDiscount(item),
                          sellBase,
                          1
                        );
                        if (calc.isActive && calc.savedUsd > 0) {
                          return (
                            <div style={{ fontWeight: 700, color: '#059669' }}>
                              Sell: {formatUsd(calc.finalPriceUsd)}{' '}
                              <span
                                style={{
                                  textDecoration: 'line-through',
                                  color: 'var(--text-muted)',
                                  fontWeight: 500,
                                  fontSize: 11.5,
                                }}
                              >
                                {formatUsd(sellBase)}
                              </span>
                            </div>
                          );
                        }
                        return (
                          <div style={{ fontWeight: 700, color: 'var(--action-blue)' }}>
                            Sell: {formatUsd(sellBase)}
                          </div>
                        );
                      })()}
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 12.5 }}>{item.supplier || '—'}</span>
                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{
                            background: 'var(--status-success-bg)',
                            color: 'var(--status-success-text)',
                            borderColor: 'var(--status-success-border)',
                          }}
                          onClick={() => {
                            setStockInItem(item);
                            setAddQty('5');
                            setStockInCost(String(item.unitCostUsd ?? 0));
                            setStockInBatch('');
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
            <label>{t('Cost')} ($)</label>
            <input type="number" step="0.01" min="0" className="input mono" placeholder="0.00" value={stockInCost} onChange={(e) => setStockInCost(e.target.value)} />
          </div>
          <div className="form-group">
            <label>{t('Batch Number')}</label>
            <input className="input mono" placeholder="e.g. B-2026-01" value={stockInBatch} onChange={(e) => setStockInBatch(e.target.value)} />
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
                    setStockInCost(String(target.unitCostUsd ?? 0));
                    setStockInBatch('');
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
        title={t('Seasonal Discount')}
        subtitle={
          seasonalItem
            ? `${seasonalItem.name}${seasonalItem.category ? ` (${seasonalItem.category})` : ''}`
            : undefined
        }
        size="md"
        footer={
          <>
            {seasonalItem && getNormalizedInventoryDiscount(seasonalItem) && (
              <button
                type="button"
                className="btn btn-danger-outline"
                style={{ marginRight: 'auto' }}
                onClick={() => void handleClearSeasonalDiscount()}
              >
                <Trash2 size={14} />
                {t('Remove Discount')}
              </button>
            )}
            <button type="button" className="btn" onClick={() => setSeasonalItem(null)}>
              {t('Cancel')}
            </button>
            <button type="submit" form="seas-form" className="btn btn-blue">
              {t('Save Discount')}
            </button>
          </>
        }
      >
        {seasonalItem && (
          <form
            id="seas-form"
            style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
            onSubmit={handleSaveSeasonalDiscount}
          >
            {/* 1. Discount Scheme Selector */}
            <div className="form-group">
              <label>{t('Discount Scheme')}</label>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                  gap: 8,
                }}
              >
                {(
                  [
                    {
                      id: 'percent',
                      title: t('Percentage Off (%)'),
                      desc: t('e.g. 10%, 20%, 30% off'),
                    },
                    {
                      id: 'fixed_usd',
                      title: t('Fixed Amount Off ($)'),
                      desc: t('e.g. $20, $50, $100 off'),
                    },
                    {
                      id: 'promo_price',
                      title: t('Special Promo Price ($)'),
                      desc: t('Set exact sale price'),
                    },
                  ] as const
                ).map((opt) => {
                  const active = seasScheme === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setSeasScheme(opt.id);
                        if (opt.id === 'percent' && Number(seasVal) > 100) {
                          setSeasVal('15');
                        } else if (opt.id === 'promo_price') {
                          const sellBase = seasonalItem.retailPriceUsd ?? seasonalItem.unitCostUsd;
                          setSeasVal(String(Math.max(0, Math.round(sellBase * 0.85))));
                        }
                      }}
                      style={{
                        textAlign: 'left',
                        padding: '10px 12px',
                        borderRadius: 10,
                        cursor: 'pointer',
                        border: active
                          ? '1.5px solid var(--action-blue)'
                          : '1px solid var(--border-color)',
                        background: active
                          ? 'rgba(37, 99, 235, 0.08)'
                          : 'var(--bg-surface)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <div
                        style={{
                          fontWeight: 700,
                          fontSize: 12.5,
                          color: active ? 'var(--action-blue)' : 'var(--text-primary)',
                        }}
                      >
                        {opt.title}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                        {opt.desc}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Scheme Value + Quick Presets */}
            {seasScheme === 'percent' && (
              <div className="form-group">
                <label>{t('Discount Percentage (%)')}</label>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    step="0.5"
                    className="input mono"
                    style={{ width: 120, fontWeight: 700 }}
                    value={seasVal}
                    onChange={(e) => setSeasVal(e.target.value)}
                  />
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                    {[5, 10, 15, 20, 25, 30, 50].map((p) => (
                      <button
                        key={p}
                        type="button"
                        className={`btn btn-sm mono ${
                          Number(seasVal) === p ? 'btn-blue' : ''
                        }`}
                        onClick={() => setSeasVal(String(p))}
                      >
                        {p}%
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {seasScheme === 'fixed_usd' && (
              <div className="form-group">
                <label>{t('Amount Off ($ USD)')}</label>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    className="input mono"
                    style={{ width: 130, fontWeight: 700 }}
                    value={seasVal}
                    onChange={(e) => setSeasVal(e.target.value)}
                  />
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                    {[5, 10, 20, 30, 50].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        className={`btn btn-sm mono ${
                          Number(seasVal) === amt ? 'btn-blue' : ''
                        }`}
                        onClick={() => setSeasVal(String(amt))}
                      >
                        -${amt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {seasScheme === 'promo_price' && (
              <div className="form-group">
                <label>
                  {t('Special Promo Price ($ USD)')} ·{' '}
                  <span className="mono" style={{ color: 'var(--text-muted)', fontWeight: 500 }}>
                    Sell {formatUsd(seasonalItem.retailPriceUsd ?? seasonalItem.unitCostUsd)}
                  </span>
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className="input mono"
                  style={{ maxWidth: 180, fontWeight: 700 }}
                  value={seasVal}
                  onChange={(e) => setSeasVal(e.target.value)}
                />
              </div>
            )}

            {/* 3. Promo Title + Quick Tags */}
            <div className="form-group">
              <label>{t('Promo / Campaign Label (Optional)')}</label>
              <input
                className="input"
                placeholder="e.g. Holiday Promo, VIP Member, Flash Sale"
                value={seasTitle}
                onChange={(e) => setSeasTitle(e.target.value)}
              />
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                {['Holiday Promo', 'VIP Member', 'Flash Sale', 'New Client', 'Seasonal Offer'].map(
                  (tag) => (
                    <button
                      key={tag}
                      type="button"
                      className="btn btn-sm"
                      style={{ fontSize: 11.5, height: 24, padding: '0 8px' }}
                      onClick={() => setSeasTitle(tag)}
                    >
                      {tag}
                    </button>
                  )
                )}
              </div>
            </div>

            {/* 4. Schedule / Validity */}
            <div
              style={{
                padding: 12,
                borderRadius: 10,
                border: '1px solid var(--border-color)',
                background: 'var(--bg-surface-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <strong style={{ fontSize: 12.5 }}>{t('Schedule & Validity')}</strong>
                <div className="segmented">
                  <button
                    type="button"
                    className={`segmented-btn ${!seasHasDates ? 'active' : ''}`}
                    onClick={() => setSeasHasDates(false)}
                  >
                    {t('Always Active')}
                  </button>
                  <button
                    type="button"
                    className={`segmented-btn ${seasHasDates ? 'active' : ''}`}
                    onClick={() => {
                      setSeasHasDates(true);
                      if (!seasStart) setSeasStart(getTodayIso());
                      if (!seasEnd) setSeasEnd(addDays(getTodayIso(), 30));
                    }}
                  >
                    {t('Date Range')}
                  </button>
                </div>
              </div>

              {seasHasDates && (
                <>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {[
                      { label: t('Today Only'), days: 0 },
                      { label: t('7 Days'), days: 7 },
                      { label: t('14 Days'), days: 14 },
                      { label: t('30 Days'), days: 30 },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        className="btn btn-sm"
                        onClick={() => {
                          const today = getTodayIso();
                          setSeasStart(today);
                          setSeasEnd(addDays(today, preset.days));
                        }}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                  <div className="form-grid-2">
                    <div className="form-group">
                      <label>{t('Start Date')}</label>
                      <DatePicker value={seasStart} onChange={setSeasStart} placeholder="dd/mm/yyyy" />
                    </div>
                    <div className="form-group">
                      <label>{t('End Date')}</label>
                      <DatePicker value={seasEnd} onChange={setSeasEnd} placeholder="dd/mm/yyyy" />
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* 5. Live Price Preview */}
            <div
              style={{
                padding: 12,
                borderRadius: 10,
                border: '1px solid rgba(16, 185, 129, 0.35)',
                background: 'rgba(16, 185, 129, 0.07)',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 12.5, color: '#047857' }}>
                  {t('Live Price Preview')}
                </strong>
                {(() => {
                  const st = getDiscountStatus(draftSeasDiscountObject);
                  return (
                    <span
                      className={`badge ${
                        st === 'active'
                          ? 'badge-success'
                          : st === 'scheduled'
                          ? 'badge-warning'
                          : 'badge-neutral'
                      }`}
                    >
                      {st === 'active'
                        ? t('ACTIVE')
                        : st === 'scheduled'
                        ? t('SCHEDULED')
                        : st === 'expired'
                        ? t('EXPIRED')
                        : t('INACTIVE')}
                    </span>
                  );
                })()}
              </div>
              {(() => {
                const baseSell = seasonalItem.retailPriceUsd ?? seasonalItem.unitCostUsd;
                const preview = computeDiscountForPrice(
                  draftSeasDiscountObject,
                  baseSell,
                  1,
                  seasHasDates && seasStart ? seasStart : getTodayIso()
                );
                return (
                  <div
                    className="mono"
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      fontSize: 13,
                    }}
                  >
                    <span>{t('Sell')}</span>
                    {preview.isActive && preview.savedUsd > 0 ? (
                      <span>
                        <span style={{ textDecoration: 'line-through', color: 'var(--text-muted)', marginRight: 8 }}>
                          {formatUsd(baseSell)}
                        </span>
                        <strong style={{ color: '#047857' }}>
                          {formatUsd(preview.finalPriceUsd)}
                        </strong>
                        <span style={{ fontSize: 11.5, color: '#059669', marginLeft: 6 }}>
                          (Save {formatUsd(preview.savedUsd)})
                        </span>
                      </span>
                    ) : (
                      <span style={{ color: 'var(--text-muted)' }}>{formatUsd(baseSell)}</span>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* 6. Optional Category Bulk Apply */}
            {seasonalItem.category && (
              <label
                className="checkbox-row"
                style={{
                  padding: '8px 10px',
                  borderRadius: 8,
                  border: '1px dashed var(--border-color)',
                  fontSize: 12.5,
                }}
              >
                <input
                  type="checkbox"
                  checked={seasApplyCategory}
                  onChange={(e) => setSeasApplyCategory(e.target.checked)}
                />
                <span>
                  {t('Also apply to all services in category')}{' '}
                  <strong style={{ textTransform: 'capitalize' }}>
                    &ldquo;{seasonalItem.category}&rdquo;
                  </strong>
                </span>
              </label>
            )}
          </form>
        )}
      </Modal>
    </div>
  );
}
