// Writes public/licenses.txt from the licence files of everything the app ships. Run it after adding or removing a library: npm run licenses
import { readFileSync, writeFileSync } from 'node:fs';
const root = new URL('../', import.meta.url), read = p => readFileSync(new URL(p, root), 'utf8').trim(), npm = n => `node_modules/${n}/`;
const lib = (name, note, file = 'LICENSE') => { const p = JSON.parse(read(npm(name) + 'package.json')); return { title: name, licence: p.license, note, text: read(npm(name) + file) }; };
const items = [
  lib('three', 'https://threejs.org/'), lib('topojson-client', 'https://github.com/topojson/topojson-client'),
  lib('mediabunny', 'Source code: https://github.com/Vanilagy/mediabunny'), lib('@mediabunny/aac-encoder', 'Source code: https://github.com/Vanilagy/mediabunny. Contains FFmpeg, see the next entry.'),
  { title: 'FFmpeg (inside @mediabunny/aac-encoder)', licence: 'LGPL-2.1-or-later', note: 'Unmodified, built as WebAssembly without its GPL parts. Source code: https://github.com/FFmpeg/FFmpeg. The exact version and build steps are in the README of @mediabunny/aac-encoder.', text: read(npm('@mediabunny/aac-encoder') + 'licenses/ffmpeg/COPYING.LGPLv2.1') },
  lib('@fontsource/barlow', 'Barlow, https://github.com/jpt/barlow'), lib('@fontsource/barlow-condensed', 'Barlow Condensed, https://github.com/jpt/barlow'),
  lib('@fontsource-variable/archivo', 'Archivo, on the page Two paths meet'), lib('@fontsource/shrikhand', 'Shrikhand, on the page Homecoming'), lib('@fontsource/baloo-2', 'Baloo 2, on the page Homecoming'), lib('@fontsource/caprasimo', 'Caprasimo, on the page Life map'), lib('@fontsource/shantell-sans', 'Shantell Sans, on the page Life map'),
  lib('@fontsource/eb-garamond', 'EB Garamond, on the page Explorer map'), lib('@fontsource/im-fell-dw-pica-sc', 'IM Fell DW Pica SC, on the page Explorer map'), lib('@fontsource/im-fell-double-pica', 'IM Fell Double Pica, on the page Explorer map'), lib('@fontsource/im-fell-english', 'IM Fell English, on the page Explorer map'), lib('@fontsource/jacques-francois-shadow', 'Jacques Francois Shadow, on the page Explorer map'),
  lib('@fontsource/national-park', 'National Park, on the pages Trek and Door to door'), lib('@fontsource/saira-extra-condensed', 'Saira Extra Condensed, on the pages World marathons and Malaysian races'),
  { title: 'Trails, roads, courses, cities and heights', licence: 'ODbL-1.0 and others', note: 'Everything in the folder /data', text: read('public/data/sources.txt') },
  { title: 'flag-icons', licence: 'MIT', note: 'The country flags, https://github.com/lipis/flag-icons', text: read('licenses/flag-icons.txt') },
  { title: 'Octicons', licence: 'MIT', note: 'The GitHub icon, https://github.com/primer/octicons', text: read('licenses/octicons.txt') },
  { title: 'world-atlas', licence: 'ISC', note: 'The country shapes, https://github.com/topojson/world-atlas', text: read('licenses/world-atlas.txt') },
];
const line = '='.repeat(78), same = new Map(), head = `VS Travel Animation: credits and licences

This app's own code is under the MIT licence, at the end of this file. It includes the
work of others, listed here with their licences. The map and city data come from Natural
Earth (https://www.naturalearthdata.com/) and airport codes from OurAirports
(https://ourairports.com/data/), both public domain. Trails, roads and city maps contain
data from OpenStreetMap (https://www.openstreetmap.org/copyright).

${items.map(i => `  ${i.title}: ${i.licence}`).join('\n')}`;
const body = items.map(i => { const seen = same.get(i.text); if (!seen) same.set(i.text, i.title); return `${line}\n${i.title}\n${i.licence}\n${i.note}\n${line}\n\n${seen ? `Same licence text as ${seen}, above.` : i.text}`; });
writeFileSync(new URL('public/licenses.txt', root), [head, ...body, `${line}\nVS Travel Animation\nMIT\n${line}\n\n${read('LICENSE')}`].join('\n\n') + '\n');
