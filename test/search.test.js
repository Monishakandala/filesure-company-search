import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseCSV, normalizeName, editDistance, indexCompanies, searchCompanies } from '../src/search.js';
const raw = await readFile(new URL('../companies.csv', import.meta.url), 'utf8');
const rows = parseCSV(raw);
const index = indexCompanies(rows);

test('provided dataset contains 600 unique company numbers', () => {
  assert.equal(rows.length, 600);
  assert.equal(new Set(rows.map(row => row.company_number)).size, 600);
  assert.ok(rows.every(row => row.name && row.state && row.status));
});
test('CSV handles quoted commas, escaped quotes and CRLF', () => {
  const csv = 'company_number,name,old_name,state,incorporated,status,paid_up_capital_inr\r\n123,"A, ""B""",,Delhi,2020-01-01,Active,100\r\n';
  assert.equal(parseCSV(csv)[0].name, 'A, "B"');
  assert.throws(() => parseCSV('bad,headers\n1,2'));
});
test('normalization expands company suffixes and handles punctuation', () => {
  assert.equal(normalizeName('Acme (India) Pvt. Ltd.'), 'acme india private limited');
  assert.equal(normalizeName('constructor'), 'constructor');
  assert.equal(editDistance('bluepeak', 'bluepaek'), 1);
});
test('exact company number ranks first', () => {
  const row = rows[0];
  const result = searchCompanies(index, { query: row.company_number.toLowerCase() });
  assert.equal(result[0].company.company_number, row.company_number);
  assert.equal(result[0].match, 'Company number');
});
test('previous name and typo searches find the intended company', () => {
  const row = rows.find(r => r.old_name === 'Everline Foods Pvt Ltd');
  assert.ok(row);
  const previous = searchCompanies(index, { query: 'Everline Foods Pvt Ltd' });
  assert.ok(previous.some(r => r.company.company_number === row.company_number && r.match === 'Previous name'));
  const typo = searchCompanies(index, { query: 'Chandkia Textiles' });
  assert.ok(typo.some(r => r.company.company_number === rows[0].company_number));
});
test('state and status filters combine with search', () => {
  const result = searchCompanies(index, { query: 'Bluepeak', state: 'Maharashtra', status: 'Active' });
  assert.ok(result.length > 0);
  assert.ok(result.every(r => r.company.state === 'Maharashtra' && r.company.status === 'Active'));
});
test('empty and impossible queries behave predictably', () => {
  assert.equal(searchCompanies(index).length, 600);
  assert.equal(searchCompanies(index, { query: 'zzzzzzzzzzzzzzzzzzzzzzzz' }).length, 0);
  assert.equal(searchCompanies(index, { query: '!!!' }).length, 0);
});
test('sorting by name and incorporation date works', () => {
  const names = searchCompanies(index, { sort: 'name' });
  assert.ok(names[0].company.name.localeCompare(names[1].company.name, 'en') <= 0);
  const dates = searchCompanies(index, { sort: 'newest' });
  assert.ok(dates[0].company.incorporated >= dates[1].company.incorporated);
});
