/* Photos and your own music are kept in this browser (IndexedDB), so a trip is still there after a reload. */
let db; const open = () => db ??= new Promise((ok, no) => { const r = indexedDB.open('travel-map', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const run = async (mode, f) => { const s = (await open()).transaction('files', mode).objectStore('files'); return new Promise((ok, no) => { const r = f(s); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); };
export const putFile = (id, value) => run('readwrite', s => s.put(value, id));
export const getFile = id => run('readonly', s => s.get(id));
/** Drop everything the trip no longer uses. */
export async function keepOnly(ids) { const used = new Set(ids); for (const k of await run('readonly', s => s.getAllKeys())) if (!used.has(k)) await run('readwrite', s => s.delete(k)); }
