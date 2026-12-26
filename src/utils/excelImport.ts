import * as XLSX from 'xlsx';

export async function parseSpreadsheetFile(
  file: File
): Promise<Array<Record<string, unknown>>> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const firstSheet = wb.SheetNames[0];
  if (!firstSheet) return [];
  const sheet = wb.Sheets[firstSheet];
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
  });
}

export function pickField(
  row: Record<string, unknown>,
  candidates: string[]
): string {
  const keys = Object.keys(row);
  for (const cand of candidates) {
    const found = keys.find(
      (k) => k.trim().toLowerCase() === cand.toLowerCase()
    );
    if (found && row[found] !== undefined && row[found] !== null) {
      const val = String(row[found]).trim();
      if (val) return val;
    }
  }
  return '';
}
