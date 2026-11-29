// Seeded random numbers (mulberry32) so a staged screenshot is the same
// frame every time it is taken, and a simulated round replays identically.

export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Deterministic 0..1 value from an integer alone: ambient embers and torch
// flames use this so the render never consumes the world's rng stream.
export function hash01(n) {
  let t = (n | 0) * 2654435761;
  t ^= t >>> 13;
  t = Math.imul(t, 0x5bd1e995);
  t ^= t >>> 15;
  return (t >>> 0) / 4294967296;
}
