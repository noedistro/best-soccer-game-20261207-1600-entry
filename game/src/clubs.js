// The eight harbour clubs and their 88 named players: invented names, kits and ratings.
export const CLUBS = [
  {
    id: 'tideline', name: 'Tideline Athletic', short: 'TID',
    base: '#0e7c7b', accent: '#f4f1e6', pattern: 'hoops',
    ratings: { pace: 4, press: 3, finish: 4 }, formation: '4-3-3', homePitch: 'harbour-floodlights',
    players: ['Marn Ellery', 'Tobias Quill', 'Renn Halloway', 'Silas Brant', 'Odo Ferreira', 'Kester Wynn', 'Albie Marrow', 'Juno Castellan', 'Perrin Voss', 'Hale Dunston', 'Rowan Kettle'],
  },
  {
    id: 'saltmarsh', name: 'Saltmarsh Rovers', short: 'SAL',
    base: '#b03030', accent: '#f7e8c9', pattern: 'sash',
    ratings: { pace: 3, press: 4, finish: 3 }, formation: '4-4-2', homePitch: 'saltmarsh-flat',
    players: ['Bram Tiller', 'Ewan Pask', 'Colm Derrick', 'Hobart Lye', 'Fenner Ash', 'Garratt Munn', 'Ivo Sandell', 'Larkin Bowe', 'Moss Harrow', 'Nils Pettigrew', 'Oren Tallis'],
  },
  {
    id: 'kettlebay', name: 'Kettlebay United', short: 'KET',
    base: '#20306e', accent: '#ffd94d', pattern: 'stripes',
    ratings: { pace: 4, press: 3, finish: 3 }, formation: '3-5-2', homePitch: 'market-square',
    players: ['Ansel Rook', 'Baird Cormac', 'Cedric Hallam', 'Dario Venn', 'Emrys Talbot', 'Falk Renner', 'Gideon Marsh', 'Hollis Brandt', 'Iker Solano', 'Joris Fenwick', 'Kasper Lund'],
  },
  {
    id: 'lantern', name: 'Lantern Pier FC', short: 'LAN',
    base: '#d9930d', accent: '#1c2430', pattern: 'halves',
    ratings: { pace: 5, press: 2, finish: 3 }, formation: '4-4-2', homePitch: 'lantern-pier',
    players: ['Alto Merrick', 'Benn Corvath', 'Cato Lindqvist', 'Dunstan Pryce', 'Elio Marchetti', 'Fenn Okafor', 'Garrick Sloane', 'Haldor Vane', 'Ivo Petrakis', 'Jannik Roos', 'Koda Abernathy'],
  },
  {
    id: 'gullwatch', name: 'Gullwatch Town', short: 'GUL',
    base: '#6a3fa0', accent: '#e8f2ff', pattern: 'plain',
    ratings: { pace: 3, press: 3, finish: 4 }, formation: '4-3-3', homePitch: 'lantern-pier',
    players: ['Arden Whitlock', 'Basil Thorn', 'Corin Ashby', 'Delfin Rojas', 'Emil Kovac', 'Faris Haddad', 'Goran Petrov', 'Haskel Reid', 'Ilan Baruch', 'Jasper Molden', 'Kian Osei'],
  },
  {
    id: 'ironquay', name: 'Ironquay City', short: 'IRQ',
    base: '#5b6b7d', accent: '#ff7a3c', pattern: 'quarters',
    ratings: { pace: 2, press: 5, finish: 3 }, formation: '5-3-2', homePitch: 'ironquay-yard',
    players: ['Aldo Ferrante', 'Borin Kask', 'Caspian Holt', 'Dmitri Vale', 'Esker Lund', 'Fedor Antonov', 'Griffin Hale', 'Hector Salas', 'Ivan Moroz', 'Jonas Beck', 'Kiril Danev'],
  },
  {
    id: 'fenwick', name: 'Fenwick Harriers', short: 'FEN',
    base: '#6b7f2a', accent: '#ffe9b8', pattern: 'hoops',
    ratings: { pace: 4, press: 4, finish: 2 }, formation: '4-2-3-1', homePitch: 'market-square',
    players: ['Alden Cross', 'Bryn Talisker', 'Cormac Doyle', 'Dashiell Wren', 'Eamon Lark', 'Finnian Roach', 'Garrett Sloane', 'Hollis Crane', 'Ivo Lindberg', 'Jareth Moss', 'Kellen Ward'],
  },
  {
    id: 'brinepool', name: 'Brinepool Wanderers', short: 'BRI',
    base: '#a11c6e', accent: '#d8f3dc', pattern: 'sash',
    ratings: { pace: 3, press: 3, finish: 5 }, formation: '4-3-3', homePitch: 'saltmarsh-flat',
    players: ['Ambrose Vale', 'Bennick Sloane', 'Caspian Rye', 'Dorian Flint', 'Elmer Harrow', 'Felix Brandt', 'Gideon Lark', 'Harlan Price', 'Ivo Merritt', 'Jasper Quinn', 'Kester Roam'],
  },
];

export function clubByIndex(index) {
  return CLUBS[((index % CLUBS.length) + CLUBS.length) % CLUBS.length];
}

export function totalNamedPlayers() {
  return CLUBS.reduce((sum, club) => sum + club.players.length, 0);
}

export function hexToRgb(hex) {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

export function colourDistance(hexA, hexB) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

export function hueDegrees(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max === min) return 0;
  const d = max - min;
  let hue;
  if (max === r) hue = ((g - b) / d) % 6;
  else if (max === g) hue = (b - r) / d + 2;
  else hue = (r - g) / d + 4;
  return ((hue * 60) + 360) % 360;
}
