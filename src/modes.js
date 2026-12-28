/* The four ways to travel. Icons are 24 × 24 paths, used by the page and drawn into the video. */
export const MODES = {
  plane: { name: 'Fly', one: 'flight', many: 'flights', icon: 'M12 2l1.6 2.6V9l7.4 5v2.2l-7.4-2.4v4.6l2.6 1.9V22L12 20.8 7.8 22v-1.7l2.6-1.9v-4.6L3 16.2V14l7.4-5V4.6z' },
  train: { name: 'Train', one: 'train ride', many: 'train rides', icon: 'M7 3h10a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3l2 3h-2.4l-1.4-2H8.8l-1.4 2H5l2-3a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zM6.5 6v5h11V6zM8 13.2a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8zm8 0a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8z' },
  car: { name: 'Drive', one: 'drive', many: 'drives', icon: 'M2.5 16v-3.1l2.6-.9 2-4.2A2.1 2.1 0 0 1 9 6.6h5.1a2.1 2.1 0 0 1 1.6.8l3.3 4.1 2 .6a.8.8 0 0 1 .6.8V16h-1.7a2.7 2.7 0 0 0-5.3 0H9.3A2.7 2.7 0 0 0 4 16zM8.7 8.3l-1.5 3.3h4V8.3zm4.1 0v3.3h4.1l-2.6-3.3zM6.6 14.6a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8zm10.7 0a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8z' },
  ship: { name: 'Sail', one: 'sailing', many: 'sailings', icon: 'M11 2h2v3h4a1 1 0 0 1 1 1v4.6l2.6 1L18.4 18c-1.1 0-1.9-.5-2.6-1-1.2.9-2.4 1-3.8 0-1.4 1-2.6.9-3.8 0-.7.5-1.5 1-2.6 1L3.4 11.6l2.6-1V6a1 1 0 0 1 1-1h4zM8 7v2.9l4-1.5 4 1.5V7zM3 19.8c1.6 0 2.6-.4 3.6-1 1.8 1 3.6 1 5.4 0 1.8 1 3.6 1 5.4 0 1 .6 2 1 3.6 1v1.8c-1.6 0-2.7-.3-3.6-.8-1.8.9-3.6.9-5.4 0-1.8.9-3.6.9-5.4 0-.9.5-2 .8-3.6.8z' },
};
/** "3 flights, 1 train ride" */
export const tallyModes = modes => Object.entries(MODES).map(([k, m]) => [modes.filter(x => x === k).length, m]).filter(([n]) => n).map(([n, m]) => `${n} ${n > 1 ? m.many : m.one}`).join(', ');
