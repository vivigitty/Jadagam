import test from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import { parseStarPadham } from '../src/starparse.js';
import { runBatch } from '../src/batch.js';
import { S } from '../src/stars.js';

test('parses sheet spellings with and without padham', () => {
  assert.deepEqual(parseStarPadham('UTTHIRAM -4'), { status: 'Completed', star: S('Uthiram'), pada: 4, remark: '' });
  assert.equal(parseStarPadham('MRIGASEERISHAM -2').star, S('Mirugasirisham'));
  assert.equal(parseStarPadham('KIRTHIGAI -1').star, S('Karthigai'));
  assert.equal(parseStarPadham('SADAYAM -3').star, S('Sathayam'));
  assert.equal(parseStarPadham('TIRUVONAM -1').star, S('Thiruvonam'));
  assert.equal(parseStarPadham('POORATTADHI -3').star, S('Poorattathi'));
  assert.equal(parseStarPadham('VISAGAM -2').star, S('Visakam'));
  const a = parseStarPadham('MOOLAM');
  assert.equal(a.status, 'Completed with Assumption');
  assert.equal(a.pada, 1);
});

test('blank, links, unknown names and bad padham are errors', () => {
  for (const t of ['', '   ', 'https://example.com/x?id=1', 'Abcd', 'Moolam 5', 'Visakam 2 3']) {
    assert.equal(parseStarPadham(t).status, 'Error', t);
  }
  assert.match(parseStarPadham('Rohni').remark, /Rohini/);
});

test('runBatch writes status columns and one sheet per matched row', async () => {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Sheet1');
  ws.addRows([['S.No', 'ID', 'Name', 'Star - Padham'], [1, 'A1', 'One', 'ROHINI -2'], [2, 'A2', 'Two', 'MAGAM'], [3, 'A3', 'Three', '']]);
  const r = await runBatch(Buffer.from(await wb.xlsx.writeBuffer()), { star: S('Hastham'), pada: 1 }, 'bride');
  assert.deepEqual(r.summary, { total: 3, completed: 1, assumed: 1, errors: 1 });
  const out = new ExcelJS.Workbook();
  await out.xlsx.load(Buffer.from(r.file, 'base64'));
  assert.deepEqual(out.worksheets.map((w) => w.name), ['Sheet1', 'A1', 'A2']);
  assert.equal(out.getWorksheet('Sheet1').getCell('E3').value, 'Completed with Assumption');
  assert.equal(out.getWorksheet('Sheet1').getCell('E4').value, 'Error');
});
