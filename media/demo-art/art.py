"""Art for the shared demo kit: characters, props, scenery and ground, rendered large and shrunk in the browser.

blender -b --factory-startup -P art.py -- OUT_DIR sheet,sheet [samples]
Every sheet gives NAME.png (colour) and NAME_mask.png (red = takes the role colour, blue = glows).
"""
import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector, noise

sys.path.insert(0, str(Path(__file__).parent))
import cabin  # noqa: E402
import places  # noqa: E402
from cabin import C, mixc  # noqa: E402
from kit import Kit, R, T, hexc  # noqa: E402

cabin.CAM = Vector((0, -400, 3))
CELL = 2.0       # metres per sprite cell, feet 0.25 above its bottom
PERIOD = 20.0    # metres after which scenery repeats
TINT, GLOW = (1, 0, 0), (1, 0, 1)
W = "#ffffff"


# --- characters -----------------------------------------------------------------


def soft(k, size, m, color, r, mask=(0, 0, 0)):
    """A box with round edges."""
    seg, rings, verts, normals, faces = 32, 16, [], [], []
    half = [s / 2 - r for s in size]
    for j in range(rings + 1):
        t = math.pi * j / rings
        for i in range(seg):
            a = 2 * math.pi * (i + 0.5) / seg
            n = (math.sin(t) * math.cos(a), math.sin(t) * math.sin(a), math.cos(t))
            verts.append(tuple(math.copysign(half[q], n[q]) + r * n[q] for q in range(3))); normals.append(n)
    for j in range(rings):
        for i in range(seg):
            a, b = j * seg + i, j * seg + (i + 1) % seg
            faces.append((a, a + seg, b + seg, b))
    k.add(verts, faces, color, mask=mask, matrix=m, normals=normals)


def head(k, m, s=1.24, eyes="open"):
    k.base = m @ Matrix.Scale(s, 4)
    w, h, d = 0.66, 0.5, 0.5
    soft(k, (w, d, h), T(0, 0, h / 2), C["white"], 0.09)
    soft(k, (w - 0.12, 0.09, h - 0.13), T(0, -d / 2 + 0.01, h / 2 + 0.005), C["visor"], 0.044)
    for side in (-1, 1):
        x = side * 0.12 + 0.03
        if eyes == "hurt":
            for turn in (-45, 45):
                k.box((0.035, 0.03, 0.17), T(x, -d / 2 - 0.035, h / 2 + 0.01) @ R("Y", turn), W, 0, mask=GLOW)
        else:
            k.box((0.105, 0.03, 0.2), T(x, -d / 2 - 0.035, h / 2 + 0.01), W, 0, mask=GLOW)
        k.cyl(0.09, 0.06, T(side * (w / 2 + 0.02), 0, h / 2) @ R("Y", 90), W, 10, mask=TINT)
    k.rod((0.12, 0.08, h), (0.13, 0.08, h + 0.11), 0.016, C["stone"]); k.ball(0.045, T(0.13, 0.08, h + 0.13), W, 8, 6, mask=GLOW)


def limb(k, a, b, c, r):
    k.rod(a, b, r, W, 9, mask=TINT); k.ball(r, T(*b), W, 9, 6, mask=TINT); k.rod(b, c, r * 0.92, W, 9, mask=TINT)


CAPE, LINING = "#d8281f", "#f3dfa2"


def cape(k, pose, phase):
    """Red outside, cream inside, like the bolt of the logo."""
    n, w = 9, 6
    def at(u, s):
        # u runs down the cape, s across it from -1 to 1
        half = 0.2 + 0.2 * u
        if pose == "run":
            wave = 0.075 * u * math.sin(phase * 2 - u * 5.0 + s * 0.6)
            return Vector((s * half, 0.2 + 0.8 * u - 0.05 * s * s, 0.77 - 0.34 * u * u - 0.08 * u + wave))
        if pose == "jump":
            return Vector((s * half * 1.15, 0.2 + 0.62 * u, 0.77 + 0.3 * math.sin(u * 2.4) - 0.05 * u + 0.05 * math.sin(s * 4) * u))
        return Vector((s * half * 1.25, 0.2 + 0.34 * u ** 1.3 + 0.035 * math.cos(s * 7) * u, 0.77 - 0.66 * u))
    for inside in (False, True):
        for i in range(n):
            for j in range(w):
                u0, u1, s0, s1 = i / n, (i + 1) / n, j / w * 2 - 1, (j + 1) / w * 2 - 1
                q = [at(u0, s0), at(u0, s1), at(u1, s1), at(u1, s0)]
                normal = (q[1] - q[0]).cross(q[3] - q[0]).normalized()
                shift = normal * (0.012 if inside else -0.012)
                k.add([p + shift for p in (q if inside else q[::-1])], [(0, 1, 2, 3)], LINING if inside else CAPE, vary=0.02)
    k.rod((-0.2, 0.17, 0.78), (0.2, 0.17, 0.78), 0.05, CAPE, 8)
    for s in (-1, 1):
        k.rod((s * 0.2, 0.17, 0.78), (s * 0.17, -0.13, 0.78), 0.042, CAPE, 8)


def robot(k, x, pose, phase=0.0, eyes="open"):
    run, jump = pose == "run", pose == "jump"
    lift = abs(math.sin(phase)) * 0.05 if run else 0.0
    m = T(x, 0, lift) @ R("Z", 44 if run or jump else 30) @ (R("X", 9) if run else Matrix.Identity(4))
    k.base = m
    if pose != "torso":
        for side in (-1, 1):
            hip = Vector((side * 0.13, 0, 0.36))
            swing = math.cos(phase + (0 if side > 0 else math.pi)) if run else 0
            a = math.radians(48) * swing if run else 0
            bend = math.radians(62) * max(0.0, math.sin(phase + (0 if side > 0 else math.pi))) if run else 0
            if jump:
                a, bend = (math.radians(50), math.radians(70)) if side > 0 else (math.radians(-28), math.radians(45))
            knee = hip + Vector((0, -math.sin(a), -math.cos(a))) * 0.16
            foot = knee + Vector((0, -math.sin(a - bend), -math.cos(a - bend))) * 0.15
            limb(k, hip, knee, foot, 0.095)
            k.box((0.2, 0.31, 0.12), T(foot.x, foot.y - 0.05, foot.z - 0.0) @ R("X", math.degrees(-(a - bend)) * 0.8), C["white"], 0.01)
    soft(k, (0.5, 0.36, 0.44), T(0, 0, 0.58), W, 0.11, mask=TINT)
    k.cyl(0.115, 0.03, T(0, -0.18, 0.58) @ R("X", 90), CAPE, 16, vary=0)
    k.add([(x * 0.17, -0.2, 0.58 + (z - 0.5) * 0.19) for x, z in ((0.25, 1), (-0.42, 0.4), (-0.02, 0.4), (-0.25, 0), (0.42, 0.6), (0.02, 0.6))], [(0, 1, 2, 5), (2, 3, 4, 5)], LINING)
    cape(k, pose, phase)
    for side in (-1, 1):
        shoulder = Vector((side * 0.27, 0, 0.66))
        a = math.radians(50) * -math.cos(phase + (0 if side > 0 else math.pi)) if run else math.radians(8)
        if jump:
            a = math.radians(125 if side > 0 else -40)
        elbow = shoulder + Vector((side * 0.05, -math.sin(a), -math.cos(a))) * 0.15
        hand = elbow + Vector((0, -math.sin(a + 0.9), -math.cos(a + 0.9))) * 0.14
        limb(k, shoulder, elbow, hand, 0.072); k.ball(0.088, T(*hand), C["white"], 9, 6)
    head(k, m @ T(0, 0, 0.8) @ (R("X", -9) if run else Matrix.Identity(4)), eyes=eyes)
    k.base = Matrix.Identity(4)


DOLL = ["head", "chest", "hips", "arm", "forearm", "thigh", "shin"]


def doll(k, part, x):
    """One piece of the robot, with the middle of its bone in the middle of the cell. Limbs hang down."""
    m = T(x, 0, 0.75)
    turned = m @ R("Z", 40)
    if part == "head":
        head(k, turned @ T(0, 0, -0.27), s=1.08)
    k.base = turned
    if part == "chest":
        soft(k, (0.52, 0.38, 0.4), T(0, 0, 0), W, 0.12, mask=TINT)
        k.cyl(0.125, 0.03, T(0, -0.19, 0) @ R("X", 90), CAPE, 16, vary=0)
        k.add([(px * 0.19, -0.21, (pz - 0.5) * 0.21) for px, pz in ((0.25, 1), (-0.42, 0.4), (-0.02, 0.4), (-0.25, 0), (0.42, 0.6), (0.02, 0.6))], [(0, 1, 2, 5), (2, 3, 4, 5)], LINING)
        k.rod((-0.2, 0.17, 0.17), (0.2, 0.17, 0.17), 0.05, CAPE, 8)
        for s in (-1, 1):
            k.rod((s * 0.2, 0.17, 0.17), (s * 0.17, -0.14, 0.17), 0.042, CAPE, 8)
    if part == "hips":
        soft(k, (0.44, 0.34, 0.26), T(0, 0, 0), W, 0.1, mask=TINT); k.box((0.455, 0.355, 0.05), T(0, 0, 0.05), "#59636b", 0); k.box((0.11, 0.05, 0.08), T(0, -0.17, 0.05), C["brass"], 0)
    k.base = m
    if part == "arm":
        k.ball(0.1, T(0, 0, 0.09), C["white"], 14, 9); k.rod((0, 0, 0.09), (0, 0, -0.09), 0.078, W, 14, mask=TINT); k.ball(0.078, T(0, 0, -0.09), W, 14, 9, mask=TINT)
    if part == "forearm":
        k.ball(0.082, T(0, 0, 0.09), "#59636b", 12, 8); k.rod((0, 0, 0.07), (0, 0, -0.05), 0.085, W, 14, mask=TINT, r2=0.1); k.ball(0.112, T(0, 0, -0.1), C["white"], 14, 9); k.ball(0.045, T(0.075, -0.06, -0.05), C["white"], 8, 6)
    if part == "thigh":
        k.ball(0.105, T(0, 0, 0.11), "#59636b", 14, 9); k.rod((0, 0, 0.1), (0, 0, -0.11), 0.098, W, 14, mask=TINT); k.ball(0.098, T(0, 0, -0.11), W, 14, 9, mask=TINT)
    if part == "shin":
        k.ball(0.092, T(0, 0, 0.11), "#59636b", 12, 8); k.rod((0, 0, 0.1), (0, 0, -0.08), 0.09, W, 14, mask=TINT); k.base = m @ R("Z", 40)
        soft(k, (0.23, 0.36, 0.16), T(0, -0.05, -0.11), C["white"], 0.06); k.box((0.235, 0.37, 0.035), T(0, -0.05, -0.18), "#59636b", 0)
    k.base = Matrix.Identity(4)


def fur(k, center, radii, count, color, mask, seed, length=0.17, front=True):
    """Clumps of hair that hang down over an egg."""
    rng = random.Random(seed)
    k.ball(1, T(*center) @ Matrix.Diagonal((*[r * 0.95 for r in radii], 1)), tuple(c * 0.55 for c in hexc(color)), 18, 12, mask=mask)
    for _ in range(count):
        z, a = rng.uniform(-1, 1), rng.uniform(0, 2 * math.pi)
        r = math.sqrt(1 - z * z)
        d = Vector((r * math.cos(a), r * math.sin(a), z))
        if d.y > 0.35:
            continue
        p = Vector(center) + Vector([d[i] * radii[i] for i in range(3)])
        n = Vector([d[i] / radii[i] for i in range(3)]).normalized()
        down = (Vector((rng.uniform(-0.25, 0.25), 0, -1)) - n * n.z * -1)
        down = (down - n * down.dot(n)).normalized() if down.length > 0.01 else Vector((0, 0, -1))
        side = down.cross(n).normalized()
        s = length * rng.uniform(0.7, 1.25)
        tri = [p - side * s * 0.34, p + side * s * 0.34, p + down * s + n * s * 0.32]
        if not cabin.facing(tri):
            tri.reverse()
        tone = rng.uniform(0.74, 1.08)
        k.add(tri, [(0, 1, 2)], tuple(c * tone for c in hexc(color)), mask=mask, normals=[(n + Vector((0, 0, 0.25))).normalized()] * 3)


def brute(k, x):
    k.base = T(x, 0, 0) @ R("Z", 22) @ Matrix.Scale(0.93, 4)
    fur(k, (0, 0, 0.86), (0.6, 0.5, 0.72), 1500, W, TINT, 3)
    fur(k, (0.0, -0.18, 0.68), (0.4, 0.4, 0.42), 500, "#fff7ea", (0.45, 0, 0), 4, 0.13)
    for s in (-1, 1):
        fur(k, (s * 0.63, -0.06, 0.62), (0.19, 0.2, 0.42), 380, W, TINT, 7 + s, 0.14)
        for f in range(3):
            k.cyl(0.035, 0.13, T(s * 0.63 + (f - 1) * 0.08, -0.2, 0.17) @ R("X", 195), "#f3e6bd", 6, r2=0.005)
        fur(k, (s * 0.27, -0.06, 0.17), (0.22, 0.26, 0.2), 260, W, TINT, 11 + s, 0.12)
        for f in range(3):
            k.ball(0.055, T(s * 0.27 + (f - 1) * 0.11, -0.3, 0.05), "#3b2f3a", 7, 5)
        # horns, brows and mismatched eyes
        prev = Vector((s * 0.36, -0.04, 1.36))
        for j in range(6):
            nxt = prev + Vector((s * (0.105 - j * 0.026), 0, 0.03 + j * 0.017))
            k.rod(prev, nxt, 0.088 - j * 0.013, "#f3e6bd" if j % 2 else "#dcc996", 9); prev = nxt
        k.ball(0.125 if s < 0 else 0.105, T(s * 0.19, -0.44, 1.14), "#fff8dc", 14, 9, mask=(0, 0, 0.5)); k.ball(0.055, T(s * 0.19 + 0.03, -0.545, 1.12), "#1b2226", 9, 6)
        k.box((0.3, 0.09, 0.075), T(s * 0.2, -0.52, 1.25) @ R("Y", -24 * s), W, 0, mask=TINT)
    k.box((0.52, 0.1, 0.11), T(0.0, -0.53, 0.89), "#2a1d28", 0)
    for i in range(6):
        low = i in (0, 5)
        k.cyl(0.05 if low else 0.036, 0.19 if low else 0.08, T(-0.215 + i * 0.086, -0.59, 0.94 if low else (0.915 if i % 2 else 0.865)) @ (Matrix.Identity(4) if low or not i % 2 else R("X", 180)), "#fffbe9", 6, r2=0.006)
    k.base = Matrix.Identity(4)


# --- props ----------------------------------------------------------------------


def pillow(k, points, depth, color, mask=(0, 0, 0), m=Matrix.Identity(4), vary=0.0, soft=(1, 0.93, 0.78, 0.5)):
    """A shape cut from a cushion: points run counter-clockwise as seen from the front."""
    n, cx, cz = len(points), sum(p[0] for p in points) / len(points), sum(p[1] for p in points) / len(points)
    rings = [[(cx + (x - cx) * s, -depth * math.sqrt(1 - s * s), cz + (z - cz) * s) for x, z in points] for s in soft]
    verts = [p for ring in rings for p in ring] + [(cx, -depth, cz)]
    faces = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(soft) - 1) for i in range(n)]
    faces += [((len(soft) - 1) * n + i, (len(soft) - 1) * n + (i + 1) % n, len(verts) - 1) for i in range(n)]
    k.add(verts, faces, color, mask=mask, matrix=m, vary=vary)


def heart_points(n=40):
    pts = []
    for i in range(n):
        t = 2 * math.pi * i / n
        pts.append((16 * math.sin(t) ** 3 / 34, (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 30 + 0.55))
    return pts[::-1]


def plank(k, a, b, m, color):
    k.base = m
    k.slab(a, b, color, 0.14)
    k.base = Matrix.Identity(4)


def p_flag(k, m):
    k.base = m
    k.rod((-0.3, 0, 0), (-0.3, 0, 1.0), 0.028, C["white"], 8); k.ball(0.045, T(-0.3, 0, 1.01), C["brass"], 8, 6); k.rock(0.1, T(-0.3, 0, 0.02), C["stone"])
    n = 14
    top = lambda u: Vector((-0.28 + 0.66 * u, 0.07 * math.sin(u * 7.0) - 0.05 * u, 0.97 - 0.05 * u + 0.025 * math.sin(u * 6)))
    for i in range(n):
        a, b = top(i / n), top((i + 1) / n)
        h0, h1 = 0.44 * (1 - 0.15 * i / n), 0.44 * (1 - 0.15 * (i + 1) / n)
        k.add([a, b, b - Vector((0, 0, h1)), a - Vector((0, 0, h0))], [(0, 3, 2, 1)], W, mask=TINT)
    k.base = Matrix.Identity(4)


def p_rock(k, m):
    k.base = m @ Matrix.Scale(1.0, 4)
    k.rock(0.62, T(-0.12, 0, 0.36), "#8d9a9c", squash=(1, 0.8, 1.0)); k.rock(0.42, T(0.48, -0.15, 0.2), "#76858a", squash=(1, 0.8, 0.9)); k.rock(0.2, T(-0.68, -0.25, 0.08), "#76858a")
    for i in range(26):
        a = k.rng.uniform(-2.9, -0.3)
        k.ball(0.06, T(-0.12 + 0.5 * math.cos(a), 0.4 * math.sin(a) - 0.05, 0.75 + k.rng.uniform(-0.1, 0.12)), C["grass"], 6, 4, vary=0.2)
    k.base = Matrix.Identity(4)


def p_crate(k, m):
    m = m @ T(0, 0, 0.5) @ R("Z", 24)
    k.base = m
    k.box((0.76, 0.76, 0.86), Matrix.Identity(4), C["dark"], 0)
    for face in range(4):
        f = m @ R("Z", 90 * face)
        for i in range(4):
            plank(k, (-0.38 + i * 0.19, -0.415, -0.44), (-0.38 + i * 0.19 + 0.18, -0.38, 0.44), f, C["honey2"])
        for z in (-0.44, 0.31):
            plank(k, (-0.43, -0.46, z), (0.43, -0.415, z + 0.13), f, C["honey"])
        k.base = f @ T(0, -0.435, 0) @ R("Y", 45)
        k.box((0.12, 0.035, 0.98), Matrix.Identity(4), C["honey"], 0.05)
    for i in range(4):
        plank(k, (-0.42 + i * 0.212, -0.42, 0.44), (-0.42 + i * 0.212 + 0.2, 0.42, 0.485), m, C["honey"])
    k.base = Matrix.Identity(4)


def p_coin(k, m):
    ring = [(0.5 * math.cos(2 * math.pi * i / 32), 0.5 + 0.5 * math.sin(2 * math.pi * i / 32)) for i in range(32)]
    m = m @ R("Z", 18)
    k.base = m
    k.cyl(0.5, 0.13, T(0, 0, 0.5) @ R("X", 90), "#d98a26", 32, vary=0)
    pillow(k, ring, 0.06, "#ffc93c", m=T(0, -0.065, 0), soft=(1, 0.95, 0.9))
    k.cyl(0.38, 0.02, T(0, -0.125, 0.5) @ R("X", 90), "#f0a92c", 32, vary=0)
    star = [((0.27 if i % 2 == 0 else 0.12) * math.cos(math.pi / 2 + math.pi * i / 5), 0.5 + (0.27 if i % 2 == 0 else 0.12) * math.sin(math.pi / 2 + math.pi * i / 5)) for i in range(10)]
    pillow(k, star, 0.08, "#fff0a8", m=T(0, -0.13, 0))
    k.base = Matrix.Identity(4)


def p_tree(k, m):
    k.base = m
    k.rod((0, 0, 0), (0.03, 0, 0.42), 0.085, C["bark"], 9); k.rod((0.02, 0, 0.3), (0.2, -0.05, 0.52), 0.04, C["bark"], 7)
    for i, (x, y, z, r) in enumerate(((0, 0, 0.72, 0.3), (-0.24, -0.06, 0.58, 0.23), (0.25, -0.04, 0.6, 0.23), (0.05, -0.18, 0.56, 0.22), (-0.1, 0.0, 0.84, 0.2), (0.16, -0.05, 0.83, 0.18))):
        fur(k, (x, y, z), (r, r, r * 0.86), 330, "#74a854", TINT, 30 + i, 0.09)
    k.base = Matrix.Identity(4)


def p_chest(k, m, opened=False):
    k.base = m @ R("Z", 20)
    k.box((1.2, 0.72, 0.56), T(0, 0, 0.3), C["honey2"], 0.03)
    for i in range(3):
        k.box((1.215, 0.735, 0.012), T(0, 0, 0.14 + i * 0.15), C["bark"], 0)
    for x in (-0.55, 0, 0.55):
        k.box((0.13, 0.77, 0.6), T(x, 0, 0.31), C["brass"], 0.02)
    n = 10
    for i in range(n):
        a, b = math.pi * i / n, math.pi * (i + 1) / n
        for x0, x1, col, r in ((-0.6, 0.6, C["honey"], 0.36), (-0.615, -0.485, C["brass"], 0.385), (-0.065, 0.065, C["brass"], 0.385), (0.485, 0.615, C["brass"], 0.385)):
            p, q = (-r * math.cos(a), 0.6 + r * 0.95 * math.sin(a)), (-r * math.cos(b), 0.6 + r * 0.95 * math.sin(b))
            k.add([(x0, *p), (x1, *p), (x1, *q), (x0, *q)], [(0, 1, 2, 3)], col, vary=0.03)
    for x in (-0.6, 0.6):
        k.cyl(0.36, 0.01, T(x, 0, 0.6) @ R("Y", 90) @ Matrix.Diagonal((0.95, 1, 1, 1)), C["honey2"], 20)
    k.box((0.24, 0.08, 0.26), T(0, -0.4, 0.55), "#ffd873", 0); k.box((0.06, 0.03, 0.11), T(0, -0.45, 0.53), C["dark"], 0)
    k.base = Matrix.Identity(4)


def p_spikes(k, m):
    k.base = m
    k.box((2.5, 0.6, 0.14), T(0, 0, 0.07), "#4a4650", 0.02)
    for row, y in enumerate((0.14, -0.14)):
        for i in range(4):
            x = -0.93 + i * 0.62 + row * 0.02 - 0.0
            k.cyl(0.25, 0.9 - row * 0.12, T(x + (0.31 if row == 0 and i < 3 else 0), y, 0.14 + (0.9 - row * 0.12) / 2), "#dfe6ea", 4, r2=0.004, vary=0.04)
    k.base = Matrix.Identity(4)


def p_speaker(k, m):
    k.base = m @ R("Z", 18)
    k.box((0.7, 0.5, 1.0), T(0, 0, 0.5), "#6b4a3b", 0); k.box((0.62, 0.03, 0.92), T(0, -0.255, 0.5), "#23262b", 0)
    for z, r in ((0.32, 0.24), (0.74, 0.14)):
        k.cyl(r, 0.04, T(0, -0.28, z) @ R("X", 90), "#c9cdbf", 24, vary=0); k.cyl(r * 0.84, 0.045, T(0, -0.285, z) @ R("X", 90), "#3a3f46", 24, vary=0); k.ball(r * 0.42, T(0, -0.29, z), "#f0a04a", 14, 8, squash=(1, 0.5, 1))
    k.base = Matrix.Identity(4)


def p_bolt(k, m):
    pts = [(0.12, 1.0), (-0.3, 0.42), (-0.03, 0.42), (-0.2, 0.0), (0.32, 0.6), (0.04, 0.6), (0.3, 1.0)]
    dense = [(a[0] + (b[0] - a[0]) * t / 3, a[1] + (b[1] - a[1]) * t / 3) for a, b in zip(pts, pts[1:] + pts[:1]) for t in range(3)]
    k.base = m
    k.add([(x, 0.05, z) for x, z in pts] + [(x, -0.09, z) for x, z in pts], [(7, 8, 9), (7, 9, 11), (9, 10, 11), (7, 11, 12), (7, 12, 13)][:0] + [tuple(range(7, 14))] + [(i, (i + 1) % 7, 7 + (i + 1) % 7, 7 + i) for i in range(7)], "#ffd23c", mask=(0, 0, 0.6))
    k.base = Matrix.Identity(4)


def p_heart(k, m):
    pillow(k, heart_points(), 0.24, "#ff5d57", m=m @ R("Z", 12), soft=(1, 0.97, 0.88, 0.7, 0.45))
    k.ball(0.06, m @ T(-0.2, -0.27, 0.76) @ Matrix.Diagonal((1, 0.4, 1.3, 1)), "#ffe4dd", 9, 6)


def p_sword(k, m):
    """Lies along x: the handle at 0, the tip at 1.7."""
    k.base = m @ T(-0.85, 0, 0.6)
    k.add([(0.2, 0, 0.075), (0.2, -0.045, 0), (0.2, 0, -0.075), (1.5, 0, 0.065), (1.5, -0.04, 0), (1.5, 0, -0.065), (1.72, 0, 0)], [(1, 4, 3, 0), (2, 5, 4, 1), (4, 6, 3), (5, 6, 4)], W, mask=TINT)
    k.rod((0, 0, 0), (0.18, 0, 0), 0.035, "#6b3f2d", 8); k.ball(0.05, T(-0.02, 0, 0), C["brass"], 9, 6); k.rod((0.19, 0, -0.17), (0.19, 0, 0.17), 0.036, C["brass"], 8)
    k.ball(0.045, T(0.19, -0.03, 0), C["coral"], 8, 6)
    k.base = Matrix.Identity(4)


def p_barrel(k, m):
    """Seen from its end, so that it can roll."""
    k.base = m
    k.cyl(0.5, 0.5, T(0, 0.1, 0.5) @ R("X", 90), C["honey2"], 28, vary=0); k.cyl(0.505, 0.09, T(0, -0.15, 0.5) @ R("X", 90), "#6d7580", 28, vary=0); k.cyl(0.43, 0.03, T(0, -0.19, 0.5) @ R("X", 90), C["bark"], 28, vary=0)
    for i in range(6):
        x = -0.36 + i * 0.144
        h = math.sqrt(max(0.01, 0.42 ** 2 - max(abs(x - 0.065), abs(x + 0.065)) ** 2))
        k.box((0.132, 0.03, 2 * h), T(x, -0.21, 0.5), C["honey"], 0.16)
    k.box((0.78, 0.035, 0.12), T(0, -0.235, 0.5) @ R("Y", 32), C["honey2"], 0.03); k.cyl(0.05, 0.05, T(0.17, -0.25, 0.7) @ R("X", 90), "#3a2a26", 12)
    k.base = Matrix.Identity(4)


def p_cannon(k, m):
    """The muzzle points up to the right."""
    tube = m @ T(-0.08, 0, 0.62) @ R("Y", 52)
    k.base = tube
    steps = [(-0.42, 0.24), (-0.34, 0.31), (-0.1, 0.31), (0.3, 0.27), (0.72, 0.25), (0.76, 0.31), (0.9, 0.31)]
    for (z0, r0), (z1, r1) in zip(steps, steps[1:]):
        k.cyl(r0, z1 - z0, T(0, 0, (z0 + z1) / 2), "#4d5a6b", 26, r2=r1, vary=0)
    k.ball(0.1, T(0, 0, -0.5), "#4d5a6b", 12, 8); k.cyl(0.25, 0.02, T(0, 0, 0.9), "#0d1118", 26, vary=0)
    for z in (-0.12, 0.34):
        k.cyl(0.315 if z < 0 else 0.29, 0.06, T(0, 0, z), C["brass"], 26, vary=0)
    k.base = m
    k.box((1.1, 0.3, 0.16), T(-0.22, 0.1, 0.36) @ R("Y", -14), C["honey2"], 0.04)
    for y in (0.24, -0.34):
        k.base = m @ T(-0.02, y, 0.36)
        k.cyl(0.36, 0.09, R("X", 90), C["honey"], 26, vary=0); k.cyl(0.29, 0.1, R("X", 90), C["bark"], 26, vary=0)
        for i in range(4):
            k.box((0.6, 0.11, 0.07), R("Y", 45 * i), C["honey"], 0.05)
        k.cyl(0.09, 0.14, R("X", 90), C["brass"], 14, vary=0)
    k.base = Matrix.Identity(4)


def p_glove(k, m):
    """A boxing glove that points to the right."""
    k.base = m @ T(0, 0, 0.45)
    k.ball(0.42, T(0.2, 0, 0.0), "#e03a34", 22, 14, squash=(1, 0.8, 0.9), vary=0); k.ball(0.34, T(-0.12, 0, 0.0), "#e03a34", 18, 12, squash=(1, 0.8, 0.9), vary=0)
    k.ball(0.17, T(0.1, -0.24, 0.24) @ R("Y", 20), "#ee5148", 14, 10, squash=(1.7, 0.8, 0.8), vary=0)
    k.cyl(0.3, 0.3, T(-0.5, 0, 0) @ R("Y", 90), "#fff3df", 20, r2=0.27, vary=0); k.cyl(0.31, 0.07, T(-0.5, 0, 0) @ R("Y", 90), "#c02a28", 20, vary=0)
    k.base = Matrix.Identity(4)


def p_sandbag(k, m):
    k.base = m
    k.cyl(0.33, 1.05, T(0, 0, 0.6), "#b7503f", 24, vary=0); k.ball(0.33, T(0, 0, 0.09), "#a34435", 24, 10, squash=(1, 1, 0.3), vary=0); k.ball(0.33, T(0, 0, 1.12), "#a34435", 24, 10, squash=(1, 1, 0.35), vary=0)
    for z in (0.28, 0.92):
        k.cyl(0.337, 0.07, T(0, 0, z), "#f0dfb8", 24, vary=0)
    for i in range(3):
        a = math.radians(-100 + i * 120)
        k.rod((0.24 * math.cos(a), 0.24 * math.sin(a), 1.17), (0, 0, 1.44), 0.018, "#aeb8c4", 6)
    k.ball(0.05, T(0, 0, 1.45), "#aeb8c4", 10, 7)
    k.box((0.22, 0.03, 0.2), T(0.03, -0.325, 0.62) @ R("Y", 8), "#8f3a2d", 0.04)
    k.base = Matrix.Identity(4)


def arch(k, w, h, y, color, r=0.5):
    """A flat shape with a round top."""
    pts = [(-w / 2, 0), (w / 2, 0)] + [(w / 2 * math.cos(math.pi * i / 14), h - w / 2 * r * 2 + w * r * math.sin(math.pi * i / 14)) for i in range(15)]
    k.add([(x, y, z) for x, z in pts], [tuple(range(len(pts)))], color)


def p_door(k, m, opened=False):
    k.base = m
    for s in (-1, 1):
        for i in range(5):
            k.box((0.17, 0.4, 0.21), T(s * 0.5, 0, 0.11 + i * 0.215), "#8d86a0", 0.1)
    for i in range(9):
        a = math.pi * (i + 0.5) / 9
        k.box((0.18, 0.4, 0.2), T(0.5 * math.cos(a), 0, 1.06 + 0.44 * math.sin(a)) @ R("Y", 90 - math.degrees(a)), "#9a93ae", 0.1)
    arch(k, 0.86, 1.44, 0.12, "#0b0d14" if opened else C["bark"])
    k.base = m @ (T(-0.41, 0.0, 0) @ R("Z", -68) @ T(0.41, 0, 0) if opened else Matrix.Identity(4))
    for i in range(5):
        x = -0.33 + i * 0.165
        k.box((0.15, 0.07, 1.06 + 0.4 * math.sqrt(max(0, 1 - (x / 0.43) ** 2)) * 0.9), T(x, 0.04, (1.06 + 0.36 * math.sqrt(max(0, 1 - (x / 0.43) ** 2))) / 2), C["honey2"], 0.12)
    for z in (0.3, 1.0):
        k.box((0.84, 0.03, 0.08), T(0, -0.01, z), "#4d5a6b", 0)
    k.ball(0.055, T(0.28, -0.05, 0.62), C["brass"], 10, 7)
    k.base = Matrix.Identity(4)


def p_chest_open(k, m):
    k.base = m @ R("Z", 20)
    k.box((1.2, 0.72, 0.5), T(0, 0, 0.27), C["honey2"], 0.03)
    for x in (-0.55, 0, 0.55):
        k.box((0.13, 0.77, 0.54), T(x, 0, 0.28), C["brass"], 0.02)
    k.box((1.06, 0.6, 0.02), T(0, 0, 0.525), "#2a1d18", 0)
    for _ in range(70):
        x, y = k.rng.uniform(-0.48, 0.48), k.rng.uniform(-0.26, 0.24)
        k.cyl(0.08, 0.025, T(x, y, 0.55 + 0.13 * (1 - (x / 0.55) ** 2) * k.rng.uniform(0.4, 1)) @ R("X", k.rng.uniform(-40, 40)) @ R("Y", k.rng.uniform(-40, 40)), "#ffc93c", 12, vary=0.1, mask=(0, 0, 0.25))
    k.box((1.2, 0.1, 0.56), T(0, 0.42, 0.8) @ R("X", -12), C["honey"], 0.03); k.box((1.04, 0.02, 0.42), T(0, 0.36, 0.8) @ R("X", -12), C["bark"], 0)
    for x in (-0.55, 0, 0.55):
        k.box((0.13, 0.13, 0.6), T(x, 0.42, 0.8) @ R("X", -12), C["brass"], 0.02)
    k.box((0.24, 0.06, 0.16), T(0, -0.39, 0.42), "#ffd873", 0)
    k.base = Matrix.Identity(4)


def p_key(k, m):
    k.base = m @ T(0, 0, 0.3)
    ring = [Vector((-0.42 + 0.2 * math.cos(2 * math.pi * i / 20), 0, 0.2 * math.sin(2 * math.pi * i / 20))) for i in range(20)]
    for a, b in zip(ring, ring[1:] + ring[:1]):
        k.rod(a, b, 0.06, "#ffc93c", 8, vary=0)
    k.rod((-0.24, 0, 0), (0.6, 0, 0), 0.055, "#ffc93c", 8, vary=0); k.ball(0.075, T(-0.2, 0, 0), "#ffd873", 10, 7)
    for x, h in ((0.36, 0.2), (0.52, 0.25)):
        k.box((0.1, 0.07, h), T(x, 0, -h / 2), "#ffc93c", 0)
    k.base = Matrix.Identity(4)


def p_shield(k, m):
    k.base = m
    pts = [(0, 0)] + [(0.46 * math.sin(u * math.pi / 2) ** 0.7, 0.62 * u ** 1.5) for u in (0.25, 0.5, 0.75, 1)] + [(0.46, 0.95), (0.24, 0.92), (0, 1.0), (-0.24, 0.92), (-0.46, 0.95)] + [(-0.46 * math.sin(u * math.pi / 2) ** 0.7, 0.62 * u ** 1.5) for u in (1, 0.75, 0.5, 0.25)]
    pillow(k, pts, 0.14, "#dfe6ea", soft=(1, 0.96, 0.9)); pillow(k, [(x * 0.84, 0.52 + (z - 0.52) * 0.84) for x, z in pts], 0.12, W, mask=TINT, m=T(0, -0.09, 0), soft=(1, 0.9, 0.7, 0.4))
    k.box((0.09, 0.05, 0.66), T(0, -0.21, 0.52), "#f3dfa2", 0); k.box((0.56, 0.05, 0.09), T(0, -0.21, 0.62), "#f3dfa2", 0)
    k.base = Matrix.Identity(4)


def p_ship(k, m):
    """A small spaceship that flies to the right."""
    k.base = m @ T(0, 0, 0.6) @ R("X", -14)
    hull = [(-0.6, 0.15), (-0.45, 0.25), (-0.1, 0.3), (0.3, 0.24), (0.58, 0.13), (0.78, 0.02)]
    for (x0, r0), (x1, r1) in zip(hull, hull[1:]):
        k.cyl(r0, x1 - x0, T((x0 + x1) / 2, 0, 0) @ R("Y", 90), C["white"], 22, r2=r1, vary=0)
    k.ball(0.2, T(0.18, -0.08, 0.14), "#6fd3ff", 18, 12, squash=(1.5, 0.9, 0.9), vary=0, mask=(0, 0, 0.35))
    for s in (-1, 1):
        k.add([(0.12, 0, s * 0.18), (-0.42, 0, s * 0.18), (-0.72, -0.06, s * 0.6), (-0.5, -0.06, s * 0.6)] + [(0.12, -0.1, s * 0.18), (-0.42, -0.1, s * 0.18), (-0.72, -0.12, s * 0.6), (-0.5, -0.12, s * 0.6)], [(4, 5, 6, 7) if s < 0 else (7, 6, 5, 4), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], W, mask=TINT)
        k.cyl(0.05, 0.4, T(-0.52, -0.09, s * 0.6) @ R("Y", 90), C["white"], 10, vary=0)
    k.cyl(0.17, 0.12, T(-0.65, 0, 0) @ R("Y", 90), "#4d5a6b", 18, r2=0.13, vary=0); k.cyl(0.12, 0.02, T(-0.715, 0, 0) @ R("Y", 90), "#ffb14a", 18, vary=0, mask=(0, 0, 1))
    k.base = Matrix.Identity(4)


def p_server(k, m):
    k.base = m @ R("Z", 22)
    k.box((0.72, 0.62, 1.2), T(0, 0, 0.62), "#39414b", 0)
    for i in range(6):
        z = 0.16 + i * 0.185
        k.box((0.62, 0.04, 0.15), T(0, -0.32, z), "#596470", 0.05); k.box((0.3, 0.02, 0.05), T(0.1, -0.345, z), "#20262d", 0)
        for j, c in enumerate(("#59f0a0", "#59f0a0" if i % 2 else "#ffb14a")):
            k.ball(0.022, T(-0.25 + j * 0.07, -0.345, z), c, 7, 5, mask=(0, 0, 1))
    k.base = Matrix.Identity(4)


def p_screen(k, m):
    k.base = m @ R("Z", 14)
    k.box((1.5, 0.12, 0.92), T(0, 0, 0.72), "#2b323a", 0); k.box((1.38, 0.02, 0.8), T(0, -0.07, 0.72), W, 0, mask=(1, 0, 0.7)); k.box((0.4, 0.01, 0.08), T(-0.42, -0.085, 1.0), "#ffffff", 0, mask=(0, 0, 1))
    k.box((0.2, 0.1, 0.3), T(0, 0.04, 0.16), "#aeb8c4", 0); k.box((0.7, 0.4, 0.05), T(0, 0, 0.025), "#aeb8c4", 0)
    k.base = Matrix.Identity(4)


def p_flask(k, m):
    k.base = m
    k.ball(0.42, T(0, 0, 0.42), W, 24, 16, mask=(1, 0, 0.35), vary=0); k.ball(0.09, T(-0.18, -0.34, 0.58), "#ffffff", 10, 7, mask=(0, 0, 0.8), vary=0)
    k.cyl(0.14, 0.36, T(0, 0, 0.92), "#dcecf2", 18, vary=0); k.cyl(0.18, 0.06, T(0, 0, 1.08), "#dcecf2", 18, vary=0); k.cyl(0.12, 0.16, T(0, 0, 1.17), C["bark"], 14, r2=0.15, vary=0)
    for i in range(5):
        k.ball(0.035, T(-0.05 + 0.07 * (i % 3), -0.4 + 0.02 * i, 0.3 + 0.09 * i), "#ffffff", 7, 5, mask=(0, 0, 0.6))
    k.base = Matrix.Identity(4)


PROPS = [p_flag, p_rock, p_crate, p_coin, p_tree, p_heart, p_chest, p_spikes, p_speaker, p_bolt, p_sword, p_barrel, p_cannon, p_glove, p_sandbag,
         p_door, lambda k, m: p_door(k, m, True), p_chest_open, p_key, p_shield, p_ship, p_server, p_screen, p_flask]


# --- scenery --------------------------------------------------------------------


def around(x, scale, z=0.0):
    """Noise that comes back to where it started after one period."""
    a = 2 * math.pi * x / PERIOD
    return noise.noise((math.cos(a) * scale, math.sin(a) * scale, z))


def every(x):
    return [x - PERIOD, x, x + PERIOD] if x < 2 or x > PERIOD - 2 else [x]


def sheet_night0(mat):
    """Far mountains with snow in the light of the moon."""
    k = Kit("peaks", 3)
    nx, ny = 150, 26
    def z(x, y):
        ridge = 2.7 + 1.5 * around(x, 1.1, 2) + 1.1 * around(x, 2.6, 5) + 0.7 * around(x, 6, 8)
        side = 1 - abs(y - 3) / 3.2
        crag = 1.1 * abs(around(x + y * 0.5, 3.4, y * 0.35)) + 0.45 * abs(around(x - y * 0.7, 7, y * 0.6 + 4))
        return max(-0.3, ridge * side ** 0.9 - crag * (0.35 + 0.7 * side)) if side > 0 else -0.3
    grid = [[Vector((-1 + (PERIOD + 2) * i / nx, j * 0.24, z(-1 + (PERIOD + 2) * i / nx, j * 0.24))) for i in range(nx + 1)] for j in range(ny)]
    for j in range(ny - 1):
        for i in range(nx):
            for tri in ((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1]), (grid[j][i], grid[j + 1][i + 1], grid[j + 1][i])):
                n = (tri[1] - tri[0]).cross(tri[2] - tri[0]).normalized()
                h = sum(p.z for p in tri) / 3
                snow = h > 1.5 + 0.5 * around(tri[0].x, 9, 1) and n.z > 0.42
                k.add(tri, [(0, 1, 2)], "#dfe9f5" if snow else mixc(hexc("#3c5068"), hexc("#5a6f88"), k.rng.random()))
    k.build(mat)


def cone_tree(k, x, y, z, h, r, tone):
    for t in range(4):
        u = t / 4
        k.cyl(r * (1 - u * 0.85), h * 0.42, T(x, y, z + h * (0.16 + u * 0.72)) @ R("Z", k.rng.uniform(0, 60)), tuple(c * tone for c in hexc("#2f6353")), 7, r2=r * 0.08, vary=0.12)


def sheet_night1(mat):
    """Hills covered in forest."""
    k = Kit("hills", 4)
    hill = lambda x, y: 1.0 + 0.75 * around(x, 0.9, 3) + 0.35 * around(x, 2.2, 6) - 0.16 * abs(y - 3.2) - 0.35
    for j in range(9):
        for i in range(110):
            x0, x1, y0, y1 = -1 + i * 0.2, -0.8 + i * 0.2, j * 0.8 - 2.2, j * 0.8 - 1.4
            k.add([(x0, y0, hill(x0, y0) - 0.1), (x1, y0, hill(x1, y0) - 0.1), (x1, y1, hill(x1, y1) - 0.1), (x0, y1, hill(x0, y1) - 0.1)], [(0, 1, 2, 3)], "#173029")
    k.slab((-2, 4.9, -1), (PERIOD + 2, 5, 0.6), "#173029")
    rng = random.Random(5)
    for _ in range(620):
        x, y = rng.uniform(0, PERIOD), rng.uniform(-2, 4.2)
        h, tone = rng.uniform(0.5, 0.95), rng.uniform(0.7, 1.2)
        for q in every(x):
            cone_tree(k, q, y, hill(q, y) - 0.15, h, h * 0.27, tone)
    k.build(mat)


def sheet_night2(mat):
    """The edge of the forest: big pines, a meadow and a cabin where somebody is still awake."""
    trunk, k = Kit("trunks", 1), Kit("needles", 2)
    spots = [(0.6, 2.7, 0.0), (1.9, 3.6, 1.2), (3.0, 2.1, -0.3), (4.6, 3.1, 0.9), (8.7, 2.9, 0.6), (9.9, 4.1, 1.4), (10.9, 2.4, -0.2), (12.7, 3.3, 0.8), (15.0, 2.2, 0.2), (16.2, 3.8, 1.3), (17.5, 2.9, 0.3), (18.8, 2.0, -0.5)]
    for i, (x, h, y) in enumerate(spots):
        for q in every(x):
            cabin.pine(k, trunk, q, y, h, h * 0.27, 60 + i)
    g = Kit("meadow", 9)
    top = lambda x: 0.3 + 0.13 * around(x, 1.4, 2) + 0.06 * around(x, 4, 7)
    for i in range(220):
        x0, x1 = -1 + i * 0.1, -0.9 + i * 0.1
        g.add([(x0, -1.2, -0.3), (x1, -1.2, -0.3), (x1, 0.4, top(x1)), (x0, 0.4, top(x0))], [(0, 1, 2, 3)], "#33573f")
    rng = random.Random(4)
    for _ in range(4200):
        x = rng.uniform(-0.5, PERIOD + 0.5); u = rng.random(); s = rng.uniform(0.05, 0.13)
        rng2 = random.Random(int((x % PERIOD) * 1000))
        p = Vector((x, -1.2 + 1.6 * u, -0.3 + (top(x) + 0.3) * u))
        g.add([p + Vector((-0.02, -0.02, 0)), p + Vector((0.02, -0.02, 0)), p + Vector((rng.uniform(-0.05, 0.05), -0.05, s))], [(0, 1, 2)], tuple(c * rng2.uniform(0.8, 1.5) for c in hexc("#3f6d47")), normals=[(0, -0.3, 1)] * 3)
    # cabin
    m = T(6.6, 0.7, 0.24) @ R("Z", -24)
    g.base = m
    g.box((1.15, 0.9, 0.62), T(0, 0, 0.31), C["red2"], 0.03)
    for i in range(9):
        g.box((0.012, 0.92, 0.62), T(-0.54 + i * 0.135, 0, 0.31), "#7a2f2a", 0)
    for s in (-1, 1):
        g.box((1.42, 0.72, 0.06), T(0, s * 0.29, 0.83) @ R("X", -s * 42), C["slate2"], 0.04)
        g.add([(s * 0.575, -0.45, 0.62), (s * 0.575, 0.45, 0.62), (s * 0.575, 0, 1.03)], [(0, 1, 2) if s > 0 else (0, 2, 1)], C["red2"])
    g.box((0.18, 0.18, 0.55), T(0.3, 0.18, 1.02), C["stone2"], 0.04)
    for x in (-0.3, 0.32):
        g.box((0.25, 0.04, 0.25), T(x, -0.46, 0.36), C["cream"], 0); g.box((0.19, 0.05, 0.19), T(x, -0.465, 0.36), "#ffb347", 0, mask=(0, 0, 1)); g.box((0.02, 0.055, 0.19), T(x, -0.468, 0.36), C["cream"], 0)
    g.box((0.2, 0.05, 0.4), T(0.02, -0.46, 0.2), "#5a3325", 0)
    g.base = Matrix.Identity(4)
    for i in range(8):
        x = 12.9 + i * 0.42 - 0.6
        g.box((0.06, 0.05, 0.4), T(x, -0.4, 0.28), C["wood"], 0.1)
        if i < 7:
            for z in (0.27, 0.4):
                g.rod((x, -0.42, z), (x + 0.42, -0.42, z), 0.018, C["wood"], 5)
    k.build(mat); trunk.build(mat); g.build(mat)


def sheet_groundnight(mat):
    """Earth cut open under a line of grass."""
    k, rng = Kit("soil", 6), random.Random(6)
    k.slab((-30, 0, -9), (PERIOD + 30, 0.3, 0), "#3f3238", 0)
    for _ in range(620):
        x, z = rng.uniform(0, PERIOD), -0.12 - 2.6 * rng.random() ** 1.3
        r = rng.uniform(0.05, 0.2) * (0.7 + 0.5 * -z / 2.5)
        col = rng.choice(["#574751", "#4b3d47", "#665661", "#594a4c"])
        for q in every(x):
            k.rock(r, T(q, 0.02, z) @ R("Y", rng.uniform(0, 180)), col, squash=(1, 0.5, 0.62))
    for _ in range(26):
        x = rng.uniform(0, PERIOD); p = Vector((x, -0.03, -0.05))
        for j in range(5):
            q = p + Vector((rng.uniform(-0.12, 0.12), 0, -0.12))
            k.rod(p, q, 0.02 - j * 0.003, "#7d6256", 5); p = q
    k.slab((-30, -0.06, -0.12), (PERIOD + 30, 0.3, 0.0), "#4f7f55", 0)
    for _ in range(5200):
        x, low = rng.uniform(-0.3, PERIOD + 0.3), rng.random() < 0.55
        rx = random.Random(int((x % PERIOD) * 997))
        c = tuple(v * rx.uniform(0.75, 1.55) for v in hexc("#5b9460"))
        s = rng.uniform(0.07, 0.2)
        p = Vector((x, -0.1 - rng.random() * 0.05, 0.0 - rng.random() * 0.06))
        tip = p + (Vector((rng.uniform(-0.05, 0.05), -0.02, -s * 1.25)) if low else Vector((rng.uniform(-0.05, 0.05), -0.02, s)))
        tri = [p + Vector((-0.026, 0, 0)), p + Vector((0.026, 0, 0)), tip]
        if not cabin.facing(tri):
            tri.reverse()
        k.add(tri, [(0, 1, 2)], c, normals=[(0, -0.5, 1)] * 3)
        if rng.random() < 0.008:
            k.ball(0.035, T(x, -0.16, s), rng.choice([C["cream"], C["yellow"], "#e88fb0"]), 6, 4)
    k.build(mat)


def sheet_castle0(mat):
    """A stone hall with tall windows, banners and a night sky behind the bars."""
    k, rng = Kit("hall", 8), random.Random(8)
    windows, bay = [2.5, 7.5, 12.5, 17.5], 5.0
    def hole(x, z):
        for w in windows:
            dx = abs(((x - w + PERIOD / 2) % PERIOD) - PERIOD / 2)
            if dx < 0.8 and 1.5 < z < 4.2 or math.hypot(dx, z - 4.2) < 0.8 and z >= 4.2:
                return True
        return False
    bw, bh = 0.5, 0.25
    rows, cols = 30, int(PERIOD / bw)
    for r in range(rows):
        for c in range(cols):
            x, z = (c + (0.5 if r % 2 else 0)) * bw, r * bh + bh / 2
            tone, depth = rng.uniform(0.72, 1.18), rng.uniform(0, 0.05)
            if any(hole(x + dx, z + dz) for dx in (-0.2, 0.2) for dz in (-0.09, 0.09)):
                continue
            col = tuple(v * tone for v in hexc("#6d6880" if rng.random() > 0.08 else "#7f7590"))
            for q in every(x):
                k.box((bw - 0.03, 0.4, bh - 0.028), T(q, 0.25 - depth, z), col, 0); k.box((bw, 0.1, bh), T(q, 0.42, z), "#2a2736", 0)
    k.base = Matrix.Identity(4)
    for w in windows:
        for q in every(w):
            for i in range(13):  # the arch, stone by stone
                a = math.pi * (i + 0.5) / 13
                k.box((0.26, 0.5, 0.2), T(q + 0.93 * math.cos(a), 0.12, 4.2 + 0.93 * math.sin(a)) @ R("Y", -math.degrees(a)), "#8d86a0", 0.08)
            for s in (-1, 1):
                for i in range(9):
                    k.box((0.24, 0.5, 0.28), T(q + s * 0.93, 0.12, 1.65 + i * 0.3), "#8d86a0", 0.08)
            k.box((2.2, 0.75, 0.16), T(q, 0.0, 1.42), "#8d86a0", 0.03)
            for i in range(-1, 2):
                k.rod((q + i * 0.4, 0.3, 1.5), (q + i * 0.4, 0.3, 4.95), 0.028, "#23212c", 6)
            for z in (2.4, 3.4, 4.3):
                k.rod((q - 0.8, 0.3, z), (q + 0.8, 0.3, z), 0.024, "#23212c", 6)
    for b in range(4):  # pillars with a banner on each
        x = b * bay
        for q in every(x):
            k.cyl(0.36, 7.2, T(q, -0.25, 3.6), "#7b748c", 14, vary=0); k.box((1.0, 0.9, 0.32), T(q, -0.25, 0.16), "#8d86a0", 0.03); k.box((0.86, 0.8, 0.14), T(q, -0.25, 0.39), "#7b748c", 0.03)
            for z in (1.5, 2.7, 3.9, 5.1):
                k.cyl(0.366, 0.03, T(q, -0.25, z), "#4c475a", 14, vary=0)
            n, wide = 9, 0.52
            col, trim = ("#a8323f", "#e0a94a") if b % 2 else ("#2f7d74", "#e0a94a")
            for i in range(n):
                z0, z1 = 4.6 - i * 0.22, 4.6 - (i + 1) * 0.22
                y0, y1 = -0.68 - 0.04 * math.sin(i * 0.9), -0.68 - 0.04 * math.sin((i + 1) * 0.9)
                w1 = wide
                k.add([(q - wide / 2, y0, z0), (q + wide / 2, y0, z0), (q + w1 / 2, y1, z1), (q - w1 / 2, y1, z1)], [(0, 3, 2, 1)], col, vary=0.05)
                for s in (-1, 1):
                    k.add([(q + s * wide * 0.44 - 0.02, y0 - 0.01, z0), (q + s * wide * 0.44 + 0.02, y0 - 0.01, z0), (q + s * wide * 0.44 + 0.02, y1 - 0.01, z1), (q + s * wide * 0.44 - 0.02, y1 - 0.01, z1)], [(0, 3, 2, 1)], trim)
            for s in (-1, 1):
                k.add([(q + s * wide / 2, -0.7, 2.62), (q, -0.7, 2.62), (q + s * wide / 4, -0.7, 2.32)], [(0, 1, 2) if s < 0 else (1, 0, 2)], col)
            pillow(k, [(q + 0.15 * math.cos(2 * math.pi * i / 12), 3.7 + 0.15 * math.sin(2 * math.pi * i / 12)) for i in range(12)], 0.05, trim, m=T(0, -0.72, 0))
            k.rod((q - 0.33, -0.7, 4.62), (q + 0.33, -0.7, 4.62), 0.03, C["wood"], 6)
    k.build(mat)


def sheet_groundcastle(mat):
    """Worn floor slabs over old brickwork."""
    k, rng = Kit("floor", 5), random.Random(5)
    k.slab((-1, 0.1, -3), (PERIOD + 1, 0.4, -0.05), "#2c2935", 0)
    x = 0.0
    while x < PERIOD - 0.01:
        w = min(rng.choice([0.8, 1.0, 1.25]), PERIOD - x)
        w = PERIOD - x if PERIOD - x - w < 0.6 else w
        for q in every(x + w / 2):
            k.box((w - 0.03, 0.5, 0.2), T(q, -0.08, -0.1), "#a49cb4", 0); k.box((w - 0.07, 0.46, 0.02), T(q, -0.1, 0.004), "#bdb4cc", 0)
        x += w
    for r in range(10):
        for c in range(40):
            bx, tone = (c + (0.5 if r % 2 else 0)) * 0.5, rng.uniform(0.7, 1.15)
            for q in every(bx):
                k.box((0.47, 0.3, 0.235), T(q, 0.02 + rng.uniform(0, 0.05), -0.34 - r * 0.26), tuple(v * tone for v in hexc("#54505f")), 0)
    k.build(mat)


# --- rendering ------------------------------------------------------------------


def material(snow=False, shine=False):
    """snow = everything that looks up is white. shine = lit windows and crystals are bright in the picture itself."""
    mat = bpy.data.materials.new("paint")
    nt = mat.node_tree
    nt.nodes.clear()
    out, bsdf, glow = nt.nodes.new("ShaderNodeOutputMaterial"), nt.nodes.new("ShaderNodeBsdfPrincipled"), nt.nodes.new("ShaderNodeEmission")
    col, mask = nt.nodes.new("ShaderNodeAttribute"), nt.nodes.new("ShaderNodeAttribute")
    col.attribute_name, mask.attribute_name = "Col", "Mask"
    nt.links.new(col.outputs["Color"], bsdf.inputs["Base Color"]); nt.links.new(mask.outputs["Color"], glow.inputs["Color"])
    bsdf.inputs["Roughness"].default_value, bsdf.inputs["Specular IOR Level"].default_value = 0.8, 0.15
    nt.links.new(bsdf.outputs[0], out.inputs["Surface"])
    if snow:
        up, xyz, cover, white = nt.nodes.new("ShaderNodeNewGeometry"), nt.nodes.new("ShaderNodeSeparateXYZ"), nt.nodes.new("ShaderNodeMapRange"), nt.nodes.new("ShaderNodeMix")
        white.data_type = "RGBA"
        cover.inputs["From Min"].default_value, cover.inputs["From Max"].default_value = 0.22, 0.5
        nt.links.new(up.outputs["Normal"], xyz.inputs[0]); nt.links.new(xyz.outputs[2], cover.inputs["Value"])
        place, deep, both = nt.nodes.new("ShaderNodeSeparateXYZ"), nt.nodes.new("ShaderNodeMapRange"), nt.nodes.new("ShaderNodeMath")  # no snow inside the earth
        deep.inputs["From Min"].default_value, deep.inputs["From Max"].default_value, both.operation = -0.45, -0.25, "MULTIPLY"
        nt.links.new(up.outputs["Position"], place.inputs[0]); nt.links.new(place.outputs[2], deep.inputs["Value"])
        nt.links.new(cover.outputs[0], both.inputs[0]); nt.links.new(deep.outputs[0], both.inputs[1]); nt.links.new(both.outputs[0], white.inputs["Factor"])
        colors = [i for i in white.inputs if i.type == "RGBA"]
        nt.links.new(col.outputs["Color"], colors[0]); colors[1].default_value = (0.86, 0.92, 1, 1)
        nt.links.new(next(o for o in white.outputs if o.type == "RGBA"), bsdf.inputs["Base Color"])
    if shine:
        part = nt.nodes.new("ShaderNodeSeparateXYZ")
        nt.links.new(mask.outputs["Color"], part.inputs[0]); nt.links.new(part.outputs[2], bsdf.inputs["Emission Strength"]); nt.links.new(col.outputs["Color"], bsdf.inputs["Emission Color"])
    # The direction each surface faces, as a colour: red to the right, green up, blue towards you.
    face, split, join, side = nt.nodes.new("ShaderNodeNewGeometry"), nt.nodes.new("ShaderNodeSeparateXYZ"), nt.nodes.new("ShaderNodeCombineXYZ"), nt.nodes.new("ShaderNodeEmission")
    nt.links.new(face.outputs["Normal"], split.inputs[0])
    for source, target, sign in ((0, 0, 0.5), (2, 1, 0.5), (1, 2, -0.5)):
        fit = nt.nodes.new("ShaderNodeMath"); fit.operation = "MULTIPLY_ADD"; fit.inputs[1].default_value, fit.inputs[2].default_value = sign, 0.5
        nt.links.new(split.outputs[source], fit.inputs[0]); nt.links.new(fit.outputs[0], join.inputs[target])
    nt.links.new(join.outputs[0], side.inputs["Color"])
    return mat, lambda kind: nt.links.new({"mask": glow, "normal": side}[kind].outputs[0], out.inputs["Surface"])


def sun(where, power, color, angle=3):
    data = bpy.data.lights.new("sun", "SUN")
    data.energy, data.angle, data.color = power, math.radians(angle), color
    ob = bpy.data.objects.new("sun", data)
    ob.rotation_euler = (-Vector(where)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(ob)


def shoot(path, center, width, size, tilt, lights, ambient, samples, flat):
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == "OPTIX"
    s.cycles.device, s.cycles.samples, s.cycles.use_denoising, s.cycles.max_bounces = "GPU", samples, True, 4
    s.render.film_transparent = True
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = *size, 100
    s.render.image_settings.file_format, s.render.image_settings.color_mode = "PNG", "RGBA"
    data = bpy.data.cameras.new("cam")
    data.type, data.ortho_scale, data.clip_end = "ORTHO", width if size[0] >= size[1] else width * size[1] / size[0], 200
    cam = bpy.data.objects.new("cam", data)
    back = R("X", -tilt) @ Vector((0, -50, 0))
    cam.location = Vector(center) + back
    cam.rotation_euler = (-back).to_track_quat("-Z", "Y").to_euler()
    s.collection.objects.link(cam)
    s.camera = cam
    for args in lights:
        sun(*args)
    s.world = bpy.data.worlds.new("sky")
    bg = next(n for n in s.world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value, bg.inputs[1].default_value = (*ambient[:3], 1), ambient[3]
    s.view_settings.view_transform = "Standard"
    s.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
    s.view_settings.view_transform = "Raw"
    s.cycles.samples, s.cycles.max_bounces, s.cycles.use_denoising, bg.inputs[1].default_value = 24, 0, False, 0
    for kind in ("mask", "normal"):
        flat(kind)
        s.render.filepath = str(path).replace(".png", f"_{kind}.png")
        bpy.ops.render.render(write_still=True)


STUDIO = [((5, -7, 8), 2.6, (1, 0.96, 0.9)), ((-7, 5, 5), 2.4, (0.72, 0.86, 1))]
MOONLIT = [((9, -3, 9), 2.0, (0.62, 0.78, 1)), ((3, 8, 6), 1.4, (0.7, 0.85, 1))]


# Suns (direction, strength, color) and the light from everywhere.
LIGHT = {
    "night": (MOONLIT, (0.36, 0.52, 0.85, 0.45)),
    "castle": (MOONLIT, (0.36, 0.52, 0.85, 0.45)),
    "dawn": ([((9, -4, 3.5), 3.4, (1, 0.6, 0.34)), ((-6, -3, 8), 0.8, (0.5, 0.66, 1))], (0.5, 0.52, 0.8, 0.5)),
    "dusk": ([((7, -6, 6), 3.2, (1, 0.84, 0.56)), ((-6, 4, 6), 1.2, (0.7, 0.96, 0.95))], (0.62, 0.86, 0.84, 0.6)),
    "city": ([((8, -4, 3.5), 2.8, (1, 0.6, 0.45)), ((-6, -2, 7), 0.9, (0.62, 0.5, 1))], (0.56, 0.42, 0.78, 0.55)),
    "desert": ([((-6, -5, 7), 3.4, (1, 0.86, 0.62)), ((6, 4, 4), 1.0, (1, 0.7, 0.5))], (0.84, 0.72, 0.62, 0.55)),
    "snow": ([((6, -5, 6), 1.7, (1, 0.93, 0.82)), ((-6, 3, 5), 0.9, (0.7, 0.85, 1))], (0.66, 0.82, 1, 0.6)),
    "cavern": ([((-3, -6, 9), 1.5, (0.62, 1, 0.95))], (0.36, 0.62, 0.68, 0.4)),
    "space": ([((9, -5, 4.5), 3.6, (1, 0.97, 0.9))], (0.32, 0.36, 0.58, 0.28)),
    "lab": ([((1, -6, 8), 1.9, (0.92, 1, 1))], (0.6, 0.76, 0.75, 0.5)),
}
# These reuse the forest, in another light.
SAME = {"dawn": "night", "snow": "night", "grounddusk": "groundnight"}


def main():
    out, names = Path(sys.argv[sys.argv.index("--") + 1]), sys.argv[sys.argv.index("--") + 2].split(",")
    samples = int(sys.argv[sys.argv.index("--") + 3]) if len(sys.argv) > sys.argv.index("--") + 3 else 128
    for name in names:
        for ob in list(bpy.data.objects):
            bpy.data.objects.remove(ob, do_unlink=True)
        place = name.removeprefix("ground").rstrip("012")
        mat, flat = material(place == "snow", place not in ("night", "castle") and place in LIGHT)
        if name in ("robot", "brute", "doll", "props"):
            k = Kit(name, 2)
            if name == "robot":
                poses = [("run", 2 * math.pi * i / 8, "open") for i in range(8)] + [("idle", 0, "open"), ("jump", 0, "open"), ("idle", 0, "hurt"), ("jump", 0, "hurt"), ("torso", 0, "open")]
                for i, (pose, phase, eyes) in enumerate(poses):
                    robot(k, (i + 0.5) * CELL, pose, phase, eyes)
                n = len(poses)
            elif name == "brute":
                brute(k, 0.5 * CELL); n = 1
            elif name == "doll":
                for i, part in enumerate(DOLL):
                    doll(k, part, i + 0.5)  # twice the detail of the other sheets: one metre per cell
                n = len(DOLL)
            else:
                for i, make in enumerate(PROPS):
                    make(k, T((i + 0.5) * CELL, 0, 0) @ (Matrix.Scale(0.62, 4) if make is p_spikes else Matrix.Identity(4)))
                n = len(PROPS)
            k.build(mat)
            cell, middle, tilt = (1.0, 0.75, 0) if name == "doll" else (CELL, CELL / 2 - 0.25, 9)
            shoot(out / f"{name}.png", (n * cell / 2, 0, middle), n * cell, (n * 192, 192), tilt, STUDIO, (0.75, 0.85, 1, 0.55), samples, flat)
        else:
            model = SAME.get(name) or name.replace(place, SAME.get(place, place))
            (globals().get("sheet_" + model) or getattr(places, model))(mat)
            high = 160 if name.startswith("ground") else 420
            middle = 0.25 - high / 128 if name.startswith("ground") else high / 128
            shoot(out / f"{name}.png", (PERIOD / 2, 0, middle), PERIOD, (1280, high), 0, *LIGHT[place], samples, flat)


main()
