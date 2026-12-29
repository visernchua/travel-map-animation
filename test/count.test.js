import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { describe, test } from 'node:test';
import { arrival, pageOf } from '../src/count.js';
import { report, rowsOf } from '../tools/stats.mjs';
import worker, { PAGES, THINGS, add } from '../worker/count.js';

/** Cloudflare's database, as far as the counter uses it, on Node's own SQLite. */
function database() { const db = new DatabaseSync(':memory:'), prepare = sql => { const go = (...v) => ({ run: async () => { db.prepare(sql).run(...v); } }); return { ...go(), bind: go }; }; return { prepare, rows: () => db.prepare('SELECT * FROM counts ORDER BY day, page, what').all().map(r => ({ ...r })) }; }
const SITE = 'https://maps.example';
async function send({ body = 'page=life&what=made', origin = SITE, method = 'POST', path = '/count', db = database() } = {}) {
  const jobs = [], headers = { 'Content-Length': String(body.length) }; if (origin) headers.Origin = origin;
  const r = await worker.fetch(new Request(SITE + path, { method, headers, body: method === 'GET' ? undefined : body }), { COUNTS: db }, { waitUntil: p => jobs.push(p) }); await Promise.all(jobs); return { status: r.status, db };
}

describe('visit count', () => {
  test('keeps one total for each day, page and thing', async () => {
    const db = database(); await add(db, 'life', 'made', '2026-12-29'); await add(db, 'life', 'made', '2026-12-29'); await add(db, 'trip', 'visit', '2026-12-30');
    assert.deepEqual(db.rows(), [{ day: '2026-12-29', page: 'life', what: 'made', n: 2 }, { day: '2026-12-30', page: 'trip', what: 'visit', n: 1 }]);
  });
  test('stores nothing but the day, the page, what happened and the total', async () => { const { db, status } = await send(); assert.equal(status, 204); const [row] = db.rows(); assert.deepEqual(Object.keys(row), ['day', 'page', 'what', 'n']); assert.match(row.day, /^\d{4}-\d\d-\d\d$/); });
  test('refuses anything else', async () => {
    for (const [o, status] of [[{ origin: 'https://evil.example' }, 403], [{ origin: null }, 403], [{ method: 'GET' }, 405], [{ path: '/other' }, 404], [{ body: 'page=life&what=Maeve' }, 400], [{ body: 'page=Galway&what=made' }, 400], [{ body: 'page=life&what=made&trip=' + 'x'.repeat(60) }, 413], [{ body: '' }, 400]]) {
      const r = await send(o); assert.equal(r.status, status, JSON.stringify(o)); assert.throws(() => r.db.rows(), /no such table/);
    }
  });
  test('a visit is an arrival from elsewhere; a reload counts nothing', () => {
    assert.deepEqual(arrival('navigate', '', SITE), ['visit', 'open']); assert.deepEqual(arrival('navigate', 'https://www.google.com/', SITE), ['visit', 'open']); assert.deepEqual(arrival('navigate', SITE + '/year/', SITE), ['open']);
    assert.deepEqual(arrival('navigate', SITE + '.evil.example/', SITE), ['visit', 'open']); assert.deepEqual(arrival('reload', '', SITE), []); assert.deepEqual(arrival('back_forward', '', SITE), []);
  });
  test('every page of the site has a name the counter knows', () => { for (const p of ['/', '/my-trips/', '/trip/', '/door/', '/trek/', '/year/', '/meet/', '/homecoming/', '/life/', '/world/', '/explorer/', '/marathons/', '/malaysia/']) assert.ok(PAGES.includes(pageOf(p)), p); });
  test('every page loads the counter, and says that it counts', () => {
    const text = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), folder = f => f.slice(0, f.lastIndexOf('/') + 1);
    for (const page of PAGES) {
      const html = text(page === 'front' ? 'index.html' : `${page}/index.html`), files = [...html.matchAll(/<script type="module" src="\/([^"]+)"/g)].map(m => m[1]); assert.ok(files.length, page);
      for (const f of files) for (const [, to] of text(f).matchAll(/(?:from|import)\s*\(?\s*'(\.[^']+\.js)'/g)) { const at = new URL(to, `file:///${folder(f)}`).pathname.slice(1); if (!files.includes(at)) files.push(at); } // grows as it goes, until every file the page loads is in it
      assert.ok(files.includes('src/count.js'), `${page} does not load the counter`); assert.ok([html, ...files.map(text)].some(s => s.includes('This site counts visits')), `${page} does not say that it counts`);
      if (html.includes('id="counted"')) assert.ok(files.some(f => text(f).includes("$('counted').hidden = !counting")), `${page} never shows that it counts`);
    }
  });
  test('the report has a line for every page', () => { const text = report(PAGES.map((page, i) => ({ day: '2026-12-29', page, what: 'made', n: 101 + i })), 7); PAGES.forEach((p, i) => assert.match(text, new RegExp(`\\D${101 + i}\\D`), p)); });
  test('the pages send nothing but the page and what happened', () => {
    const s = readFileSync(new URL('../src/count.js', import.meta.url), 'utf8'); assert.equal(s.match(/sendBeacon\(/g).length, 1); assert.ok(s.includes('new URLSearchParams({ page: pageOf(location.pathname), what })'));
    for (const f of ['main', 'shell']) for (const [, what] of readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8').matchAll(/\bcount\('([^']*)'\)/g)) assert.ok(THINGS.includes(what), what);
  });
  test('the report adds up', () => {
    const rows = rowsOf([{ results: { columns: ['day', 'page', 'what', 'n'], rows: [['2026-12-29', 'life', 'visit', 1200], ['2026-12-29', 'trip', 'visit', 34], ['2026-12-28', 'life', 'made', 5]] } }]), text = report(rows, 30);
    assert.match(text, /All pages\s+1,234\s+0\s+5\s+0\s+0/); assert.match(text, /Life map\s+1,200\s+0\s+5/); assert.match(text, /2026-12-28\s+0\s+0\s+5/); assert.match(report([], 7), /Nothing has been counted in the last 7 days/);
  });
});
test('the end card shows the address of the site that made the video', async () => {
  globalThis.document ??= { createElement: () => ({ getContext: () => ({}) }) }; const { address } = await import('../src/endcard.js');
  assert.equal(address('www.example.com'), 'example.com'); assert.equal(address('my-copy.workers.dev'), 'my-copy.workers.dev'); for (const h of ['localhost', '127.0.0.1', '']) assert.equal(address(h), 'travel-map-animation.vs-ai-tech.com');
});
