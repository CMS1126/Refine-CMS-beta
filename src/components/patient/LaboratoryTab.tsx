import { FlaskConical, Printer, Save, Search, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import type { Patient } from '../../types/clinic';
import { formatDateDdMmYyyy, getTodayIso } from '../../utils/format';
import { DatePicker } from '../ui/DatePicker';

interface LabPanel {
  category: string;
  tests: string[];
}

export const BLOOD_TEST_PANELS: LabPanel[] = [
  {
    category: 'Hematology & Coagulation',
    tests: [
      'CBC (Complete Blood Count)',
      'ESR (Erythrocyte Sedimentation Rate)',
      'Platelet Count',
      'PT / INR (Prothrombin Time)',
      'aPTT (Activated Partial Thromboplastin Time)',
      'Blood Group & Rh Factor',
      'Reticulocyte Count',
      'Peripheral Blood Smear',
    ],
  },
  {
    category: 'Biochemistry & Organ Function',
    tests: [
      'Fasting Blood Sugar (FBS)',
      'HbA1c (Glycated Hemoglobin)',
      'Lipid Profile (Cholesterol, TG, HDL, LDL)',
      'AST (SGOT)',
      'ALT (SGPT)',
      'ALP (Alkaline Phosphatase)',
      'GGT (Gamma-GT)',
      'Total & Direct Bilirubin',
      'Total Protein & Albumin',
      'BUN / Urea',
      'Serum Creatinine & eGFR',
      'Uric Acid',
      'Electrolytes (Na, K, Cl, Ca, Mg)',
    ],
  },
  {
    category: 'Hormones & Endocrine',
    tests: [
      'TSH (Thyroid Stimulating Hormone)',
      'Free T3 (FT3)',
      'Free T4 (FT4)',
      'Total Testosterone',
      'Free Testosterone',
      'DHEA-S',
      'Estradiol (E2)',
      'Progesterone',
      'FSH & LH',
      'Prolactin',
      'Cortisol (AM)',
      'Fasting Insulin',
    ],
  },
  {
    category: 'Vitamins, Minerals & Hair/Skin Panel',
    tests: [
      'Ferritin',
      'Serum Iron & TIBC',
      'Vitamin D (25-OH)',
      'Vitamin B12',
      'Folate (Vitamin B9)',
      'Serum Zinc',
      'Copper',
      'Biotin / Nutritional Screen',
    ],
  },
  {
    category: 'Infectious Disease & Pre-Procedure Screening',
    tests: [
      'HBsAg (Hepatitis B Surface Antigen)',
      'Anti-HBs (Hepatitis B Antibody)',
      'Anti-HCV (Hepatitis C Antibody)',
      'HIV 1/2 (Rapid / ELISA)',
      'Syphilis (VDRL / RPR / TPHA)',
      'HSV 1/2 IgG & IgM',
      'Serum / Urine Pregnancy Test (β-hCG)',
    ],
  },
  {
    category: 'Inflammatory, Autoimmune & Allergy',
    tests: [
      'hs-CRP (C-Reactive Protein)',
      'ANA (Antinuclear Antibody)',
      'Anti-dsDNA',
      'Rheumatoid Factor (RF)',
      'Total IgE (Allergy Screen)',
      'Food / Inhalant Allergy Panel',
    ],
  },
];

interface SavedLabOrder {
  id: string;
  date: string;
  tests: string[];
  notes?: string;
  createdAt: string;
}

const LAB_STORAGE_KEY = 'refine_patient_labs_v1';

function loadAllLabOrders(): Record<string, SavedLabOrder[]> {
  try {
    const raw = localStorage.getItem(LAB_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, SavedLabOrder[]>;
  } catch {
    return {};
  }
}

function saveAllLabOrders(map: Record<string, SavedLabOrder[]>) {
  try {
    localStorage.setItem(LAB_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

export function LaboratoryTab({ patient }: { patient: Patient }) {
  const { t } = useLanguage();
  const [selectedTests, setSelectedTests] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [labDate, setLabDate] = useState(getTodayIso());
  const [notes, setNotes] = useState('');
  const [orders, setOrders] = useState<SavedLabOrder[]>([]);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    const all = loadAllLabOrders();
    setOrders(all[patient.id] ?? []);
  }, [patient.id]);

  const toggleTest = (testName: string) => {
    setSelectedTests((prev) =>
      prev.includes(testName)
        ? prev.filter((x) => x !== testName)
        : [...prev, testName]
    );
  };

  const togglePanel = (panel: LabPanel) => {
    const allChecked = panel.tests.every((name) => selectedTests.includes(name));
    if (allChecked) {
      setSelectedTests((prev) => prev.filter((x) => !panel.tests.includes(x)));
    } else {
      setSelectedTests((prev) => Array.from(new Set([...prev, ...panel.tests])));
    }
  };

  const filteredPanels = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return BLOOD_TEST_PANELS;
    return BLOOD_TEST_PANELS.map((p) => ({
      ...p,
      tests: p.tests.filter(
        (name) =>
          name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)
      ),
    })).filter((p) => p.tests.length > 0);
  }, [search]);

  const handleSaveOrder = () => {
    if (selectedTests.length === 0) return;
    const entry: SavedLabOrder = {
      id: `lab-${Date.now()}`,
      date: labDate || getTodayIso(),
      tests: [...selectedTests],
      notes: notes.trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    const all = loadAllLabOrders();
    const nextList = [entry, ...(all[patient.id] ?? [])];
    all[patient.id] = nextList;
    saveAllLabOrders(all);
    setOrders(nextList);
    setSelectedTests([]);
    setNotes('');
    setSavedMsg(`Saved lab order (${entry.tests.length} tests)`);
    setTimeout(() => setSavedMsg(null), 3000);
  };

  const handleDeleteOrder = (orderId: string) => {
    if (!window.confirm('Delete this laboratory record?')) return;
    const all = loadAllLabOrders();
    const nextList = (all[patient.id] ?? []).filter((o) => o.id !== orderId);
    all[patient.id] = nextList;
    saveAllLabOrders(all);
    setOrders(nextList);
  };

  const handlePrintOrder = (order: SavedLabOrder) => {
    const win = window.open('', '_blank', 'width=760,height=900');
    if (!win) return;
    const itemsHtml = order.tests
      .map(
        (item, i) =>
          `<tr><td style="padding:7px 10px;border:1px solid #ddd;text-align:center;">${i + 1}</td><td style="padding:7px 10px;border:1px solid #ddd;font-weight:600;">${item}</td><td style="padding:7px 10px;border:1px solid #ddd;text-align:center;">☑</td></tr>`
      )
      .join('');
    win.document.write(`<!doctype html>
<html>
  <head>
    <title>Laboratory Request — ${patient.name}</title>
    <style>
      body { font-family: Inter, Arial, sans-serif; padding: 28px; color: #1e221b; }
      h2 { margin: 0 0 4px; color: #5c6927; }
      .meta { font-size: 13px; color: #555; margin-bottom: 18px; }
      table { width: 100%; border-collapse: collapse; font-size: 13px; }
      th { background: #5c6927; color: #fff; padding: 8px 10px; text-align: left; border: 1px solid #48531e; }
    </style>
  </head>
  <body>
    <h2>Refine Aesthetics — Laboratory Blood Test Request</h2>
    <div class="meta">
      <strong>Patient:</strong> ${patient.name} (${patient.code}) &nbsp;|&nbsp;
      <strong>Phone:</strong> ${patient.phone} &nbsp;|&nbsp;
      <strong>Date:</strong> ${formatDateDdMmYyyy(order.date)}
    </div>
    <table>
      <thead>
        <tr><th style="width:48px;text-align:center;">#</th><th>Blood Test / Lab Item</th><th style="width:80px;text-align:center;">Ordered</th></tr>
      </thead>
      <tbody>${itemsHtml}</tbody>
    </table>
    ${order.notes ? `<p style="margin-top:16px;font-size:13px;"><strong>Clinical Notes:</strong> ${order.notes}</p>` : ''}
    <script>window.print();</script>
  </body>
</html>`);
    win.document.close();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {savedMsg && <div className="toast-banner">{savedMsg}</div>}

      {/* Top Controls Bar */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div className="search-box" style={{ minWidth: 240 }}>
            <Search size={14} />
            <input
              className="search-input"
              placeholder={t('Search blood tests (e.g. CBC, Vitamin D, HIV)...')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div style={{ width: 150 }}>
            <DatePicker value={labDate} onChange={setLabDate} />
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="badge badge-teal mono" style={{ fontSize: 12 }}>
            {selectedTests.length} {t('selected')}
          </span>
          {selectedTests.length > 0 && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setSelectedTests([])}
            >
              {t('Clear')}
            </button>
          )}
          <button
            type="button"
            className="btn btn-primary"
            disabled={selectedTests.length === 0}
            onClick={handleSaveOrder}
          >
            <Save size={14} />
            {t('Save Lab Order')}
          </button>
        </div>
      </div>

      {/* Blood Test Panels Checklist Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
          gap: 12,
        }}
      >
        {filteredPanels.map((panel) => {
          const checkedCount = panel.tests.filter((name) =>
            selectedTests.includes(name)
          ).length;
          const allChecked = checkedCount === panel.tests.length && panel.tests.length > 0;
          return (
            <div
              key={panel.category}
              className="card"
              style={{
                padding: 14,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingBottom: 8,
                  borderBottom: '1px solid var(--border-color)',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13 }}>
                  <FlaskConical size={14} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                  <span>{panel.category}</span>
                </div>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ height: 24, padding: '0 8px', fontSize: 11 }}
                  onClick={() => togglePanel(panel)}
                >
                  {allChecked ? 'Uncheck All' : 'Select All'}
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                {panel.tests.map((testName) => {
                  const isChecked = selectedTests.includes(testName);
                  return (
                    <label
                      key={testName}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '5px 8px',
                        borderRadius: 8,
                        cursor: 'pointer',
                        fontSize: 12.5,
                        background: isChecked ? 'var(--accent-subtle)' : 'transparent',
                        border: isChecked
                          ? '1px solid var(--accent-border)'
                          : '1px solid transparent',
                        fontWeight: isChecked ? 600 : 400,
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleTest(testName)}
                        style={{ accentColor: '#5c6927', width: 15, height: 15, cursor: 'pointer' }}
                      />
                      <span>{testName}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Clinical Notes for Lab Order */}
      <div className="form-group">
        <label>{t('Clinical Indication / Notes (Optional)')}</label>
        <input
          className="input"
          placeholder="e.g. Pre-PRP screening, hair loss workup, fasting 8-12 hours..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>

      {/* Saved Lab Orders History */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h4 style={{ margin: 0, fontSize: 13.5, fontWeight: 700, color: 'var(--text-secondary)' }}>
          {t('Saved Lab Orders')} ({orders.length})
        </h4>
        {orders.length === 0 ? (
          <div className="summary-sub">No laboratory orders recorded for this patient yet.</div>
        ) : (
          orders.map((order) => (
            <div key={order.id} className="detail-item-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="detail-item-top">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <strong className="mono">{formatDateDdMmYyyy(order.date)}</strong>
                  <span className="badge badge-teal mono">{order.tests.length} tests</span>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => handlePrintOrder(order)}
                  >
                    <Printer size={13} />
                    {t('Print')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-icon btn-sm"
                    style={{ color: '#dc2626' }}
                    title={t('Delete')}
                    onClick={() => handleDeleteOrder(order.id)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                {order.tests.map((name) => (
                  <span key={name} className="badge badge-neutral" style={{ fontSize: 11.5 }}>
                    {name}
                  </span>
                ))}
              </div>
              {order.notes && (
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                  {order.notes}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
