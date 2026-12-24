import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STRINGS, setLanguage, t } from '../public/js/i18n.js';
import { WORDS } from '../public/js/series.js';
import { TWISTS } from '../public/js/rules.js';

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
  for (const m of read('index.html').matchAll(/data-(?:t|aria)="(\w+)"/g)) assert.ok(en[m[1]] ?? WORDS.en[m[1]], m[1]);
  for (const m of read('js/main.js').matchAll(/\bt\('(\w+)'[,)]/g)) assert.ok(en[m[1]] ?? WORDS.en[m[1]], m[1]);
});
test('words shared by the series are not translated a second time', () => {
  for (const k in WORDS.en) assert.ok(!(k in en), k);
  for (const w of TWISTS) for (const end of ['', 'About']) assert.ok(en['twist' + w[0].toUpperCase() + w.slice(1) + end], w);
});
test('numbers follow the language', () => {
  setLanguage('de');
  assert.equal(t('bestIs', { n: 12345 }), 'Rekord: 12.345');
  assert.equal(t('play'), 'Spielen');
  setLanguage('en');
  assert.equal(t('bestIs', { n: 12345 }), 'Best: 12,345');
});
