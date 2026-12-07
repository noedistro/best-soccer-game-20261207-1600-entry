// The six harbour pitches: palettes plus surface effects the simulation really applies.
export const PITCHES = [
  {
    id: 'harbour-floodlights', name: 'Harbour Floodlights',
    frictionScale: 1.0, staminaScale: 1.0, boards: false,
    grassA: '#2e8b57', grassB: '#27784c', line: '#f7f7f2', surround: '#14202e',
    note: 'true bounce under the lights',
  },
  {
    id: 'market-square', name: 'Market Square',
    frictionScale: 1.05, staminaScale: 1.0, boards: false,
    grassA: '#3a9a4e', grassB: '#318544', line: '#fdfdf4', surround: '#241c14',
    note: 'short cobble-side grass, quick and true',
  },
  {
    id: 'rooftop-cage', name: 'Rooftop Cage',
    frictionScale: 1.0, staminaScale: 1.0, boards: true,
    grassA: '#2f7f6f', grassB: '#27695c', line: '#ffffff', surround: '#101820',
    note: 'boards keep the ball in play on the sides',
  },
  {
    id: 'saltmarsh-flat', name: 'Saltmarsh Flat',
    frictionScale: 0.8, staminaScale: 1.0, boards: false,
    grassA: '#4a8f5d', grassB: '#3f7d50', line: '#f2f7ee', surround: '#1a2416',
    note: 'wet skid, the ball runs on',
  },
  {
    id: 'lantern-pier', name: 'Lantern Pier',
    frictionScale: 0.9, staminaScale: 1.05, boards: false,
    grassA: '#357a4a', grassB: '#2c6740', line: '#fff6dd', surround: '#141a26',
    note: 'damp planks and a sea breeze',
  },
  {
    id: 'ironquay-yard', name: 'Ironquay Yard',
    frictionScale: 1.0, staminaScale: 1.15, boards: false,
    grassA: '#5d7a3a', grassB: '#4f6831', line: '#f5f2e2', surround: '#201a12',
    note: 'heavy mud, legs pay for every sprint',
  },
];

export function pitchByIndex(index) {
  return PITCHES[((index % PITCHES.length) + PITCHES.length) % PITCHES.length];
}

export function pitchById(id) {
  return PITCHES.find((pitch) => pitch.id === id) ?? PITCHES[0];
}

export function pitchEffectText(pitch) {
  const parts = [];
  if (pitch.boards) parts.push('boards in play');
  if (pitch.frictionScale !== 1) {
    const pct = Math.round(Math.abs(1 - pitch.frictionScale) * 100);
    parts.push(pitch.frictionScale < 1 ? `ball friction -${pct}%` : `ball friction +${pct}%`);
  }
  if (pitch.staminaScale !== 1) {
    const pct = Math.round(Math.abs(pitch.staminaScale - 1) * 100);
    parts.push(pitch.staminaScale > 1 ? `stamina drain +${pct}%` : `stamina drain -${pct}%`);
  }
  if (parts.length === 0) parts.push('balanced surface');
  return parts.join(' · ');
}
