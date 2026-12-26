const MAP = [
  [1, 1, 1, 1, 1, 1, 1, 1],
  [1, 0, 0, 0, 0, 0, 0, 1],
  [1, 0, 1, 0, 0, 1, 0, 1],
  [1, 0, 0, 0, 0, 0, 0, 1],
  [1, 1, 1, 1, 1, 1, 1, 1],
];

// (px, py) is the player, in tiles. (dx, dy) is the ray for one column of the screen:
// view direction + screen direction * (-1 at the left edge, 1 at the right edge).
// Do not normalize it. The distance then counts straight ahead, and flat walls look flat.
function castRay(px, py, dx, dy) {
  let mx = Math.floor(px), my = Math.floor(py);
  const perX = Math.abs(1 / dx), perY = Math.abs(1 / dy); // distance from one grid line to the next
  const stepX = dx < 0 ? -1 : 1, stepY = dy < 0 ? -1 : 1;
  let nextX = dx === 0 ? Infinity : (dx < 0 ? px - mx : mx + 1 - px) * perX;
  let nextY = dy === 0 ? Infinity : (dy < 0 ? py - my : my + 1 - py) * perY;
  let side = 0;
  while (MAP[my][mx] === 0) {
    if (nextX < nextY) { nextX += perX; mx += stepX; side = 0; }
    else { nextY += perY; my += stepY; side = 1; }
  }
  return { distance: side === 0 ? nextX - perX : nextY - perY, side, tile: MAP[my][mx] };
}
