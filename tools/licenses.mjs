// Writes public/licenses.txt from the licence files of everything the app ships. Run it after changing a dependency: npm run licenses
import { readFileSync, writeFileSync } from 'node:fs';
const root = new URL('../', import.meta.url), read = p => readFileSync(new URL(p, root), 'utf8').trim(), npm = n => `node_modules/${n}/`;
const lib = (name, note, file = 'LICENSE') => { const p = JSON.parse(read(npm(name) + 'package.json')); return { title: `${name} ${p.version}`, licence: p.license, note, text: read(npm(name) + file) }; };
const items = [
  lib('three', 'https://threejs.org/'), lib('topojson-client', 'https://github.com/topojson/topojson-client'),
  lib('mediabunny', 'Source code: https://github.com/Vanilagy/mediabunny'), lib('@mediabunny/aac-encoder', 'Source code: https://github.com/Vanilagy/mediabunny. Contains FFmpeg, see the next entry.'),
  { title: 'FFmpeg (inside @mediabunny/aac-encoder)', licence: 'LGPL-2.1-or-later', note: 'Unmodified, built as WebAssembly without its GPL parts. Source code: https://github.com/FFmpeg/FFmpeg. The exact version and build steps are in the README of @mediabunny/aac-encoder.', text: read(npm('@mediabunny/aac-encoder') + 'licenses/ffmpeg/COPYING.LGPLv2.1') },
  lib('@fontsource/barlow', 'Barlow, https://github.com/jpt/barlow'), lib('@fontsource/barlow-condensed', 'Barlow Condensed, https://github.com/jpt/barlow'),
  { title: 'flag-icons 7.2.3', licence: 'MIT', note: 'The country flags, https://github.com/lipis/flag-icons', text: read('licenses/flag-icons.txt') },
  { title: 'world-atlas 2.0.2', licence: 'ISC', note: 'The country shapes, https://github.com/topojson/world-atlas', text: read('licenses/world-atlas.txt') },
];
const line = '='.repeat(78), same = new Map(), head = `Travel map video: credits and licences

This app's own code is under the MIT licence, at the end of this file. It includes the
work of others, listed here with their licences. The map and city data come from Natural
Earth (https://www.naturalearthdata.com/) and airport codes from OurAirports
(https://ourairports.com/data/), both public domain.

${items.map(i => `  ${i.title}: ${i.licence}`).join('\n')}`;
const body = items.map(i => { const seen = same.get(i.text); if (!seen) same.set(i.text, i.title); return `${line}\n${i.title}\n${i.licence}\n${i.note}\n${line}\n\n${seen ? `Same licence text as ${seen}, above.` : i.text}`; });
writeFileSync(new URL('public/licenses.txt', root), [head, ...body, `${line}\nTravel map video\nMIT\n${line}\n\n${read('LICENSE')}`].join('\n\n') + '\n');
