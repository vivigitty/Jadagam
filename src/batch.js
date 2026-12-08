// Batch matching from an Excel sheet: find the "Star - Padham" column, score every row against the
// default profile, and write the results back into a copy of the workbook.
import ExcelJS from 'exceljs';
import { matchPorutham, PORUTHAMS } from './porutham.js';
import { STARS, RASIS, rasiOf } from './stars.js';
import { parseStarPadham } from './starparse.js';

const key = (v) => String(v ?? '').toLowerCase().replace(/[^a-z]/g, '');
const STAR_HEADERS = ['starpadham', 'starpadam', 'starpada', 'starandpadham', 'starandpadam', 'nakshatrampadham', 'nakshatrapadam', 'starpaadham'];

const cellText = (cell) => {
  const v = cell?.value;
  if (v == null) return '';
  if (typeof v === 'object') {
    if (v.richText) return v.richText.map((t) => t.text).join('');
    if (v.text != null) return String(typeof v.text === 'object' ? v.text.richText?.map((t) => t.text).join('') ?? '' : v.text);
    if (v.hyperlink) return String(v.hyperlink);
    if (v.result != null) return String(v.result);
    if (v instanceof Date) return v.toISOString().slice(0, 10);
    return '';
  }
  return String(v);
};
const clean = (s) => s.replace(/ /g, ' ').replace(/\s+/g, ' ').trim();

/** Locate the sheet, header row and "Star - Padham" column. */
function findStarColumn(wb) {
  for (const ws of wb.worksheets) {
    const maxRow = Math.min(ws.rowCount, 15);
    for (let r = 1; r <= maxRow; r++) {
      const row = ws.getRow(r);
      for (let c = 1; c <= row.cellCount; c++) {
        if (STAR_HEADERS.includes(key(cellText(row.getCell(c))))) return { ws, headerRow: r, col: c };
      }
    }
  }
  return null;
}

const FILL = {
  Completed: 'FFD9EAD3',
  'Completed with Assumption': 'FFFFF2CC',
  Error: 'FFF4CCCC',
};
const solid = (argb) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });
const VERDICT_FILL = { ok: 'FFD9EAD3', warn: 'FFFFF2CC', reject: 'FFF4CCCC' };
const HEAD_FILL = 'FF5B2333';

function safeSheetName(base, used) {
  let name = String(base).replace(/[\\/?*[\]:]/g, '-').replace(/^'+|'+$/g, '').slice(0, 31) || 'Match';
  let i = 2;
  while (used.has(name.toLowerCase())) { const sfx = ` (${i++})`; name = name.slice(0, 31 - sfx.length) + sfx; }
  used.add(name.toLowerCase());
  return name;
}

/**
 * @param {Buffer} buf   the uploaded .xlsx
 * @param {{star:number,pada:number,name?:string}} profile  the default profile
 * @param {'bride'|'groom'} role  what the default profile is
 */
export async function runBatch(buf, profile, role) {
  if (!['bride', 'groom'].includes(role)) throw new Error('Profile role must be bride or groom.');
  if (!(profile?.star >= 1 && profile.star <= 27 && profile?.pada >= 1 && profile.pada <= 4)) throw new Error('Set the default profile\'s star and padham first.');
  const wb = new ExcelJS.Workbook();
  try { await wb.xlsx.load(buf); } catch { throw new Error('Could not read the file. Upload an Excel .xlsx workbook.'); }
  const found = findStarColumn(wb);
  if (!found) throw new Error('No column named "Star - Padham" was found in the first rows of any sheet.');
  const { ws, headerRow, col } = found;

  const head = ws.getRow(headerRow);
  const headers = [];
  for (let c = 1; c <= ws.columnCount; c++) headers[c] = clean(cellText(head.getCell(c)));
  const findCol = (...names) => headers.findIndex((h, i) => i > 0 && names.includes(key(h)));
  const idCol = findCol('id', 'profileid', 'regno', 'registrationno');
  const nameCol = findCol('name', 'profilename', 'fullname');
  const snoCol = findCol('sno', 'slno', 'serialno', 'no');

  // Results go in new columns after the last used one.
  const first = ws.columnCount + 1;
  const outHeads = ['Status', 'Remarks', 'Star (read)', 'Padham (used)', 'Rasi', 'Score (of 10)', 'Verdict',
    ...PORUTHAMS.map((p) => p.en), 'Nadi', 'Details sheet'];
  outHeads.forEach((h, i) => {
    const c = head.getCell(first + i);
    c.value = h;
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = solid(HEAD_FILL);
    c.alignment = { vertical: 'middle', wrapText: true };
    ws.getColumn(first + i).width = [14, 48, 16, 9, 12, 9, 34].at(i) ?? (i < outHeads.length - 2 ? 10 : 18);
  });
  ws.getColumn(first).width = 24;

  const rows = [];
  const usedNames = new Set(wb.worksheets.map((w) => w.name.toLowerCase()));
  const pending = []; // detail sheets are added after the loop so they follow the source sheet

  for (let r = headerRow + 1; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const rawStar = clean(cellText(row.getCell(col)));
    const name = nameCol > 0 ? clean(cellText(row.getCell(nameCol))) : '';
    const id = idCol > 0 ? clean(cellText(row.getCell(idCol))) : '';
    const sno = snoCol > 0 ? clean(cellText(row.getCell(snoCol))) : '';
    // Skip fully empty rows at the end of the sheet.
    let any = false;
    for (let c = 1; c < first; c++) if (clean(cellText(row.getCell(c)))) { any = true; break; }
    if (!any) continue;

    const p = parseStarPadham(rawStar);
    const entry = { row: r, sno, id, name, input: rawStar, status: p.status, remark: p.remark };
    const set = (i, v) => { row.getCell(first + i).value = v; return row.getCell(first + i); };
    set(0, p.status).fill = solid(FILL[p.status]);
    set(1, p.remark || null).alignment = { wrapText: true, vertical: 'top' };

    if (p.status !== 'Error') {
      const other = { star: p.star, pada: p.pada };
      const [bride, groom] = role === 'bride' ? [profile, other] : [other, profile];
      const m = matchPorutham(bride, groom);
      Object.assign(entry, { star: p.star, pada: p.pada, match: m });
      set(2, STARS[p.star].en);
      set(3, p.pada);
      set(4, RASIS[rasiOf(p.star, p.pada)].en);
      set(5, m.total);
      set(6, m.verdict.text).fill = solid(VERDICT_FILL[m.verdict.level]);
      m.results.forEach((x, i) => { set(7 + i, x.score).alignment = { horizontal: 'center' }; });
      set(17, m.nadi.ok ? 'OK' : 'Same Nadi');
      pending.push({ entry, m, linkCell: row.getCell(first + 18) });
    }
    rows.push(entry);
  }

  // One sheet per matched profile, linked from the summary row.
  for (const { entry, m, linkCell } of pending) {
    const sheetName = safeSheetName(entry.id || entry.name || `Row ${entry.row}`, usedNames);
    entry.sheet = sheetName;
    const d = wb.addWorksheet(sheetName);
    d.columns = [{ width: 22 }, { width: 22 }, { width: 10 }, { width: 16 }, { width: 70 }];
    const title = d.addRow([`${entry.name || entry.id || `Row ${entry.row}`}`]);
    title.font = { bold: true, size: 14 };
    d.addRow(['Profile ID', entry.id || '—']);
    d.addRow(['Star - Padham (input)', entry.input]);
    d.addRow(['Status', entry.status]).getCell(2).fill = solid(FILL[entry.status]);
    if (entry.remark) d.addRow(['Assumption', entry.remark]);
    d.addRow(['Bride', `${m.bride.starName} padham ${m.bride.pada}, ${m.bride.rasiName} rasi`]);
    d.addRow(['Groom', `${m.groom.starName} padham ${m.groom.pada}, ${m.groom.rasiName} rasi`]);
    d.addRow(['Star count / Rasi count', `${m.count} / ${m.rasiCount}`]);
    d.addRow(['Score', `${m.total} of ${m.max}`]).font = { bold: true };
    d.addRow(['Verdict', m.verdict.text]).getCell(2).fill = solid(VERDICT_FILL[m.verdict.level]);
    d.addRow([]);
    const h = d.addRow(['Porutham', 'Tamil', 'Score', 'Grade', 'Reason']);
    h.eachCell((c) => { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = solid(HEAD_FILL); });
    for (const x of m.results) {
      const tags = [x.essential && 'essential', x.critical && 'critical'].filter(Boolean).join(', ');
      const rr = d.addRow([`${x.en}${tags ? ` (${tags})` : ''}`, x.ta, x.score, x.grade, [x.reason, ...x.notes].join(' ')]);
      rr.getCell(5).alignment = { wrapText: true, vertical: 'top' };
      rr.getCell(3).fill = solid(x.score >= 1 ? FILL.Completed : x.score > 0 ? FILL['Completed with Assumption'] : FILL.Error);
    }
    d.addRow([]);
    d.addRow(['Nadi (not in the ten)', m.nadi.text]);
    for (const a of m.advisories) d.addRow(['Also note', a]).getCell(2).alignment = { wrapText: true };
    d.addRow([]);
    d.addRow(['← Back to list']).getCell(1).value = { text: '← Back to list', hyperlink: `#'${ws.name.replace(/'/g, "''")}'!A${entry.row}` };

    linkCell.value = { text: sheetName, hyperlink: `#'${sheetName.replace(/'/g, "''")}'!A1` };
    linkCell.font = { color: { argb: 'FF1155CC' }, underline: true };
  }

  const summary = {
    total: rows.length,
    completed: rows.filter((x) => x.status === 'Completed').length,
    assumed: rows.filter((x) => x.status === 'Completed with Assumption').length,
    errors: rows.filter((x) => x.status === 'Error').length,
  };
  const out = Buffer.from(await wb.xlsx.writeBuffer());
  return { sheet: ws.name, column: headers[col], summary, rows, file: out.toString('base64') };
}
