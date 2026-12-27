import type { InventoryItem, ServiceItem } from '../../types/clinic';

const RAW_SERVICES: Array<{
  name: string;
  category: string;
  priceUsd: number;
  description: string | null;
}> = [
  {"name":"9D Face lift- 10","category":"thread","priceUsd":549,"description":null},
  {"name":"9D Face lift- 4","category":"thread","priceUsd":399,"description":null},
  {"name":"9D Face lift- 6","category":"thread","priceUsd":449,"description":null},
  {"name":"9D Face lift- 8","category":"thread","priceUsd":499,"description":null},
  {"name":"ASCE 1 Session","category":"skinbooster","priceUsd":249,"description":null},
  {"name":"ASCE 3 Sessions","category":"skinbooster","priceUsd":669,"description":null},
  {"name":"ASCE 5 Sessions","category":"skinbooster","priceUsd":1059,"description":null},
  {"name":"Armpit Hair Removal 1 session","category":"laser","priceUsd":49,"description":null},
  {"name":"Armpit Hair Removal 10 sessions","category":"laser","priceUsd":349,"description":"30% off"},
  {"name":"Armpit Hair Removal 5 sessions","category":"laser","priceUsd":199,"description":"20% off"},
  {"name":"Beard Hair Removal 1 session","category":"laser","priceUsd":49,"description":null},
  {"name":"Beard Hair Removal 10 sessions","category":"laser","priceUsd":349,"description":"30% off"},
  {"name":"Beard Hair Removal 5 sessions","category":"laser","priceUsd":199,"description":"20% off"},
  {"name":"Botox (Forehead+Crow's Feet) Korean","category":"botox","priceUsd":199,"description":null},
  {"name":"Botox (Forehead+Crow's Feet) Korean (Full)","category":"botox","priceUsd":399,"description":null},
  {"name":"Botox (Forehead/Crow's Feet) Korean","category":"botox","priceUsd":99,"description":null},
  {"name":"Botox (Forehead/Crow's Feet) USA","category":"botox","priceUsd":299,"description":null},
  {"name":"Botox (Glabella) Korean","category":"other","priceUsd":99,"description":null},
  {"name":"Botox (Glabella) USA","category":"botox","priceUsd":299,"description":null},
  {"name":"Botox (Masseter) Korean","category":"botox","priceUsd":279,"description":null},
  {"name":"Botox (Masseter) USA","category":"botox","priceUsd":549,"description":null},
  {"name":"Botox (shoulder)","category":"botox","priceUsd":299,"description":null},
  {"name":"Botox Armpit /Palm or Sole hyperhydrosis","category":"botox","priceUsd":299,"description":null},
  {"name":"CO2 Keloid M/L 1 Lesion","category":"laser","priceUsd":49,"description":null},
  {"name":"CO2 Laser (Half Face) 1 session","category":"laser","priceUsd":89,"description":null},
  {"name":"CO2 Laser Full Face 1 Session","category":"laser","priceUsd":139,"description":null},
  {"name":"CO2 Laser Half Face 3 session","category":"laser","priceUsd":239,"description":"10% off"},
  {"name":"CO2 Laser Half Face 5 session","category":"laser","priceUsd":359,"description":"20$ off"},
  {"name":"CO2 Laser Keloid S 1 Lesion","category":"laser","priceUsd":29,"description":null},
  {"name":"CO2 Mole/Skintag Size M/L 1 Lesion","category":"laser","priceUsd":29,"description":null},
  {"name":"CO2 Mole/Skintag Size S 1 Lesion","category":"laser","priceUsd":19,"description":null},
  {"name":"Consultation fee","category":"other","priceUsd":10,"description":null},
  {"name":"Consumable cost","category":"other","priceUsd":5,"description":"Syringes, Cannula , Numb cream, Needle..."},
  {"name":"Filler (1cc)","category":"Filler","priceUsd":259,"description":null},
  {"name":"Follow Up","category":"other","priceUsd":0,"description":null},
  {"name":"Glutanex Glow (1 Session)","category":"skinbooster","priceUsd":79,"description":null},
  {"name":"Glutanex Glow (3 Sessions)","category":"skinbooster","priceUsd":219,"description":"10%"},
  {"name":"Glutanex Glow (5 Sessions)","category":"skinbooster","priceUsd":339,"description":"15%"},
  {"name":"HP cell regation 1 Session","category":"skinbooster","priceUsd":249,"description":null},
  {"name":"HP cell regation 3 Sessions","category":"skinbooster","priceUsd":669,"description":null},
  {"name":"HP cell regation 5 Sessions","category":"skinbooster","priceUsd":1059,"description":null},
  {"name":"IV NAD+ 1 session","category":"iv therapy","priceUsd":249,"description":null},
  {"name":"IV NAD+ 10 sessions","category":"iv therapy","priceUsd":1749,"description":"30% off"},
  {"name":"IV NAD+ 5 sessions","category":"iv therapy","priceUsd":999,"description":"20% off"},
  {"name":"IV drip (Japan) 1 Session","category":"IV therapy","priceUsd":99,"description":null},
  {"name":"IV drip (Japan) 10 Sessions","category":"IV therapy","priceUsd":699,"description":null},
  {"name":"IV drip (Japan) 3 Session","category":"IV therapy","priceUsd":269,"description":null},
  {"name":"IV drip (Japan) 5 Sessions","category":"IV therapy","priceUsd":399,"description":null},
  {"name":"IV drip (Korean) 1 Session","category":"iv therapy","priceUsd":99,"description":"Cindella"},
  {"name":"IV drip (Korean) 10 Sessions","category":"iv therapy","priceUsd":699,"description":"Cindella — 30% off"},
  {"name":"IV drip (Korean) 3 Sessions","category":"iv therapy","priceUsd":269,"description":"Cindella — 10% off"},
  {"name":"IV drip (Korean) 5 Sessions","category":"iv therapy","priceUsd":399,"description":"Cindella — 20% off"},
  {"name":"Juvelook Skin (1 Session)","category":"biostimulator","priceUsd":449,"description":null},
  {"name":"Juvelook Skin (3 Session)","category":"biostimulator","priceUsd":1219,"description":null},
  {"name":"Juvelook Volume (1 Session)","category":"biostimulator","priceUsd":449,"description":null},
  {"name":"Juvelook Volume (3 Session)","category":"biostimulator","priceUsd":1219,"description":null},
  {"name":"LED Light Therapy 1 Session","category":"laser","priceUsd":29,"description":null},
  {"name":"LED Light Therapy 10 Sessions","category":"laser","priceUsd":199,"description":"30% off"},
  {"name":"LED Light Therapy 5 Sessions","category":"other","priceUsd":119,"description":"20% off"},
  {"name":"LLLT 1 Session","category":"laser","priceUsd":19,"description":null},
  {"name":"LLLT 10 Sessions","category":"laser","priceUsd":139,"description":"30% off"},
  {"name":"LLLT 5 Sessions","category":"laser","priceUsd":79,"description":"20% off"},
  {"name":"Lypolysis (Belly+Waist ) 10times","category":"lipo injection","priceUsd":1299,"description":null},
  {"name":"Lypolysis (Belly+Waist ) 1times","category":"lipo injection","priceUsd":199,"description":null},
  {"name":"Lypolysis (Belly+Waist ) 5times","category":"lipo injection","priceUsd":799,"description":null},
  {"name":"Lypolysis (Thigh) 10times","category":"lipo injection","priceUsd":1299,"description":null},
  {"name":"Lypolysis (Thigh) 1times","category":"lipo injection","priceUsd":199,"description":null},
  {"name":"Lypolysis (Thigh) 5times","category":"lipo injection","priceUsd":799,"description":null},
  {"name":"Lypolysis Bra fat -10times","category":"lipo injection","priceUsd":999,"description":null},
  {"name":"Lypolysis Bra fat -1times","category":"lipo injection","priceUsd":149,"description":null},
  {"name":"Lypolysis Bra fat -5times","category":"lipo injection","priceUsd":599,"description":null},
  {"name":"Lypolysis Double Chin -10times","category":"lipo injection","priceUsd":999,"description":null},
  {"name":"Lypolysis Double Chin -1times","category":"lipo injection","priceUsd":149,"description":null},
  {"name":"Lypolysis Double Chin -5times","category":"lipo injection","priceUsd":599,"description":null},
  {"name":"Lypolysis Upper Arm -10times","category":"lipo injection","priceUsd":999,"description":null},
  {"name":"Lypolysis Upper Arm -5times","category":"lipo injection","priceUsd":599,"description":null},
  {"name":"Lypolysis Upper Arm-1times","category":"lipo injection","priceUsd":149,"description":null},
  {"name":"McCoom 7 (1 Session)","category":"biostimulator","priceUsd":349,"description":null},
  {"name":"McCoom 7 (3 Sessions)","category":"biostimulator","priceUsd":949,"description":null},
  {"name":"NCTF (1 Session)","category":"skinbooster","priceUsd":179,"description":null},
  {"name":"NCTF (3 Sessions)","category":"skinbooster","priceUsd":489,"description":"Save 10%"},
  {"name":"NCTF (5 Sessions)","category":"skinbooster","priceUsd":759,"description":"Save 15%"},
  {"name":"Olidia (1 Session)","category":"biostimulator","priceUsd":399,"description":null},
  {"name":"Olidia (3 Sessions)","category":"biostimulator","priceUsd":1077,"description":null},
  {"name":"PICO (Back Carbon Peel) 1 session","category":"laser","priceUsd":149,"description":null},
  {"name":"PICO (Back Carbon Peel) 3 session","category":"laser","priceUsd":409,"description":null},
  {"name":"PICO (Back Carbon Peel) 5 sessions","category":"laser","priceUsd":599,"description":null},
  {"name":"PICO (Facial Carbon Peel) 1 session","category":"laser","priceUsd":99,"description":null},
  {"name":"PICO (Facial Carbon Peel) 3 sessions","category":"laser","priceUsd":269,"description":"10%"},
  {"name":"PICO (Facial Carbon Peel) 5 sessions","category":"laser","priceUsd":399,"description":"20%"},
  {"name":"PICO (Freckle , Melasma, Nevus) 1 session","category":"laser","priceUsd":99,"description":null},
  {"name":"PICO (Freckle , Melasma, Nevus) 10 sessions","category":"laser","priceUsd":700,"description":"30%off"},
  {"name":"PICO (Freckle , Melasma, Nevus) 3 sessions","category":"laser","priceUsd":270,"description":"10% off"},
  {"name":"PICO (Freckle , Melasma, Nevus) 5 sessions","category":"laser","priceUsd":400,"description":"20% off"},
  {"name":"PICO (Underarm carbon peel) 1 session","category":"laser","priceUsd":89,"description":null},
  {"name":"PICO (Underarm carbon peel) 3 sessions","category":"laser","priceUsd":239,"description":null},
  {"name":"PICO (Underarm carbon peel) 5 session","category":"laser","priceUsd":359,"description":null},
  {"name":"PICO( Lip whitening) 3 sessions","category":"laser","priceUsd":129,"description":null},
  {"name":"PICO-Eyebrow tatoo removal (3 sessions)","category":"laser","priceUsd":129,"description":"3 times"},
  {"name":"PICO-Eyebrow tatoo removal (5 sessions)","category":"laser","priceUsd":199,"description":"5 times"},
  {"name":"PRP (1 session)","category":"prp","priceUsd":69,"description":null},
  {"name":"PRP (3 Sessions)","category":"prp","priceUsd":189,"description":null},
  {"name":"PRP (5 Sessions)","category":"prp","priceUsd":299,"description":null},
  {"name":"Pico Rejuvenation (1 Session)","category":"laser","priceUsd":99,"description":null},
  {"name":"Pico Rejuvenation (3 Sessions)","category":"laser","priceUsd":269,"description":null},
  {"name":"Pico Rejuvenation (5 Sessions)","category":"laser","priceUsd":399,"description":null},
  {"name":"Pico-Eyebrow tatoo removal (1 session)","category":"laser","priceUsd":49,"description":"1 session"},
  {"name":"Pico-Eyebrow tatoo removal (10 sessions)","category":"laser","priceUsd":349,"description":"10 times"},
  {"name":"Profhilo (1 Session)","category":"skinbooster","priceUsd":449,"description":null},
  {"name":"Profhilo (3 Sessions)","category":"skinbooster","priceUsd":1219,"description":"10%"},
  {"name":"Profhilo (5 Sessions)","category":"skinbooster","priceUsd":1799,"description":"15%"},
  {"name":"Profhilo Structura 1 Session","category":"Skinbooster","priceUsd":619,"description":null},
  {"name":"Profhilo Structura 3 Sessions","category":"Skinbooster","priceUsd":1659,"description":null},
  {"name":"Profhilo Structura 5 Sessions","category":"skinbooster","priceUsd":2629,"description":null},
  {"name":"Re2O 1 Session","category":"skinbooster","priceUsd":499,"description":null},
  {"name":"Re2O 3 Sessions","category":"skinbooster","priceUsd":1349,"description":null},
  {"name":"Re2O 5 Sessions","category":"skinbooster","priceUsd":2119,"description":null},
  {"name":"Rejuran Healer (1 Session)","category":"skinbooster","priceUsd":199,"description":null},
  {"name":"Rejuran Healer (3 Sessions)","category":"skinbooster","priceUsd":539,"description":"10%"},
  {"name":"Rejuran Healer (5 Sessions)","category":"skinbooster","priceUsd":849,"description":"15%"},
  {"name":"Rejuran I (1 Session)","category":"skinbooster","priceUsd":199,"description":null},
  {"name":"Rejuran I (3 Sessions)","category":"skinbooster","priceUsd":539,"description":"10%"},
  {"name":"Rejuran I (5 Sessions)","category":"skinbooster","priceUsd":849,"description":"15%"},
  {"name":"Sculptra (1 Session)","category":"biostimulator","priceUsd":649,"description":null},
  {"name":"Sculptra (3 Sessions)","category":"biostimulator","priceUsd":1759,"description":null},
  {"name":"Spa-Armpit Radiant Treatment 1 Session","category":"spa","priceUsd":69,"description":"Exfoliate + VitC (vial) + Spirulina powder + Microneedling pen + Whitening Mask"},
  {"name":"Spa-Armpit Radiant Treatment 10 sessions","category":"spa","priceUsd":409,"description":"Exfoliate + VitC (vial) + Spirulina powder + Microneedling pen + Whitening Mask — 40% saved"},
  {"name":"Spa-Armpit Radiant Treatment 5 session","category":"spa","priceUsd":239,"description":"Exfoliate + VitC (vial) + Spirulina powder + Microneedling pen + Whitening Mask — 30% saved"},
  {"name":"Spa-Classic Skin Detox 1 Session","category":"spa","priceUsd":29,"description":"Clean + Exfoliation + Acne Extraction + Soothing Mask"},
  {"name":"Spa-Classic Skin Detox 10 Sessions","category":"spa","priceUsd":179,"description":"Clean + Exfoliation + Acne Extraction + Soothing Mask — 40% saved"},
  {"name":"Spa-Classic Skin Detox 5 Session","category":"spa","priceUsd":99,"description":"Clean + Exfoliation + Acne Extraction +Vit C /Cryogel +X5 ampule +Soothing Mask — 30% saved"},
  {"name":"Spa-Pharmology Anti-Aging Therapy 1 session","category":"spa","priceUsd":69,"description":"Pharmology AP-1+ Modeling mask"},
  {"name":"Spa-Pharmology Anti-Aging Therapy 10 sessions","category":"spa","priceUsd":409,"description":"Pharmology AP-1+ Modeling mask — 40% saved"},
  {"name":"Spa-Pharmology Anti-Aging Therapy 5 sessions","category":"spa","priceUsd":239,"description":"Pharmology AP-1+ Modeling mask — 30% saved"},
  {"name":"Spa-Pharmology Repair therapy 1 session","category":"spa","priceUsd":69,"description":"Pharmology EN-1+ Modeling mask"},
  {"name":"Spa-Pharmology Repair therapy 10 sessions","category":"spa","priceUsd":409,"description":"Pharmology EN-1+ Modeling mask — 40% saved"},
  {"name":"Spa-Pharmology Repair therapy 5 sessions","category":"spa","priceUsd":239,"description":"Pharmology EN-1+ Modeling mask — 30% saved"},
  {"name":"Spa-Refine Soothing Glow Therapy 1 Session","category":"spa","priceUsd":39,"description":"Clean + Exfoliation + Acne Extraction +Vit C /Cryogel +X5 ampule +Soothing Mask"},
  {"name":"Spa-Refine Soothing Glow Therapy 10 Sessions","category":"spa","priceUsd":239,"description":"Clean + Exfoliation + Acne Extraction +Vit C /Cryogel +X5 ampule +Soothing Mask — 40% saved"},
  {"name":"Spa-Refine Soothing Glow Therapy 5 Sessions","category":"spa","priceUsd":139,"description":"Clean + Exfoliation + Acne Extraction +Vit C /Cryogel +X5 ampule +Soothing Mask — 30% saved"},
  {"name":"Spa-Refine Whitening glow therapy 1 Session","category":"spa","priceUsd":59,"description":"Clean + Exfoliation + Acne Extraction +Vit-C + X5 ampule+ Whitening Mask (HistoLab) + Modeling mask"},
  {"name":"Spa-Refine Whitening glow therapy 10 Session","category":"spa","priceUsd":359,"description":"Clean + Exfoliation + Acne Extraction +Vit-C + X5 ampule+ Whitening Mask (HistoLab) + Modeling mask — 40% saved"},
  {"name":"Spa-Refine Whitening glow therapy 5 Session","category":"spa","priceUsd":209,"description":"Clean + Exfoliation + Acne Extraction +Vit-C + X5 ampule+ Whitening Mask (HistoLab) + Modeling mask — 30% saved"},
  {"name":"WL- Spatina 1st month","category":"tirzepatide","priceUsd":449,"description":null},
  {"name":"WL- Spatina 3months package","category":"tirzepatide","priceUsd":1319,"description":null},
  {"name":"WL-Mounjaro 1st month","category":"tirzepatide","priceUsd":629,"description":null},
  {"name":"WL-Mounjaro 2nd month","category":"tirzepatide","priceUsd":869,"description":null},
  {"name":"WL-Mounjaro 3month Package","category":"tirzepatide","priceUsd":2349,"description":null},
  {"name":"WL-Mounjaro 3rd month","category":"tirzepatide","priceUsd":1109,"description":null},
  {"name":"WL-Spatina 2nd months","category":"tirzepatide","priceUsd":489,"description":null},
  {"name":"WL-Spatina 3rd months","category":"tirzepatide","priceUsd":529,"description":null},
  {"name":"YF PN+ (1 Session)","category":"skinbooster","priceUsd":159,"description":null},
  {"name":"YF PN+ (3 Sessions)","category":"skinbooster","priceUsd":429,"description":"Save 10%"},
  {"name":"YF PN+ (5 Sessions)","category":"skinbooster","priceUsd":679,"description":"Save 15%"},
  {"name":"Melasma Package Level I (1 Session)","category":"package","priceUsd":119,"description":null},
  {"name":"Melasma Package Level I (3 Sessions)","category":"package","priceUsd":329,"description":null},
  {"name":"Melasma Package Level I (5 Sessions)","category":"package","priceUsd":499,"description":null},
  {"name":"Melasma Package Level 2 (1 Session)","category":"package","priceUsd":159,"description":null},
  {"name":"Melasma Package Level 2 (3 Sessions)","category":"package","priceUsd":429,"description":null},
  {"name":"Melasma Package Level 2 (5 Sessions)","category":"package","priceUsd":599,"description":null},
  {"name":"Melasma Package Level 3 (1 Session)","category":"package","priceUsd":259,"description":null},
  {"name":"Melasma Package Level 3 (3 Sessions)","category":"package","priceUsd":699,"description":null},
  {"name":"Melasma Package Level 3 (5 Sessions)","category":"package","priceUsd":1039,"description":null},
  {"name":"Melasma Package Level 4 (1 Session)","category":"package","priceUsd":299,"description":null},
  {"name":"Melasma Package Level 4 (3 Sessions)","category":"package","priceUsd":809,"description":null},
  {"name":"Melasma Package Level 4 (5 Sessions)","category":"package","priceUsd":1199,"description":null},
  {"name":"Hair treatment Lv1 (1 month)","category":"hair","priceUsd":119,"description":"Drug (Minoxidil / Finasteride...) + Shampoo + Supplement"},
  {"name":"Hair treatment Lv1 (3 months)","category":"hair","priceUsd":339,"description":"Drug (Minoxidil / Finasteride...) + Shampoo + Supplement"},
  {"name":"Hair treatment Lv1 (5 months)","category":"hair","priceUsd":499,"description":"Drug (Minoxidil / Finasteride...) + Shampoo + Supplement"},
  {"name":"Hair treatment Lv2 (1 month)","category":"hair","priceUsd":209,"description":"Drug (Minoxidil / Finasteride...) + Shampoo + Supplement + LLLT(once/week)"},
  {"name":"Hair treatment Lv2 (3 months)","category":"hair","priceUsd":569,"description":"Drug (Minoxidil / Finasteride...) + Shampoo + Supplement + LLLT"},
  {"name":"Hair treatment Lv2 (5 months)","category":"hair","priceUsd":839,"description":"Drug (Minoxidil / Finasteride...) + Shampoo + Supplement + LLLT"},
  {"name":"Hair treatment Lv3 (1 month)","category":"hair","priceUsd":279,"description":"Drug (Minoxidil / Finasteride...) + Shampoo + Supplement + LLLT + PRP(3-4 times)"},
  {"name":"Hair treatment Lv3 (3 months)","category":"hair","priceUsd":769,"description":"Drug (Minoxidil / Finasteride...) + Shampoo + Supplement + LLLT + PRP"},
  {"name":"Hair treatment Lv3 (5 months)","category":"hair","priceUsd":1139,"description":"Drug (Minoxidil / Finasteride...) + Shampoo + Supplement + LLLT + PRP"},
  {"name":"Hair treatment Lv4 (1 month)","category":"hair","priceUsd":349,"description":"Medication + LLLT + PRP + Mesohair (F-hairmen)"},
  {"name":"Hair treatment Lv4 (3 months)","category":"hair","priceUsd":939,"description":"Medication + LLLT + PRP + Mesohair (F-hairmen)"},
  {"name":"Hair treatment Lv4 (5 months)","category":"hair","priceUsd":1399,"description":"Medication + LLLT + PRP + Mesohair (F-hairmen)"},
  {"name":"Refrax CO2 Full Face (1 Session)","category":"package","priceUsd":139,"description":null},
  {"name":"Refrax CO2 Full Face (3 Sessions)","category":"package","priceUsd":379,"description":null},
  {"name":"Refrax CO2 Full Face (5 Sessions)","category":"package","priceUsd":559,"description":null},
  {"name":"Refrax CO2 Half Face (1 Session)","category":"package","priceUsd":89,"description":null},
  {"name":"Refrax CO2 Half Face (3 Sessions)","category":"package","priceUsd":239,"description":null},
  {"name":"Refrax CO2 Half Face (5 Sessions)","category":"package","priceUsd":359,"description":null},
  {"name":"Refrax CO2 Plus Full Face (1 Session)","category":"package","priceUsd":199,"description":"Co2 + Meso(PN)"},
  {"name":"Refrax CO2 Plus Full Face (3 Sessions)","category":"package","priceUsd":539,"description":null},
  {"name":"Refrax CO2 Plus Full Face (5 Sessions)","category":"package","priceUsd":799,"description":null},
  {"name":"Refrax CO2 Premium Full Face (1 Session)","category":"package","priceUsd":419,"description":"CO2 + Juvelook"},
  {"name":"Refrax CO2 Premium Full Face (3 Sessions)","category":"package","priceUsd":1129,"description":null},
  {"name":"Refrax CO2 Premium Full Face (5 Sessions)","category":"package","priceUsd":2089,"description":null}
];

function parseSessionVariant(name: string): { baseName: string; sessions: number } | null {
  if (/^9d\s+face\s+lift/i.test(name)) return null;
  const m = name.match(
    /(?:\(\s*(\d+)\s*(?:sessions?|times?|months?)\s*\)|[-\s]+(\d+)\s*(?:sessions?|times?|months?))\s*$/i
  );
  if (!m || m.index === undefined) return null;
  const sessions = Number(m[1] ?? m[2]);
  const baseName = name
    .slice(0, m.index)
    .trim()
    .replace(/[-–]+$/, '')
    .trim();
  if (!baseName || !Number.isFinite(sessions) || sessions <= 0) return null;
  return { baseName, sessions };
}

function normalizeGroupKey(baseName: string): string {
  return baseName
    .toLowerCase()
    .replace(/[()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildGroupedCatalog(): ServiceItem[] {
  const groups = new Map<
    string,
    Array<{
      raw: (typeof RAW_SERVICES)[number];
      baseName: string;
      sessions: number;
    }>
  >();
  const standalone: Array<(typeof RAW_SERVICES)[number]> = [];

  for (const s of RAW_SERVICES) {
    const parsed = parseSessionVariant(s.name);
    if (!parsed) {
      standalone.push(s);
      continue;
    }
    const key = normalizeGroupKey(parsed.baseName);
    const list = groups.get(key) ?? [];
    list.push({ raw: s, baseName: parsed.baseName, sessions: parsed.sessions });
    groups.set(key, list);
  }

  const result: ServiceItem[] = [];
  let idx = 1;

  for (const s of standalone) {
    result.push({
      id: `srv-${idx++}`,
      name: s.name,
      category: s.category.toLowerCase(),
      priceUsd: s.priceUsd,
      description: s.description ?? undefined,
      active: true,
    });
  }

  for (const entries of groups.values()) {
    if (entries.length === 1) {
      const only = entries[0].raw;
      result.push({
        id: `srv-${idx++}`,
        name: only.name,
        category: only.category.toLowerCase(),
        priceUsd: only.priceUsd,
        description: only.description ?? undefined,
        active: true,
      });
      continue;
    }

    const sorted = [...entries].sort((a, b) => a.sessions - b.sessions);
    const primary = sorted[0];
    const tiers = sorted.map((e) => ({
      sessions: e.sessions,
      priceUsd: e.raw.priceUsd,
    }));
    const firstDesc = sorted.find((e) => Boolean(e.raw.description))?.raw.description;

    result.push({
      id: `srv-${idx++}`,
      name: primary.baseName,
      category: primary.raw.category.toLowerCase(),
      priceUsd: tiers[0].priceUsd,
      sessionTiers: tiers,
      description: firstDesc ?? undefined,
      active: true,
    });
  }

  return result.sort((a, b) => a.name.localeCompare(b.name));
}

export const FULL_MOCK_CATALOG: ServiceItem[] = buildGroupedCatalog();

const RAW_INVENTORY: Array<{
  sku: string | null;
  name: string;
  category: string | null;
  stockQty: number;
  reorderLevel: number;
  unitCostUsd: number | null;
  retailPriceUsd: number | null;
  supplier: string | null;
  expiryDate: string | null;
}> = [
  {"sku":"RA","name":"RA0.05% cream","category":"Skincare","stockQty":0,"reorderLevel":1,"unitCostUsd":6,"retailPriceUsd":6,"supplier":null,"expiryDate":null},
  {"sku":"az","name":"AZ10%","category":"Skincare","stockQty":0,"reorderLevel":1,"unitCostUsd":6,"retailPriceUsd":6,"supplier":null,"expiryDate":null},
  {"sku":null,"name":"Ketovex-Z","category":null,"stockQty":5,"reorderLevel":0,"unitCostUsd":null,"retailPriceUsd":10,"supplier":null,"expiryDate":null},
  {"sku":null,"name":"Dermivex B","category":null,"stockQty":4,"reorderLevel":2,"unitCostUsd":null,"retailPriceUsd":2.5,"supplier":null,"expiryDate":null},
  {"sku":null,"name":"S7 Pharmology Barrier Balance Fluid","category":"Skincare","stockQty":49,"reorderLevel":0,"unitCostUsd":null,"retailPriceUsd":50,"supplier":null,"expiryDate":null},
  {"sku":"Hairspray(F)","name":"Hairspray(F)","category":"Hair Spray","stockQty":1,"reorderLevel":1,"unitCostUsd":25,"retailPriceUsd":25,"supplier":null,"expiryDate":null},
  {"sku":"Mc","name":"Maccoom 7","category":"Skinbooster","stockQty":1,"reorderLevel":1,"unitCostUsd":153,"retailPriceUsd":153,"supplier":null,"expiryDate":null},
  {"sku":"FIL-1","name":"Neuramis Deep Lidocaine","category":null,"stockQty":9,"reorderLevel":0,"unitCostUsd":null,"retailPriceUsd":250,"supplier":null,"expiryDate":null},
  {"sku":"SKB.10","name":"NCTF","category":"Skinbooster","stockQty":5,"reorderLevel":2,"unitCostUsd":null,"retailPriceUsd":179,"supplier":null,"expiryDate":null},
  {"sku":"SKB.3","name":"Youthfill PN+","category":"Skinbooster","stockQty":16,"reorderLevel":3,"unitCostUsd":null,"retailPriceUsd":159,"supplier":null,"expiryDate":null},
  {"sku":null,"name":"Sunscreen","category":null,"stockQty":4,"reorderLevel":0,"unitCostUsd":null,"retailPriceUsd":10,"supplier":null,"expiryDate":null},
  {"sku":null,"name":"BP 2.5%","category":null,"stockQty":4,"reorderLevel":0,"unitCostUsd":null,"retailPriceUsd":6,"supplier":null,"expiryDate":null},
  {"sku":"S7","name":"Pharmology Hybrid Boosting Toner","category":null,"stockQty":19,"reorderLevel":1,"unitCostUsd":null,"retailPriceUsd":40,"supplier":null,"expiryDate":null},
  {"sku":"IV-001","name":"Whitening IV drip","category":null,"stockQty":8,"reorderLevel":1,"unitCostUsd":null,"retailPriceUsd":100,"supplier":null,"expiryDate":null},
  {"sku":null,"name":"RA 0.025","category":"Skincare","stockQty":3,"reorderLevel":0,"unitCostUsd":null,"retailPriceUsd":6,"supplier":null,"expiryDate":null},
  {"sku":null,"name":"CM Gel","category":"Skincare","stockQty":3,"reorderLevel":0,"unitCostUsd":null,"retailPriceUsd":6,"supplier":null,"expiryDate":null},
  {"sku":null,"name":"Alpha Arbutin Cream","category":"Skincare","stockQty":3,"reorderLevel":0,"unitCostUsd":null,"retailPriceUsd":7,"supplier":null,"expiryDate":null},
  {"sku":null,"name":"Iteamtest","category":null,"stockQty":200,"reorderLevel":10,"unitCostUsd":null,"retailPriceUsd":10,"supplier":null,"expiryDate":"2028-05-05"},
  {"sku":null,"name":"A cleanser","category":null,"stockQty":5,"reorderLevel":1,"unitCostUsd":null,"retailPriceUsd":15,"supplier":null,"expiryDate":null},
  {"sku":null,"name":"Rejuran Healer (1 Syringe)","category":"Skinbooster","stockQty":3,"reorderLevel":1,"unitCostUsd":null,"retailPriceUsd":199,"supplier":"The Grow TLP","expiryDate":"2028-12-07"},
  {"sku":null,"name":"Botulax","category":"Botox","stockQty":4,"reorderLevel":1,"unitCostUsd":null,"retailPriceUsd":279,"supplier":null,"expiryDate":null},
  {"sku":null,"name":"Imxia Spray","category":"Hair Spray","stockQty":3,"reorderLevel":1,"unitCostUsd":null,"retailPriceUsd":25,"supplier":null,"expiryDate":null},
  {"sku":null,"name":"Swiss Zinc 25mg 1 Bottle (30 capsules)","category":"Supplement","stockQty":10,"reorderLevel":0,"unitCostUsd":null,"retailPriceUsd":null,"supplier":null,"expiryDate":null},
  {"sku":null,"name":"Hair nutrition for woman 1 bottle (60 capsules)","category":"Supplement","stockQty":4,"reorderLevel":1,"unitCostUsd":null,"retailPriceUsd":22,"supplier":null,"expiryDate":null},
  {"sku":null,"name":"Hair nutrition for man 1 bottle (60 capsules)","category":"Supplement","stockQty":5,"reorderLevel":1,"unitCostUsd":null,"retailPriceUsd":null,"supplier":null,"expiryDate":null},
  {"sku":null,"name":"S6 Pharmology Skin Reset Drop 50ml","category":"Skincare","stockQty":29,"reorderLevel":5,"unitCostUsd":null,"retailPriceUsd":65,"supplier":null,"expiryDate":null},
  {"sku":null,"name":"S5 Pharmology pH Control Cleanser 300ml","category":"Skincare","stockQty":17,"reorderLevel":5,"unitCostUsd":null,"retailPriceUsd":30,"supplier":null,"expiryDate":null},
  {"sku":null,"name":"S4 Pharmology Inner wash 150ml","category":"Skincare","stockQty":25,"reorderLevel":5,"unitCostUsd":null,"retailPriceUsd":20,"supplier":null,"expiryDate":null},
  {"sku":null,"name":"S3 Pharmology Epiderm Cryo-Gel 150ml","category":"Skincare","stockQty":29,"reorderLevel":5,"unitCostUsd":null,"retailPriceUsd":35,"supplier":null,"expiryDate":null},
  {"sku":null,"name":"S2 Pharmology Radiance Tight fluid 50g","category":"Skincare","stockQty":48,"reorderLevel":5,"unitCostUsd":null,"retailPriceUsd":65,"supplier":null,"expiryDate":null},
  {"sku":null,"name":"S1 Pharmology Intensive Barrier 50g","category":"Skincare","stockQty":46,"reorderLevel":5,"unitCostUsd":null,"retailPriceUsd":65,"supplier":null,"expiryDate":null},
  {"sku":null,"name":"Allergan 100IU","category":"Botox","stockQty":3,"reorderLevel":1,"unitCostUsd":50,"retailPriceUsd":550,"supplier":null,"expiryDate":null}
];

export const FULL_MOCK_INVENTORY: InventoryItem[] = RAW_INVENTORY.map((item, idx) => ({
  id: `inv-${idx + 1}`,
  sku: item.sku ?? '—',
  name: item.name,
  category: item.category ?? undefined,
  unit: 'unit',
  stockQty: item.stockQty,
  reorderLevel: item.reorderLevel,
  unitCostUsd: item.unitCostUsd ?? 0,
  retailPriceUsd: item.retailPriceUsd ?? undefined,
  supplier: item.supplier ?? undefined,
  expiryDate: item.expiryDate ?? undefined,
}));
