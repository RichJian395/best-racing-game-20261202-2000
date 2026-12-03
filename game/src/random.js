// Ember Ridge GP — a tiny seeded RNG (mulberry32). One file, one job:
// every random choice in the game comes from a seed, so a screenshot
// scene staged from the same seed always renders the same frame.
export function makeRng(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random number in [min, max). */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** Pick one element of `items` with the rng. */
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}
