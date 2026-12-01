import ExcelJS from 'exceljs';
import type {
  EventRundown,
  GudangSlot,
  MonthlyDealRecap,
  TeamCloserMember,
} from '../types';

const MONTH_NAMES_ID: Record<string, string> = {
  '01': 'JANUARI',
  '02': 'FEBRUARI',
  '03': 'MARET',
  '04': 'APRIL',
  '05': 'MEI',
  '06': 'JUNI',
  '07': 'JULI',
  '08': 'AGUSTUS',
  '09': 'SEPTEMBER',
  '10': 'OKTOBER',
  '11': 'NOVEMBER',
  '12': 'DESEMBER',
};

function sanitizeFormulaText(raw: string | undefined | null): string {
  const str = String(raw ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function toArgb(hex: string, fallback = 'FFFFFFFF'): string {
  const clean = hex.replace('#', '').trim().toUpperCase();
  if (/^[0-9A-F]{6}$/.test(clean)) {
    return `FF${clean}`;
  }
  return fallback;
}

function isDarkHex(hex: string): boolean {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luma < 125;
}

function formatDealingSlash(iso: string): string {
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

function formatEventSlash(iso: string): string {
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  return `${Number(m)}/${Number(d)}/${y}`;
}

function sanitizeSheetName(name: string): string {
  return name.replace(/[\\/*?:[\]]/g, '_').slice(0, 31) || 'Sheet1';
}

async function triggerWorkbookDownload(workbook: ExcelJS.Workbook, fileName: string) {
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FF333333' } },
  left: { style: 'thin', color: { argb: 'FF333333' } },
  bottom: { style: 'thin', color: { argb: 'FF333333' } },
  right: { style: 'thin', color: { argb: 'FF333333' } },
};

export async function exportMonthlyRekapXlsx(
  deals: MonthlyDealRecap[],
  members: TeamCloserMember[],
  activeMonthKey?: string
) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Yabes Atelier';
  workbook.created = new Date();

  const memberMap = new Map(members.map((m) => [m.id, m]));
  const monthKeys = Array.from(new Set(deals.map((d) => d.monthKey))).sort();
  if (activeMonthKey && !monthKeys.includes(activeMonthKey)) {
    monthKeys.push(activeMonthKey);
  }
  if (monthKeys.length === 0) {
    monthKeys.push('2026-08');
  }

  for (const mKey of monthKeys) {
    const [year, monthNum] = mKey.split('-');
    const monthLabel = MONTH_NAMES_ID[monthNum] || mKey;
    const sheet = workbook.addWorksheet(sanitizeSheetName(monthLabel));

    sheet.columns = [
      { width: 6 },   // A: No.
      { width: 14 },  // B: Dealing
      { width: 22 },  // C: Client
      { width: 32 },  // D: Jenis Decor
      { width: 24 },  // E: Tempat
      { width: 14 },  // F: Date
      { width: 17 },  // G: Total
      { width: 17 },  // H: Transfer
      { width: 15 },  // I: Kurang
      { width: 13 },  // J: Status
      { width: 13 },  // K: Charge
    ];

    // Row 1 Banner
    sheet.mergeCells('A1:J1');
    const bannerCell = sheet.getCell('A1');
    bannerCell.value = `REKAP DEAL DECOR ${monthLabel} ${year || '2026'}`;
    bannerCell.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FF111111' } };
    bannerCell.alignment = { vertical: 'middle', horizontal: 'center' };
    bannerCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFCFE2F3' } };
    for (let col = 1; col <= 10; col++) {
      sheet.getRow(1).getCell(col).border = THIN_BORDER;
    }
    sheet.getRow(1).height = 28;
    sheet.getRow(2).height = 10;

    // Row 3 Headers
    const headers = ['No.', 'Dealing', 'Client', 'Jenis Decor', 'Tempat', 'Date', 'Total', 'Transfer', 'Kurang', 'Status', 'Charge'];
    const headerRow = sheet.getRow(3);
    headerRow.height = 22;
    headers.forEach((h, idx) => {
      const cell = headerRow.getCell(idx + 1);
      cell.value = h;
      cell.font = { name: 'Calibri', size: 11, bold: idx < 10, color: { argb: 'FF111111' } };
      cell.alignment = { vertical: 'middle', horizontal: idx === 10 ? 'left' : 'center' };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: idx < 10 ? 'FF9FC5E8' : 'FFCFE2F3' },
      };
      if (idx < 10) {
        cell.border = THIN_BORDER;
      }
    });

    const monthDeals = deals.filter((d) => d.monthKey === mKey);
    let totalSum = 0;

    monthDeals.forEach((deal, idx) => {
      const rowNum = 4 + idx;
      const row = sheet.getRow(rowNum);
      row.height = 20;

      const closer = memberMap.get(deal.closerMemberId);
      const closerHex = closer?.closerColorHex || '#FFFFFF';
      const isCrossMonth = deal.eventDate.slice(0, 7) !== deal.monthKey;
      const kurangVal = Math.max(0, deal.totalRp - deal.transferRp);
      totalSum += deal.totalRp;

      row.getCell(1).value = idx + 1;
      row.getCell(1).alignment = { vertical: 'middle', horizontal: 'center' };

      row.getCell(2).value = formatDealingSlash(deal.dealingDate);
      row.getCell(2).alignment = { vertical: 'middle', horizontal: 'center' };

      const clientCell = row.getCell(3);
      clientCell.value = sanitizeFormulaText(deal.clientName);
      clientCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: toArgb(closerHex) } };
      clientCell.font = {
        name: 'Calibri',
        size: 11,
        color: { argb: isDarkHex(closerHex) ? 'FFFFFFFF' : 'FF111111' },
      };
      clientCell.alignment = { vertical: 'middle', horizontal: 'left' };

      row.getCell(4).value = sanitizeFormulaText(deal.jenisDecor);
      row.getCell(5).value = sanitizeFormulaText(deal.tempat);

      const dateCell = row.getCell(6);
      dateCell.value = formatEventSlash(deal.eventDate);
      dateCell.alignment = { vertical: 'middle', horizontal: 'center' };
      if (isCrossMonth) {
        dateCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFB4A7D6' } };
      }

      const totalCell = row.getCell(7);
      totalCell.value = deal.totalRp;
      totalCell.numFmt = '"Rp "#,##0';
      totalCell.alignment = { vertical: 'middle', horizontal: 'right' };

      const tfCell = row.getCell(8);
      tfCell.value = deal.transferRp;
      tfCell.numFmt = '"Rp "#,##0';
      tfCell.alignment = { vertical: 'middle', horizontal: 'right' };

      const kurangCell = row.getCell(9);
      kurangCell.value = { formula: `G${rowNum}-H${rowNum}`, result: kurangVal };
      kurangCell.numFmt = '"Rp "#,##0';
      kurangCell.alignment = { vertical: 'middle', horizontal: 'right' };

      const statusCell = row.getCell(10);
      statusCell.value = deal.status;
      statusCell.alignment = { vertical: 'middle', horizontal: 'center' };
      if (deal.status === 'Lunas') {
        statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9EAD3' } };
        statusCell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF274E13' } };
      } else if (deal.status === 'DP') {
        statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF2CC' } };
        statusCell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF7F6000' } };
      } else {
        statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF4CCCC' } };
        statusCell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF660000' } };
      }

      if (deal.chargeRp && deal.chargeRp > 0) {
        const chargeCell = row.getCell(11);
        chargeCell.value = deal.chargeRp;
        chargeCell.numFmt = '#,##0';
        chargeCell.alignment = { vertical: 'middle', horizontal: 'right' };
      }

      for (let col = 1; col <= 10; col++) {
        row.getCell(col).border = THIN_BORDER;
      }
    });

    // TOTAL Row matching Screenshot 1
    const lastDataRow = Math.max(4, 3 + monthDeals.length);
    const totalRowNum = 4 + monthDeals.length;
    const totalRow = sheet.getRow(totalRowNum);
    totalRow.height = 22;
    sheet.mergeCells(`A${totalRowNum}:F${totalRowNum}`);
    const totalLabel = totalRow.getCell(1);
    totalLabel.value = 'TOTAL';
    totalLabel.font = { name: 'Calibri', size: 11, bold: true };
    totalLabel.alignment = { vertical: 'middle', horizontal: 'center' };

    const totalSumCell = totalRow.getCell(7);
    totalSumCell.value =
      monthDeals.length > 0 ? { formula: `SUM(G4:G${lastDataRow})`, result: totalSum } : 0;
    totalSumCell.numFmt = '"Rp "#,##0';
    totalSumCell.font = { name: 'Calibri', size: 11, bold: true };
    totalSumCell.alignment = { vertical: 'middle', horizontal: 'right' };

    for (let col = 1; col <= 10; col++) {
      totalRow.getCell(col).border = THIN_BORDER;
    }
  }

  const label = activeMonthKey
    ? `REKAP_DECOR_${activeMonthKey}.xlsx`
    : 'REKAP_DECOR_YABES_ATELIER.xlsx';
  await triggerWorkbookDownload(workbook, label);
}

export async function exportRundownXlsx(rundown: EventRundown) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Yabes Atelier';
  const sheet = workbook.addWorksheet(sanitizeSheetName(rundown.eventTitle || 'Rundown'));

  sheet.columns = [
    { width: 7 },   // A: No.
    { width: 16 },  // B: Waktu
    { width: 14 },  // C: Durasi
    { width: 42 },  // D: Agenda
    { width: 22 },  // E: PIC
    { width: 48 },  // F: Catatan
  ];

  const accentArgb = toArgb(rundown.accentHex || '#FF00FF', 'FFFF00FF');

  // Row 1 Banner
  sheet.mergeCells('A1:F1');
  const titleCell = sheet.getCell('A1');
  titleCell.value = sanitizeFormulaText(rundown.eventTitle);
  titleCell.font = { name: 'Times New Roman', size: 16, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'center' };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: accentArgb } };
  sheet.getRow(1).height = 28;

  // Row 2 Italic Subtitle
  sheet.mergeCells('A2:F2');
  const subCell = sheet.getCell('A2');
  subCell.value = sanitizeFormulaText(rundown.subtitle);
  subCell.font = { name: 'Times New Roman', size: 10, italic: true, color: { argb: 'FF333333' } };
  subCell.alignment = { vertical: 'middle', horizontal: 'center' };
  sheet.getRow(2).height = 20;

  sheet.getRow(3).height = 10;

  // Row 4 Headers
  const headers = ['No.', 'Waktu', 'Durasi', 'Agenda', 'PIC', 'Catatan'];
  const headerRow = sheet.getRow(4);
  headerRow.height = 22;
  headers.forEach((h, i) => {
    const c = headerRow.getCell(i + 1);
    c.value = h;
    c.font = { name: 'Times New Roman', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    c.alignment = { vertical: 'middle', horizontal: 'center' };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: accentArgb } };
    c.border = {
      top: { style: 'thin', color: { argb: 'FF999999' } },
      bottom: { style: 'thin', color: { argb: 'FF999999' } },
      left: { style: 'thin', color: { argb: 'FF999999' } },
      right: { style: 'thin', color: { argb: 'FF999999' } },
    };
  });

  rundown.rows.forEach((r, idx) => {
    const row = sheet.getRow(5 + idx);
    row.getCell(1).value = sanitizeFormulaText(r.noLabel);
    row.getCell(1).alignment = { vertical: 'middle', horizontal: 'center' };

    row.getCell(2).value = sanitizeFormulaText(r.waktu);
    row.getCell(2).alignment = { vertical: 'middle', horizontal: 'center' };

    row.getCell(3).value = sanitizeFormulaText(r.durasi);
    row.getCell(3).alignment = { vertical: 'middle', horizontal: 'center' };

    row.getCell(4).value = sanitizeFormulaText(r.agenda);
    row.getCell(4).alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };

    row.getCell(5).value = sanitizeFormulaText(r.pic);
    row.getCell(5).alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };

    row.getCell(6).value = sanitizeFormulaText(r.catatan);
    row.getCell(6).alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };

    for (let col = 1; col <= 6; col++) {
      const cell = row.getCell(col);
      cell.font = { name: 'Times New Roman', size: 11, color: { argb: 'FF111111' } };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFD0D0D0' } },
        bottom: { style: 'thin', color: { argb: 'FFD0D0D0' } },
        left: { style: 'thin', color: { argb: 'FFD0D0D0' } },
        right: { style: 'thin', color: { argb: 'FFD0D0D0' } },
      };
    }
    row.height = 22;
  });

  const slug = (rundown.eventTitle || 'rundown')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  await triggerWorkbookDownload(workbook, `${slug || 'rundown'}.xlsx`);
}

export async function exportGudangXlsx(slots: GudangSlot[]) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Yabes Atelier';

  // 00_Ringkasan matching Screenshot 3
  const ringkasan = workbook.addWorksheet('00_Ringkasan');
  ringkasan.columns = [
    { width: 28 },
    { width: 34 },
  ];
  ringkasan.mergeCells('A1:B1');
  const titleCell = ringkasan.getCell('A1');
  titleCell.value = 'DAFTAR BARANG YABES ATELIER';
  titleCell.font = { name: 'Times New Roman', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'center' };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F4E78' } };
  ringkasan.getRow(1).height = 26;

  const hRow = ringkasan.getRow(2);
  hRow.height = 20;
  ['Kategori / Sheet', 'Keterangan'].forEach((lbl, i) => {
    const c = hRow.getCell(i + 1);
    c.value = lbl;
    c.font = { name: 'Times New Roman', size: 11, bold: true, color: { argb: 'FF111111' } };
    c.alignment = { vertical: 'middle', horizontal: 'center' };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9EAF7' } };
    c.border = THIN_BORDER;
  });

  slots.forEach((slot, idx) => {
    const row = ringkasan.getRow(3 + idx);
    const sheetTarget = sanitizeSheetName(slot.slotCode);
    const linkCell = row.getCell(1);
    linkCell.value = { text: sanitizeFormulaText(slot.slotCode), hyperlink: `#'${sheetTarget}'!A1` };
    linkCell.font = { name: 'Times New Roman', size: 11, underline: true, color: { argb: 'FF1155CC' } };
    linkCell.border = THIN_BORDER;

    const descCell = row.getCell(2);
    descCell.value = sanitizeFormulaText(slot.description);
    descCell.font = { name: 'Times New Roman', size: 11, color: { argb: 'FF111111' } };
    descCell.border = THIN_BORDER;
  });

  // Individual Slot Sheets
  for (const slot of slots) {
    const sheet = workbook.addWorksheet(sanitizeSheetName(slot.slotCode));
    const stdItems = slot.items.filter((i) => i.variantKind === 'standard');
    const textileItems = slot.items.filter((i) => i.variantKind === 'textile');
    const hasTextiles = textileItems.length > 0;

    sheet.columns = [
      { width: 4 },
      { width: 22 },
      { width: 28 },
      { width: 8 },
      { width: 12 },
      { width: 4 },
      { width: 14 },
      { width: 22 },
      { width: 13 },
      { width: 8 },
      { width: 12 },
    ];

    sheet.mergeCells('B2:E2');
    const banner = sheet.getCell('B2');
    banner.value = sanitizeFormulaText(slot.bannerTitle || slot.description || slot.slotCode);
    banner.font = { name: 'Calibri', size: 13, bold: true, color: { argb: 'FFFFFFFF' } };
    banner.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F4E78' } };
    banner.alignment = { vertical: 'middle', horizontal: 'center' };
    sheet.getRow(2).height = 24;

    const headRow = sheet.getRow(4);
    headRow.height = 20;
    ['Kategori', 'Nama Barang', 'Qty', 'Satuan'].forEach((lbl, idx) => {
      const c = headRow.getCell(2 + idx);
      c.value = lbl;
      c.font = { name: 'Calibri', size: 11, bold: true };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9EAF7' } };
      c.border = THIN_BORDER;
      c.alignment = { vertical: 'middle', horizontal: idx === 2 ? 'center' : 'left' };
    });

    if (hasTextiles) {
      ['Kategori', 'Warna', 'Ukuran (m)', 'Qty', 'Satuan'].forEach((lbl, idx) => {
        const c = headRow.getCell(7 + idx);
        c.value = lbl;
        c.font = { name: 'Calibri', size: 11, bold: true };
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9EAF7' } };
        c.border = THIN_BORDER;
        c.alignment = { vertical: 'middle', horizontal: idx >= 2 && idx <= 3 ? 'center' : 'left' };
      });
    }

    const maxRows = Math.max(stdItems.length, textileItems.length);
    for (let r = 0; r < maxRows; r++) {
      const row = sheet.getRow(5 + r);
      const std = stdItems[r];
      if (std) {
        const prevCat = r > 0 ? stdItems[r - 1].category : '';
        row.getCell(2).value = std.category === prevCat ? '' : sanitizeFormulaText(std.category);
        row.getCell(3).value = sanitizeFormulaText(std.name);
        row.getCell(4).value = std.qty;
        row.getCell(4).alignment = { horizontal: 'center' };
        row.getCell(5).value = sanitizeFormulaText(std.unit);
        for (let col = 2; col <= 5; col++) row.getCell(col).border = THIN_BORDER;
      }

      const txt = textileItems[r];
      if (hasTextiles && txt) {
        const prevCat = r > 0 ? textileItems[r - 1].category : '';
        const prevCol = r > 0 ? textileItems[r - 1].color : '';
        row.getCell(7).value = txt.category === prevCat ? '' : sanitizeFormulaText(txt.category);
        row.getCell(8).value =
          txt.category === prevCat && txt.color === prevCol ? '' : sanitizeFormulaText(txt.color || txt.name);
        row.getCell(9).value = sanitizeFormulaText(txt.sizeMeters || '');
        row.getCell(9).alignment = { horizontal: 'center' };
        row.getCell(10).value = txt.qty;
        row.getCell(10).alignment = { horizontal: 'center' };
        row.getCell(11).value = sanitizeFormulaText(txt.unit);
        for (let col = 7; col <= 11; col++) row.getCell(col).border = THIN_BORDER;
      }
    }
  }

  await triggerWorkbookDownload(workbook, 'LIST_BARANG_GUDANG_YABES_ATELIER.xlsx');
}
