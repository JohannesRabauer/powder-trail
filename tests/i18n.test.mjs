import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STRINGS, pickLanguage, setLanguage, t } from '../public/js/i18n.js';

const { en, de } = STRINGS;
test('both languages have the same keys, all filled', () => {
  assert.deepEqual(Object.keys(de).sort(), Object.keys(en).sort());
  for (const l of [en, de]) for (const [k, v] of Object.entries(l)) assert.ok(v.trim(), k);
});
test('placeholders match', () => {
  const holes = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
  for (const k in en) assert.equal(holes(de[k]), holes(en[k]), k);
});
test('German uses real umlauts and the informal du', () => {
  for (const [k, v] of Object.entries(de)) assert.ok(!/\b(Sie|Ihre?n?|fuer|ueber|Loecher|zuend\w*|naechste)\b/.test(v), k);
});
test('every key used in the page and the code exists', () => {
  const read = (f) => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8');
  for (const m of read('index.html').matchAll(/data-(?:t|aria)="(\w+)"/g)) assert.ok(en[m[1]], m[1]);
  for (const m of read('js/main.js').matchAll(/\bt\('(\w+)'[,)]/g)) assert.ok(en[m[1]], m[1]);
});
test('language choice', () => {
  assert.equal(pickLanguage(null, 'de-AT'), 'de');
  assert.equal(pickLanguage(null, 'fr'), 'en');
  assert.equal(pickLanguage('en', 'de'), 'en');
  assert.equal(pickLanguage('xx', undefined), 'en');
  setLanguage('de');
  assert.equal(t('best', { n: 12345 }), 'Rekord: 12.345');
});
