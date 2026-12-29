/* The eleven kinds of video, as the front page and My trips show them. group: what someone wants to show. ground, ink: the colour field its clip sits in. */
export const GROUPS = [['trip', 'A trip'], ['life', 'A year or a lifetime'], ['people', 'People'], ['race', 'A race']];
export const KINDS = [
  { id: 'trip', name: 'One trip', group: 'trip', text: 'One journey on a 3D globe, with your photos at each stop.', ground: '#f2a91f', ink: '#14262b' },
  { id: 'door', name: 'Door to door', group: 'trip', text: 'Fly out, take the train to the mountains, walk the trek and come home.', ground: '#5ba6e0', ink: '#0b2238' },
  { id: 'trek', name: 'Trek', group: 'trip', text: 'Twelve famous treks on 3D models of the real mountains.', ground: '#14532d', ink: '#fff6d8' },
  { id: 'explorer', name: 'Explorer map', group: 'trip', text: 'One trip on a hand-drawn expedition map.', ground: '#a9c9b4', ink: '#2a2117' },
  { id: 'year', name: 'Year in travel', group: 'life', text: 'Every trip of a year in date order, with your totals at the end.', ground: '#e3a7cf', ink: '#2f0f28' },
  { id: 'world', name: 'Fill the world', group: 'life', text: 'Every country you have been to, filling with its flag.', ground: '#1c5bd0', ink: '#ffffff' },
  { id: 'life', name: 'Life map', group: 'life', text: 'The places someone has lived, as the years count up.', ground: '#c93f24', ink: '#fff3e4' },
  { id: 'meet', name: 'Two paths meet', group: 'people', text: 'Two people set off from different cities and arrive together.', ground: 'linear-gradient(90deg,#f8639d 50%,#ffc82c 50%)', ink: '#3a0b2a' },
  { id: 'homecoming', name: 'Homecoming', group: 'people', text: 'A family comes home, and their shoes gather outside the door.', ground: '#ffbd59', ink: '#35060f' },
  { id: 'marathons', name: 'World marathons', group: 'race', text: '177 marathons of 2026 on a globe, or the ones you ran.', ground: '#a93018', ink: '#fff7ec' },
  { id: 'malaysia', name: 'Malaysian races', group: 'race', text: 'The road races and trail runs of 2026, or the ones you ran.', ground: '#17545c', ink: '#f2f8ee' },
];
