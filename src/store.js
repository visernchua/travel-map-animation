/* Photos and your own music are kept in this browser (IndexedDB), so a trip is still there after a reload. */
let db; const open = () => db ??= new Promise((ok, no) => { const r = indexedDB.open('travel-map', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const run = async (mode, f) => { const s = (await open()).transaction('files', mode).objectStore('files'); return new Promise((ok, no) => { const r = f(s); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); };
export const putFile = (id, value) => run('readwrite', s => s.put(value, id));
export const getFile = id => run('readonly', s => s.get(id));
/** Photos of a video that My trips replaced are held back while the person can still ask for that video again. */
const held = id => { try { return (localStorage.getItem('my-trips-undo') || '').includes(JSON.stringify(String(id))); } catch { return false; } };
export const dropFile = async id => held(id) ? undefined : run('readwrite', s => s.delete(id));
/** Drop files a page no longer uses. mine(id) says which files are that page's own: the pages share one store, and must never touch each other's. */
export async function keepOnly(ids, mine) { const used = new Set(ids); for (const k of await run('readonly', s => s.getAllKeys())) if (mine(String(k)) && !used.has(k)) await dropFile(k); }
