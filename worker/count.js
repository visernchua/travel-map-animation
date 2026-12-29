/* The visit count: one running total for each day, page and thing that happened, such as "29 December, Life map, video made: 12".
   It never sees or keeps who someone is: no address, cookie, browser, country or time of day, and nothing from their trip.
   It runs only for /count, and only when COUNT_VISITS is on (see README.md). Everything else on the site is a plain file. */
export const PAGES = ['front', 'my-trips', 'trip', 'door', 'trek', 'year', 'meet', 'homecoming', 'life', 'world', 'explorer', 'marathons', 'malaysia'];
/** visit: someone arrived from elsewhere. open: a page was opened. made: a video finished. saved, shared: its buttons were pressed. */
export const THINGS = ['visit', 'open', 'made', 'saved', 'shared'];
const TABLE = 'CREATE TABLE IF NOT EXISTS counts (day TEXT NOT NULL, page TEXT NOT NULL, what TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, page, what)) WITHOUT ROWID';
const ADD = 'INSERT INTO counts (day, page, what, n) VALUES (?1, ?2, ?3, 1) ON CONFLICT (day, page, what) DO UPDATE SET n = n + 1';
const say = status => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });

export async function add(db, page, what, day = new Date().toISOString().slice(0, 10)) {
  const run = () => db.prepare(ADD).bind(day, page, what).run();
  try { await run(); } catch (e) { if (!/no such table/i.test(String(e?.message))) throw e; await db.prepare(TABLE).run(); await run(); } // the very first count makes the table
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url); if (url.pathname !== '/count') return new Response('Not found', { status: 404 });
    if (request.method !== 'POST') return say(405);
    if (request.headers.get('Origin') !== url.origin) return say(403); // only this site's own pages count
    if (!(Number(request.headers.get('Content-Length')) <= 60)) return say(413);
    const said = new URLSearchParams(await request.text()), page = said.get('page'), what = said.get('what'); if (!PAGES.includes(page) || !THINGS.includes(what)) return say(400);
    if (env.COUNTS) ctx.waitUntil(add(env.COUNTS, page, what).catch(e => console.error('Not counted:', e.message)));
    return say(204);
  },
};
