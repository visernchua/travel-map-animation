/* The occasions. Each has a sky (by day, at dusk), a globe, floor tiles (base, a, b, c), a front door, the plain cement step the shoes stand on, a roof for the house, things lying on the floor, and words to start from. */
const NEW_YEAR = ['2027-02-06', '2028-01-26', '2029-02-13', '2030-02-03', '2031-01-23', '2032-02-11', '2033-01-31', '2034-02-19', '2035-02-08', '2036-01-28'];
const day = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** The evening before the next Chinese New Year, when families have their reunion dinner, as 'YYYY-MM-DD', or '' after the last year listed. The dates are written out because browsers' own lunar calendars get some of them wrong, such as 2027. */
export function reunionDinner(from = new Date()) { for (const n of NEW_YEAR) { const [y, m, d] = n.split('-').map(Number), eve = day(new Date(y, m - 1, d - 1)); if (eve >= day(from)) return eve; } return ''; }
/** Christmas Eve this year, or next year's once it has passed. */
export const christmasEve = (from = new Date()) => `${from.getFullYear() + (from.getMonth() === 11 && from.getDate() > 24 ? 1 : 0)}-12-24`;
export const LOOKS = {
  cny: { name: 'Chinese New Year', sky: ['#ffbd59', '#ffe1a0'], dusk: ['#d2472f', '#f79a5c'], sea: '#b5162c', grid: '#c93d46', land: ['#ffe9cf', '#ffdfbb', '#ffd6aa', '#fff0dc', '#fbd0a0'], side: '#a45a34', border: '#c98a56', hot: '#ffc21f',
    tiles: ['#fff4e2', '#c8202f', '#1f8f83', '#f2a0ab'], door: '#8a1522', step: '#a4402f', roof: '#e8892b', mat: '#cf9a52', matInk: '#6d0f1c', night: '#35060f', plate: '#a51226', plateInk: '#fff3d9', things: 'cny',
    words: { title: 'Home for the reunion dinner', closing: 'Everyone’s home', line: 'Gong Xi Fa Cai', date: reunionDinner() } },
  raya: { name: 'Hari Raya', sky: ['#ffd863', '#fff0b3'], dusk: ['#ec7f45', '#ffc27a'], sea: '#0c7a63', grid: '#2f927d', land: ['#fdf2c8', '#f9e9ae', '#f5e29a', '#fff7da', '#efd98a'], side: '#a88a3c', border: '#c2a85a', hot: '#ff9f2e',
    tiles: ['#fffbe8', '#0f8a68', '#f2b632', '#e4607a'], door: '#0b5c49', step: '#21785f', roof: '#e2622f', mat: '#cda262', matInk: '#0b4437', night: '#032721', plate: '#0b5c49', plateInk: '#fffbe0', things: 'raya',
    words: { title: 'Balik kampung', closing: 'Semua dah sampai', line: 'Selamat Hari Raya, maaf zahir dan batin', date: '' } },
  deepavali: { name: 'Deepavali', sky: ['#ffb733', '#ffe08f'], dusk: ['#d63f7c', '#ff9f7a'], sea: '#8c1466', grid: '#a33a80', land: ['#fff0cf', '#ffe6b3', '#ffdd9c', '#fff6e0', '#fbd388'], side: '#a8622e', border: '#cf9150', hot: '#ff8a1f',
    tiles: ['#fff3e6', '#d11f7a', '#ff9d1f', '#17a39a'], door: '#6b1052', step: '#8a3170', roof: '#e8641f', mat: '#cf9750', matInk: '#4f0b3d', night: '#2a0524', plate: '#7d125d', plateInk: '#fff0d6', things: 'deepavali',
    words: { title: 'Home for Deepavali', closing: 'Everyone’s home', line: 'Happy Deepavali', date: '' } },
  christmas: { name: 'Christmas', sky: ['#8fd3df', '#d9f3f3'], dusk: ['#2f6fa0', '#86b9cf'], sea: '#14507a', grid: '#356c92', land: ['#ffffff', '#f3f8f6', '#eaf2f0', '#fbfdfb', '#e2ecea'], side: '#8fa9ad', border: '#b7cbcd', hot: '#e0394a',
    tiles: ['#f8fbf6', '#c9283a', '#1f6b4f', '#e3b34c'], door: '#1f6b4f', step: '#3a6a86', roof: '#cf3140', mat: '#c79a62', matInk: '#5d1119', night: '#04182a', plate: '#a81f30', plateInk: '#ffffff', things: 'christmas',
    words: { title: 'Home for Christmas', closing: 'Everyone’s home', line: 'Merry Christmas from all of us', date: christmasEve() } },
  any: { name: 'Any day', sky: ['#ffb9a4', '#ffe3d3'], dusk: ['#dd6a62', '#ffb08c'], sea: '#17847f', grid: '#3d9b95', land: ['#fff4d9', '#ffedc6', '#fde5b4', '#fff9e8', '#f8dca2'], side: '#b8894a', border: '#cfa868', hot: '#ff7a59',
    tiles: ['#fff7e6', '#17847f', '#f4a63a', '#ef6f5e'], door: '#0e5a57', step: '#2f7d76', roof: '#ec6a4c', mat: '#cc9c5c', matInk: '#0b4745', night: '#042726', plate: '#0e5a57', plateInk: '#fff6df', things: 'any',
    words: { title: 'The family reunion', closing: 'Everyone’s home', line: '', date: '' } },
};
/** The globe's own colours for a look, as globe.js wants them. */
export const globeLook = L => ({ ...L, bg: L.sky[0], glow: L.sky[1], route: L.hot, dash: '#ffffff', ink: L.plate, paper: L.plateInk, halo: '#ffffff', plane: '#ffffff', stage: L.sky[0], stageInk: L.night });
/** Colours for people, in the order they are added. */
export const COLORS = ['#ffd23f', '#2fb6c4', '#ff6f91', '#7ac74f', '#ff8a3d', '#a98bff', '#ffffff', '#3f74f2'];
const part = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16), hex = a => '#' + a.map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
export const shade = (h, k) => hex([0, 1, 2].map(i => part(h, i) * k)), tint = (h, k) => hex([0, 1, 2].map(i => part(h, i) + (255 - part(h, i)) * k));
