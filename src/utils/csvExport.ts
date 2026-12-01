import { DecorTableRecord, InventoryItem } from '../types';

/**
 * Escapes a single CSV cell per RFC 4180 and guards string cells against
 * spreadsheet formula injection (=, +, -, @, tab, CR).
 */
function escapeCsvCell(value: string | number | undefined | null): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '';
  }

  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }

  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsvRow(cells: Array<string | number | undefined | null>): string {
  return cells.map(escapeCsvCell).join(',');
}

export function buildAtelierAdminCsv(
  items: InventoryItem[],
  records: DecorTableRecord[],
  exportedAt: Date = new Date()
): string {
  const rows: string[] = [];

  rows.push(
    toCsvRow([
      'Yabes Atelier Administrative Report',
      `Exported ${exportedAt.toISOString()}`,
      `${items.length} inventory items`,
      `${records.length} shift recaps`,
    ])
  );
  rows.push('');

  rows.push(toCsvRow(['INVENTORY LEDGER']));
  rows.push(
    toCsvRow([
      'Item ID',
      'Item Name',
      'Category',
      'Dispatched',
      'Returned',
      'In Care',
      'Unit',
      'Return Completion (%)',
    ])
  );

  for (const item of items) {
    const pct = Math.round(Math.min(1, item.returned / Math.max(1, item.dispatched)) * 100);
    rows.push(
      toCsvRow([
        item.id,
        item.name,
        item.category,
        item.dispatched,
        item.returned,
        item.inCare,
        item.unit,
        pct,
      ])
    );
  }

  rows.push('');
  rows.push(toCsvRow(['SHIFT RECAP RECORDS']));
  rows.push(
    toCsvRow([
      'Recap ID',
      'Table Code',
      'Title',
      'Zone',
      'Scheduled Date',
      'Period',
      'Shift Time',
      'Lead Worker',
      'Status',
      'Floral Recipe',
      'Stem Count',
      'Hours Logged',
      'Linens',
      'Chargers',
      'Tapers',
      'Vessels',
      'Stemware',
      'Total Tableware Pieces',
      'Damaged Count',
      'Notes',
    ])
  );

  for (const rec of records) {
    const totalPieces =
      rec.pieces.linens +
      rec.pieces.chargers +
      rec.pieces.tapers +
      rec.pieces.vessels +
      rec.pieces.stemware;
    rows.push(
      toCsvRow([
        rec.id,
        rec.tableCode,
        rec.title,
        rec.zone,
        rec.scheduledDate,
        rec.period,
        rec.shiftTime,
        rec.leadWorker,
        rec.status,
        rec.floralRecipe,
        rec.stemCount,
        rec.hoursLogged.toFixed(1),
        rec.pieces.linens,
        rec.pieces.chargers,
        rec.pieces.tapers,
        rec.pieces.vessels,
        rec.pieces.stemware,
        totalPieces,
        rec.damagedCount,
        rec.notes,
      ])
    );
  }

  // Prepend UTF-8 BOM for clean Excel/Sheets rendering of accented characters
  return `\uFEFF${rows.join('\r\n')}`;
}

export function downloadAtelierAdminCsv(
  items: InventoryItem[],
  records: DecorTableRecord[]
): string {
  const now = new Date();
  const dateStamp = now.toISOString().slice(0, 10);
  const filename = `yabes-atelier-report-${dateStamp}.csv`;
  const csv = buildAtelierAdminCsv(items, records, now);

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);

  return filename;
}
