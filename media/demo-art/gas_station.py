"""The gas station of the explosion demo: builds the set, bakes its light and writes it for the web.

blender -b --factory-startup -P media/demo-art/gas_station.py -- web/public/handbook/assets/explosion [--samples 256] [--no-bake]

Writes set.bin (vertices, then triangles), set.json (what is where) and the maps:
  paint.webp   the colour of the ground
  before.webp  light with the lamps on and everything standing
  after.webp   light of the evening sky alone, on what is left
  blast.webp   light of a fireball at three heights, one under the other, without colour
Light is stored as a square root, so the dark end keeps its steps. The left half of a map is the ground, the right half the set.
Every face owns a rectangle of the map, so no light leaks from one to another.

Here x is right, y is away from the camera and z is up. The web gets x right, y up and z towards the camera.
"""
import argparse
import json
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector, noise

sys.path.insert(0, str(Path(__file__).parent))
from kit import Kit, R, T, hexc  # noqa: E402

SIZE = 1024               # the ground map and the set map, in pixels each way
YARD = 44.0               # metres of ground the map covers
YARD_AT = (0.0, -3.0)     # its middle
BLAST_AT = (1.6, 5.0, 10.0)
SCALE = {"before": 6.0, "after": 0.2, "blast": 3.0}

C = dict(sand="#b98a62", sand2="#a5744f", concrete="#9a948c", asphalt="#4a474c", line="#e6b84a", stucco="#ece0c8", teal="#2f8f8a", teal2="#226b69", coral="#ff6a55",
         coral2="#d94f44", white="#f6f1e2", visor="#14181b", dark="#26232a", steel="#8b9096", wood="#7a5238", wood2="#5f3f2d", rust="#9a5636", cactus="#4f7d54", cactus2="#3c6446",
         yellow="#f7c548", glass="#ffd99a", rock="#9c6a50", mesa="#a4543f", tire="#222126", cream="#efe2c4", mint="#8fd0bd")


class Set(Kit):
    """The kit, with round edges, smooth normals and a glow that is a number instead of a colour."""

    def __init__(self, name, seed=1):
        super().__init__(name, seed)
        self.glow = []

    def add(self, verts, faces, color, glow=0.0, **kw):
        super().add(verts, faces, color, **kw)
        self.glow += [glow] * len(faces)

    def soft(self, size, matrix, color, r=0.05, steps=1, vary=0.03, **kw):
        """A box with rounded edges."""
        half = [s / 2 for s in size]
        r = min(r, *half) * 0.999
        cuts = [sorted({-h, -h + r * 0.35, -h + r, h - r, h - r * 0.35, h} if steps > 1 else {-h, -h + r, h - r, h}) for h in half]
        verts, normals, faces, seen = [], [], [], {}
        def corner(p):
            key = tuple(round(v, 5) for v in p)
            if key not in seen:
                inner = [max(-h + r, min(h - r, v)) for v, h in zip(p, half)]
                d = Vector(p) - Vector(inner)
                d = d.normalized() if d.length > 1e-6 else Vector((0, 0, 1))
                seen[key] = len(verts)
                verts.append(tuple(Vector(inner) + d * r)); normals.append(tuple(d))
            return seen[key]
        for axis in range(3):
            u, v = (axis + 1) % 3, (axis + 2) % 3
            for side in (-1, 1):
                for a0, a1 in zip(cuts[u], cuts[u][1:]):
                    for b0, b1 in zip(cuts[v], cuts[v][1:]):
                        ring = []
                        for a, b in ((a0, b0), (a1, b0), (a1, b1), (a0, b1)):
                            p = [0, 0, 0]; p[axis], p[u], p[v] = side * half[axis], a, b
                            ring.append(corner(p))
                        ring = ring if side > 0 else ring[::-1]
                        if len(set(ring)) > 2:
                            faces.append([i for n, i in enumerate(ring) if i not in ring[:n]])
        self.add(verts, faces, color, matrix=matrix, normals=normals, vary=vary, **kw)

    def tube(self, r, h, matrix, color, sides=12, r2=None, cap=0.0, vary=0.03, rings=1, **kw):
        """A cylinder with smooth sides. cap rounds the top end."""
        r2 = r if r2 is None else r2
        prof = [(r + (r2 - r) * i / rings, -h / 2 + h * i / rings, 0.0) for i in range(rings + 1)]
        if cap:
            prof += [(r2 * math.cos(a), h / 2 + r2 * cap * math.sin(a), a) for a in (0.5, 1.0, 1.35)]
        verts, normals, faces = [], [], []
        for rr, z, tilt in prof:
            for k in range(sides):
                a = 2 * math.pi * k / sides
                verts.append((rr * math.cos(a), rr * math.sin(a), z))
                normals.append((math.cos(a) * math.cos(tilt), math.sin(a) * math.cos(tilt), math.sin(tilt)))
        for j in range(len(prof) - 1):
            faces += [(j * sides + k, j * sides + (k + 1) % sides, (j + 1) * sides + (k + 1) % sides, (j + 1) * sides + k) for k in range(sides)]
        self.add(verts, faces, color, matrix=matrix, normals=normals, vary=vary, **kw)
        last = (len(prof) - 1) * sides
        top = [verts[last + k] for k in range(sides)]
        self.add(top, [tuple(range(sides))], color, matrix=matrix, normals=[(0, 0, 1)] * sides, **kw)
        self.add([verts[k] for k in range(sides)], [tuple(reversed(range(sides)))], color, matrix=matrix, normals=[(0, 0, -1)] * sides, **kw)

    def pipe(self, a, b, r, color, sides=8, **kw):
        a, b = Vector(a), Vector(b)
        self.tube(r, (b - a).length, T(*((a + b) / 2)) @ (b - a).to_track_quat("Z", "Y").to_matrix().to_4x4(), color, sides, **kw)

    def orb(self, r, matrix, color, seg=12, rings=7, squash=(1, 1, 1), **kw):
        verts, normals, faces = [], [], []
        for j in range(rings + 1):
            t = math.pi * j / rings
            for i in range(seg):
                p = 2 * math.pi * i / seg
                n = (math.sin(t) * math.cos(p), math.sin(t) * math.sin(p), math.cos(t))
                verts.append(tuple(r * s * v for s, v in zip(squash, n))); normals.append(n)
        for j in range(rings):
            for i in range(seg):
                a, b = j * seg + i, j * seg + (i + 1) % seg
                faces.append((a, a + seg, b + seg, b))
        self.add(verts, faces, color, matrix=matrix, normals=normals, **kw)

    def dots(self, text, matrix, color, step=0.1, size=0.085, depth=0.06, glow=2.0):
        """Letters made of bulbs on a 5 by 7 grid, centred on the matrix and facing the camera."""
        wide = len(text) * 6 - 1
        for n, letter in enumerate(text):
            for row, bits in enumerate(LETTERS[letter]):
                for col in range(5):
                    if bits[col] == "#":
                        self.box((size, depth, size), matrix @ T((n * 6 + col - (wide - 1) / 2) * step, 0, (3 - row) * step), color, 0, glow=glow)


LETTERS = {
    "G": (" ### ", "#   #", "#    ", "# ###", "#   #", "#   #", " ### "), "A": (" ### ", "#   #", "#   #", "#####", "#   #", "#   #", "#   #"),
    "S": (" ####", "#    ", "#    ", " ### ", "    #", "    #", "#### "), "C": (" ### ", "#   #", "#    ", "#    ", "#    ", "#   #", " ### "),
    "O": (" ### ", "#   #", "#   #", "#   #", "#   #", "#   #", " ### "), "F": ("#####", "#    ", "#    ", "#### ", "#    ", "#    ", "#    "),
    "E": ("#####", "#    ", "#    ", "#### ", "#    ", "#    ", "#####"),
}


# --- what stays -----------------------------------------------------------------


def lift(x, y):
    """Height of the ground. Flat where people drive."""
    far = max(0.0, max(abs(x) - 11.5, y - 9.0, -18.5 - y) / 9)
    edge = max(0.0, min(1.0, (YARD / 2 - abs(x - YARD_AT[0])) / 5, (YARD / 2 - abs(y - YARD_AT[1])) / 5))     # level with the desert the shader draws
    return edge * min(1.0, far) * (0.55 * noise.noise((x * 0.09, y * 0.09, 4)) + 0.16 * noise.noise((x * 0.4, y * 0.4, 8)))


def paint_ground():
    """The colour of the ground, in linear light."""
    n = SIZE
    px = (np.arange(n) + 0.5) / n * YARD - YARD / 2
    X, Y = np.meshgrid(px + YARD_AT[0], px + YARD_AT[1])
    rng = np.random.default_rng(7)

    def cloud(cell, seed):
        r = np.random.default_rng(seed)
        g = r.random((int(YARD / cell) + 3,) * 2)
        u, v = (X - X.min()) / cell, (Y - Y.min()) / cell
        i, j = u.astype(int), v.astype(int)
        a, b = u - i, v - j
        a, b = a * a * (3 - 2 * a), b * b * (3 - 2 * b)
        return (g[j, i] * (1 - a) + g[j, i + 1] * a) * (1 - b) + (g[j + 1, i] * (1 - a) + g[j + 1, i + 1] * a) * b

    big, mid, small, grain = cloud(3.1, 1), cloud(0.9, 2), cloud(0.22, 3), rng.random((n, n))
    c = lambda name: np.array(hexc(C[name]))
    sand = c("sand") + (c("sand2") - c("sand")) * (0.55 * big + 0.45 * mid)[..., None]
    sand *= (0.84 + 0.2 * small + 0.12 * grain)[..., None]
    ripple = np.sin((Y + 0.5 * X) * 7 + 5 * mid + 7 * big)
    sand *= (1 + 0.05 * ripple)[..., None]
    slab = c("concrete") * (0.80 + 0.22 * mid + 0.10 * small + 0.06 * grain)[..., None]
    joint = np.minimum(np.abs((X + 1.5) % 3.0 - 1.5), np.abs((Y + 1.4) % 3.0 - 1.5))
    slab *= (1 - 0.45 * np.exp(-(joint / 0.035) ** 2))[..., None]
    for x, y, r, k in ((2.1, 1.7, 0.6, 0.6), (-0.6, -2.3, 0.5, 0.5), (3.6, -3.4, 0.75, 0.45), (-4.5, 0.6, 0.45, 0.5), (0.7, -6.6, 0.55, 0.35), (6.6, -4.4, 0.4, 0.4)):
        d = np.hypot(X - x, (Y - y) * 1.35) / r + 0.5 * (mid - 0.5) + 0.4 * (small - 0.5)
        slab *= (1 - k * np.clip(1.25 - d, 0, 1))[..., None]
    for y in (-2.05, -3.45):     # where cars drive in and out
        slab *= (1 - 0.14 * np.exp(-((Y - y - 0.10 * (big - 0.5)) / 0.13) ** 2) * (0.6 + 0.6 * small))[..., None]
    road = c("asphalt") * (0.72 + 0.25 * mid + 0.22 * grain + 0.1 * small)[..., None]
    for y in (-12.0, -13.2, -14.9, -16.1):
        road *= (1 - 0.13 * np.exp(-((Y - y) / 0.22) ** 2))[..., None]
    worn = np.clip(1.5 * small + 0.5 * grain - 0.25, 0, 1)
    dash = (np.abs(Y + 14) < 0.075) & ((X + 40) % 3.4 < 1.9)
    edge = (np.abs(Y + 11.2) < 0.055) | (np.abs(Y + 16.8) < 0.055)
    road = np.where((dash * worn > 0.35)[..., None], c("line") * 0.85, road)
    road = np.where((edge * worn > 0.4)[..., None], c("white") * 0.6, road)
    crack = np.abs(cloud(1.7, 9) - 0.5) + 0.35 * np.abs(small - 0.5)
    road *= (1 - 0.35 * (crack < 0.03))[..., None]

    def blend(base, top, inside, soft, drift):
        k = np.clip((inside + drift * (0.6 * (mid - 0.5) + 0.7 * (small - 0.5))) / soft + 0.5, 0, 1)[..., None]
        return base * (1 - k) + top * k

    out = blend(sand, road, np.minimum(Y + 17.35, -10.65 - Y), 0.22, 0.7)
    court = np.minimum(np.minimum(X + 8.6, 13.4 - X), np.minimum(Y + 9.0, 8.2 - Y))
    apron = np.minimum(np.minimum(X + 6.4, 6.4 - X), np.minimum(Y + 10.9, -8.0 - Y))
    out = blend(out, slab, np.maximum(court, apron), 0.10, 0.45)
    return np.clip(out, 0, 1)


def build_ground(paint):
    """The yard as a grid with one flat map, and a ring of desert around it."""
    n = 44
    verts, faces = [], []
    for j in range(n + 1):
        for i in range(n + 1):
            x, y = YARD_AT[0] + (i / n - 0.5) * YARD, YARD_AT[1] + (j / n - 0.5) * YARD
            verts.append((x, y, lift(x, y)))
    faces = [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(n) for i in range(n)]
    return verts, faces


def build_store(k):
    k.base = T(8.7, 6.2, 0)
    w, d, h = 3.9, 2.3, 3.0             # half width, half depth, height
    k.slab((-w - 0.25, -d - 0.9, 0), (w + 0.25, d + 0.1, 0.16), C["concrete"], 0.02)
    # front wall around a wide window and a door
    y0, y1 = -d, -d + 0.18
    wx0, wx1, wz0, wz1, dx0, dx1 = -3.45, 0.75, 0.85, 2.35, 1.35, 2.45
    for a, b in (((-w, y0, 0.16), (wx0, y1, h)), ((wx1, y0, 0.16), (dx0, y1, h)), ((dx1, y0, 0.16), (w, y1, h)), ((wx0, y0, 0.16), (wx1, y1, wz0)), ((wx0, y0, wz1), (wx1, y1, h)), ((dx0, y0, 2.4), (dx1, y1, h))):
        k.slab(a, b, C["stucco"], 0.0)
    k.slab((-w, d - 0.18, 0.16), (w, d, h), C["stucco"], 0); k.slab((-w, y1, 0.16), (-w + 0.18, d - 0.18, h), C["stucco"], 0); k.slab((w - 0.18, y1, 0.16), (w, d - 0.18, h), C["stucco"], 0)
    k.slab((-w - 0.02, y0 - 0.03, 0.16), (wx1 + 0.35, y0, 0.62), C["teal"], 0.0); k.slab((dx1 + 0.12, y0 - 0.03, 0.16), (w + 0.02, y0, 0.62), C["teal"], 0.0)
    # inside: back shelves and a counter, lit by the lamps
    k.slab((-w + 0.18, y1, 0.16), (w - 0.18, d - 0.18, 0.2), "#7f6a58", 0)
    for s in range(4):
        z = 0.55 + s * 0.5
        k.slab((-3.5, 0.9, z), (1.0, 1.3, z + 0.05), C["wood"], 0.02)
        x = -3.45
        while x < 0.85:
            wide = k.rng.uniform(0.12, 0.3)
            if k.rng.random() > 0.15:
                k.slab((x, 0.95, z + 0.05), (x + wide - 0.03, 1.2, z + k.rng.uniform(0.2, 0.42)), k.rng.choice([C["coral"], C["teal"], C["yellow"], C["white"], C["mint"], "#c96f8a", C["coral2"]]), 0.1)
            x += wide
    k.slab((-3.0, -0.6, 0.2), (0.4, 0.0, 1.05), C["wood2"], 0.03); k.slab((-3.05, -0.66, 1.05), (0.45, 0.05, 1.12), C["cream"], 0)
    k.soft((0.5, 0.35, 0.5), T(-2.3, -0.3, 1.38), C["coral2"], 0.05); k.soft((0.35, 0.32, 0.6), T(-1.2, -0.3, 1.42), C["steel"], 0.04)
    # frames
    for a, b in (((wx0 - 0.06, y0 - 0.05, wz0 - 0.08), (wx1 + 0.06, y0 + 0.1, wz0)), ((wx0 - 0.06, y0 - 0.05, wz1), (wx1 + 0.06, y0 + 0.1, wz1 + 0.08))):
        k.slab(a, b, C["teal2"], 0)
    for i in range(4):
        x = wx0 + (wx1 - wx0) * i / 3
        k.slab((x - 0.035, y0 - 0.04, wz0), (x + 0.035, y0 + 0.08, wz1), C["teal2"], 0)
    for a, b in (((dx0, y0 - 0.04, 0.16), (dx0 + 0.09, y0 + 0.08, 2.4)), ((dx1 - 0.09, y0 - 0.04, 0.16), (dx1, y0 + 0.08, 2.4)), ((dx0, y0 - 0.04, 2.3), (dx1, y0 + 0.08, 2.4)), ((dx0, y0 - 0.03, 0.16), (dx1, y0 + 0.05, 0.5)), ((dx0, y0 - 0.03, 1.2), (dx1, y0 + 0.05, 1.27))):
        k.slab(a, b, C["teal2"], 0)
    # the roof leans forward and up, with a teal edge
    tilt = R("X", -7)
    k.box((2 * w + 1.5, 2 * d + 2.3, 0.16), T(0, -0.45, h + 0.30) @ tilt, C["cream"], 0)
    k.box((2 * w + 1.58, 0.1, 0.36), T(0, -d - 1.58, h + 0.40) @ tilt, C["teal"], 0); k.box((2 * w + 1.6, 0.05, 0.05), T(0, -d - 1.65, h + 0.28) @ tilt, C["coral"], 0, glow=1.6)
    for s in (-1, 1):
        k.box((0.08, 2 * d + 2.3, 0.30), T(s * (w + 0.75), -0.45, h + 0.32) @ tilt, C["teal"], 0)
    for x in (-w - 0.45, w + 0.45):
        k.pipe((x, -d - 1.25, 0.0), (x * 0.985, -d - 1.35, h + 0.36), 0.045, C["steel"], 6)
    # COFFEE on the roof
    for x in (-1.9, 1.9):
        k.pipe((x, -d - 0.7, h + 0.3), (x, -d - 0.7, h + 0.75), 0.04, C["steel"], 6)
    k.soft((4.6, 0.16, 1.12), T(0, -d - 0.7, h + 1.25), C["dark"], 0.06); k.dots("COFFEE", T(0, -d - 0.81, h + 1.25), C["yellow"], 0.122, 0.10, 0.05, 2.6)
    k.tube(0.24, 0.5, T(3.2, 0.6, h + 0.85), C["steel"], 9); k.tube(0.34, 0.1, T(3.2, 0.6, h + 1.15), C["steel"], 9); k.soft((1.0, 0.8, 0.6), T(-2.7, 0.9, h + 0.75), C["steel"], 0.05)
    # outside: a drinks machine, an ice box, a bench, a bin
    k.soft((0.86, 0.7, 1.75), T(3.15, -d - 0.42, 1.04), C["coral2"], 0.05); k.slab((2.82, -d - 0.79, 0.75), (3.24, -d - 0.76, 1.72), C["white"], 0, glow=1.3)
    for i in range(3):
        k.tube(0.05, 0.15, T(2.92 + i * 0.11, -d - 0.80, 1.12 + 0.24 * (i % 2)), [C["teal"], C["yellow"], C["coral"]][i], 6, glow=0.4)
    k.soft((1.3, 0.62, 0.95), T(-2.6, -d - 0.42, 0.64), C["white"], 0.05); k.slab((-3.1, -d - 0.745, 0.72), (-2.1, -d - 0.73, 0.98), C["teal"], 0)
    k.slab((-1.35, -d - 0.52, 0.56), (0.15, -d - 0.16, 0.62), C["wood"], 0.03); k.slab((-1.35, -d - 0.14, 0.72), (0.15, -d - 0.10, 1.0), C["wood"], 0.03)
    for x in (-1.2, 0.0):
        k.slab((x - 0.03, -d - 0.5, 0.16), (x + 0.03, -d - 0.12, 0.56), C["dark"], 0)
    k.tube(0.2, 0.62, T(0.62, -d - 0.45, 0.47), C["teal2"], 9)
    k.base = Matrix.Identity(4)


def build_sign(k):
    """A tall sign by the road: three letters, an arrow and a star."""
    k.base = T(-7.6, 0.6, 0) @ R("Z", 12)
    for x in (-0.34, 0.34):
        k.pipe((x, 0, 0), (x, 0, 8.1), 0.085, C["steel"], 8)
    k.soft((1.1, 0.8, 0.3), T(0, 0, 0.15), C["concrete"], 0.04)
    for n, letter in enumerate("GAS"):
        z = 7.35 - n * 1.32
        k.soft((1.24, 0.34, 1.24), T(0, -0.05, z), [C["coral2"], C["teal"], C["coral2"]][n], 0.09); k.dots(letter, T(0, -0.26, z), C["white"], 0.142, 0.118, 0.08, 3.2)
    k.soft((1.9, 0.2, 0.5), T(0.25, -0.05, 3.72), C["yellow"], 0.06)
    for i in range(6):
        k.box((0.09, 0.05, 0.09), T(-0.5 + i * 0.24, -0.18, 3.72), C["white"], 0, glow=2.4)
    k.add([(1.15, -0.15, 3.3), (1.75, -0.15, 3.72), (1.15, -0.15, 4.14), (1.15, 0.05, 3.3), (1.75, 0.05, 3.72), (1.15, 0.05, 4.14)], [(0, 1, 2), (5, 4, 3), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)], C["yellow"])
    for i in range(5):
        a = math.radians(90 + i * 72)
        k.box((0.17, 0.1, 0.62), T(0, -0.05, 8.62) @ R("Y", -i * 72) @ T(0, 0, 0.27), C["yellow"], 0, glow=2.2)
    k.base = Matrix.Identity(4)


def build_yard(k):
    rng = k.rng
    # water tower, behind on the left
    k.base = T(-9.8, 12.5, 0)
    for x in (-1.25, 1.25):
        for y in (-1.25, 1.25):
            k.pipe((x * 1.25, y * 1.25, -0.2), (x, y, 5.4), 0.10, C["wood2"], 6)
    for z in (1.9, 3.8):
        for a, b in (((-1.4, -1.4), (1.4, -1.4)), ((-1.4, 1.4), (1.4, 1.4)), ((-1.4, -1.4), (-1.4, 1.4)), ((1.4, -1.4), (1.4, 1.4))):
            k.pipe((*a, z), (*b, z), 0.05, C["wood2"], 5)
    k.pipe((-1.5, -1.42, 0.2), (1.35, -1.36, 3.8), 0.035, C["wood2"], 5); k.pipe((1.5, -1.42, 0.2), (-1.35, -1.36, 3.8), 0.035, C["wood2"], 5)
    k.tube(1.95, 0.14, T(0, 0, 5.45), C["wood2"], 14)
    for i in range(18):
        a = 2 * math.pi * i / 18
        k.box((0.075, 0.6, 2.3), R("Z", math.degrees(a)) @ T(1.66, 0, 6.65), C["wood"], 0.12)
    for z in (5.9, 7.3):
        k.tube(1.73, 0.07, T(0, 0, z), C["steel"], 18)
    k.tube(1.95, 1.15, T(0, 0, 8.36), C["rust"], 14, r2=0.06)
    k.base = Matrix.Identity(4)

    def saguaro(x, y, h, arms, turn):
        z = lift(x, y) - 0.1
        k.base = T(x, y, z) @ R("Z", turn)
        k.tube(0.21, h, T(0, 0, h / 2), C["cactus"], 10, r2=0.18, cap=1.0, rings=3)
        for side, at, up in arms:
            k.tube(0.13, 0.5, T(side * 0.38, 0, at) @ R("Y", 90), C["cactus2"], 8)
            k.orb(0.14, T(side * 0.62, 0, at), C["cactus2"], 8, 5)
            k.tube(0.135, up, T(side * 0.62, 0, at + up / 2), C["cactus"], 8, r2=0.115, cap=1.0)
        k.base = Matrix.Identity(4)

    saguaro(-11.4, 3.2, 3.6, ((-1, 1.5, 1.2), (1, 2.0, 0.9)), 14)
    saguaro(-5.3, 9.8, 2.7, ((1, 1.2, 0.8),), -20)
    saguaro(15.2, 0.4, 3.9, ((1, 1.7, 1.3), (-1, 2.3, 0.8)), -12)
    saguaro(1.6, 13.4, 3.1, ((-1, 1.4, 1.0), (1, 1.8, 0.7)), 25)
    saguaro(-13.5, -7.6, 2.5, ((1, 1.1, 0.7),), 8)
    # rocks and dry bushes
    for x, y, r in ((-10.2, -2.2, 0.55), (-10.8, -1.5, 0.35), (14.6, -3.4, 0.6), (15.4, -4.0, 0.35), (-6.5, 8.9, 0.45), (3.9, 11.8, 0.7), (4.8, 11.3, 0.4), (-12.2, 7.4, 0.8), (-9.6, -9.6, 0.4), (12.8, -9.3, 0.45), (-14.6, 0.6, 0.5), (17.6, 5.2, 0.9)):
        k.rock(r, T(x, y, lift(x, y) + r * 0.18) @ R("Z", rng.uniform(0, 360)), C["rock"])
    for _ in range(46):
        x, y = rng.uniform(-20, 20), rng.uniform(-9.8, 18)
        if -9.4 < x < 14.2 and -9.6 < y < 9.0:
            continue
        s, z = rng.uniform(0.18, 0.42), lift(x, y)
        color = rng.choice(["#a08a55", "#8a7a4c", "#b59a62"])
        for i in range(7):
            a, t = 2 * math.pi * i / 7 + rng.uniform(-0.3, 0.3), rng.uniform(25, 60)
            k.add([(-0.035, 0, 0), (0.035, 0, 0), (0, 0, s * rng.uniform(1.2, 2.0))], [(0, 1, 2), (2, 1, 0)], color, matrix=T(x, y, z - 0.03) @ R("Z", math.degrees(a)) @ R("X", t), vary=0.15)
    # telephone poles along the road, a fence, a stack of tires, the pump island
    for x in (-17.5, -4.8, 7.9, 20.6):
        y = -18.6
        if x in (-4.8, 7.9):
            continue
        k.pipe((x, y, -0.2), (x, y, 7.4), 0.11, C["wood2"], 7); k.box((0.1, 1.9, 0.12), T(x, y, 6.7), C["wood2"])
    for i in range(9):
        x = -20 + i * 1.35
        k.pipe((x, 16.4, -0.3), (x + rng.uniform(-0.05, 0.05), 16.4, 1.0 + rng.uniform(-0.1, 0.1)), 0.05, C["wood2"], 5)
    for i in range(3):
        wheel(k, T(5.0 + 0.04 * i, 4.6, 0.13 + i * 0.235) @ R("X", 90), 0.36, 0.23, False)
    k.soft((5.6, 1.15, 0.2), T(-0.2, 0, 0.1), C["concrete"], 0.05)


def build_far(k):
    """Table mountains on the horizon. Coloured by the sky in the shader."""
    for angle, dist, wide, high, deep in ((-34, 210, 74, 40, 34), (-13, 300, 62, 60, 30), (6, 260, 40, 30, 26), (24, 230, 84, 46, 34), (47, 250, 60, 34, 30), (-58, 240, 80, 34, 30), (78, 220, 90, 40, 34), (-88, 230, 90, 44, 30), (-120, 240, 70, 30, 30), (118, 240, 90, 38, 30), (160, 260, 90, 34, 30), (-155, 260, 70, 42, 30)):
        a = math.radians(angle)
        m = T(math.sin(a) * dist, math.cos(a) * dist, -1) @ R("Z", -angle)
        rows = ((1.28, 0.0), (1.12, 0.36), (0.90, 0.50), (0.88, 0.80), (0.84, 0.82), (0.82, 1.0))
        n = 20
        verts = []
        for j, (s, z) in enumerate(rows):
            for i in range(n):
                p = 2 * math.pi * i / n
                bump = 1 + 0.20 * noise.noise((math.cos(p) * 1.9 + angle, math.sin(p) * 1.9, 0)) + 0.10 * noise.noise((math.cos(p) * 5 + angle, math.sin(p) * 5, j * 0.1))
                verts.append((math.cos(p) * wide / 2 * s * bump, math.sin(p) * deep / 2 * s * bump, z * high))
        faces = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(rows) - 1) for i in range(n)]
        k.add(verts, faces + [tuple(range((len(rows) - 1) * n, len(rows) * n))], C["mesa"], matrix=m, facevary=0.05)


# --- what breaks. Each piece is built around its own middle and then put in place -------


def wheel(k, m, r=0.36, w=0.24, hub=True):
    """Axis along y."""
    k.tube(r, w, m @ R("X", 90), C["tire"], 14)
    if hub:
        k.tube(r * 0.58, w + 0.03, m @ R("X", 90), C["cream"], 12); k.tube(r * 0.24, w + 0.07, m @ R("X", 90), C["steel"], 8)


def piece_pickup(k):
    """An old pickup, nose to the left. 4.4 m long; the middle is 0.85 m above the ground."""
    k.base = T(0, 0, -0.85)
    body, body2 = C["teal"], C["teal2"]
    k.soft((4.3, 1.35, 0.26), T(0, 0, 0.52), C["dark"], 0.05)
    k.soft((1.45, 1.42, 0.62), T(-1.32, 0, 0.94), body, 0.20, 2); k.soft((1.25, 1.1, 0.16), T(-1.34, 0, 1.24), body, 0.08)
    k.soft((1.35, 1.62, 0.70), T(-0.12, 0, 0.92), body, 0.12, 2); k.soft((1.12, 1.40, 0.66), T(-0.02, 0, 1.50), body, 0.17, 2)
    for s in (-1, 1):
        k.slab((-0.42, s * 0.705 - 0.005, 1.32), (0.36, s * 0.705 + 0.005, 1.68), C["visor"], 0)
        k.soft((1.12, 0.40, 0.52), T(-1.36, s * 0.70, 0.80), body, 0.19, 2); k.soft((1.02, 0.30, 0.46), T(1.32, s * 0.80, 0.82), body, 0.17, 2)
        k.slab((-0.72, s * 0.74, 0.44), (0.62, s * 0.74 + s * 0.13, 0.50), C["steel"], 0)
        k.orb(0.125, T(-2.04, s * 0.60, 0.98), C["cream"], 10, 6, (0.6, 1, 1), glow=0.35); k.slab((2.12, s * 0.62 - 0.07, 0.78), (2.15, s * 0.62 + 0.07, 0.92), C["coral"], 0, glow=0.8)
        for x in (-1.36, 1.32):
            wheel(k, T(x, s * 0.72, 0.36))
    k.box((0.02, 1.10, 0.34), T(-0.585, 0, 1.53) @ R("Y", 9), C["visor"], 0); k.box((0.02, 1.05, 0.28), T(0.55, 0, 1.55), C["visor"], 0)
    k.slab((0.60, -0.70, 0.66), (2.12, 0.70, 0.72), C["wood"], 0.04)
    for s in (-1, 1):
        k.slab((0.58, s * 0.68 - 0.03, 0.66), (2.12, s * 0.68 + 0.03, 1.18), body2, 0)
    k.slab((0.56, -0.70, 0.66), (0.62, 0.70, 1.18), body2, 0); k.slab((2.08, -0.70, 0.66), (2.14, 0.70, 1.18), body2, 0)
    k.soft((0.14, 1.62, 0.17), T(-2.12, 0, 0.58), C["steel"], 0.05); k.soft((0.12, 1.5, 0.15), T(2.2, 0, 0.56), C["steel"], 0.05)
    k.soft((0.06, 0.78, 0.40), T(-2.045, 0, 0.92), C["steel"], 0.02)
    for i in range(4):
        k.slab((-2.09, -0.33, 0.78 + i * 0.09), (-2.07, 0.33, 0.81 + i * 0.09), C["dark"], 0)
    k.soft((0.55, 0.5, 0.4), T(1.0, 0.25, 0.93), C["wood"], 0.02); k.soft((0.5, 0.42, 0.32), T(1.62, -0.22, 0.89), C["coral2"], 0.03)


def piece_pump(k):
    """A round-topped pump, 1.9 m tall, middle at 0.95."""
    k.base = T(0, 0, -0.95)
    k.soft((0.66, 0.50, 0.14), T(0, 0, 0.07), C["dark"], 0.03); k.soft((0.58, 0.42, 1.26), T(0, 0, 0.76), C["coral2"], 0.08, 2)
    k.soft((0.48, 0.03, 0.42), T(0, -0.215, 1.06), C["cream"], 0.01); k.soft((0.40, 0.02, 0.13), T(0, -0.235, 1.15), C["visor"], 0.005)
    k.soft((0.46, 0.02, 0.28), T(0, -0.215, 0.5), C["cream"], 0.01)
    k.tube(0.12, 0.10, T(0, 0, 1.43), C["steel"], 8); k.orb(0.23, T(0, 0, 1.66), C["white"], 12, 8, (1, 0.6, 1), glow=1.9)
    k.pipe((0.31, 0, 1.12), (0.42, 0, 0.62), 0.03, C["dark"], 6); k.pipe((0.42, 0, 0.62), (0.33, 0, 0.36), 0.03, C["dark"], 6); k.soft((0.08, 0.10, 0.24), T(0.33, 0, 1.18), C["steel"], 0.02)


def piece_roof(k):
    """Half of the canopy: 4.0 by 5.0 m. The middle is the middle of the slab."""
    k.box((4.0, 5.0, 0.20), T(0, 0, 0), C["cream"], 0)
    for s in (-1, 1):
        k.box((4.0, 0.08, 0.38), T(0, s * 2.52, 0.02), C["teal"], 0); k.box((4.0, 0.04, 0.05), T(0, s * 2.57, -0.10), C["coral"], 0, glow=1.8)
    k.box((0.08, 5.0, 0.38), T(-2.02, 0, 0.02), C["teal"], 0); k.box((0.04, 5.1, 0.05), T(-2.07, 0, -0.10), C["coral"], 0, glow=1.8)
    for y in (-1.3, 1.3):
        k.slab((-1.3, y - 0.18, -0.14), (1.3, y + 0.18, -0.10), C["white"], 0, glow=3.0)
    k.soft((0.9, 0.7, 0.3), T(0.4, 0.4, 0.24), C["steel"], 0.03)


def piece_post(k):
    k.soft((0.24, 0.24, 3.5), T(0, 0, 0), C["white"], 0.04); k.soft((0.27, 0.27, 0.5), T(0, 0, -0.95), C["coral"], 0.04)


def piece_barrel(k):
    k.tube(0.29, 0.86, T(0, 0, 0), C["rust"], 14)
    for z in (-0.40, -0.14, 0.14, 0.40):
        k.tube(0.305, 0.035, T(0, 0, z), C["coral2"], 14)


def piece_wheel(k):
    wheel(k, Matrix.Identity(4))


def piece_plate(k):
    """A torn, bent sheet."""
    left = [(-0.52, -0.30, 0.10), (-0.30, -0.44, 0.02), (0.02, -0.33, -0.05), (0.06, 0.36, -0.03), (-0.22, 0.30, 0.03), (-0.40, 0.42, 0.09)]
    right = [(0.02, -0.33, -0.05), (0.25, -0.47, 0.03), (0.50, -0.22, 0.16), (0.36, 0.02, 0.11), (0.52, 0.25, 0.18), (0.24, 0.44, 0.05), (0.06, 0.36, -0.03)]
    for ring, c in ((left, C["steel"]), (right, C["teal"])):
        n = len(ring)
        k.add(ring, [tuple(range(n)), tuple(reversed(range(n)))], c)


def piece_chunk(k):
    k.rock(0.5, Matrix.Identity(4), "#6d6560", squash=(1, 0.8, 0.7))


def piece_beam(k):
    k.slab((-0.5, -0.09, -0.06), (0.5, 0.09, 0.06), C["wood2"], 0); k.slab((-0.62, -0.05, -0.03), (-0.5, 0.05, 0.03), C["wood2"], 0)


# name: (builder, places as (x, y, z, turn)). Loose pieces have no place before the blast.
PIECES = {
    "pickup": (piece_pickup, [(1.35, -1.85, 0.85, 0)]),
    "pump": (piece_pump, [(-1.35, 0, 1.15, 0), (1.05, 0, 1.15, 0)]),
    "roofL": (piece_roof, [(-2.2, 0, 3.86, 0)]),
    "roofR": (piece_roof, [(1.8, 0, 3.86, 180)]),
    "post": (piece_post, [(-2.55, 0, 1.95, 0), (2.15, 0, 1.95, 0)]),
    "barrel": (piece_barrel, [(-3.7, 1.35, 0.43, 0), (-3.05, 1.6, 0.43, 30), (-3.4, 0.95, 0.43, 60)]),
    "wheel": (piece_wheel, []), "plate": (piece_plate, []), "chunk": (piece_chunk, []), "beam": (piece_beam, []),
}


# --- the robot: one part per joint, each around the joint it turns on ---------------------


def robot_body(k):
    k.soft((0.44, 0.33, 0.46), T(0, 0, 0.24), C["coral"], 0.08, 2); k.soft((0.22, 0.03, 0.15), T(0, -0.165, 0.28), C["cream"], 0.01)
    k.soft((0.26, 0.10, 0.28), T(0, 0.19, 0.27), C["coral2"], 0.04); k.tube(0.10, 0.08, T(0, 0, 0.49), C["steel"], 9)


def robot_head(k):
    w, h, d = 0.66, 0.50, 0.52
    k.soft((w, d, h), T(0, 0, h / 2), C["white"], 0.10, 2); k.soft((w - 0.15, 0.05, h - 0.17), T(0, -d / 2 - 0.004, h / 2 + 0.005), C["mint"], 0.024, glow=0.55)
    for x, z in ((-0.06, 0.115), (-0.02, 0.10), (0.02, 0.10), (0.06, 0.10), (0.10, 0.125)):
        k.box((0.042, 0.02, 0.028), T(x, -d / 2 - 0.028, z), C["visor"], 0)
    for s in (-1, 1):
        k.tube(0.095, 0.07, T(s * (w / 2 + 0.02), 0, h / 2) @ R("Y", 90), C["coral2"], 10)


def robot_antenna(k):
    k.pipe((0, 0, 0), (0, 0, 0.17), 0.014, C["steel"], 6); k.orb(0.045, T(0, 0, 0.19), C["coral"], 9, 6, glow=1.4)


def robot_shades(k):
    """Sunglasses, drawn in pixels."""
    s = 0.043
    art = ("KKKKKKKKKKKKKKKK", " KWWKKKK KWWKKKK", " KKWWKKK KKWWKKK", " KKKWWKK KKKWWKK", "  KKKKK   KKKKK ")
    for j, row in enumerate(art):
        for i, c in enumerate(row):
            if c != " ":
                k.box((s, 0.03, s), T((i - 7.5) * s, 0, -j * s), "#050607" if c == "K" else C["white"], 0, glow=0.9 if c == "W" else 0)


def robot_upper(k):
    k.orb(0.082, T(0, 0, 0), C["coral2"], 9, 6); k.pipe((0, 0, 0), (0, 0, -0.21), 0.058, C["coral"], 9)


def robot_lower(k):
    k.orb(0.060, T(0, 0, 0), C["coral2"], 8, 5); k.pipe((0, 0, 0), (0, 0, -0.17), 0.052, C["coral"], 9); k.orb(0.072, T(0, 0, -0.21), C["white"], 9, 6)


def robot_thigh(k):
    k.pipe((0, 0, 0.02), (0, 0, -0.19), 0.078, C["coral2"], 9); k.orb(0.080, T(0, 0, -0.19), C["coral2"], 9, 5)


def robot_shin(k):
    k.pipe((0, 0, 0), (0, 0, -0.15), 0.074, C["coral2"], 9); k.soft((0.18, 0.29, 0.12), T(0, -0.05, -0.165), C["white"], 0.045, 2)


def robot_cup(k):
    k.tube(0.056, 0.17, T(0, 0, 0.02), C["cream"], 10, r2=0.072); k.tube(0.074, 0.02, T(0, 0, 0.115), C["wood2"], 10); k.tube(0.066, 0.06, T(0, 0, 0.02), C["wood"], 10, r2=0.070)


ROBOT = {"body": robot_body, "head": robot_head, "antenna": robot_antenna, "shades": robot_shades, "upper": robot_upper, "lower": robot_lower, "thigh": robot_thigh, "shin": robot_shin, "cup": robot_cup}


# --- maps ----------------------------------------------------------------------------------


class Atlas:
    """Gives every face its own rectangle. Bakes use the whole rectangle; the web samples between the middles of its outer texels."""

    def __init__(self, size, density):
        self.size, self.density, self.jobs = size, density, []

    def face(self, points):
        """Remembers a face. Returns the index of the job."""
        o = points[0]
        normal = sum(((a - o).cross(b - o) for a, b in zip(points[1:], points[2:])), Vector())
        u = max((b - a for a, b in zip(points, points[1:] + points[:1])), key=lambda e: e.length).normalized()
        v = normal.normalized().cross(u) if normal.length > 1e-12 else u.orthogonal()
        p = np.array([((q - o).dot(u), (q - o).dot(v)) for q in points])
        p -= p.min(axis=0)
        span = np.maximum(p.max(axis=0), 1e-5)
        cells = [int(min(160, max(2, 2 * round(s * self.density / 2)))) for s in span]
        self.jobs.append((cells, p / span))
        return len(self.jobs) - 1

    def pack(self):
        """Shelves, tallest first. Returns (bake uv, web uv) per job, in 0..1 with v up."""
        order = sorted(range(len(self.jobs)), key=lambda i: (-self.jobs[i][0][1], -self.jobs[i][0][0]))
        x = y = tall = 0
        out = [None] * len(self.jobs)
        for i in order:
            (w, h), p = self.jobs[i]
            if x + w > self.size:
                x, y, tall = 0, y + tall, 0
            tall = max(tall, h)
            if y + h > self.size:
                return None
            corner = np.array([x, y])
            out[i] = ((corner + p * [w, h]) / self.size, (corner + 0.5 + p * [w - 1, h - 1]) / self.size)
            x += w
        self.used = (y + tall) / self.size
        return out


def mesh_of(kit, material, uvs, offset):
    mesh = bpy.data.meshes.new(kit.name)
    mesh.from_pydata([tuple(v) for v in kit.v], [], kit.f)
    mesh.materials.append(material)
    layer = mesh.uv_layers.new(name="bake")
    layer.data.foreach_set("uv", np.concatenate([uvs[offset + i][0] for i in range(len(kit.f))]).astype(np.float32).ravel())
    counts = [len(f) for f in kit.f]
    col = mesh.attributes.new("Col", "FLOAT_COLOR", "CORNER")
    col.data.foreach_set("color", np.repeat(np.array([(*c, 1.0) for c in kit.c], np.float32), counts, axis=0).ravel())
    ob = bpy.data.objects.new(kit.name, mesh)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def paint_material(name, image, texture=None):
    mat = bpy.data.materials.new(name)
    nt = mat.node_tree
    nt.nodes.clear()
    out, bsdf = nt.nodes.new("ShaderNodeOutputMaterial"), nt.nodes.new("ShaderNodeBsdfDiffuse")
    nt.links.new(bsdf.outputs[0], out.inputs["Surface"])
    if texture:
        tex = nt.nodes.new("ShaderNodeTexImage"); tex.image = texture
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Color"])
    else:
        attr = nt.nodes.new("ShaderNodeAttribute"); attr.attribute_name = "Col"
        nt.links.new(attr.outputs["Color"], bsdf.inputs["Color"])
    bake = nt.nodes.new("ShaderNodeTexImage"); bake.image = image
    nt.nodes.active = bake
    return mat


def sky(d):
    """The evening sky, the same one the shader draws. d is a direction in web axes."""
    up = np.clip(d[..., 1], -0.05, 1)
    glow = np.clip(d[..., 0] * -0.42 + d[..., 2] * -0.9, 0, 1)
    top, mid, low = np.array([0.010, 0.026, 0.085]), np.array([0.034, 0.050, 0.125]), np.array([1.05, 0.33, 0.070])
    k = np.exp(-np.maximum(up, 0) * 3.2)[..., None]
    c = top * (1 - k) + mid * k
    c = c + low * (np.exp(-np.maximum(up, 0) * 7.0) * (0.07 + 0.93 * glow ** 3))[..., None]
    return np.where((d[..., 1] < 0)[..., None], np.array([0.02, 0.015, 0.018]), c)


def world_sky():
    w, h = 256, 128
    az, el = np.meshgrid((np.arange(w) + 0.5) / w * 2 * np.pi - np.pi, (np.arange(h) + 0.5) / h * np.pi - np.pi / 2)
    d = np.stack([np.cos(el) * np.sin(az), np.sin(el), -np.cos(el) * np.cos(az)], -1)     # the middle of the picture looks along +y
    img = bpy.data.images.new("sky", w, h, float_buffer=True)
    img.colorspace_settings.name = "Non-Color"
    img.pixels.foreach_set(np.concatenate([sky(d), np.ones((h, w, 1))], -1).astype(np.float32).ravel())
    world = bpy.data.worlds.new("sky")
    nt = world.node_tree
    bg = next(n for n in nt.nodes if n.type == "BACKGROUND")
    env = nt.nodes.new("ShaderNodeTexEnvironment"); env.image = img
    nt.links.new(env.outputs[0], bg.inputs[0])
    bpy.context.scene.world = world
    return bg


def setup(samples):
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == "OPTIX"
    s.cycles.device = "GPU"
    s.cycles.samples = samples
    s.cycles.use_adaptive_sampling = False
    s.cycles.use_denoising = False
    s.cycles.max_bounces = s.cycles.diffuse_bounces = 5
    s.cycles.sample_clamp_indirect = 6
    s.view_settings.view_transform = "Raw"


def lamp(name, kind, where, power, color=(1, 1, 1), radius=0.1, aim=None, size=None):
    data = bpy.data.lights.new(name, kind)
    data.energy, data.color = power, color
    if kind == "AREA":
        data.shape, data.size, data.size_y = "RECTANGLE", *size
    elif kind != "SUN":
        data.shadow_soft_size = radius
    ob = bpy.data.objects.new(name, data)
    ob.location = where
    if aim:
        ob.rotation_euler = (Vector(aim) - Vector(where)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(ob)
    return ob


def bake(objects, images):
    for im in images:
        im.pixels.foreach_set(np.zeros(im.size[0] * im.size[1] * 4, np.float32))
    bpy.ops.object.select_all(action="DESELECT")
    for ob in objects:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, use_clear=False, margin=0)
    out = []
    for im in images:
        a = np.empty(im.size[0] * im.size[1] * 4, np.float32)
        im.pixels.foreach_get(a)
        a = a.reshape(im.size[1], im.size[0], 4)
        rgb, hit = a[..., :3].copy(), a[..., 3] > 0.5
        for _ in range(4):     # fill texels next to a face, so slanted edges do not turn dark
            near = np.zeros_like(rgb); count = np.zeros(hit.shape)
            for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
                h = np.roll(hit, (dy, dx), (0, 1)); near += np.roll(rgb, (dy, dx), (0, 1)) * h[..., None]; count += h
            fill = ~hit & (count > 0)
            rgb[fill] = near[fill] / count[fill][..., None]
            hit |= fill
        out.append(rgb)
    return out


def save(path, rgb, quality):
    """rgb in 0..1, first row at the bottom."""
    import tempfile
    from subprocess import run
    raw = Path(tempfile.gettempdir()) / f"{path.stem}.npy"
    np.save(raw, (np.clip(rgb[::-1], 0, 1) * 255 + 0.5).astype(np.uint8))
    code = "import sys, numpy as np; from PIL import Image; Image.fromarray(np.load(sys.argv[1])).save(sys.argv[2], quality=int(sys.argv[3]), method=6)"
    run(["python", "-c", code, str(raw), str(path), str(quality)], check=True)
    raw.unlink()


def main():
    p = argparse.ArgumentParser()
    p.add_argument("out", type=Path)
    p.add_argument("--samples", type=int, default=256)
    p.add_argument("--no-bake", action="store_true", help="only write the mesh")
    o = p.parse_args(sys.argv[sys.argv.index("--") + 1:])
    out = o.out.resolve()
    out.mkdir(parents=True, exist_ok=True)
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob)
    setup(o.samples)

    # every mesh, as kits
    fixed = Set("set", 5)
    build_store(fixed); build_sign(fixed); build_yard(fixed)
    far = Set("far", 8); build_far(far)
    placed, loose = [], {}
    for name, (make, places) in PIECES.items():
        k = Set(name, 3); make(k); k.base = Matrix.Identity(4); loose[name] = k
        for i, (x, y, z, turn) in enumerate(places):
            copy = Set(f"{name}{i}", 3); copy.base = T(x, y, z) @ R("Z", turn)
            inner = copy.base
            make_at(copy, make, inner)
            placed.append((name, copy))
    robot = {}
    for name, make in ROBOT.items():
        robot[name] = Set(name, 4); make(robot[name])

    # a rectangle of the map for every face, as large as fits
    lit = [fixed] + [k for _, k in placed]
    density = 30.0
    while True:
        atlas = Atlas(SIZE, density)
        starts = []
        for k in lit:
            starts.append(len(atlas.jobs))
            for f in k.f:
                atlas.face([k.v[i] for i in f])
        uvs = atlas.pack()
        if uvs:
            break
        density *= 0.93
    print(f"SET {len(atlas.jobs)} faces, {density:.1f} texels per metre, map {atlas.used:.0%} full")

    # the web mesh
    verts, tris, parts = [], [], {}
    def put(name, kit, job=None):
        first = len(tris)
        for i, f in enumerate(kit.f):
            base = len(verts)
            points = [kit.v[j] for j in f]
            flat = sum(((a - points[0]).cross(b - points[0]) for a, b in zip(points[1:], points[2:])), Vector()).normalized()
            for n, j in enumerate(f):
                v, normal = kit.v[j], kit.n[j] or flat
                uv = uvs[job + i][1][n] if job is not None else (0, 0)
                verts.append((v.x, v.z, -v.y, normal.x, normal.z, -normal.y, *kit.c[i], kit.glow[i], 0.5 + uv[0] / 2, uv[1]))
            tris.extend((base, base + n, base + n + 1) for n in range(1, len(f) - 1))
        parts[name] = [first * 3, (len(tris) - first) * 3]
    put("set", fixed, starts[0]); put("far", far)
    for (name, k), start in zip(placed, starts[1:]):
        parts.setdefault("placed", {})
        put("tmp", k, start); parts["placed"].setdefault(name, []).append(parts.pop("tmp"))
    for name in ("wheel", "plate", "chunk", "beam"):
        put(name, loose[name])
    for name, k in robot.items():
        put("robot_" + name, k)
    gv, gf = build_ground(None)
    first = len(tris)
    base = len(verts)
    for x, y, z in gv:
        e = 0.05
        normal = Vector((lift(x - e, y) - lift(x + e, y), lift(x, y - e) - lift(x, y + e), 2 * e)).normalized()
        verts.append((x, z, -y, normal.x, normal.z, -normal.y, 0, 0, 0, 0, ((x - YARD_AT[0]) / YARD + 0.5) / 2, (y - YARD_AT[1]) / YARD + 0.5))
    for a, b, c, d in gf:
        tris.extend(((base + a, base + b, base + c), (base + a, base + c, base + d)))
    parts["ground"] = [first * 3, (len(tris) - first) * 3]

    V = np.array(verts, np.float32)
    reach = np.where(np.abs(V[:, :3]).max(axis=1) > 32, 512.0, 32.0)   # the horizon is stored coarser than the yard
    packed = np.zeros(len(V), dtype=[("p", "<i2", 3), ("far", "<i2"), ("n", "i1", 4), ("c", "u1", 4), ("uv", "<u2", 2)])
    packed["p"] = np.round(V[:, :3] / reach[:, None] * 32767)
    packed["far"] = np.where(reach > 100, 1, 0)
    packed["n"][:, :3] = np.round(V[:, 3:6] * 127)
    packed["c"][:, :3] = np.round(np.sqrt(np.clip(V[:, 6:9], 0, 1)) * 255)
    packed["c"][:, 3] = np.round(np.clip(V[:, 9] / 4, 0, 1) * 255)
    packed["uv"] = np.round(np.clip(V[:, 10:12], 0, 1) * 65535)
    packed, where = np.unique(packed, return_inverse=True)     # corners that are the same share a vertex
    T3 = where.ravel()[np.array(tris)].astype("<u2")
    assert len(packed) < 65536
    (out / "set.bin").write_bytes(packed.tobytes() + T3.tobytes())
    places = {name: [(round(x, 3), round(z, 3), round(-y, 3), turn) for x, y, z, turn in at] for name, (_, at) in PIECES.items() if at}
    half = {name: [round(float(v), 3) for v in np.abs(np.array([(q.x, q.z, q.y) for q in loose[name].v])).max(axis=0)] for name in loose}
    info = {"vertices": len(packed), "indices": int(T3.size), "near": 32, "far": 512, "yard": [YARD_AT[0], -YARD_AT[1], YARD], "blast": list(BLAST_AT), "scale": SCALE, "parts": parts, "places": places, "half": half}
    (out / "set.json").write_text(json.dumps(info, separators=(",", ":")))
    print("MESH", len(packed), "vertices", len(T3), "triangles", (out / "set.bin").stat().st_size // 1024, "KB")
    if o.no_bake:
        return

    paint = paint_ground()
    rgba = bpy.data.images.new("paint", SIZE, SIZE, float_buffer=True); rgba.colorspace_settings.name = "Non-Color"
    rgba.pixels.foreach_set(np.concatenate([paint, np.ones((SIZE, SIZE, 1))], -1).astype(np.float32).ravel())
    save(out / "paint.webp", np.sqrt(paint), 86)

    images = []
    for name in ("ground", "set"):
        im = bpy.data.images.new("bake_" + name, SIZE, SIZE, float_buffer=True, alpha=True); im.colorspace_settings.name = "Non-Color"
        images.append(im)
    ground_mesh = bpy.data.meshes.new("ground"); ground_mesh.from_pydata(gv, [], gf)
    ground_mesh.materials.append(paint_material("ground", images[0], rgba))
    layer = ground_mesh.uv_layers.new(name="bake")
    layer.data.foreach_set("uv", np.array([((gv[i][0] - YARD_AT[0]) / YARD + 0.5, (gv[i][1] - YARD_AT[1]) / YARD + 0.5) for f in gf for i in f], np.float32).ravel())
    ground = bpy.data.objects.new("ground", ground_mesh); bpy.context.scene.collection.objects.link(ground)
    mat = paint_material("set", images[1])
    static = mesh_of(fixed, mat, uvs, starts[0])
    breaks = [mesh_of(k, mat, uvs, start) for (_, k), start in zip(placed, starts[1:])]

    bg = world_sky()
    warm, cool, red = (1.0, 0.62, 0.30), (0.80, 0.95, 1.0), (1.0, 0.25, 0.16)
    lamps = [lamp(f"roof{x}{y}", "AREA", (x, y, 3.68), 150, cool, aim=(x, y, 0), size=(2.4, 0.4)) for x in (-2.2, 1.8) for y in (-1.3, 1.3)]
    lamps += [lamp(f"store{x}", "AREA", (8.7 + x, 6.3, 2.9), 170, warm, aim=(8.7 + x, 6.3, 0), size=(1.2, 2.6)) for x in (-2.4, 0.0, 2.4)]
    lamps += [lamp("sign", "AREA", (-7.55, 0.15, 6.0), 150, red, aim=(-7.0, -6, 4.5), size=(1.2, 3.6)), lamp("coffee", "AREA", (8.7, 2.95, 4.25), 60, (1.0, 0.66, 0.22), aim=(8.7, -3, 2.5), size=(4.2, 0.9)),
              lamp("drinks", "AREA", (11.75, 3.05, 1.25), 22, (1, 0.9, 0.8), aim=(11.7, 0, 0.9), size=(0.45, 0.9))]
    lamps += [lamp("edge" + str(i), "AREA", at, 34, red, aim=to, size=size) for i, (at, to, size) in enumerate((((-0.2, -2.75, 3.7), (-0.2, -4.5, 0), (7.6, 0.1)), ((8.7, 2.1, 3.2), (8.7, 0.5, 0), (8.6, 0.1))))]

    def join(name, pair, gray=False):
        both = np.concatenate(pair, axis=1)
        both = both.mean(axis=2) if gray else both
        print(name, "p50 %.3f p99 %.3f max %.2f" % (np.percentile(both, 50), np.percentile(both, 99), both.max()))
        return np.sqrt(np.clip(both / SCALE[name], 0, 1))

    save(out / "before.webp", join("before", bake([ground, static] + breaks, images)), 88)
    for ob in breaks + lamps:
        ob.hide_render = True
    save(out / "after.webp", join("after", bake([ground, static], images)), 88)
    bg.inputs[1].default_value = 0
    for link in list(bpy.context.scene.world.node_tree.links):
        if link.to_socket == bg.inputs[0]:
            bpy.context.scene.world.node_tree.links.remove(link)
    bg.inputs[0].default_value = (0, 0, 0, 1)
    rows = []
    for i, z in enumerate(BLAST_AT):
        # as bright as a lamp whose light is 1 on a wall 6 m away
        fire = lamp(f"fire{i}", "POINT", (0, 0, z), 4 * math.pi * 36 * math.pi, radius=(0.9, 1.6, 2.2)[i])
        rows.append(join("blast", bake([ground, static], images), gray=True))
        fire.hide_render = True
    save(out / "blast.webp", np.concatenate(rows[::-1], axis=0), 88)


def make_at(kit, make, place):
    """Runs a builder that sets its own base, and moves what it made."""
    kit.base = Matrix.Identity(4)
    make(kit)
    turn = place.to_3x3()
    kit.v = [place @ v for v in kit.v]
    kit.n = [(turn @ n) if n is not None else None for n in kit.n]
    kit.base = Matrix.Identity(4)


if __name__ == "__main__":
    main()
