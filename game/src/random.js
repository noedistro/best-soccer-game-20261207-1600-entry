// Seeded randomness for the whole simulation: same seed, same match, every time.
export function createRandom(seed) {
  let state = (Math.floor(Number(seed)) || 0) >>> 0;
  if (state === 0) state = 0x9e3779b9;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function range(low, high) {
    return low + next() * (high - low);
  }
  function int(count) {
    return Math.floor(next() * count);
  }
  function pick(items) {
    return items[int(items.length)];
  }
  function gauss() {
    const u = Math.max(next(), 1e-9);
    const v = next();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  return { next, range, int, pick, gauss };
}

export function parseSeed(text, fallback) {
  if (text === null || text === undefined || text === '') return fallback;
  const value = Number.parseInt(String(text), 10);
  return Number.isInteger(value) ? value : fallback;
}
