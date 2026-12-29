/* The treks: what they are called, where they are, and their colours. The ground, the trail and the stops are in public/data/trek/<id>.json.
   ex: how much taller than life the hills are drawn. near: km seen from top to bottom of the frame while walking. hero: [lat, lon] the camera likes to keep in the background; look: the way it leans otherwise, in degrees from north.
   wide: the same for the whole-map shots, [wide or square frame, tall frame]. back: the way down follows the way up. dawn: the last climb is walked at night, to be up there for sunrise. every: metres between contour lines.
   tints: [altitude in m, colour] from low to high. sky: top and bottom of the background. */
export const ROUTES = {
  kinabalu: {
    name: 'Mount Kinabalu', title: 'Climbing Mount Kinabalu', where: 'Sabah, Malaysia', flags: ['my'], place: { name: 'Mount Kinabalu', country: 'Malaysia', lat: 6.075, lon: 116.559, iso: 'MY' },
    ex: 1.15, near: 4.6, hero: [6.0751, 116.5587], look: 8, wide: [-24, -14], back: true, dawn: true, every: 100,
    tints: [[650, '#1c6a3e'], [1400, '#2d8748'], [2100, '#55a350'], [2700, '#93b65a'], [3150, '#c4b487'], [3550, '#b5aeaa'], [4050, '#e6e0dc']], side: '#174a2f',
    sky: ['#f7a823', '#fdd977'], ink: '#1b2b1f', paper: '#fff6d8', trail: '#d81e2c', casing: '#fff6d8', sign: '#14532d', signInk: '#fff6d8', foot: '#17301f',
    globe: ['#14606b', ['#fdeab0', '#f7dc8f', '#ffe9a8', '#f3d27c', '#fbe3a0'], '#c98a1e'],
  },
  tmb: {
    name: 'Tour du Mont Blanc', title: 'Tour du Mont Blanc', where: 'France, Italy and Switzerland', flags: ['fr', 'it', 'ch'], place: { name: 'Mont Blanc', country: 'France, Italy, Switzerland', lat: 45.89, lon: 6.8, iso: 'FR' },
    ex: 1.5, near: 15, hero: [45.86, 6.93], look: 60, wide: [28, 28], every: 200, snow: 2900,
    tints: [[450, '#3f8646'], [1000, '#62a24c'], [1700, '#a3c365'], [2250, '#cdbd86'], [2700, '#9c989c'], [3300, '#b9b9c2'], [4800, '#d8dbe4']], side: '#39554a',
    sky: ['#3f9bdc', '#a6dcf4'], ink: '#0e2740', paper: '#ffffff', trail: '#e02a1b', casing: '#ffffff', sign: '#ffd400', signInk: '#141414', foot: '#0e2740',
    globe: ['#1d5f9e', ['#f4f8ef', '#e3efd2', '#d3e6bd', '#ecf4e0', '#dcebc9'], '#6f9b62'],
  },
  camino: {
    name: 'Camino de Santiago', title: 'Walking the Camino', where: 'French Way, France to Spain', flags: ['fr', 'es'], place: { name: 'Saint-Jean-Pied-de-Port', country: 'France', lat: 43.163, lon: -1.237, iso: 'FR' },
    ex: 8, near: 92, hero: null, look: -34, wide: [-16, -80], every: 100, noClimb: true,
    tints: [[0, '#3c8f5c'], [300, '#6aad5b'], [600, '#b8bf5f'], [800, '#ecc657'], [1000, '#dda546'], [1300, '#ba7a3b'], [1800, '#8d5d3d'], [2450, '#e9e2d6']], side: '#7a4a24', water: '#2f7fc0',
    sky: ['#164391', '#3f82cf'], ink: '#ffffff', paper: '#143a7c', trail: '#ffe100', casing: '#143a7c', sign: '#143f93', signInk: '#ffe100', foot: '#0f2c5e',
    globe: ['#0f2f6d', ['#ffe68a', '#ffd95e', '#ffedae', '#f9cf4b', '#ffe27a'], '#c58b1c'],
  },
  rinjani: {
    name: 'Mount Rinjani', title: 'Mount Rinjani, up and over', where: 'Lombok, Indonesia', flags: ['id'], place: { name: 'Mount Rinjani', country: 'Indonesia', lat: -8.411, lon: 116.457, iso: 'ID' },
    ex: 1.25, near: 8.4, hero: [-8.4117, 116.4480], look: 215, wide: [196, 200], dawn: true, every: 100,
    tints: [[100, '#2f7439'], [700, '#55903e'], [1300, '#a3ab48'], [1900, '#d3b25a'], [2500, '#ae8d68'], [3100, '#7f7072'], [3700, '#c2b4ae']], side: '#5a3b2a', water: '#12b5aa',
    sky: ['#fb7f4b', '#ffcf86'], ink: '#33130c', paper: '#fff4e2', trail: '#ffffff', casing: '#33130c', sign: '#0b6f6c', signInk: '#ffffff', foot: '#33130c',
    globe: ['#0d7f7b', ['#fff0d2', '#ffe2b0', '#ffd99b', '#ffeac2', '#f9d08c'], '#c9713d'],
  },
  fuji: {
    name: 'Mount Fuji', title: 'Mount Fuji by the Yoshida Trail', where: 'Yamanashi and Shizuoka, Japan', flags: ['jp'], place: { name: 'Mount Fuji', country: 'Japan', lat: 35.3607, lon: 138.7274, iso: 'JP' },
    ex: 1.35, near: 6.4, hero: [35.3607, 138.7274], look: 205, wide: [214, 208], back: true, dawn: true, every: 100, streaks: 3150,
    tints: [[350, '#2c5a3a'], [1000, '#3c7246'], [1600, '#6d8a48'], [2050, '#a9693a'], [2500, '#bb4a2c'], [3100, '#a23821'], [3750, '#7c2a1b']], side: '#3a2a20',
    sky: ['#1d4b8b', '#94c6de'], ink: '#fff5dd', paper: '#17365f', trail: '#fff0c4', casing: '#3a1410', sign: '#fff0c4', signInk: '#17365f', foot: '#13284a',
    globe: ['#2f6ea8', ['#fff0c8', '#f6dfae', '#fbe8bd', '#efd39b', '#fff5dc'], '#b5452c'],
  },
  yushan: {
    name: 'Yushan', title: 'Yushan, the Jade Mountain', where: 'Central Taiwan', flags: ['tw'], place: { name: 'Yushan', country: 'Taiwan', lat: 23.47, lon: 120.957, iso: 'TW' },
    ex: 1.2, near: 4.6, hero: [23.47, 120.9573], look: 62, wide: [38, 58], back: true, dawn: true, every: 100,
    tints: [[1300, '#0d5a52'], [1900, '#1a7969'], [2500, '#419d82'], [3000, '#84bd99'], [3400, '#bccfae'], [3700, '#a9a5aa'], [3950, '#e2dbe0']], side: '#0c423c',
    sky: ['#ee7f86', '#fcd0ae'], ink: '#0f2f2b', paper: '#ffeee2', trail: '#c20f2f', casing: '#ffeee2', sign: '#0f3a35', signInk: '#ffe9da', foot: '#0f2f2b',
    globe: ['#0f6a5f', ['#ffe9d9', '#ffdcc6', '#fdd0b8', '#fff1e6', '#f9c7ad'], '#c9636b'],
  },
  ebc: {
    name: 'Everest Base Camp', title: 'Walking to Everest Base Camp', where: 'Khumbu, Nepal', flags: ['np'], place: { name: 'Lukla', country: 'Nepal', lat: 27.689, lon: 86.731, iso: 'NP' },
    ex: 1.3, near: 13, hero: [27.9881, 86.925], look: 18, wide: [-22, -14], back: true, dawn: true, every: 200, snow: 5500,
    tints: [[1950, '#2f6b45'], [2800, '#4f8a4c'], [3600, '#94a85a'], [4300, '#c3a975'], [5000, '#a89a92'], [6000, '#8f95a6'], [8700, '#c9d2e2']], side: '#3a3f4a',
    sky: ['#1f52c4', '#8fc0f2'], ink: '#ffffff', paper: '#14357f', trail: '#ffd21f', casing: '#3a1016', sign: '#c4122e', signInk: '#ffffff', foot: '#122a63', coat: ['#d81e2c', '#1c55c9'],
    globe: ['#163f9c', ['#fff3cf', '#ffe7a6', '#ffeebd', '#ffdf8c', '#fff7e0'], '#c4122e'],
  },
  abc: {
    name: 'Annapurna Base Camp', title: 'Annapurna Base Camp by Poon Hill', where: 'Annapurna Sanctuary, Nepal', flags: ['np'], place: { name: 'Annapurna', country: 'Nepal', lat: 28.35, lon: 83.77, iso: 'NP' },
    ex: 1.3, near: 11.5, hero: [28.565, 83.862], look: 14, wide: [-24, -12], back: true, every: 200, snow: 4700,
    tints: [[900, '#2a7d49'], [1700, '#4b9a4a'], [2500, '#7fb257'], [3300, '#c0b26c'], [4100, '#a3978f'], [5200, '#8d90a0'], [8000, '#cdd5e3']], side: '#4b2636',
    sky: ['#d22f68', '#ffb0a8'], ink: '#ffffff', paper: '#6b1236', trail: '#ffffff', casing: '#5a1030', sign: '#6b1236', signInk: '#ffe6d8', foot: '#4a0d26',
    globe: ['#7c1a42', ['#ffe3da', '#ffd2c6', '#ffdccf', '#fff0ea', '#ffc6b8'], '#c43a66'],
  },
  mardi: {
    name: 'Mardi Himal', title: 'Mardi Himal, the ridge walk', where: 'Kaski, Nepal', flags: ['np'], place: { name: 'Mardi Himal', country: 'Nepal', lat: 28.4, lon: 83.86, iso: 'NP' },
    ex: 1.25, near: 8.5, hero: [28.498, 83.9459], look: 24, wide: [-16, -8], back: true, dawn: true, every: 200, snow: 4700,
    tints: [[950, '#256b3c'], [1800, '#418c46'], [2600, '#74a850'], [3300, '#cdbb5e'], [4000, '#b09a7c'], [5000, '#8c8f9c'], [7100, '#cfd6e2']], side: '#24483c',
    sky: ['#0fa3c7', '#b3ecec'], ink: '#08303c', paper: '#ffffff', trail: '#f0421a', casing: '#ffffff', sign: '#08414f', signInk: '#ffffff', foot: '#08303c',
    globe: ['#0b6f8a', ['#fff6df', '#ffecc2', '#fff1d1', '#ffe5b0', '#fffaf0'], '#e07a3a'],
  },
  manaslu: {
    name: 'Manaslu Circuit', title: 'Around Manaslu', where: 'Gorkha to Manang, Nepal', flags: ['np'], place: { name: 'Manaslu', country: 'Nepal', lat: 28.4, lon: 84.85, iso: 'NP' },
    ex: 1.4, near: 17, hero: [28.55, 84.58], look: 300, wide: [-34, -34], dawn: true, every: 250, snow: 4900,
    tints: [[620, '#2d7444'], [1500, '#55924a'], [2500, '#93a955'], [3400, '#c9a766'], [4300, '#a98c7c'], [5200, '#92909c'], [8100, '#d2d8e4']], side: '#42202a',
    sky: ['#8d1c30', '#ef9a62'], ink: '#fff1dc', paper: '#5a1020', trail: '#ffd45a', casing: '#4a0c1a', sign: '#ffd45a', signInk: '#5a1020', coat: ['#f2f2f2', '#2f74c0'], foot: '#400a18',
    globe: ['#5f1424', ['#ffe2b8', '#ffd39a', '#ffdca8', '#ffeccf', '#ffc985'], '#c2552f'],
  },
  langtang: {
    name: 'Langtang Valley', title: 'Langtang Valley', where: 'Rasuwa, Nepal', flags: ['np'], place: { name: 'Langtang', country: 'Nepal', lat: 28.163, lon: 85.34, iso: 'NP' },
    ex: 1.25, near: 10, hero: [28.2561, 85.5169], look: 50, wide: [24, 62], back: true, dawn: true, every: 200, snow: 5000,
    tints: [[1300, '#3b7a45'], [2100, '#6b9a4a'], [2900, '#b2ab52'], [3700, '#d9a94f'], [4500, '#b58d6c'], [5300, '#9497a4'], [7200, '#d3dae6']], side: '#1f4a45',
    sky: ['#0d9c90', '#b0ebd8'], ink: '#062f2d', paper: '#ffffff', trail: '#f23c2e', casing: '#ffffff', sign: '#d8301f', signInk: '#ffffff', foot: '#06302e',
    globe: ['#0a6b66', ['#fff4e0', '#ffe8c4', '#ffeed2', '#ffdfb0', '#fff9ee'], '#d8301f'],
  },
  circuit: {
    name: 'Annapurna Circuit', title: 'Annapurna Circuit over Thorong La', where: 'Manang to Mustang, Nepal', flags: ['np'], place: { name: 'Dharapani', country: 'Nepal', lat: 28.519, lon: 84.358, iso: 'NP' },
    ex: 1.5, near: 16, hero: [28.53, 84.03], look: 204, wide: [206, 236], dawn: true, every: 250, snow: 5300,
    tints: [[1500, '#4a8a4e'], [2300, '#8aa552'], [3100, '#cfae58'], [3900, '#cd8f4d'], [4700, '#a8765a'], [5500, '#94909a'], [7950, '#d5dbe6']], side: '#4a2f22',
    sky: ['#0e4a59', '#6fb8b0'], ink: '#fff4dc', paper: '#0a3540', trail: '#ffb000', casing: '#0a3540', sign: '#ffb000', signInk: '#0a2f38', coat: ['#e2442c', '#f4f0e6'], foot: '#0a2f38',
    globe: ['#0b3b48', ['#ffe9bd', '#ffdc9a', '#ffe3ab', '#fff1d3', '#ffd383'], '#b5652a'],
  },
};
