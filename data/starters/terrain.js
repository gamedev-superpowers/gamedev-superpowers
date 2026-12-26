// The same x, y and seed always give the same number from 0 to 1. x and y are whole numbers.
function hash(x, y, seed) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Blends the four grid points around (x, y).
function noise(x, y, seed) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const top = hash(xi, yi, seed) * (1 - u) + hash(xi + 1, yi, seed) * u;
  const bottom = hash(xi, yi + 1, seed) * (1 - u) + hash(xi + 1, yi + 1, seed) * u;
  return top * (1 - v) + bottom * v;
}

// The height of the land from 0 to 1. Each layer is finer and weaker than the one before.
function height(x, y, seed, layers = 5) {
  let sum = 0, strength = 1, size = 1, total = 0;
  for (let i = 0; i < layers; i++) {
    sum += strength * noise(x * size, y * size, seed + i * 97);
    total += strength;
    strength *= 0.5;
    size *= 2.02; // not exactly 2, or the grid points of all layers would line up
  }
  return sum / total;
}
