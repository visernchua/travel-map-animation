// Shows the visit count of your live site: npm run stats, or npm run stats 7 for the last week. It reads your own Cloudflare database, with your own sign-in.
import { execFile } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
const NAME = 'travel-map-animation-counts', PAGES = { front: 'Front page', 'my-trips': 'My trips', trip: 'One trip', door: 'Door to door', trek: 'Trek', year: 'Year in travel', meet: 'Two paths meet', homecoming: 'Homecoming', life: 'Life map', world: 'Fill the world', explorer: 'Explorer map', marathons: 'World marathons', malaysia: 'Malaysian races' }, THINGS = { visit: 'Visits', open: 'Opened', made: 'Made', saved: 'Saved', shared: 'Shared' };

/** The report, from rows of { day, page, what, n }. */
export function report(rows, days) {
  const sum = (f) => rows.filter(f).reduce((s, r) => s + Number(r.n), 0), num = n => n.toLocaleString('en-GB').padStart(9), head = Object.values(THINGS).map(t => t.padStart(9)).join('');
  if (!rows.length) return `Nothing has been counted in the last ${days} days.`;
  const line = (name, f) => name.padEnd(16) + Object.keys(THINGS).map(t => num(sum(r => r.what === t && f(r)))).join(''), all = [...new Set(rows.map(r => r.day))].sort().reverse();
  return [`Last ${days} days`, '', ''.padEnd(16) + head, ...Object.entries(PAGES).map(([p, name]) => line(name, r => r.page === p)), line('All pages', () => true), '', 'Day by day', ''.padEnd(16) + head, ...all.slice(0, 14).map(d => line(d, r => r.day === d)), '',
    'Visits: arrivals from elsewhere. Opened: pages opened. Made, saved, shared: videos.', 'These are totals, not people: the same person can count more than once. Days are in UTC.'].join('\n');
}
/** Rows from the answer of cf d1 raw: columns and values, however deeply it is wrapped. */
export function rowsOf(answer) { const a = Array.isArray(answer) ? answer[0] : answer?.result?.[0] ?? answer, r = a?.results; if (!r) throw Error('The database gave an answer in a form this command does not know.'); return Array.isArray(r) ? r : r.rows.map(v => Object.fromEntries(r.columns.map((c, i) => [c, v[i]]))); }

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const days = Math.min(3650, Math.max(1, Math.round(Number(process.argv[2])) || 30)), since = new Date(Date.now() - (days - 1) * 864e5).toISOString().slice(0, 10);
  const cf = async (...a) => { try { return JSON.parse((await promisify(execFile)('npx', ['cf', ...a], { maxBuffer: 1e8 })).stdout); } catch (e) { const said = `${e.stdout || ''}${e.stderr || ''}`; if (/no such table/i.test(said)) return [{ results: [] }]; throw Error(/not logged in|authentication|unauthorized/i.test(said) ? 'Sign in first: npx cf auth login' : `Cloudflare could not be read. ${said.trim().split('\n').at(-1) || e.message}`); } };
  try {
    const list = await cf('d1', 'list', '--name', NAME), db = (Array.isArray(list) ? list : list.result ?? []).find(d => d.name === NAME);
    console.log(db ? report(rowsOf(await cf('d1', 'raw', db.uuid, '--sql', `SELECT day, page, what, n FROM counts WHERE day >= '${since}'`)), days) : 'There is no visit count yet. Set COUNT_VISITS=true in .env, then run npm run deploy.');
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
