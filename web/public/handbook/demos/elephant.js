// needs: knead
// Destruction and fracture: a porcelain elephant that is really cut into pieces. The cracks are Voronoi cells, made ahead of
// time or around the hit. Every joint between two pieces is a bond. After a hit a light climbs from the feet through the
// bonds, and the pieces it cannot reach fall as rigid bodies. Mending puts them back and paints the bonds gold.
(() => {
  const { U, GL, Glow, Knead, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { light, pill, DOT } = Glow;
  const { ease, toward, skin, inside, button } = Knead;
  const { sqrt, abs, min, max } = Math;
  const W = U.W, VIEW = 404, PANEL = 172, H = VIEW + PANEL, TAU = Math.PI * 2;

  // ---------------------------------------------------------------- vectors, as plain lists
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const far2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2, far = (a, b) => sqrt(far2(a, b));
  const size = (a) => sqrt(dot(a, a)), unit = (a) => { const l = size(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const spin = (q, v) => { const [x, y, z, w] = q, a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]); return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a]; };
  const back = (q, v) => spin([-q[0], -q[1], -q[2], q[3]], v);

  // ---------------------------------------------------------------- the elephant, as a distance
  // Knead has the same shapes, but with lists and Math.hypot they take three times as long, and a cut asks for many points.
  const long = (x, y, z) => sqrt(x * x + y * y + z * z), oval = (x, y, z, a, b, c) => (long(x / a, y / b, z / c) - 1) * min(a, b, c);
  const melt = (a, b, k) => { const h = k - abs(a - b); return h > 0 ? min(a, b) - h * h / k * 0.25 : min(a, b); };
  function rod(x, y, z, ax, ay, az, ra, bx, by, bz, rb) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, u = clamp(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz), 0, 1);
    return long(x - ax - dx * u, y - ay - dy * u, z - az - dz * u) - lerp(ra, rb, u);
  }
  const TRUNK = [[1.3, 1.6, 0, 0.25], [1.66, 1.3, 0, 0.2], [1.98, 1.3, 0, 0.16], [2.16, 1.58, 0, 0.13], [2.12, 1.92, 0, 0.115], [2.3, 2.14, 0, 0.13]];
  const LEGS = [[0.56, 0.38, 0], [-0.66, 0.38, 0], [0.56, -0.38, 0], [-0.66, -0.38, 0]], TOP = 2.29; // x, z and a zero, for `nearest`
  function shape([x, y, z]) {
    const side = abs(z);
    let d = melt(oval(x + 0.08, y - 1.4, z, 0.98, 0.72, 0.68), oval(x - 1.06, y - 1.76, z, 0.5, 0.5, 0.44), 0.22);
    if (x > 0.9) for (let k = 0; k + 1 < TRUNK.length; k++) d = melt(d, rod(x, y, z, ...TRUNK[k], ...TRUNK[k + 1]), 0.09);
    if (y < 1.5) for (const at of [0.56, -0.66]) d = melt(d, rod(x, y, side, at, 1.05, 0.36, 0.25, at * 1.03, 0.1, 0.39, 0.235), 0.14);
    if (side > 0.25) { // ears and tusks
      const u = x - 0.78, v = side - 0.5, edge = max(0, (long((u * 0.86 + v * 0.5) / 0.42, (y - 1.62) / 0.5, 0) - 1) * 0.42 + 0.06);
      d = melt(melt(d, long(edge, v * 0.86 - u * 0.5, 0) - 0.06, 0.07), rod(x, y, side, 1.3, 1.45, 0.25, 0.07, 1.72, 1.26, 0.4, 0.03), 0.04);
    }
    if (x < -0.7) d = melt(d, rod(x, y, z, -0.95, 1.65, 0, 0.055, -1.22, 1, 0, 0.06), 0.06);
    const a = sqrt((x + 0.16) ** 2 + z * z) - 0.38, b = abs(y - 2.16) - 0.07; // the drum on its back
    return max(melt(d, min(max(a, b), 0) + long(max(a, 0), max(b, 0), 0) - 0.06, 0.05), -y);
  }

  // ---------------------------------------------------------------- cutting
  // A piece keeps its place in the unbroken statue. skin = painted triangles, walls = cut faces, each with the piece on the
  // other side, and rims = the lines where a cut reaches the skin. A corner is [x, y, z, its normal, the last pass that looked
  // at it, and the site it was nearest to in that cut]. On a cut face the place of the normal holds the distance to the skin.
  // A cut leaves a tree: a node that was cut knows its sites and the nodes they became, so the piece at any point is found.
  let ids = 0, cuts = 0, seen = 0;
  const pieceOf = (node, planes) => (node.leaf = { id: ids++, node, planes, skin: [], walls: [], rims: [], bonds: new Map(), body: null, level: 0 });
  const nearest = (sites, p) => { let best = 0, low = 1e9; for (let k = 0; k < sites.length; k++) { const d = far2(sites[k], p); if (d < low) { low = d; best = k; } } return best; };
  const find = (node, p) => { while (node.kids) node = node.kids[nearest(node.sites, p)]; return node.leaf; };
  const middle = ([a, b, c]) => [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
  const closer = (a, b) => { const n = sub(b, a), l = size(n) || 1e-6; return [n[0] / l, n[1] / l, n[2] / l, (dot(b, b) - dot(a, a)) / 2 / l]; }; // the half of space nearer to a than to b
  const past = (h, p) => h[0] * p[0] + h[1] * p[1] + h[2] * p[2] - h[3];
  // Keeps the part of a polygon on the near side of a plane, or without a plane the part inside the skin.
  function clip(poly, h) {
    const n = poly.length, v = new Array(n), out = []; let some = false, all = true;
    for (let k = 0; k < n; k++) { const d = (v[k] = h ? past(h, poly[k]) : poly[k][3]); if (d < 0) some = true; if (d > 0) all = false; }
    if (all) return poly; if (!some) return out;
    for (let k = 0; k < n; k++) {
      const j = k + 1 < n ? k + 1 : 0, a = poly[k], b = poly[j]; if (v[k] <= 0) out.push(a);
      if (v[k] < 0 === v[j] < 0) continue; const u = v[k] / (v[k] - v[j]);
      if (u > 0 && u < 1) out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, a[3] + (b[3] - a[3]) * u, a[4] + (b[4] - a[4]) * u, a[5] + (b[5] - a[5]) * u, 0, 0]);
    }
    return out;
  }
  const fan = (poly, give) => { for (let k = 1; k + 1 < poly.length; k++) give([poly[0], poly[k], poly[k + 1]]); };

  // The plane between two sites, as far as it lies inside the piece and inside the elephant.
  function wall(leaf, half, order, i, j) {
    const h = half[i][j], { lo, hi } = leaf, heart = lo.map((v, k) => (v + hi[k]) / 2), wide = far(lo, hi) * 0.75, none = [], used = [], tris = [];
    const o = add(heart, h, -past(h, heart)), u = unit(cross(h, abs(h[1]) < 0.8 ? [0, 1, 0] : [1, 0, 0])), v = cross(h, u), at = (a, b) => [...add(add(o, u, a), v, b), 0, 0, 0, 0, 0];
    let poly = [at(-wide, -wide), at(wide, -wide), at(wide, wide), at(-wide, wide)];
    const trim = (w) => { const next = clip(poly, w); if (next !== poly) { poly = next; used.push(w); } return poly.length > 2; };
    for (const k of order[i]) if (k !== j && !trim(half[i][k])) return none;
    for (const w of leaf.planes) if (!trim(w)) return none;
    for (let k = 0; k < 3; k++) { const w = [0, 0, 0, hi[k]]; w[k] = 1; if (!trim(w)) return none; const q = [0, 0, 0, -lo[k]]; q[k] = -1; if (!trim(q)) return none; }
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const p of poly) { const d = sub(p, o), a = dot(d, u), b = dot(d, v); a0 = min(a0, a); a1 = max(a1, a); b0 = min(b0, b); b1 = max(b1, b); }
    const step = clamp(max(a1 - a0, b1 - b0) / 8, 0.035, 0.085), na = Math.ceil((a1 - a0) / step) || 1, nb = Math.ceil((b1 - b0) / step) || 1, row = na + 1, grid = []; let skins = false;
    for (let b = 0; b <= nb; b++) for (let a = 0; a <= na; a++) {
      const p = at(a0 + a * step, b0 + b * step); let out = -1; for (const w of used) out = max(out, past(w, p));
      p[4] = out; p[3] = out > step * 1.5 ? 1 : shape(p); if (out <= step * 1.5 && p[3] > -step) skins = true; grid.push(p);
    }
    const give = (t) => tris.push(t); if (!skins) { for (const p of poly) p[3] = -1; fan(poly, give); return tris; } // it never reaches the skin
    const full = (q) => { const p = grid[q]; return p[3] < -0.05 && p[4] <= 0; };
    for (let b = 0; b < nb; b++) for (let a = 0; a < na; a++) {
      const q = b * row + a; let end = a; while (end < na && full(b * row + end) && full(b * row + end + 1) && full((b + 1) * row + end) && full((b + 1) * row + end + 1)) end++;
      if (end > a) { fan([grid[q], grid[b * row + end], grid[(b + 1) * row + end], grid[q + row]], give); a = end - 1; continue; }
      let t = clip([grid[q], grid[q + 1], grid[q + row + 1], grid[q + row]], null); for (const w of used) if (t.length) t = clip(t, w); fan(t, give);
    }
    return tris;
  }

  // Cuts a piece around these sites. It pauses often, because it is too much work for one picture.
  function* cut(leaf, sites) {
    const now = ++cuts, nodes = sites.map(() => ({})), half = sites.map((a) => sites.map((b) => (a === b ? null : closer(a, b))));
    const kids = nodes.map((node, i) => pieceOf(node, [...leaf.planes, ...half[i].filter(Boolean)])), home = (p) => { if (p[6] !== now) { p[6] = now; p[7] = nearest(sites, p); } return p[7]; };
    const share = (t, give, rim) => { // each part of a triangle goes to the site it is nearest to
      const first = home(t[0]); if (first === home(t[1]) && first === home(t[2])) { give(first, t); return; }
      const mid = middle(t), reach = 2 * sqrt(max(far2(t[0], mid), far2(t[1], mid), far2(t[2], mid))) + far(sites[nearest(sites, mid)], mid) + 1e-4, near = []; sites.forEach((s, k) => { if (far2(s, mid) < reach * reach) near.push(k); });
      for (const i of near) {
        let poly = t; for (const j of near) if (j !== i && poly.length) poly = clip(poly, half[i][j]); if (poly.length < 3) continue; fan(poly, (q) => give(i, q));
        if (rim) for (const j of near) if (j > i) poly.forEach((a, k) => { const b = poly[(k + 1) % poly.length]; if (abs(past(half[i][j], a)) < 1e-5 && abs(past(half[i][j], b)) < 1e-5 && far2(a, b) > 1e-8) kids[i].rims.push({ a, b, to: nodes[j] }); });
      }
    };
    let done = 0; const painted = (i, t) => kids[i].skin.push(t); for (const t of leaf.skin) { share(t, painted, true); if (++done % 500 === 0) yield; }
    for (const w of leaf.walls) { const parts = []; const give = (i, t) => { if (!parts[i]) kids[i].walls.push((parts[i] = { to: w.to, n: w.n, tris: [] })); parts[i].tris.push(t); }; for (const t of w.tris) share(t, give, false); if ((done += w.tris.length) > 500) { done = 0; yield; } }
    for (const r of leaf.rims) kids[nearest(sites, add(r.a, r.b).map((v) => v / 2))].rims.push(r); yield;
    const order = sites.map((a, i) => sites.map((_, k) => k).filter((k) => k !== i).sort((p, q) => far2(a, sites[p]) - far2(a, sites[q])));
    for (let i = 0; i < sites.length; i++) for (let j = i + 1; j < sites.length; j++) {
      const tris = wall(leaf, half, order, i, j); if (!tris.length) continue; const n = half[i][j].slice(0, 3); yield;
      kids[i].walls.push({ to: nodes[j], n, tris }); kids[j].walls.push({ to: nodes[i], n: n.map((v) => -v), tris: tris.map(([a, b, c]) => [a, c, b]) });
    }
    for (const k of kids) { measure(k); if (k.volume < 2e-5) k.node.leaf = null; yield; }
    const mine = new Set(nodes), joints = [], real = kids.filter((k) => k.node.leaf); for (const k of real) { for (const [o, e] of touching(k, k.walls.filter((w) => mine.has(w.to)))) if (k.id < o.id) joints.push([k, o, e]); yield; }
    return { leaf, sites, nodes, kids: real, joints, mine };
  }
  const WAYS = Array.from({ length: 16 }, (_, k) => { const y = 1 - (k + 0.5) / 8, r = sqrt(1 - y * y), a = k * 2.39996; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
  // Volume and middle from the closed surface, the corners that touch other things first, and what stands on the floor.
  function measure(leaf) {
    const all = leaf.walls.reduce((list, w) => list.concat(w.tris), leaf.skin), lo = (leaf.lo = [9, 9, 9]), hi = (leaf.hi = [-9, -9, -9]); let volume = 0, x = 0, y = 0, z = 0, wide = 0;
    for (const [a, b, c] of all) {
      const v = (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 24; volume += v; x += v * (a[0] + b[0] + c[0]); y += v * (a[1] + b[1] + c[1]); z += v * (a[2] + b[2] + c[2]);
      for (let k = 0; k < 3; k++) { lo[k] = min(lo[k], a[k], b[k], c[k]); hi[k] = max(hi[k], a[k], b[k], c[k]); }
    }
    leaf.volume = max(0, volume * 4); if (leaf.volume < 2e-5) return; leaf.mid = [x / leaf.volume, y / leaf.volume, z / leaf.volume]; leaf.round = Math.cbrt(leaf.volume * 0.239); leaf.base = [];
    const most = WAYS.map(() => -1e9), tips = WAYS.map(() => null), feet = Array.from({ length: 8 }, () => null); [x, y, z] = leaf.mid; seen--;
    for (const t of all) for (const p of t) {
      if (p[6] === seen) continue; p[6] = seen; const a = p[0] - x, b = p[1] - y, c = p[2] - z, d = a * a + b * b + c * c; if (d > wide) wide = d;
      if (p[1] < 0.012) feet.forEach((q, k) => { const w = k / 8 * TAU, e = p[0] * Math.cos(w) + p[2] * Math.sin(w); if (!q || e > q.e) feet[k] = { e, at: [p[0], p[2]] }; });
      if (d > wide * 0.15) for (let k = 0; k < 16; k++) { const w = WAYS[k], q = w[0] * a + w[1] * b + w[2] * c; if (q > most[k]) { most[k] = q; tips[k] = p; } }
    }
    leaf.reach = sqrt(wide); leaf.tips = [...new Set(tips)]; if (feet[0]) leaf.base = feet.map((q) => q.at);
  }
  // Where a piece touches others, and how much of it.
  function touching(leaf, walls = leaf.walls) {
    const found = new Map();
    for (const { to, tris } of walls) for (const t of tris) {
      const mid = middle(t), o = find(to, mid); if (!o || o === leaf) continue; const area = size(cross(sub(t[1], t[0]), sub(t[2], t[0]))) / 2;
      const e = found.get(o) || { area: 0, at: [0, 0, 0] }; e.area += area; e.at = add(e.at, mid, area); found.set(o, e);
    }
    return found;
  }
  const bond = (a, b, { area, at }, gold) => { if (area < 0.004) return; const q = { at: at.map((v) => v / area), hp: 0.35 + area * 7, gold }; a.bonds.set(b, q); b.bonds.set(a, q); };
  const free = (a, b) => { a.bonds.delete(b); b.bonds.delete(a); a.fresh = b.fresh = true; };
  function* jointsOf(leaves, list) { for (const l of leaves) { for (const [o, e] of touching(l)) if (l.id < o.id) list.push([l, o, e]); yield; } }

  // The cracks made ahead of time: every leg has a foot, a ring of four that breaks out, and a knee. The rest is as far apart as it fits.
  const PRE = 58;
  function planned() {
    const rnd = U.rng(20), sites = [];
    for (const [x, z] of LEGS) {
      const turn = rnd() * TAU; sites.push([x, 0.08, z], [x, 0.84, z * 0.9]);
      for (let k = 0; k < 4; k++) { const a = turn + (k + rnd() * 0.5) / 4 * TAU; sites.push([x + Math.cos(a) * 0.13, 0.45 + (rnd() - 0.5) * 0.12, z + Math.sin(a) * 0.13]); }
    }
    for (let gap = 0.6; sites.length < PRE; gap *= 0.97) for (let k = 0; k < 400 && sites.length < PRE; k++) { const p = [lerp(-1.3, 2.4, rnd()), lerp(0.95, 2.35, rnd()), lerp(-0.7, 0.7, rnd())]; if (shape(p) < -0.03 && sites.every((q) => far2(p, q) > gap * gap)) sites.push(p); }
    return sites;
  }
  // Small pieces near the hit, and large ones away from it.
  function sitesAround(leaf, at, r, many, rnd) {
    const sites = [], ok = (p) => shape(p) < -0.004 && leaf.planes.every((h) => past(h, p) < -0.004), tris = leaf.skin.length ? leaf.skin : leaf.walls.flatMap((w) => w.tris);
    for (let k = 0; k < 160 && sites.length < many; k++) { const a = rnd() * TAU, y = rnd() * 2 - 1, d = r * (0.18 + 0.82 * rnd()), q = sqrt(1 - y * y), p = add(at, [Math.cos(a) * q * d, y * d, Math.sin(a) * q * d]); if (ok(p) && sites.every((s) => far2(s, p) > (r * 0.3) ** 2)) sites.push(p); }
    for (let k = 0, want = sites.length + min(9, Math.round(leaf.reach * 4)); k < 80 && sites.length < want; k++) { const p = middle(tris[Math.floor(rnd() * tris.length)]).map((v, i) => lerp(leaf.mid[i], v, 0.75)); if (ok(p) && far2(p, at) > r * r * 1.4 && sites.every((s) => far2(s, p) > 0.09)) sites.push(p); }
    return sites;
  }
  // A copy of the prepared pieces, so that every elephant can break on its own.
  function copyOf(top) {
    const copies = new Map([[top, {}]]), node = (n) => { let m = copies.get(n); if (!m) copies.set(n, (m = {})); return m; };
    const leaves = top.kids.filter((k) => k.leaf).map((k) => { const m = node(k); return (m.leaf = { ...k.leaf, id: ids++, node: m, bonds: new Map() }); });
    for (const l of leaves) { l.walls = l.walls.map((w) => ({ ...w, to: node(w.to) })); l.rims = l.rims.map((r) => ({ ...r, to: node(r.to) })); }
    return leaves;
  }

  // ---------------------------------------------------------------- bodies
  const STEP = 1 / 120, GRAVITY = 7.4, LONG = 3.7, WALL = -2.3, DEEP = 1.95, RIM = 0.15; // the table goes from -LONG to LONG, and from the wall to DEEP, where it has a rim
  function bodyOf(leaves, fixed = false) { const b = { leaves, fixed, q: [0, 0, 0, 1], v: [0, 0, 0], w: [0, 0, 0], still: 0, asleep: false, age: 0, fade: 0 }; weigh(b); b.pos = [...b.com]; for (const l of leaves) l.body = b; return b; }
  function weigh(b) {
    let m = 0, c = [0, 0, 0]; for (const l of b.leaves) { m += l.volume; c = add(c, l.mid, l.volume); } b.m = m; b.com = c.map((v) => v / m);
    let xx = 0, yy = 0, zz = 0, xy = 0, xz = 0, yz = 0; for (const l of b.leaves) { const [x, y, z] = sub(l.mid, b.com), k = l.volume, own = 0.2 * k * l.reach ** 2; xx += k * (y * y + z * z) + own; yy += k * (x * x + z * z) + own; zz += k * (x * x + y * y) + own; xy -= k * x * y; xz -= k * x * z; yz -= k * y * z; }
    const A = yy * zz - yz * yz, B = xz * yz - xy * zz, D = xy * yz - xz * yy, det = xx * A + xy * B + xz * D; b.inv = [A / det, B / det, D / det, (xx * zz - xz * xz) / det, (xy * xz - xx * yz) / det, (xx * yy - xy * xy) / det];
  }
  const world = (b, p) => add(spin(b.q, sub(p, b.com)), b.pos), rest = (b, p) => add(back(b.q, sub(p, b.pos)), b.com);
  const turnBy = (b, t) => { const [x, y, z] = back(b.q, t), i = b.inv; return spin(b.q, [i[0] * x + i[1] * y + i[2] * z, i[1] * x + i[3] * y + i[4] * z, i[2] * x + i[4] * y + i[5] * z]); };
  const wake = (b) => { b.asleep = false; b.still = 0; };
  const standing = (S) => S.bodies.find((b) => b.fixed);

  // One push between two bodies, or between a body and something that does not move. What it does to them is worked out
  // once, so that the rounds that follow are quick.
  function pushOf(a, b, ra, rb, n, goal = 0) {
    const an = cross(ra, n), at = turnBy(a, an), bn = b && cross(rb, n), bt = b && turnBy(b, bn);
    return { a, b, n, an, at, bn, bt, goal, j: 0, k: 1 / a.m + dot(an, at) + (b ? 1 / b.m + dot(bn, bt) : 0) };
  }
  function push(p, least, most) {
    const { a, b, n } = p, was = p.j; let go = dot(n, a.v) + dot(p.an, a.w); if (b) go -= dot(n, b.v) + dot(p.bn, b.w);
    p.j = clamp(was + (p.goal - go) / p.k, least, most); const d = p.j - was; if (!d) return;
    for (let k = 0; k < 3; k++) { a.v[k] += n[k] * d / a.m; a.w[k] += p.at[k] * d; if (b) { b.v[k] -= n[k] * d / b.m; b.w[k] -= p.bt[k] * d; } }
  }
  function simulate(S, dt) {
    const live = S.bodies.filter((b) => !b.fixed && !b.asleep), loose = live.flatMap((b) => b.leaves), others = S.bodies.filter((b) => b.fixed || b.asleep).flatMap((b) => b.leaves), hits = [];
    for (const b of live) { b.v[1] -= GRAVITY * dt; b.age += dt; }
    const meet = (la, lb, p, n, deep) => {
      const a = la.body, b = lb && !lb.body.fixed && !lb.body.asleep ? lb.body : null, ra = sub(p, a.pos), rb = b && sub(p, b.pos), first = pushOf(a, b, ra, rb, n);
      const close = -(dot(n, a.v) + dot(first.an, a.w) - (b ? dot(n, b.v) + dot(first.bn, b.w) : 0)), side = unit(cross(n, abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
      first.goal = min(1.1, max(0, deep - 0.006) * 9) + (close > 0.9 ? close * 0.18 : 0); hits.push({ la, lb, close, first, one: pushOf(a, b, ra, rb, side), two: pushOf(a, b, ra, rb, cross(n, side)) });
    };
    for (const l of loose) {
      const c = (l.now = world(l.body, l.mid)), edge = c[2] + l.reach > DEEP - RIM, back = c[2] - l.reach < WALL, high = l.body.leaves.length > 3 ? 9 : RIM; if ((c[1] > l.reach && !edge && !back) || abs(c[0]) > LONG || c[2] > DEEP || c[1] < -0.25) continue;
      // Splinters fly over the rim. The elephant leans on it, however tall it is, because it is too good to lose.
      for (const tip of l.tips) { const p = world(l.body, tip); if (p[1] < 0) meet(l, null, p, [0, 1, 0], -p[1]); if (edge && p[1] < high && p[2] > DEEP - RIM) meet(l, null, p, [0, 0, -1], p[2] - DEEP + RIM); if (back && p[2] < WALL) meet(l, null, p, [0, 0, 1], WALL - p[2]); }
    }
    // Pieces touch each other as balls of their own volume.
    loose.forEach((l, i) => {
      const touch = (o) => {
        if (o.body === l.body) return; const q = (o.now ||= world(o.body, o.mid)), r = (l.round + o.round) * 0.92, s = far2(l.now, q); if (s > r * r || s < 1e-9) return;
        const deep = r - sqrt(s), n = unit(sub(l.now, q)); if (o.body.asleep && size(l.body.v) > 0.8) wake(o.body); meet(l, o, add(q, n, o.round * 0.92), n, deep * 0.35);
      };
      for (let k = i + 1; k < loose.length; k++) touch(loose[k]); for (const o of others) touch(o);
    });
    for (let round = 0; round < 6; round++) for (const { first, one, two } of hits) { push(first, 0, 1e9); const grip = first.j * 0.4; push(one, -grip, grip); push(two, -grip, grip); }
    for (const b of live) {
      for (let k = 0; k < 3; k++) { b.w[k] = clamp(b.w[k] * 0.997, -14, 14); b.pos[k] += b.v[k] * dt; }
      const [x, y, z, w] = b.q, [p, q, r] = b.w.map((v) => v * dt / 2), n = [x + p * w + q * z - r * y, y + q * w + r * x - p * z, z + r * w + p * y - q * x, w - p * x - q * y - r * z], len = sqrt(n[0] ** 2 + n[1] ** 2 + n[2] ** 2 + n[3] ** 2); b.q = n.map((v) => v / len);
      b.still = size(b.v) < 0.16 && size(b.w) < 0.5 ? b.still + dt : 0; if (b.still > 0.35 || (b.age > 9 && size(b.v) < 0.5)) { b.asleep = true; b.v = [0, 0, 0]; b.w = [0, 0, 0]; for (const l of b.leaves) l.now = null; }
    }
    // A hard knock breaks bonds again, as porcelain does.
    const broken = new Set();
    for (const { la, lb, close, first } of hits) for (const l of [la, lb]) {
      if (!l || close < 0.6 || first.j < 0.012 || l.body.fixed) continue; const knock = first.j;
      if (knock > 0.05) { dust(S, l.now || world(l.body, l.mid), min(14, 4 + knock * 40)); S.shake = min(1, S.shake + knock * 2); }
      if (l.body.leaves.length > 1) for (const [o, q] of l.bonds) if ((q.hp -= knock * 1.3) < 0) { free(l, o); broken.add(l.body); }
      if (S.cut && l.volume > 0.08 && knock > 0.12 && !l.queued && S.pieces < MOST) { l.queued = true; const all = []; S.jobs.push({ all, run: shatter(S, all, [l], l.mid, 0.5, 6), then: () => all.forEach((q) => adopt(S, q)) }); }
    }
    for (const b of broken) if (S.bodies.includes(b)) scatter(S, b);
  }
  // Groups of pieces that still hold together.
  function partsOf(leaves) { const left = new Set(leaves), parts = []; while (left.size) { const start = left.values().next().value, part = [start]; left.delete(start); for (let k = 0; k < part.length; k++) for (const o of part[k].bonds.keys()) if (left.delete(o)) part.push(o); parts.push(part); } return parts; }
  function scatter(S, b) { // a falling body that broke becomes several
    const parts = partsOf(b.leaves); if (parts.length < 2) return; S.bodies = S.bodies.filter((q) => q !== b);
    for (const part of parts) { const c = bodyOf(part); c.q = [...b.q]; c.pos = world(b, c.com); c.v = add(b.v, cross(b.w, sub(c.pos, b.pos))); c.w = [...b.w]; c.age = b.age; S.bodies.push(c); }
  }

  // ---------------------------------------------------------------- what still stands
  // The light that climbs from the feet: how many bonds each piece is away from the floor.
  function climb(S) {
    const top = standing(S); let ring = [], level = 0; if (!top) return 0; for (const l of top.leaves) { l.level = l.base.length ? 0 : 999; if (!l.level) ring.push(l); }
    while (ring.length) { const next = []; level++; for (const l of ring) for (const o of l.bonds.keys()) if (o.level > level) { o.level = level; next.push(o); } ring = next; } return level;
  }
  // The outline around some points on the floor, and whether the middle of the weight is over it.
  function balance(leaves) {
    let m = 0, c = [0, 0, 0]; for (const l of leaves) { m += l.volume; c = add(c, l.mid, l.volume); } c = c.map((v) => v / m);
    const pts = leaves.flatMap((l) => l.base).sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const half = (list) => { const h = []; for (const p of list) { while (h.length > 1 && turn(h.at(-2), h.at(-1), p) <= 1e-9) h.pop(); h.push(p); } h.pop(); return h; }, hull = [...half(pts), ...half([...pts].reverse())];
    return { at: c, hull, over: hull.length > 2 && hull.every((p, k) => turn(p, hull[(k + 1) % hull.length], [c[0], c[2]]) > 0) };
  }
  // The heart of it. Rule 0 asks nothing, rule 1 asks for a way to the floor, and rule 2 also asks where the weight is.
  const grounded = (part) => part.some((l) => l.base.length), total = (parts) => parts.reduce((n, p) => n + p.length, 0);
  function settle(S) {
    const top = standing(S); if (!top) return; const stay = [], fall = [];
    for (const part of partsOf(top.leaves)) (S.rule === 0 || (grounded(part) && (S.rule === 1 || balance(part).over)) ? stay : fall).push(part);
    letGo(S, top, stay, fall); S.lost = total(fall); S.why = S.rule === 2 && fall.some(grounded) ? 'weight' : 'floor';
    if (S.lost) { S.red = 1; for (const p of fall) for (const l of p) l.level = 999; }
  }
  function letGo(S, top, stay, fall) {
    for (const part of fall) { S.bodies.push(bodyOf(part)); if (part.length > 12) S.slow = 1; }
    if (fall.length) {
      for (const b of S.bodies) if (b.asleep) wake(b);
      top.leaves = stay.flat(); if (top.leaves.length) { weigh(top); top.pos = [...top.com]; } else S.bodies = S.bodies.filter((b) => b !== top);
    }
    S.hanging = total(stay.filter((p) => !grounded(p))); S.news = true;
  }
  function ask(S) {
    if (S.wave && !S.wave.done) settle(S); // the last question is still open
    S.hanging = S.lost = 0; for (const b of S.bodies) if (!b.fixed) for (const l of b.leaves) l.level = 500;
    const last = climb(S); if (S.rule === 0) { S.wave = null; settle(S); } else S.wave = { at: -1, t: 0, last, done: false };
  }

  // ---------------------------------------------------------------- the marble
  const REACH = 0.6, MOST = 130;
  const dust = (S, p, n) => { for (let k = 0; k < n; k++) S.dust.push({ p: [...p], v: [(Math.random() - 0.5) * 2.4, Math.random() * 2, (Math.random() - 0.5) * 2.4], t: 0, chip: k % 3 === 0, s: Math.random() }); if (S.dust.length > 420) S.dust.splice(0, S.dust.length - 420); };
  function* shatter(S, all, leaves, at, r, many) {
    for (const l of leaves) { const sites = l.dead ? [] : sitesAround(l, at, r, many, S.rnd); if (sites.length < 2) continue; const q = yield* cut(l, sites); all.push(q); for (const k of q.kids) yield* S.yard.write(k); }
  }
  const drop = (S) => { for (const { all } of S.jobs) for (const q of all) for (const k of q.kids) { k.dead = true; S.yard.hide(k); } S.jobs = []; };
  // Puts the new pieces in the place of the old one.
  function adopt(S, { leaf, sites, nodes, kids, joints, mine }) {
    if (leaf.dead || !leaf.body.leaves.includes(leaf) || !kids.length) return; const b = leaf.body; Object.assign(leaf.node, { sites, kids: nodes }); leaf.dead = true; S.yard.hide(leaf);
    for (const k of kids) { Object.assign(k, { body: b, level: leaf.level, fresh: true }); for (const [o, e] of touching(k, k.walls.filter((w) => !mine.has(w.to)))) { const old = leaf.bonds.get(o); if (old) bond(k, o, e, old.gold); } }
    for (const [a, o, e] of joints) bond(a, o, e); for (const o of leaf.bonds.keys()) { o.bonds.delete(leaf); o.fresh = true; } b.leaves = b.leaves.filter((l) => l !== leaf).concat(kids); S.pieces += kids.length - 1;
  }
  function strike(S, { leaf: aimed, at }) {
    const leaf = aimed.dead ? find(aimed.node, at) : aimed; if (!leaf || leaf.gone) return;
    const b = leaf.body, spot = world(b, at), heart = [...b.pos]; S.shots++; S.shake = min(1, S.shake + 0.35); dust(S, spot, 26); S.flash = { p: spot, t: 0 }; S.crack = [...at, 0];
    for (const l of b.leaves) {
      l.hit = l === leaf || (!l.base.length && far(l.mid, at) < REACH * 0.8);
      for (const [o, q] of l.bonds) if (l.id < o.id) { const d = far(q.at, at); if (d < REACH && (q.hp -= 5 * (1 - d / REACH) + 0.3) < 0) free(l, o); }
    }
    const near = b.leaves.filter((l) => l.hit); for (const l of near) if (l.volume < (l === leaf ? 0.16 : 0.03)) for (const o of l.bonds.keys()) free(l, o); // a small piece comes off whole
    if (b.fixed) { const parts = partsOf(b.leaves), out = parts.filter((p) => p.every((l) => l.hit)); letGo(S, b, parts.filter((p) => !out.includes(p)), out); ask(S); } else scatter(S, b);
    for (const l of near) { // away from the hit, and from under the elephant, as when a loaded leg bursts
      const c = l.body; if (c.fixed || c.leaves.length > 14 || c.blown === S.shots) continue; c.blown = S.shots; wake(c);
      const p = world(c, l.mid), out = unit(sub(p, spot)), side = unit([p[0] - heart[0], 0, p[2] - heart[2] + 0.2]), v = add(add([0, 0.6 + S.rnd() * 0.8, 0], out, 0.8), side, 1.6 + S.rnd() * 1.6);
      c.v = add(c.v, v); c.w = add(c.w, turnBy(c, cross(sub(add(p, out, -l.round), c.pos), v.map((k) => k * c.m))));
    }
    for (const q of S.bodies) if (q.asleep && far(q.pos, spot) < 1.1) wake(q);
  }

  // ---------------------------------------------------------------- the picture
  // The corners of all pieces are in one buffer, and the whole elephant is one draw call. What moves a piece is its column in
  // a small picture: where it is and how large, how it is turned, and how far it is from the floor.
  const ROOM = 340000, SLOTS = 256, PORCELAIN = 0, CLAY = 1, GOLD = 2, CRACK = 3;
  function yardOf(glaze) {
    const spot = new T.BufferAttribute(new Float32Array(ROOM * 3), 3), facing = new T.BufferAttribute(new Int8Array(ROOM * 4), 4, true), part = new T.BufferAttribute(new Uint8Array(ROOM * 4), 4), place = new T.DataTexture(new Float32Array(SLOTS * 12), SLOTS, 3, T.RGBAFormat, T.FloatType);
    const geometry = new T.BufferGeometry(), at = spot.array, up = facing.array, tag = part.array; geometry.setAttribute('position', spot); geometry.setAttribute('normal', facing); geometry.setAttribute('part', part);
    const head = 'uniform highp sampler2D uPlace; attribute vec4 part; vec3 turned(vec3 v) { vec4 q = texelFetch(uPlace, ivec2(int(part.x + 0.5), 1), 0); return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); } vec3 placed(vec3 v) { vec4 a = texelFetch(uPlace, ivec2(int(part.x + 0.5), 0), 0); return turned(v) * a.w + a.xyz; }';
    const material = glaze(head, { uPlace: { value: place } }), mesh = new T.Mesh(geometry, material); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
    mesh.customDepthMaterial = new T.ShaderMaterial({ uniforms: { uPlace: { value: place } }, vertexShader: `${head} void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(placed(position), 1.0); }`, fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }' });
    const yard = { mesh, material, place, used: 0, list: [], free: [], era: 0, owner: null };
    const corner = (i, x, y, z, a, b, c, kind, slot, shot, deep = 0) => { at[i * 3] = x; at[i * 3 + 1] = y; at[i * 3 + 2] = z; up[i * 4] = a * 127; up[i * 4 + 1] = b * 127; up[i * 4 + 2] = c * 127; tag[i * 4] = slot; tag[i * 4 + 1] = kind; tag[i * 4 + 2] = shot; tag[i * 4 + 3] = deep; };
    const sent = (from, n) => { if (!n) return; spot.addUpdateRange(from * 3, n * 3); facing.addUpdateRange(from * 4, n * 4); part.addUpdateRange(from * 4, n * 4); spot.needsUpdate = facing.needsUpdate = part.needsUpdate = true; };
    yard.has = (leaf) => leaf.era === yard.era; // another elephant may have used the buffer in between
    yard.clear = (owner) => { yard.owner = owner; yard.used = 0; yard.list = []; yard.free = Array.from({ length: SLOTS }, (_, k) => SLOTS - 1 - k); yard.era++; place.image.data.fill(0); };
    yard.hide = (leaf) => { if (yard.has(leaf)) place.image.data[leaf.slot * 4 + 3] = 0; };
    // Moves the pieces that are still there to the front of the buffer.
    yard.pack = () => {
      let to = 0; yard.list = yard.list.filter((l) => { if (l.dead) yard.free.push(l.slot); return !l.dead; });
      for (const l of yard.list) { if (l.from > to) { for (const [list, n] of [[at, 3], [up, 4], [tag, 4]]) list.copyWithin(to * n, l.from * n, (l.from + l.room) * n); l.seams += to - l.from; l.from = to; } to += l.room; }
      yard.used = to; sent(0, to);
    };
    // The painted skin, the cut faces, and room for the seams.
    yard.write = function* (leaf) {
      const need = (leaf.skin.length + leaf.walls.reduce((n, w) => n + w.tris.length, 0)) * 3 + leaf.rims.length * 12; if (!yard.free.length || yard.used + need > ROOM) yard.pack(); if (!yard.free.length || yard.used + need > ROOM) return;
      Object.assign(leaf, { slot: yard.free.pop(), from: yard.used, room: need, seams: yard.used + need - leaf.rims.length * 12, era: yard.era }); yard.used += need; yard.list.push(leaf); yard.hide(leaf); const { slot } = leaf; let i = 0, n = 0;
      for (let k = leaf.seams; k < yard.used; k++) corner(k, 0, 0, 0, 0, 1, 0, CRACK, slot, 0);
      for (const t of leaf.skin) { for (const p of t) corner(leaf.from + i++, p[0], p[1], p[2], p[3], p[4], p[5], PORCELAIN, slot, 0); if (++n % 2000 === 0) yield; }
      for (const w of leaf.walls) for (const t of w.tris) for (const p of t) corner(leaf.from + i++, p[0], p[1], p[2], w.n[0], w.n[1], w.n[2], CLAY, slot, 0, clamp(p[3] * -2550, 0, 255));
      leaf.fresh = true; sent(leaf.from, need);
    };
    // A seam is a low ridge: gold where it was mended, dark where a crack has not come apart, and nothing where the bond is gone.
    yard.stitch = (leaf, shot) => {
      let i = leaf.seams; leaf.fresh = false;
      for (const r of leaf.rims) {
        const { a, b } = r, o = find(r.to, a), q = o && leaf.bonds.get(o); if (!q) { for (let k = 0; k < 12; k++) corner(i++, 0, 0, 0, 0, 1, 0, CRACK, leaf.slot, 0); continue; }
        const wide = q.gold ? 0.017 : 0.0075, tall = q.gold ? 0.012 : 0.002, kind = q.gold ? GOLD : CRACK, born = (r.shot ??= shot), along = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
        const na = [a[3], a[4], a[5]], nb = [b[3], b[4], b[5]], ua = unit(cross(along, na)), ub = unit(cross(along, nb)), put = (p, n, u, side, top) => { const w = top ? 0 : side * wide, h = top ? tall : 0.0015, lean = top ? 0 : side * 0.6; corner(i++, p[0] + n[0] * h + u[0] * w, p[1] + n[1] * h + u[1] * w, p[2] + n[2] * h + u[2] * w, (n[0] + u[0] * lean) * 0.85, (n[1] + u[1] * lean) * 0.85, (n[2] + u[2] * lean) * 0.85, kind, leaf.slot, born); };
        put(a, na, ua, 1, false); put(b, nb, ub, 1, false); put(b, nb, ub, 1, true); put(a, na, ua, 1, false); put(b, nb, ub, 1, true); put(a, na, ua, 1, true);
        put(a, na, ua, -1, true); put(b, nb, ub, -1, true); put(b, nb, ub, -1, false); put(a, na, ua, -1, true); put(b, nb, ub, -1, false); put(a, na, ua, -1, false);
      }
      sent(leaf.seams, i - leaf.seams);
    };
    return yard;
  }

  const tone = T && Object.fromEntries(Object.entries({ white: '#fbf8f0', clay: '#e2714a', gold: '#ff9d10', crack: '#2a3042', wood: '#7a4a34', wall: '#7fbfae' }).map(([k, v]) => [k, light(v)]));
  const glsl = (c) => `vec3(${c.map((v) => v.toFixed(4)).join(', ')})`, INK = 'vec3(0.018, 0.085, 0.42)';
  // A window behind the visitor, in the glaze of everything that is porcelain.
  const WINDOW = `{ vec3 n = normalize(vNormal), v = normalize(vViewPosition), r = reflect(-v, n); vec2 q = (r.xy / max(r.z, 0.05) - vec2(-0.62, 0.80)) / vec2(0.36, 0.44); float pane = smoothstep(1.0, 0.9, abs(q.x)) * smoothstep(1.0, 0.92, abs(q.y)) * smoothstep(0.05, 0.11, abs(q.x)) * smoothstep(0.05, 0.10, abs(q.y)) * step(0.05, r.z);
      totalEmissiveRadiance += vec3(1.0, 0.96, 0.88) * pane * (0.05 + 0.95 * pow(1.0 - max(dot(n, v), 0.0), 5.0)) * 6.0; }`;
  // The sun that falls through it, on the wall and the plates.
  const SUN = `{ vec2 w = vec2(vSpot.x - 0.35, vSpot.y - 2.35 + (vSpot.x - 0.35) * 0.3) / vec2(2.15, 1.35); float pane = smoothstep(1.03, 0.97, abs(w.x)) * smoothstep(1.04, 0.95, abs(w.y)) * smoothstep(0.018, 0.045, abs(abs(w.x) - 0.345)) * smoothstep(0.03, 0.07, abs(w.y)); diffuseColor.rgb *= mix(vec3(0.70, 0.76, 0.84), vec3(1.2, 1.12, 0.96), pane); }`;
  // The painting on the elephant, as a function of the place on the unbroken statue, so that it breaks with the pieces.
  const PAINT = `if (vPart.x > 2.5 && abs(vPart.y - uShot) < 0.5 && distance(vOwn, uCrack.xyz) > uCrack.w) discard;
    if (vPart.x < 0.5) { vec3 p = vOwn; float side = abs(p.z), px = 0.0008 + 0.45 * (fwidth(p.x) + fwidth(p.y) + fwidth(p.z) * 0.5), ink = 0.0;
      #define LINE(d, w) (1.0 - smoothstep((w) - px, (w) + px, abs(d)))
      #define FILL(d) (1.0 - smoothstep(-px, px, (d)))
      if (p.y < 0.66 && p.x < 1.1) { vec2 leg = vec2(p.x > 0.0 ? p.x - 0.575 : p.x + 0.675, side - 0.385); float a = atan(leg.y, leg.x); ink = max(ink, LINE(p.y - 0.30, 0.026)); ink = max(ink, LINE(p.y - 0.37, 0.007)); ink = max(ink, FILL(abs(p.y - 0.45 - 0.05 * abs(sin(a * 4.0))) - 0.012)); ink = max(ink, FILL(length(vec2(sin(a * 4.0) * 0.06, p.y - 0.555)) - 0.017)); ink = max(ink, FILL(length(vec2((fract(a * 1.6) - 0.5) * 0.16, (p.y - 0.03) * 0.75)) - 0.058) * step(-0.8, leg.x * 8.0)); }
      if (side > 0.2 && p.x < 0.45 && p.y > 0.6) { vec2 q = p.xy;
        for (int k = 0; k < 3; k++) { vec2 c = k == 0 ? vec2(-0.55, 1.13) : k == 1 ? vec2(0.02, 0.98) : vec2(-0.86, 1.52); float s = k == 0 ? 0.19 : k == 1 ? 0.13 : 0.10; vec2 v = q - c; float a = atan(v.y, v.x), r = length(v) / s, petal = 0.78 + 0.22 * abs(cos(a * 3.0)), inner = 0.5 + 0.14 * abs(cos(a * 3.0 + 1.57)); ink = max(ink, FILL((r - petal) * s) * (0.42 + 0.58 * smoothstep(0.35, 1.0, r / petal))); ink = max(ink, LINE((r - petal) * s, 0.009)); ink = mix(ink, 1.0, LINE((r - inner) * s, 0.008)); ink = mix(ink, 0.0, FILL((r - 0.24) * s)); ink = max(ink, FILL((r - 0.13) * s)); }
        float vine = q.y - 0.86 - 0.08 * sin(q.x * 7.0); ink = max(ink, LINE(vine, 0.010) * step(q.x, 0.4)); for (int k = 0; k < 7; k++) { float x = -0.85 + float(k) * 0.2; vec2 v = q - vec2(x, 0.86 + 0.08 * sin(x * 7.0) + (mod(float(k), 2.0) - 0.5) * 0.11); v = mat2(0.8, 0.6, -0.6, 0.8) * v; ink = max(ink, FILL((length(v * vec2(1.0, 2.3)) - 0.062) * 0.6) * 0.8); } }
      float cloth = max(abs(p.x + 0.16) - 0.56, 1.52 + 0.05 * abs(sin(p.x * 11.0)) - p.y); if (p.x < 0.42 && p.y > 1.4) { ink = mix(ink, 1.0, FILL(cloth)); ink = mix(ink, 0.0, LINE(cloth + 0.055, 0.012)); vec2 g = vec2(p.x + 0.16, p.y > 2.0 ? p.z : p.y - 1.62) * 7.0, f = fract(g + 0.5) - 0.5; if (cloth < -0.09 && p.y < 2.03) ink = mix(ink, 0.0, FILL((length(f) - 0.2) / 7.0)); if (p.y > 2.03) { float a = atan(p.z, p.x + 0.16); ink = p.y > 2.28 ? FILL(abs(length(p.xz + vec2(0.16, 0.0)) - 0.33) - 0.05) : FILL((abs(fract(a * 2.546) - 0.5) - 0.28) * 0.2); } }
      vec2 e = (p.xy - vec2(0.78, 1.62)); if (side > 0.46 && p.x > 0.25 && p.x < 1.25) { float r = length(e * vec2(1.0, 0.84)); ink = max(ink, LINE(r - 0.32, 0.018)); ink = max(ink, LINE(r - 0.27, 0.006)); float a = atan(e.y, e.x); ink = max(ink, FILL((r - 0.16 - 0.05 * abs(sin(a * 4.0)))) * 0.75); ink = mix(ink, 0.0, FILL(r - 0.07)); }
      if (p.x > 1.62) { float k = p.x < 2.05 ? p.x * 9.0 : p.y * 9.0; ink = max(ink, FILL((abs(fract(k) - 0.5) - 0.16) / 9.0)); }
      if (p.x > 1.15 && p.x < 1.5 && side > 0.15) { vec2 v = p.xy - vec2(1.31, 1.86); ink = max(ink, FILL(length(v * vec2(1.0, 0.8)) - 0.056)); ink = mix(ink, 0.0, FILL(length(v - vec2(0.018, 0.028)) - 0.017)); ink = max(ink, LINE(length(v + vec2(0.0, 0.05)) - 0.145, 0.009) * step(0.06, v.y)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.36, 0.34), 0.55 * smoothstep(0.1, 0.03, length(p.xy - vec2(1.24, 1.66)))); }
      float h = length(p - vec3(1.05, 2.2, 0.0)); ink = max(ink, FILL(abs(h - 0.17) - 0.012)); ink = max(ink, FILL(h - 0.09)); if (p.y < 1.25 && p.x < -1.12) ink = 1.0;
      diffuseColor.rgb = mix(diffuseColor.rgb, ${INK}, ink * 0.94); ${WINDOW} }
    else if (vPart.x < 1.5) { float deep = vPart.z / 2550.0, w = fwidth(deep); diffuseColor.rgb *= 0.86 + 0.28 * noise2(vOwn.xy * 38.0 + vOwn.z * 31.0); diffuseColor.rgb = mix(${glsl(tone.white)}, diffuseColor.rgb, smoothstep(0.013 - w, 0.013 + w, deep)); } // the glaze is a thin layer
    float lum = dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.44, 0.03) * (0.15 + 0.85 * lum), vLit * 0.85); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.16, 0.3) * (0.2 + 0.8 * lum), vLost * 0.7);`;
  const EYE = [0.9, 2.5, 9.3], AIM = [0.12, 1.64, 0];
  const build = Demo.art.inParts(function* () {
    const view = Glow.view({ shadows: true, grade: 'vec3 grade(vec3 c, vec2 at) { vec2 q = at - 0.5; float g = dot(c, vec3(0.3, 0.55, 0.15)); c = mix(vec3(g), c, 1.12); return max(c, 0.0) * (1.0 - dot(q, q) * 0.8); }' }); if (!view) return null;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(29, W / VIEW, 0.5, 40); camera.position.set(...EYE); camera.lookAt(...AIM); camera.updateMatrixWorld();
    scene.add(new T.HemisphereLight(0xe8fff6, 0xb8826a, 1.35)); const sun = new T.DirectionalLight(0xfff0d6, 2.9); sun.position.set(-3.6, 6.5, 5.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 4.5, bottom: -3, near: 1, far: 18 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.018; sun.shadow.radius = 5; scene.add(sun);
    const lamp = new T.DirectionalLight(0xffd0a0, 0.7); lamp.position.set(5, 2.5, 3); scene.add(lamp);
    const put = (g, m, cast = true) => { const q = new T.Mesh(g.build ? g.build() : g, m); q.castShadow = cast; q.receiveShadow = true; scene.add(q); return q; };
    const clay = Glow.clay({ grain: 0.08, scale: 14, rough: 0.6, rim: [0.1, 0.09, 0.06] });
    const room = new Glow.Solid(); room.box(0, -0.16, (DEEP + WALL) / 2, LONG * 2, 0.32, DEEP - WALL, tone.wood, { bevel: 0.05 }); room.box(0, -0.08, DEEP - 0.05, LONG * 2, 0.42, 0.14, tone.wood, { bevel: 0.05 });
    put(room, Glow.clay({ grain: 0.05, scale: 9, rough: 0.34, rim: [0.1, 0.07, 0.04], color: 'float plank = fract(vSpot.z * 1.1 + 0.3); diffuseColor.rgb *= 0.72 + 0.4 * noise2(vec2(vSpot.x * 0.9, vSpot.z * 16.0)) + 0.16 * noise2(vec2(vSpot.x * 3.0, vSpot.z * 60.0)); diffuseColor.rgb *= smoothstep(0.0, 0.02, plank) * 0.4 + 0.6;' }), false);
    const paper = new Glow.Solid(); paper.box(0, 2, WALL - 0.05, 20, 12, 0.1, tone.wall, { bevel: 0 });
    put(paper, Glow.clay({ grain: 0.03, scale: 5, rough: 1, rim: [0, 0, 0], color: 'vec2 q = vSpot.xy * vec2(1.7, 1.15); float row = floor(q.y); q.x += mod(row, 2.0) * 0.5; q = fract(q) - 0.5; float a = atan(q.y, q.x), leaf = smoothstep(0.012, -0.012, length(q) - 0.17 * abs(cos(a * 2.0)) - 0.02); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.84, leaf);' + SUN }), false);
    yield; // three plates on the wall and a vase, painted like the elephant
    const dish = Glow.clay({ grain: 0.02, rough: 0.25, rim: [0.12, 0.14, 0.16], color: `float r = length(vOwn.xz), a = atan(vOwn.z, vOwn.x), w = fwidth(r) + 0.004, ink = smoothstep(w, 0.0, abs(r - 0.56) - 0.03); ink = max(ink, smoothstep(w, 0.0, abs(r - 0.36) - 0.008)); ink = max(ink, smoothstep(w, 0.0, abs(r - 0.455 - 0.03 * sin(a * 12.0)) - 0.012)); float f = r / (0.2 + 0.07 * abs(cos(a * 4.0))); ink = max(ink, smoothstep(1.05, 0.98, f) * (0.35 + 0.65 * smoothstep(0.4, 1.0, f))); ink *= smoothstep(0.03, 0.05, r); if (vOwn.y > 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, ${INK}, ink * 0.9); ${SUN} ${WINDOW}` });
    const plate = new Glow.Solid().turned([[0, -0.03], [0.36, -0.03], [0.62, 0.07], [0.62, 0.1], [0.42, 0.06], [0.36, 0.02], [0, 0.02]], 48, tone.white).build();
    for (const [x, y, s] of [[-2.75, 2.6, 1.05], [2.95, 2.75, 0.95], [2.05, 3.5, 0.62]]) { const m = put(plate, dish); m.position.set(x, y, WALL + 0.1); m.rotation.x = Math.PI / 2; m.scale.setScalar(s); }
    const vase = new Glow.Solid().move(-2.75, 0, -0.85).turned([[0.2, 0], [0.24, 0.05], [0.2, 0.1], [0.36, 0.42], [0.38, 0.62], [0.26, 0.86], [0.13, 1.0], [0.13, 1.14], [0.2, 1.22], [0.17, 1.22], [0.1, 1.1]], 40, tone.white).move();
    put(vase, Glow.clay({ grain: 0.02, rough: 0.2, rim: [0.18, 0.22, 0.26], color: `float y = vOwn.y, a = atan(vOwn.z + 0.85, vOwn.x + 2.75), w = fwidth(y) + 0.004, ink = smoothstep(w, 0.0, abs(y - 0.13) - 0.02); ink = max(ink, smoothstep(w, 0.0, abs(y - 0.9) - 0.02)); ink = max(ink, smoothstep(w, 0.0, abs(y - 0.79 - 0.03 * sin(a * 8.0)) - 0.01)); vec2 g = vec2((fract(a * 0.796) - 0.5) * 0.46, y - 0.46); float t = atan(g.y, g.x), f = length(g) / (0.13 + 0.05 * abs(cos(t * 3.0))); ink = max(ink, smoothstep(1.05, 0.95, f) * (0.35 + 0.65 * smoothstep(0.4, 1.0, f)) * smoothstep(0.2, 0.3, f)); diffuseColor.rgb = mix(diffuseColor.rgb, ${INK}, ink * 0.92); ${WINDOW}` }));
    const twig = new Glow.Solid(), green = light('#3f7a55'), pink = light('#ff8fa0'), rnd = U.rng(5);
    for (const [dx, dz, tall] of [[-0.35, 0.1, 1.0], [0.05, -0.1, 1.3], [0.42, 0.1, 0.9]]) {
      let p = [-2.75, 1.15, -0.85];
      for (let k = 0; k < 8; k++) {
        const q = [-2.75 + dx * ((k + 1) / 8) ** 1.4 + (rnd() - 0.5) * 0.05, 1.15 + tall * (k + 1) / 8, -0.85 + dz * (k + 1) / 8]; twig.box((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, 0.03, tall / 8 + 0.02, 0.03, green, { bevel: 0.005 }); p = q; if (k < 3) continue;
        for (let i = 0; i < 2; i++) { const a = rnd() * TAU, c = [p[0] + Math.cos(a) * 0.09, p[1] + (rnd() - 0.5) * 0.08, p[2] + Math.sin(a) * 0.09]; for (let j = 0; j < 5; j++) { const b = j / 5 * TAU; Knead.orb(twig, c[0] + Math.cos(b) * 0.042, c[1] + Math.sin(b) * 0.042, c[2] + 0.02, 0.034, pink, 0.05, 6); } Knead.orb(twig, c[0], c[1], c[2] + 0.045, 0.022, tone.gold, 0.2, 6); }
      }
    }
    put(twig, clay);
    // The skin, in slices, so that the page can answer in between. Each slice begins where the last one ended. The normals
    // come from the shape itself, so that a cut skin is as smooth as a whole one.
    const tris = [], FINE = 0.05;
    for (let i = 0; i < 80; i += 16) {
      yield; const g = skin(shape, [-1.42 + i * FINE, -0.12, -0.86], [-1.42 + (i + 16.9) * FINE, 2.5, 0.86], FINE, () => tone.white), p = g.attributes.position.array, n = g.attributes.normal.array, ix = g.index?.array ?? [];
      const corners = Array.from({ length: p.length / 3 }, (_, k) => { const c = [p[k * 3], max(0, p[k * 3 + 1]), p[k * 3 + 2], n[k * 3], n[k * 3 + 1], n[k * 3 + 2], 0, 0]; for (let i = 0; c[1] > 0.01 && i < 3; i++) { const d = shape(c); for (let j = 0; j < 3; j++) c[j] -= c[j + 3] * d; } return c; });
      for (let k = 0; k < ix.length; k += 3) { const t = [corners[ix[k]], corners[ix[k + 1]], corners[ix[k + 2]]]; if (size(cross(sub(t[1], t[0]), sub(t[2], t[0]))) > 1e-9) tris.push(t); }
    }
    const early = {}, whole = pieceOf(early, []); whole.skin = tris; measure(whole); const q = yield* cut(whole, planned()); early.kids = q.nodes;
    const pairs = []; yield* jointsOf(q.kids, pairs); const joints = pairs.map(([a, b, e]) => [q.kids.indexOf(a), q.kids.indexOf(b), e]); yield; const hero = Knead.robot(); hero.root.scale.setScalar(0.92); scene.add(hero.root); yield;
    const uniforms = { uWave: { value: -9 }, uHold: { value: 0 }, uLost: { value: 0 }, uShot: { value: 0 }, uCrack: { value: [0, 0, 0, 9] } };
    const yard = yardOf((head, more) => {
      const m = Glow.clay({ grain: 0.02, scale: 9, rough: 0.2, rim: [0.2, 0.26, 0.3], color: PAINT, uniforms, vertex: 'transformed = placed(position); vPart = part.yzw; vColor.rgb = part.y < 0.5 ? ' + glsl(tone.white) + ' : part.y < 1.5 ? ' + glsl(tone.clay) + ' : part.y < 2.5 ? ' + glsl(tone.gold) + ' : ' + glsl(tone.crack) + '; vGlow = part.y > 1.5 && part.y < 2.5 ? 0.2 : 0.0; float level = texelFetch(uPlace, ivec2(int(part.x + 0.5), 2), 0).x, after = uWave - level; vLit = min(1.0, smoothstep(-0.6, 0.4, after) * (uHold + exp(-0.5 * max(after, 0.0)))); vLost = step(900.0, level) * uLost;' }), before = m.onBeforeCompile;
      m.onBeforeCompile = (shader) => {
        before(shader); Object.assign(shader.uniforms, more); shader.vertexShader = shader.vertexShader.replace('void main() {', `${head} varying vec3 vPart; varying float vLit, vLost;\nvoid main() {`).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = turned(objectNormal);');
        shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'varying vec3 vPart; varying float vLit, vLost;\nvoid main() {').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vPart.x < 0.5 ? 0.2 : vPart.x < 1.5 ? 0.85 : 0.28;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif (vPart.x > 1.5 && vPart.x < 2.5) metalnessFactor = 0.25;')
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.36, 0.02) * vLit * (vPart.x > 1.5 ? 1.6 : 0.34) + vec3(1.0, 0.05, 0.16) * vLost * 0.4;');
      };
      return m;
    });
    scene.add(yard.mesh);
    // the plumb line of the third rule, and the ground the feet cover
    const bob = new Glow.Solid(); bob.turned([[0, 0], [0.012, 0.012], [0.06, 0.12], [0.066, 0.16], [0.05, 0.19], [0.022, 0.2], [0.022, 0.23], [0, 0.23]], 20, tone.gold, { glow: 0.12 }); const plumb = put(bob, clay); plumb.scale.setScalar(1.5); const cord = new Glow.Solid(); cord.turned([[0.009, 0], [0.009, 1]], 8, light('#26345c')); const line = put(cord, clay);
    const area = new T.Mesh(new T.BufferGeometry(), new T.ShaderMaterial({ vertexShader: 'attribute float edge; varying float vEdge; void main() { vEdge = edge; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform vec3 uTint; varying float vEdge; void main() { float w = fwidth(vEdge), a = 0.34 + 0.6 * smoothstep(0.955 - w, 0.955 + w, vEdge); gl_FragColor = vec4(uTint * a, a); }', uniforms: { uTint: { value: new T.Vector3() } }, transparent: true, premultipliedAlpha: true, depthWrite: false }));
    area.geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(48 * 9), 3)); area.geometry.setAttribute('edge', new T.BufferAttribute(new Float32Array(48 * 3), 1)); area.frustumCulled = false; scene.add(area);
    const marble = new T.Mesh(new T.SphereGeometry(0.1, 24, 16), new T.MeshStandardMaterial({ color: 0xff4a3e, roughness: 0.15, emissive: 0x4a0c08 })); marble.castShadow = true; scene.add(marble); const dots = Glow.sprites(700); scene.add(dots);
    return { view, scene, camera, yard, uniforms, hero, tris, early, joints, marble, dots, plumb, line, area };
  });

  // ---------------------------------------------------------------- what happens
  const home = () => ({ p: [-0.16, TOP, 0], v: [0, 0, 0], turn: 0, air: 0, down: 0, run: 0, step: 0, face: 0.25, up: [0, 1, 0] });
  function fresh(S, s) {
    let leaves; if (S.cut) { const one = pieceOf({}, []); one.skin = s.tris; measure(one); leaves = [one]; } else { leaves = copyOf(s.early); for (const [a, b, e] of s.joints) bond(leaves[a], leaves[b], e, true); }
    if (S.jobs) drop(S); s.yard.clear(null);
    Object.assign(S, { yard: s.yard, bodies: [bodyOf(leaves, true)], pieces: leaves.length, jobs: [], dust: [], ball: null, next: null, wave: null, flash: null, swing: null, robot: home(), shots: 0, mend: 0, hanging: 0, lost: 0, red: 0, slow: 0, glint: 0, late: 0, news: true }); climb(S);
  }
  function mend(S) {
    if (S.mend || (S.shots === 0 && S.bodies.length === 1)) return;
    S.mend = 0.001; S.ball = S.next = S.wave = null; drop(S); S.robot.from = [...S.robot.p]; S.robot.lean = S.robot.turn; const main = S.bodies.reduce((a, b) => (b.m > a.m ? b : a));
    for (const b of S.bodies) b.from = { p: b.fade ? [b.com[0], -0.5, b.com[2]] : [...b.pos], q: [...b.q], k: 1 - b.fade, wait: b === main ? 0 : 0.18 + S.rnd() * 0.36, moved: b.fade || far(b.pos, b.com) > 0.01 ? 1 : 0, turn: S.rnd() * TAU };
    S.joints = []; S.jobs = [{ all: [], run: jointsOf(S.bodies.flatMap((b) => b.leaves), S.joints), then() {} }];
  }
  function mended(S) {
    while (S.jobs.length) work(S, 50);
    const all = S.bodies.flatMap((b) => b.leaves); for (const l of all) { l.gone = l.hit = l.queued = false; l.bonds.clear(); l.fresh = true; l.now = null; } for (const [a, b, e] of S.joints) bond(a, b, e, true);
    Object.assign(S, { bodies: [bodyOf(all, true)], robot: home(), mend: 0, hanging: 0, lost: 0, shots: 0, glint: 1, news: true }); climb(S);
  }
  // The first piece a ray meets. A piece is the room between its planes, filled by the elephant.
  function aimAt(S, from, way) {
    let best = null, low = 1e9;
    for (const b of S.bodies) {
      if (b.fade) continue; const o = rest(b, from), d = back(b.q, way);
      for (const l of b.leaves) {
        const to = sub(l.mid, o), along = dot(to, d); if (dot(to, to) - along * along > l.reach ** 2) continue; let near = max(0, along - l.reach), end = min(low, along + l.reach);
        for (const h of l.planes) { const v = past(h, o), go = dot(h, d); if (abs(go) < 1e-9) { if (v > 0) near = 1e9; } else if (go < 0) near = max(near, -v / go); else end = min(end, -v / go); if (near > end) break; }
        for (let t = near, k = 0; t < end && k < 80; k++) { const p = add(o, d, t), g = shape(p); if (g < 0.003) { low = t; best = { leaf: l, at: p }; break; } t += max(0.006, g * 0.9); }
      }
    }
    return best && { ...best, end: add(from, way, low) };
  }
  const rayAt = (s, x, y) => unit(new T.Vector3(x / W * 2 - 1, 1 - y / VIEW * 2, 0.5).unproject(s.camera).sub(s.camera.position).toArray());
  function shoot(S, s, x, y) {
    if (S.mend) return; if (S.ball) { S.next = [x, y]; return; }
    const eye = s.camera.position.toArray(), way = rayAt(s, x, y), hit = aimAt(S, eye, way), ball = (S.ball = { from: add(EYE, [0.9, -1.4, -2.2]), end: hit ? hit.end : add(eye, way, 10.2), t: 0, leaf: hit?.leaf, at: hit?.at });
    if (!hit || !S.cut || S.pieces >= MOST) return;
    // The cut starts now, because the marble is still on its way.
    const near = hit.leaf.body.leaves.filter((l) => l.volume > 0.004 && (l === hit.leaf || (l.volume > 0.03 && far(l.mid, hit.at) < 0.4 + l.reach * 0.35))), all = (ball.cuts = []);
    S.jobs.unshift({ all, run: shatter(S, all, near, hit.at, 0.4, 11), then() {}, ball });
  }
  function work(S, most) { const start = performance.now(); while (S.jobs.length && performance.now() - start < most) { const job = S.jobs[0]; if (job.run.next().done) { S.jobs.shift(); job.then(); } } }
  function roll(S, s, dt) {
    const ball = S.ball; ball.t += dt / 0.22; if (S.jobs.some((j) => j.ball === ball)) ball.t = min(ball.t, 0.94); // a slow computer needs longer for the cut
    if (ball.leaf && !ball.leaf.dead) ball.end = world(ball.leaf.body, ball.at); if (ball.t < 1) return;
    S.ball = null; ball.cuts?.forEach((q) => adopt(S, q)); if (ball.leaf) strike(S, ball); else dust(S, ball.end, 6); if (S.next) { shoot(S, s, ...S.next); S.next = null; }
  }
  function float(S, dt) {
    for (const d of S.dust) {
      d.t += dt; d.p = add(d.p, d.v, dt); d.p[2] = max(d.p[2], WALL + 0.4); d.v[1] -= (d.chip ? 7 : 0.4) * dt; if (!d.chip) d.v = d.v.map((v) => v * (1 - 2.5 * dt));
      if (d.chip && d.p[1] < 0.02 && abs(d.p[0]) < LONG && d.p[2] < DEEP) { d.p[1] = 0.02; d.v = [d.v[0] * 0.4, abs(d.v[1]) * 0.3, d.v[2] * 0.4]; }
    }
    S.dust = S.dust.filter((d) => d.t < (d.chip ? 1.6 : 0.8));
  }
  function advance(S, s, dt) {
    S.shake = toward(S.shake, 0, 6, dt); S.glint = max(0, S.glint - dt * 0.7); S.slow = max(0, S.slow - dt * 1.5); S.red = max(0, S.red - dt * 1.3);
    if (S.flash && (S.flash.t += dt) > 0.4) S.flash = null; if (S.crack) S.crack[3] += dt * 14; float(S, dt);
    if (S.mend) { work(S, 3); S.mend += dt / 1.9; if (S.mend >= 1) mended(S); return; }
    work(S, 5); if (S.ball) roll(S, s, dt); const w = S.wave;
    if (w) { w.at += dt * (w.last + 1) / 0.5; w.t += dt; if (!w.done && w.t > (S.rule === 2 ? 0.95 : 0.5)) { w.done = true; settle(S); } if (w.at > w.last + 12) S.wave = null; }
    const slowed = dt * (1 - 0.62 * min(1, S.slow * 1.6)), pace = S.cost > 3 ? 2 : 1, start = performance.now(); let n = 0; S.late = min(4 * STEP, S.late + slowed); // a slow computer takes larger steps
    while (S.late >= STEP * pace - 1e-6) { S.late -= STEP * pace; simulate(S, STEP * pace); n++; } if (n) { S.cost = lerp(S.cost, (performance.now() - start) / n, 0.06); S.shown = S.cost * 2 / pace; }
    // The debris budget: the oldest small pieces go first.
    const loose = S.bodies.filter((b) => !b.fixed && !b.fade).sort((a, b) => b.age * (b.leaves.length < 4) - a.age * (a.leaves.length < 4)); for (let k = 0; k < loose.length - (S.keep ? 12 : 200); k++) if (loose[k].age > 0.5) loose[k].fade = 0.01;
    for (const b of S.bodies) {
      if (b.asleep) b.age += dt; if (b.pos[1] < -4 && !b.fade) b.fade = 1; if (b.fade) b.fade = min(1, b.fade + dt * 2.2);
      if (b.fade >= 1) { b.asleep = true; for (const l of b.leaves) { l.gone = true; l.now = [0, -9, 0]; } }
    }
    robot(S, slowed);
  }
  // The visitor on top. He stands while the piece under him does, slides where it is steep, and walks out of the heap. What is
  // under him is looked for again only when something moved.
  const facing = (p) => unit([0, 1, 2].map((k) => { const a = [...p], b = [...p]; a[k] += 0.02; b[k] -= 0.02; return shape(a) - shape(b); }));
  function robot(S, dt) {
    const r = S.robot; let floor = 0, ride = null, slope = null;
    if (S.news || r.air > 0 || S.bodies.some((b) => !b.fixed && !b.asleep)) { S.news = false; S.under = aimAt(S, add(r.p, [0, 0.3, 0]), [0, -1, 0]); } const under = S.under;
    if (under && !under.leaf.gone && !under.leaf.dead && under.end[1] > 0) { floor = under.end[1]; ride = under.leaf.body; slope = spin(ride.q, facing(under.at)); }
    for (let k = 0; k < 3; k++) r.up[k] = toward(r.up[k], slope ? slope[k] : k === 1 ? 1 : 0, 12, dt);
    r.v[1] -= GRAVITY * dt; r.p = add(r.p, r.v, dt); r.p[0] = clamp(r.p[0], -3.2, 3.2); r.p[2] = clamp(r.p[2], -1.4, DEEP - RIM - 0.18); const on = r.p[1] <= floor + 0.002, low = r.p[1] < 0.05 && on; let walk = 0;
    if (on) {
      const carried = ride && !ride.fixed && !ride.asleep ? add(ride.v, cross(ride.w, sub(r.p, ride.pos))) : [0, 0, 0], slide = slope && slope[1] < 0.93 ? GRAVITY * slope[1] * 0.8 * dt : 0;
      if (r.v[1] - carried[1] < -1.6) { r.down = 1.5; dust(S, [r.p[0], floor, r.p[2]], 8); } r.p[1] = toward(r.p[1], floor, 30, dt); walk = low && r.down <= 0 && r.p[2] < 1.2 ? 0.9 : 0;
      r.v = [toward(r.v[0], carried[0], 8, dt) + (slope ? slope[0] * slide : 0), clamp(carried[1], -4, 1), toward(r.v[2], carried[2] + walk, 8, dt) + (slope ? slope[2] * slide : 0)];
    }
    if (r.p[1] < 1.5) for (const b of S.bodies) if (!b.fade) for (const l of b.leaves) { // out of the way of every piece at the height of his body
      const c = l.now || world(b, l.mid), x = r.p[0] - c[0], z = r.p[2] - c[2], d = sqrt(x * x + z * z) || 1, gap = l.round + 0.17 - d, h = c[1] - r.p[1]; if (gap < 0 || h < 0.1 || h > 0.7 + l.round) continue;
      r.v[0] += (x / d) * gap * 40 * dt; r.v[2] += (z / d * 0.6 + 0.6) * gap * 40 * dt;
    }
    r.air = on ? 0 : r.air + dt; r.down = max(0, r.down - dt); r.turn = toward(r.turn, r.down > 0.4 ? 1 : r.air > 0.14 ? 0.35 : 0, r.down > 0.4 ? 14 : 6, dt); r.run = toward(r.run, walk ? 1 : 0, 9, dt); r.step += dt * 11 * r.run;
  }

  // ---------------------------------------------------------------- the panel
  const row = (y, h, list) => { const w = (W - 16 - (list.length - 1) * 8) / list.length; return list.map((key, k) => ({ key, x: 8 + k * (w + 8), y, w, h })); };
  const RULES = row(VIEW + 8, 52, [0, 1, 2]), HOW = row(VIEW + 68, 44, ['before', 'hit', 'keep']), MEND = { x: 220, y: VIEW + 120, w: 412, h: 44 };
  function press(S, s, x, y) {
    const m = { x, y }, a = RULES.find((b) => inside(m, b)), b = HOW.find((q) => inside(m, q));
    if (a) { S.rule = a.key; if (!S.mend) ask(S); } else if (b?.key === 'keep') S.keep = !S.keep; else if (b) { S.cut = b.key === 'hit'; fresh(S, s); } else if (inside(m, MEND)) mend(S); else if (y < VIEW) shoot(S, s, x, y);
  }
  // The part that carries the most, and where its weight is.
  function weight(S) { const top = S.rule === 2 && !S.mend && standing(S); if (!top) return null; const part = partsOf(top.leaves).reduce((a, b) => (b.length > a.length ? b : a)); return part.length > 6 && part.some((l) => l.base.length) ? balance(part) : null; }
  const Q = T && new T.Quaternion(), UP = T && new T.Quaternion();
  function render(ctx, S, s, dt) {
    const { yard, dots, hero, uniforms: u } = s, data = yard.place.image.data; if (yard.owner !== S) yard.clear(S);
    for (const b of S.bodies) for (const l of b.leaves) { if (!yard.has(l)) for (const _ of yard.write(l)); if (l.fresh && yard.has(l)) yard.stitch(l, S.shots); }
    const place = (l, [x, y, z], k, q) => { const i = l.slot * 4, j = i + SLOTS * 4; data[i] = x; data[i + 1] = y; data[i + 2] = z; data[i + 3] = k; data[j] = q[0]; data[j + 1] = q[1]; data[j + 2] = q[2]; data[j + 3] = q[3]; data[j + SLOTS * 4] = l.level; };
    for (const b of S.bodies) {
      let p = b.pos, q = b.q, k = 1 - b.fade; if (S.mend) {
        const f = b.from, t = ease(clamp((S.mend - f.wait) / 0.44, 0, 1)), a = Math.sin(t * Math.PI) * f.moved; k = lerp(f.k, 1, clamp(t * 4, 0, 1)); q = Q.set(...f.q).slerp(UP, t).toArray();
        p = [lerp(f.p[0], b.com[0], t) + Math.sin(t * 4 + f.turn) * a * 0.3, max(0.05, lerp(f.p[1], b.com[1], t)) + a * 0.35, lerp(f.p[2], b.com[2], t) + a * 0.5];
      }
      if (S.mend || !b.fade) { const o = sub(p, spin(q, b.com).map((v) => v * k)); for (const l of b.leaves) place(l, o, k, q); } else for (const l of b.leaves) place(l, sub(world(b, l.mid), spin(q, l.mid).map((v) => v * k)), k, q);
    }
    yard.place.needsUpdate = true; yard.mesh.geometry.setDrawRange(0, yard.used); u.uWave.value = S.wave ? S.wave.at : -9; u.uHold.value = S.wave ? 0.5 * clamp(1 - (S.wave.at - S.wave.last) / 10, 0, 1) : 0; u.uLost.value = S.red; u.uShot.value = S.shots; u.uCrack.value = S.crack || [0, 0, 0, 9]; yard.material.uniforms.uShine.value = 1 + 5 * S.glint ** 2;
    const heavy = weight(S), ways = s.area.geometry.attributes; s.plumb.visible = s.line.visible = s.area.visible = Boolean(heavy);
    if (heavy) {
      const { at, hull, over } = heavy, w = (S.swing ||= { x: at[0], z: at[2], vx: 0, vz: 0 }); w.vx += ((at[0] - w.x) * 60 - w.vx * 3) * dt; w.vz += ((at[2] - w.z) * 60 - w.vz * 3) * dt; w.x += w.vx * dt; w.z += w.vz * dt; s.plumb.position.set(w.x, 0.03, w.z);
      const foot = [w.x, 0.37, w.z], up = sub(at, foot), l = size(up); s.line.position.set(...foot); s.line.scale.set(1, l, 1); s.line.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(...up).divideScalar(l)); s.area.material.uniforms.uTint.value.set(...light(over ? C.good : '#ff3a6a', 1.1));
      const c = hull.reduce((a, p) => [a[0] + p[0] / hull.length, a[1] + p[1] / hull.length], [0, 0]); hull.slice(0, 48).forEach((p, k) => { const q = hull[(k + 1) % hull.length]; ways.position.array.set([c[0], 0.006, c[1], q[0], 0.006, q[1], p[0], 0.006, p[1]], k * 9); ways.edge.array.set([0, 1, 1], k * 3); }); ways.position.needsUpdate = ways.edge.needsUpdate = true; s.area.geometry.setDrawRange(0, min(48, hull.length) * 3);
    }
    const r = S.robot; let p = r.p, turn = r.turn, fly = 0; if (S.mend) { const t = ease(clamp(S.mend * 1.5 - 0.1, 0, 1)); fly = Math.sin(t * Math.PI); p = [lerp(r.from[0], -0.16, t), lerp(max(0, r.from[1]), TOP, t) + fly * 0.4, lerp(r.from[2], 0, t) + fly * 0.5]; turn = lerp(r.lean, 0, clamp(t * 3, 0, 1)); }
    // On the table he turns to what is left of the elephant.
    const heap = r.p[1] < 0.3 && r.down <= 0 && !S.mend ? S.bodies.reduce((a, b) => (b.m > (a ? a.m : 0.2) ? b : a), null) : null, side = heap ? clamp(Math.atan2(heap.pos[0] - r.p[0], heap.pos[2] - r.p[2]), -1.5, 1.5) * (1 - r.run) : 0.25 + Math.sin(S.t * 0.6) * 0.15; r.face = toward(r.face, side, 5, dt);
    const scared = !S.mend && (r.air > 0.14 || (S.red > 0.2 && S.under && !S.under.leaf.body.fixed)), glad = S.glint > 0.05, puzzled = S.hanging > 0 && !scared, sorry = heap && r.run < 0.1; hero.root.position.set(p[0], p[1] + turn * 0.12, p[2]); hero.root.rotation.set(turn * (Math.atan2(r.up[2], max(0.3, r.up[1])) - 1.35), r.face, -turn * Math.atan2(r.up[0], max(0.3, r.up[1])));
    hero.pose({ t: S.t, wind: scared ? 1.6 : fly ? 1.4 : 0.35 + 0.15 * Math.sin(S.t * 1.4), walk: r.step, run: r.run, arm: scared || glad ? [2.7 + Math.sin(S.t * 18) * 0.3, 2.7 - Math.sin(S.t * 18) * 0.3] : [0.15, 0.15], look: puzzled ? [Math.sin(S.t * 1.8) * 0.6, 0.45] : sorry ? [Math.sin(S.t * 5) * 0.25 * clamp(Math.sin(S.t * 0.9) * 3, 0, 1), 0.2] : [0.1, S.ball ? 0.2 : r.down > 0 ? -0.2 : 0.1], blink: S.t % 3.3 < 0.1 || r.down > 0.8, squint: glad ? 0.7 : 0 });
    s.marble.visible = Boolean(S.ball); if (S.ball) { const b = S.ball, t = min(1, b.t), q = b.from.map((v, k) => lerp(v, b.end[k], t)); s.marble.position.set(q[0], q[1] + Math.sin(t * Math.PI) * 0.18, q[2]); }
    dots.begin(); for (const d of S.dust) { const t = d.t / (d.chip ? 1.6 : 0.8); if (d.chip) dots.put(...d.p, 0.018 + 0.022 * d.s, d.s > 0.5 ? tone.white : tone.clay, 1 - t * t, DOT.square, { turn: d.t * 9 + d.s * 7, solid: 1, tall: 0.6 }); else dots.put(...d.p, 0.1 + t * 0.35, [1, 0.93, 0.86], (1 - t) * 0.32, DOT.puff, { solid: 0.5 }); }
    if (S.flash) { const t = S.flash.t / 0.4; dots.put(...S.flash.p, 0.2 + t * 0.7, [1.4, 1.2, 0.9], (1 - t) * 0.9, DOT.ring); dots.put(...S.flash.p, 0.7, [1.6, 1.2, 0.7], (1 - t) ** 3, DOT.glow); } dots.end();
    const q = S.shake * 0.05; s.camera.position.set(EYE[0] + Math.sin(S.t * 71) * q, EYE[1] + Math.sin(S.t * 83) * q, EYE[2]); s.camera.lookAt(...AIM); s.view.draw(ctx, s.scene, s.camera, [0, 0, W, VIEW], { glow: 0.2, time: S.t });
  }
  const count = (n, what) => `${n} ${what}${n === 1 ? '' : 's'}`;
  function state(S) {
    const top = standing(S), moving = S.bodies.some((b) => !b.fixed && !b.fade && !b.asleep), legs = new Set(); if (top) for (const l of top.leaves) if (l.bonds.size) for (const [x, z] of l.base) legs.add(nearest(LEGS, [x, z, 0]));
    if (S.mend) return [C.yellow, 'Mending with gold']; if (S.wave && !S.wave.done) return [C.yellow, S.rule === 2 ? 'Where is the weight?' : 'Who reaches the floor?'];
    if (S.hanging) return [C.bad, `${count(S.hanging, 'piece')} in the air`]; if (!S.shots) return [C.info, !S.cut ? 'Cut ahead of time' : S.pieces > 1 ? 'Mended, with your cracks' : 'One piece, for now'];
    if (S.lost && moving) return [C.bad, S.why === 'weight' ? 'Out of balance' : `${count(S.lost, 'piece')} cut off`]; if (!top || top.m < 1) return [C.yellow, moving ? 'Down it comes' : 'Down. Mend it with gold'];
    return S.rule === 2 ? [C.good, 'Still in balance'] : S.rule && legs.size === 1 ? [C.bad, 'One leg holds it all'] : [C.good, `${count(legs.size, 'leg')} left`];
  }
  function overlay(ctx, S, I) {
    const m = S.mine ? I?.mouse : null, hot = (b) => Boolean(m?.inside && inside(m, b)), [color, text] = state(S), next = S.hanging > 0 && S.t % 0.9 < 0.45; pill(ctx, 12, 12, text, { size: 20, color });
    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, PANEL); const names = [['Only the hit part', 'falls'], ['What is cut off', 'falls'], ['What is off balance', 'falls too']], tones = [C.bad, C.yellow, C.good]; RULES.forEach((b, k) => button(ctx, b, names[k], { on: S.rule === k, tone: tones[k], size: 20, hot: hot(b) || (k === 1 && next) }));
    const say = { before: 'Cut before', hit: 'Cut at the hit', keep: 'Keep 12 pieces' }; HOW.forEach((b) => button(ctx, b, say[b.key], { on: b.key === 'keep' ? S.keep : S.cut === (b.key === 'hit'), tone: b.key === 'keep' ? C.ink : C.info, size: 20, hot: hot(b) }));
    const loose = S.bodies.filter((b) => !b.fixed && !b.fade), awake = loose.filter((b) => !b.asleep).length; U.text(ctx, count(S.pieces, 'piece'), 14, VIEW + 138, C.ink, 20); U.text(ctx, `${loose.length} loose, ${S.shown.toFixed(1)} ms`, 14, VIEW + 162, awake ? C.yellow : C.mute, 20);
    button(ctx, MEND, 'Mend it with gold', { on: S.shots > 0 && !S.mend && !awake, off: !S.shots || S.mend > 0, tone: C.yellow, size: 21, hot: hot(MEND) }); Knead.drawHand(ctx, S.hand);
  }

  // The visitor who plays alone. A number is a rest in seconds.
  const on = (b) => ({ x: b.x + b.w * 0.62, y: b.y + b.h * 0.6 }), leg = (k) => ({ leg: k }), at = (...p) => ({ p });
  const TOUR = [leg(0), leg(1), leg(2), leg(3), { x: 560, y: 372, only: true }, 2.8, on(RULES[1]), 3.8, on(MEND), 3.2, leg(0), 0.5, leg(1), 0.5, leg(3), 2.4, on(RULES[2]), 4.6, on(MEND), 3.2, on(HOW[1]), 1.4, at(-0.2, 1.3, 0.6), 1.3, at(1.2, 1.7, 0.4), 1.2, leg(1), 0.9, leg(0), 0.9, leg(3), 3.4, on(HOW[2]), 1.8, on(MEND), 4.2, on(HOW[2]), on(HOW[0]), on(RULES[0]), 0.6];
  // Where to aim for a leg: a spot of its middle that nothing hides.
  function spotOn(S, s, k) {
    const [x, z] = LEGS[k], of = (l) => l.mid[1] > 0.2 && l.mid[1] < 0.7 && Math.hypot(l.mid[0] - x, l.mid[2] - z) < 0.4, mine = standing(S)?.leaves ?? []; if (!mine.some(of) && !S.cut) return null; const eye = s.camera.position.toArray();
    for (let i = 0; i < 24; i++) { const p = [x + ((i % 6) - 2.5) * 0.08, 0.3 + (i % 4) * 0.09, z], hit = aimAt(S, eye, unit(sub(p, eye))); if (hit && mine.includes(hit.leaf) && Math.hypot(hit.at[0] - x, hit.at[2] - z) < 0.36) return p; } return [x, 0.4, z];
  }
  function direct(S, s, dt) {
    const h = S.hand; Knead.stepHand(h, dt, true); h.down = S.think > 0 && S.tapped; S.think -= dt; if (S.think > 0 || h.u < 1) return; if (S.tapped) { S.tapped = false; S.think = 0.08; return; }
    if (S.to) { const { x, y, only } = S.to; S.to = null; if (!only) { press(S, s, x, y); S.tapped = true; S.think = 0.16; } return; }
    const q = TOUR[S.tour++ % TOUR.length]; if (typeof q === 'number') { S.think = q; return; } const p = q.p || (q.leg >= 0 && spotOn(S, s, q.leg)); if (q.leg >= 0 && !p) return;
    if (p) { const a = GL.toScreen(p, s.camera, 0, 0, W, VIEW); S.to = { x: a[0], y: a[1] }; } else S.to = q; Knead.sendHand(h, S.to.x, S.to.y, clamp(sqrt((S.to.x - h.x) ** 2 + (S.to.y - h.y) ** 2) / 500, 0.24, 0.6));
  }

  define('destruction-and-fracture', {
    h: H, fidelity: 'live-sim',
    modelNote: 'The cuts, the bonds, the balance and the falling pieces are computed here, for a solid elephant. A game decides at once what falls: here the light that climbs from the feet takes half a second, so that you can see it. Falling pieces touch each other as balls and the table by their corners. An unseen wall behind the rim keeps the elephant on the table. Balance is a rule of thumb: the middle of the weight has to be over the feet. Red Faction: Guerrilla computed the stress in the whole building.',
    play: { controls: 'tap the elephant to throw a marble', tap: 'Tap' },
    hint: 'Break all four legs with "Only the hit part falls", and the elephant hangs in the air. Then choose "What is cut off falls": a light climbs from the feet through every joint, and what it cannot reach comes down. Mend it and leave one leg standing: one thin way to the floor is enough. "What is off balance falls too" adds a plumb line. Try to keep it over the feet with as few legs as you can. "Cut at the hit" starts with a whole elephant and cracks it where you aim. "Keep 12 pieces" is a budget for debris: the oldest small pieces go first.',
    watch: 'Four marbles break the four legs, and the elephant hangs in the air, because nothing asks what still holds it. Then a light climbs from the feet through the gold seams, and everything it cannot reach comes down. One leg is enough for that rule. The next rule hangs a plumb line from the middle of the weight, and the elephant topples when the line leaves the feet. At the end a whole elephant is cut where the marbles land, and mended with gold along its own cracks.',
    params: [],
    init() { return { t: 0, mine: false, rnd: U.rng(7), rule: 0, cut: false, keep: false, shake: 0, cost: 0, shown: 0, bodies: [], hand: Knead.hand(), think: 0.1, tour: 0 }; },
    update(S, dt, P, I) {
      if (!T || !S.yard) return; const s = build(); S.t += dt; S.step = dt;
      if (S.mine === I.auto) { S.mine = !I.auto; S.to = null; S.tapped = false; S.tour = 0; if (!S.mine) { S.rule = 0; S.cut = S.keep = false; fresh(S, s); } }
      if (S.mine) { I.pinned = true; Knead.stepHand(S.hand, dt, false); if (I.mouse.clicked) press(S, s, I.mouse.x, I.mouse.y); if (I.pressed.has('Space')) mend(S); ['Digit1', 'Digit2', 'Digit3'].forEach((k, q) => { if (I.pressed.has(k)) press(S, s, RULES[q].x + 5, RULES[q].y + 5); }); } else direct(S, s, dt);
      advance(S, s, min(dt, 0.05));
    },
    draw(ctx, S, P, w, h, I) {
      const s = T && build(); if (!s) { Knead.noGL(ctx, H); return; } if (!S.yard) fresh(S, s); render(ctx, S, s, S.step || 0); overlay(ctx, S, I);
      U.captions = [{ color: [C.bad, C.yellow, C.good][S.rule], caption: ['Only the hit part falls. Nothing asks whether the rest is still held up.', 'A light climbs from the feet through every joint. What it cannot reach falls.', 'The same light, and a plumb line: the middle of the weight has to stay over the feet.'][S.rule] }, { color: C.info, caption: S.cut ? 'Cut at the hit: small pieces where you aim, large ones away from it.' : 'Cut before: the same cracks every time, because a tool made them ahead.' }];
    },
  });
})();
