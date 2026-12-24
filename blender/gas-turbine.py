"""Builds models/gas-turbine.glb: the gas turbine train of the power plant twin.

  blender -b -P blender/gas-turbine.py            writes models/gas-turbine.glb and blender/gas-turbine.blend
  blender -b -P blender/gas-turbine.py -- fast    same without the baked shading, for quick looks

X runs along the shaft, Z is up, -Y faces the default camera, the origin is on the shaft centre line.
1 unit = 1 m. Shapes are simplified, not a real product. Object names matter: see models/README.md
"""
import bpy, math, os, sys
from math import pi, sin, cos
from mathutils import Matrix, Vector, Quaternion

FAST = 'fast' in sys.argv
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TAU = 2 * pi
clamp = lambda v, a, b: min(b, max(a, v))
lerp = lambda a, b, t: a + (b - a) * t

# gas path, the same curves as tip() and hub() in js/scene.js so the flow particles stay between the walls
tip = lambda x: lerp(1.8, 1.3, clamp((x + .2) / 3.4, 0, 1)) if x < 3.2 else 1.35 if x < 4.6 else lerp(1.42, 2.05, clamp((x - 4.6) / 2, 0, 1))
hub = lambda x: lerp(.85, 1.1, clamp((x + .2) / 3.4, 0, 1)) if x < 3.2 else 1 if x < 4.6 else 1.02 if x < 6.6 else lerp(1, .55, clamp((x - 6.6) / 3, 0, 1))

bpy.ops.wm.read_factory_settings(use_empty=True)

# ---------- materials ----------
def material(name, colour, metal, rough):
    lin = [((c / 255 + .055) / 1.055) ** 2.4 if c > 10 else c / 3294 for c in bytes.fromhex(colour)]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.use_backface_culling = True
    n = m.node_tree.nodes['Principled BSDF']
    n.inputs['Base Color'].default_value = (*lin, 1)
    n.inputs['Metallic'].default_value = metal
    n.inputs['Roughness'].default_value = rough
    return m

STEEL = material('Brushed steel', 'a4aeb8', .9, .36)
GUN = material('Gunmetal casing', '8f9ba7', .8, .42)
HEAT = material('Heat tinted steel', 'b0a596', .86, .4)
DARK = material('Dark paint', '4a545f', .4, .5)
FRAME = material('Frame paint', '5c6772', .45, .5)
GEN = material('Generator paint', '6d7a88', .55, .42)
BRIGHT = material('Machined steel', 'd3dae0', 1, .2)
BOLT = material('Bolts', '8f99a3', .95, .42)
BRASS = material('Combustor alloy', 'b08f5c', .88, .36)
FUEL = material('Fuel line', 'e09a35', .35, .42)
OIL = material('Oil line', '2f9d85', .35, .45)
COPPER = material('Copper winding', 'b86f3c', .9, .36)
CORE = material('Stator core', '6d665f', .7, .5)
BLADE = material('Compressor blades', 'bccad6', .95, .24)
VANE = material('Stator vanes', '93a0ac', .92, .32)
HOT = material('Hot blades', 'd18a4a', .8, .35)
HOTV = material('Hot vanes', 'b07a4c', .85, .38)
CABLE = material('Cable', '1d2126', .1, .6)

# ---------- mesh collector ----------
class Part:
    def __init__(self, name, parent=None, outline=True, sharp=32, inside=False):
        self.name, self.parent, self.outline, self.sharp, self.inside = name, parent, outline, sharp, inside
        self.v, self.f, self.m, self.mats = [], [], [], []

    def add(self, verts, faces, mat, M=None):
        k = len(self.v)
        self.v += [tuple(M @ Vector(p)) for p in verts] if M else [tuple(p) for p in verts]
        self.f += [tuple(i + k for i in f) for f in faces]
        if mat not in self.mats: self.mats.append(mat)
        self.m += [self.mats.index(mat)] * len(faces)

    # closed (x, r) outline turned around the shaft from angle a to b. Half turns get end faces
    def turn(self, prof, mat, a=0, b=TAU, seg=64, cut=None, M=None):
        n, full = len(prof), abs(b - a - TAU) < 1e-6
        rows = seg if full else seg + 1
        v = [(x, r * cos(t), r * sin(t)) for i in range(rows) for t in [a + (b - a) * i / seg] for x, r in prof]
        f = [(i * n + j, i * n + (j + 1) % n, (i + 1) % rows * n + (j + 1) % n, (i + 1) % rows * n + j) for i in range(seg) for j in range(n)]
        self.add(v, f, mat, M)
        if not full:
            for row, flip in ((0, 1), (rows - 1, 0)):
                ids = [v[row * n + j] for j in range(n)]
                self.add(ids, [tuple(range(n))[::-1] if flip else tuple(range(n))], cut or mat, M)

    # solid of revolution that reaches the axis
    def solid(self, prof, mat, seg=48, M=None):
        n = len(prof)
        v = [(x, r * cos(TAU * i / seg), r * sin(TAU * i / seg)) for i in range(seg) for x, r in prof]
        f = [(i * n + j, i * n + j + 1, (i + 1) % seg * n + j + 1, (i + 1) % seg * n + j) for i in range(seg) for j in range(n - 1)]
        f += [tuple(i * n for i in range(seg)), tuple(i * n + n - 1 for i in range(seg))[::-1]]
        self.add(v, f, mat, M)

    # rod between two points with small chamfers
    def rod(self, p, q, r, mat, seg=12, r2=None, c=.0):
        p, q = Vector(p), Vector(q); d = q - p; l = d.length; r2 = r if r2 is None else r2
        M = Matrix.Translation(p) @ Vector((1, 0, 0)).rotation_difference(d).to_matrix().to_4x4()
        self.solid([(0, r - c), (c, r), (l - c, r2), (l, r2 - c)] if c else [(0, r), (l, r2)], mat, seg, M)

    # pipe along points, corners rounded with radius b
    def pipe(self, pts, r, mat, b=.12, seg=10, closed=False, steps=4):
        P = [Vector(p) for p in pts]
        if not closed and b:
            o = [P[0]]
            for i in range(1, len(P) - 1):
                u, w = (P[i - 1] - P[i]), (P[i + 1] - P[i]); k = min(b, u.length * .49, w.length * .49)
                s, e = P[i] + u.normalized() * k, P[i] + w.normalized() * k
                o += [s.lerp(P[i], t / steps).lerp(P[i].lerp(e, t / steps), t / steps) for t in range(steps + 1)]
            P = o + [P[-1]]
        n = len(P); T = []
        for i in range(n):
            a, c = (P[i - 1], P[(i + 1) % n]) if closed else (P[max(i - 1, 0)], P[min(i + 1, n - 1)])
            T.append((c - a).normalized())
        u = T[0].orthogonal().normalized(); v = []
        for i in range(n):
            if i: u = T[i - 1].rotation_difference(T[i]) @ u
            w = T[i].cross(u)
            v += [P[i] + (u * cos(TAU * j / seg) + w * sin(TAU * j / seg)) * r for j in range(seg)]
        f = [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) % n * seg + (j + 1) % seg, (i + 1) % n * seg + j) for i in range(n if closed else n - 1) for j in range(seg)]
        if not closed: f += [tuple(range(seg))[::-1], tuple((n - 1) * seg + j for j in range(seg))]
        self.add(v, f, mat)

    # box with chamfered edges, c = centre, s = size
    def box(self, c, s, mat, b=.015, M=None):
        h = [q / 2 for q in s]; M2 = Matrix.Translation(c) if M is None else M @ Matrix.Translation(c)
        S = [(i, j, k) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)]
        if not b:
            v = [tuple(q[k] * h[k] for k in range(3)) for q in S]
            return self.add(v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], mat, M2)
        b = min(b, min(h) * .6); v = []; at = {}
        for q in S:
            for k in range(3):
                at[q, k] = len(v); v.append(tuple(q[a] * (h[a] - (0 if a == k else b)) for a in range(3)))
        f = []
        for k in range(3):
            a, d = [q for q in range(3) if q != k]
            for s1 in (-1, 1):
                def c4(x, y): q = [0] * 3; q[k] = s1; q[a] = x; q[d] = y; return at[tuple(q), k]
                f.append((c4(-1, -1), c4(1, -1), c4(1, 1), c4(-1, 1)))
            for x in (-1, 1):
                for y in (-1, 1):
                    def e2(z, ax): q = [0] * 3; q[a] = x; q[d] = y; q[k] = z; return at[tuple(q), ax]
                    f.append((e2(-1, a), e2(1, a), e2(1, d), e2(-1, d)))
        f += [(at[q, 0], at[q, 1], at[q, 2]) for q in S]
        self.add(v, f, mat, M2)

    # flat outline (list of 2D points) with thickness. M maps (u, v, 0..t) to the scene
    def plate(self, pts, t, mat, M):
        n = len(pts)
        v = [(*p, 0) for p in pts] + [(*p, t) for p in pts]
        self.add(v, [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)], mat, M)

    # hexagon bolt head on a surface, d = direction it points
    def bolt(self, p, d, r=.032, h=.05, mat=BOLT):
        d = Vector(d).normalized(); u = d.orthogonal().normalized(); w = d.cross(u); p = Vector(p)
        ring = lambda q, k: [p + d * q + (u * cos(i * pi / 3) + w * sin(i * pi / 3)) * r * k for i in range(6)]
        big = r > .036; v = ring(-.01, 1) + ring(h * .8 if big else h, 1) + (ring(h, .8) if big else [])
        f = [(i + a, (i + 1) % 6 + a, (i + 1) % 6 + a + 6, i + a + 6) for a in ((0, 6) if big else (0,)) for i in range(6)] + [tuple(range(len(v) - 6, len(v)))]
        self.add(v, f, mat)

    # skin through outlines that all have the same number of points
    def loft(self, loops, mat, caps=True):
        n = len(loops[0]); v = [p for l in loops for p in l]
        f = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(loops) - 1) for j in range(n)]
        if caps: f += [tuple(range(n))[::-1], tuple((len(loops) - 1) * n + j for j in range(n))]
        self.add(v, f, mat)

    # twisted blade: r0..r1 radius, chord and stagger at root, middle and tip
    def blade(self, x, a, r0, r1, chord, stag, mat, thick=.1, camber=.09, rows=3, root=True, cap=True, fine=True):
        sec = [(0, 0), (.3, 1), (.7, .75), (1, 0), (.7, -.45), (.3, -.6)] if not fine else [(0, 0), (.12, .55), (.42, 1), (.75, .62), (1, 0), (.75, -.4), (.42, -.62), (.12, -.45)]
        er, et = (cos(a), sin(a)), (-sin(a), cos(a)); v = []
        for i in range(rows):
            t = i / (rows - 1); r = lerp(r0, r1, t); c = lerp(chord[0], chord[1], t); s = lerp(stag[0], stag[1], t); th = thick * lerp(1, .6, t)
            for m, y in sec:
                px = (m - .45) * c; py = (y * th / 2 + camber * 4 * m * (1 - m) * (1 if s > 0 else -1) * (1 if y >= 0 else 1)) * c
                X, Y = px * cos(s) - py * sin(s), px * sin(s) + py * cos(s)
                v.append((x + X, r * er[0] + Y * et[0], r * er[1] + Y * et[1]))
        n = len(sec)
        f = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(rows - 1) for j in range(n)]
        if root: f.append(tuple(range(n))[::-1])
        if cap: f.append(tuple((rows - 1) * n + j for j in range(n)))
        self.add(v, f, mat)

    def build(self):
        import bmesh
        me = bpy.data.meshes.new(self.name); me.from_pydata(self.v, [], self.f)
        for m in self.mats: me.materials.append(m)
        me.polygons.foreach_set('material_index', self.m)
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
        me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(self.sharp))
        o = bpy.data.objects.new(self.name, me); bpy.context.collection.objects.link(o)
        if self.parent: o.parent = self.parent
        if not self.outline: o['outline'] = False  # the page then leaves it out of the X-ray outline
        if self.inside: o['inside'] = True  # the page draws it only with X-ray or open casings
        return o

def polar(x, a, r): return (x, r * cos(a), r * sin(a))
def out(a): return (0, cos(a), sin(a))
def soft(prof, b=.018):
    """chamfer every sharp corner of a closed outline"""
    o, n = [], len(prof)
    for i in range(n):
        p, q, s = (Vector(prof[k % n]) for k in (i - 1, i, i + 1)); u, w = p - q, s - q
        if u.length < 1e-6 or w.length < 1e-6: continue
        if abs(pi - u.angle(w)) < .35: o.append(tuple(q)); continue
        k = min(b, u.length * .3, w.length * .3); o += [tuple(q + u.normalized() * k), tuple(q + w.normalized() * k)]
    return o
def spread(n, a, b, edge=.5): return [lerp(a, b, (i + edge) / (n - 1 + 2 * edge)) for i in range(n)]

def empty(name):
    e = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(e); return e

# ---------- gas turbine casing, two halves ----------
wall = lambda x: tip(x) + .15
def flange(p, x, r, h, w, a, b, bolts, mat=GUN):
    """ring flange with bolts on both faces"""
    p.turn([(x - w, r - .04), (x - w, r + h - .015), (x - w + .015, r + h), (x + w - .015, r + h), (x + w, r + h - .015), (x + w, r - .04)], mat, a, b, 36, cut=BRIGHT)
    p.turn([(x - .006, r), (x - .006, r + h + .004), (x + .006, r + h + .004), (x + .006, r)], DARK, a, b, 36)
    for t in spread(bolts, a, b):
        for s in (-1, 1): p.bolt(polar(x + s * w, t, r + h * .55), (s, 0, 0), .034, .05)

CAN = [(i + .5) / 14 * TAU for i in range(14)]
def casing(name, a, b, up):
    root = empty(name); p = Part(name + ' shell', root); d = Part(name + ' details', root, outline=False); s = 1 if up else -1
    ring = lambda prof, mat=GUN, seg=36: p.turn(soft(prof), mat, a, b, seg, cut=BRIGHT)
    # inlet bellmouth and compressor
    ring([(-.4, 1.86), (-.42, 2.14), (-.3, 2.18), (-.2, 2.12), (-.16, 1.99), (-.05, wall(0) + .02), (.95, wall(.95)), (.95, tip(.95) + .02), (-.2, 1.82), (-.3, 1.83)])
    ring([(.95, tip(.95) + .02), (.95, wall(.95)), (2.1, wall(2.1)), (2.1, tip(2.1) + .02)])
    ring([(2.1, tip(2.1) + .02), (2.1, wall(2.1)), (3.05, wall(3.05)), (3.2, 1.56), (3.2, 1.33)])
    flange(d, .95, wall(.95), .13, .05, a, b, 22); flange(d, 2.1, wall(2.1), .13, .05, a, b, 20)
    # combustor section: steep cone that carries the cans, then a drum
    ring([(3.2, 1.33), (3.2, 1.56), (3.56, 2.06), (4.4, 2.06), (4.62, 1.86), (4.62, 1.5), (4.45, 1.62), (4.3, 1.9), (3.66, 1.9), (3.36, 1.42)], GUN)
    flange(d, 3.2, 1.52, .16, .05, a, b, 20)
    # turbine section, thicker, heat tinted
    T = lambda x: tip(x) + .2
    ring([(4.62, 1.45), (4.62, 1.86), (4.75, 1.84), (5.65, T(5.65)), (5.65, tip(5.65) + .02), (4.72, 1.48)], HEAT)
    ring([(5.65, tip(5.65) + .02), (5.65, T(5.65)), (6.7, T(6.6) + .02), (6.7, 2.07), (6.6, 2.07)], HEAT)
    flange(d, 4.62, 1.84, .16, .06, a, b, 24, HEAT); flange(d, 5.65, T(5.65), .14, .055, a, b, 26, HEAT); flange(d, 6.7, 2.25, .2, .06, a, b, 28, HEAT)
    # exhaust diffuser with stiffening ribs
    ring([(6.7, 2.08), (6.7, 2.27), (8.25, 2.48), (8.25, 2.38)], HEAT); ring([(8.25, 2.38), (8.25, 2.48), (10, 2.72), (10, 2.62)], HEAT)
    for x, h in ((7.2, .1), (7.75, .1), (8.25, .16), (8.85, .1), (9.42, .1)):
        r = lerp(2.27, 2.72, (x - 6.7) / 3.3); p.turn([(x - .035, r - .02), (x - .035, r + h - .012), (x - .02, r + h), (x + .02, r + h), (x + .035, r + h - .012), (x + .035, r - .02)], HEAT, a, b, 36, cut=BRIGHT)
    flange(d, 9.98, 2.7, .16, .05, a, b, 30, HEAT)
    for t in spread(9, a, b): # lengthwise ribs
        for x0, x1 in ((6.8, 8.2), (8.3, 9.9)):
            n = Vector(out(t)); k = Vector((0, -n.z, n.y)); r = lambda x: lerp(2.27, 2.72, (x - 6.7) / 3.3)
            loop = lambda x: [Vector((x, 0, 0)) + n * (r(x) + h) + k * w for w, h in ((-.018, -.03), (.018, -.03), (.018, .075), (-.018, .075))]
            d.loft([loop(x0), loop(x1)], HEAT)
    for t in spread(3, a, b): # struts that hold the rear bearing
        n, k = Vector(out(t)), Vector((0, -sin(t), cos(t)))
        loop = lambda r: [Vector((7.9 + c, 0, 0)) + n * r + k * w for c, w in ((-.3, 0), (-.12, .07), (.2, .05), (.36, 0), (.2, -.05), (-.12, -.07))]
        d.loft([loop(.7), loop(2.42)], HOTV)
    # split line: thick flanges with studs, front and back
    edge = [(-.2, 2.0), (.0, wall(0)), (3.05, wall(3.05)), (3.2, 1.56), (3.56, 2.06), (4.4, 2.06), (4.62, 1.86), (4.75, 1.84), (6.7, 2.26), (8.25, 2.48), (9.98, 2.72)]
    rad = lambda x: next(lerp(r0, r1, (x - x0) / (x1 - x0)) for (x0, r0), (x1, r1) in zip(edge, edge[1:]) if x <= x1 + 1e-6)
    for y in (-1, 1):
        for x0, x1, w in ((-.18, 3.16, .2), (3.6, 4.56, .17), (4.7, 6.62, .22), (6.78, 9.9, .15)):
            xs = [x0] + [x for x, _ in edge if x0 < x < x1] + [x1]
            poly = [(x, y * (rad(x) - .003)) for x in xs] + [(x, y * (rad(x) + w)) for x in reversed(xs)]
            d.plate(poly, s * .1, GUN if x1 < 4.6 else HEAT, Matrix.Translation((0, 0, 0)))
            for x in spread(max(2, round((x1 - x0) / .2)), x0, x1):
                P = (x, y * (rad(x) + w * .55), s * .1); d.bolt(P, (0, 0, s), .042, .07)
                if up: d.rod((*P[:2], .16), (*P[:2], .23), .02, BRIGHT, 6)
    # variable guide vane rings with levers
    for x in (.12, .345, .57):
        R = wall(x) + .15
        d.turn([(x + .05, R - .025), (x + .05, R + .025), (x + .1, R + .025), (x + .1, R - .025)], BRIGHT, a, b, 36)
        for t in spread(17, a, b):
            d.rod(polar(x, t, wall(x) - .02), polar(x, t, R + .02), .02, BOLT, 6)
            n, k = Vector(out(t)), Vector((0, -sin(t), cos(t)))
            loop = lambda u: [Vector((x + u, 0, 0)) + n * (R + h) + k * (w + u * .5) for w, h in ((-.018, .012), (.018, .012), (.018, .035), (-.018, .035))]
            d.loft([loop(-.02), loop(.1)], STEEL)
    # bleed air manifolds and cooling air pipes that run between the cans to the turbine
    for x, n in ((1.28, 7), (1.78, 7)):
        R = wall(x) + .2
        d.pipe([polar(x, t, R) for t in [lerp(a + .09, b - .09, i / 28) for i in range(29)]], .075, STEEL, 0, 8)
        for t in spread(n, a, b): d.rod(polar(x, t, wall(x) - .02), polar(x, t, R - .03), .05, STEEL, 10); d.turn([(0, .02), (0, .085), (.035, .085), (.035, .02)], BOLT, 0, TAU, 12, M=Matrix.Translation(polar(x, t, wall(x))) @ Vector((1, 0, 0)).rotation_difference(Vector(out(t))).to_matrix().to_4x4())
    for i in (1, 4) if up else (8, 11):
        t = (CAN[i] + CAN[i + 1]) / 2
        d.pipe([polar(1.78, t, wall(1.78) + .2), polar(2.35, t, wall(1.78) + .2), polar(3.3, t, 2.27), polar(5.15, t, 2.27), polar(5.15, t, T(5.15) - .02)], .062, STEEL, .16, 10)
        for x in (3.75, 4.35): d.box((0, 0, 0), (.05, .17, .22), BOLT, .01, Matrix.Translation(polar(x, t, 2.17)) @ Matrix.Rotation(t - pi / 2, 4, 'X'))
        d.turn(soft([(0, .03), (0, .13), (.05, .13), (.05, .03)], .01), BOLT, 0, TAU, 16, M=Matrix.Translation(polar(5.15, t, T(5.15) - .01)) @ Vector((1, 0, 0)).rotation_difference(Vector(out(t))).to_matrix().to_4x4())
    # borescope plugs and thermocouples
    for x, n in ((.46, 3), (1.05, 4), (2.35, 4), (5.05, 4), (6.15, 5)):
        for t in spread(n, a + .2, b - .2): r = wall(x) if x < 3 else T(x); d.rod(polar(x, t, r - .02), polar(x, t, r + .05), .038, BOLT, 6); d.rod(polar(x, t, r + .05), polar(x, t, r + .09), .02, BRIGHT, 6)
    ts = spread(8, a, b)
    for t in ts: d.rod(polar(7, t, 2.3), polar(7, t, 2.46), .022, BRIGHT, 6); d.rod(polar(7, t, 2.46), polar(7, t, 2.53), .045, DARK, 8)
    d.pipe([polar(7.06, lerp(ts[0], ts[-1], i / 28), 2.5) for i in range(29)], .016, CABLE, 0, 6)
    if up: # lifting lugs
        for x, r in ((.7, wall(.7)), (2.75, wall(2.75)), (4.95, T(4.95)), (6.35, T(6.35)), (8.6, 2.52)):
            for y in (-1, 1):
                t = pi / 2 + y * .5; M = Matrix.Translation(polar(x, t, r - .03)) @ Matrix.Rotation(t - pi / 2, 4, 'X') @ Matrix.Rotation(pi / 2, 4, 'X') @ Matrix.Translation((0, 0, -.025))
                d.plate([(-.13, 0), (.13, 0), (.13, .05), (.07, .2), (-.07, .2), (-.13, .05)], .05, BOLT, M)
                d.turn([(-.032, .02), (-.032, .042), (.032, .042), (.032, .02)], BRIGHT, 0, TAU, 12, M=M @ Matrix.Translation((0, .13, .025)) @ Matrix.Rotation(pi / 2, 4, 'Y'))
    else: # drains, actuator for the guide vanes, junction boxes with conduit
        for x, r in ((1.5, wall(1.5)), (4, 2.06), (5.3, T(5.3))): d.rod((x, 0, -r + .02), (x, 0, -r - .16), .04, BOLT, 8)
        R = wall(.4) + .2; d.rod((-.12, -R - .03, -.5), (.36, -R - .03, -.5), .075, DARK, 14, c=.012); d.rod((.36, -R - .03, -.5), (.68, -R - .03, -.5), .03, BRIGHT, 8); d.box((.7, -R + .02, -.5), (.08, .16, .1), BOLT)
        for x, y in ((1.25, -1.93), (2.45, -1.8), (6.1, -2.32)):
            d.box((x, y, -.62), (.32, .16, .4), DARK, .02); d.box((x, y - .085, -.62), (.26, .012, .34), FRAME, .004); d.pipe([(x, y, -.8), (x, y, -1.25), (x, y + .5, -1.9)], .025, CABLE, .15, 6)
    if not up: d.solid([(7.66, .2), (7.66, .62), (7.72, .7), (8.3, .72), (9.1, .56), (9.6, .34), (9.72, .12)], HEAT, 32); d.solid([(7.63, .3), (7.63, .47), (7.67, .47)], BRIGHT, 28)
    p.build(); d.build()
    # fixed vanes stay out of the X-ray outline, otherwise it turns into a white cloud
    q = Part(name + ' vanes', root, outline=False, inside=True)
    for i in range(14):
        x = i * .225 + .115; n = 14 + i // 2
        for t in spread(n, a, b): q.blade(x, t, hub(x) + .035, tip(x) + .05, (.13 - i * .003, .15 - i * .003), (.5, .55), VANE, .09, .07, 2, False, False, False)
        q.turn([(x - .06, hub(x) + .015), (x - .06, hub(x) + .04), (x + .06, hub(x) + .04), (x + .06, hub(x) + .015)], VANE, a, b, 24)
    for t in spread(13, a, b): q.blade(-.17, t, .84, 1.86, (.2, .26), (-.12, -.2), VANE, .1, .02, 2, True, False)
    q.turn(soft([(-.4, .62), (-.3, .8), (-.2, .84), (-.1, .84), (-.1, .7), (-.3, .56)], .01), VANE, a, b, 32)
    for x in (4.765, 5.225, 5.685, 6.16):
        n = 17; w = .2
        for t in spread(n, a, b): q.blade(x, t, hub(x) + .04, tip(x) + .05, (w, w * 1.12), (.62, .7), HOTV, .2, .12, 2, True, False)
        q.turn([(x - .1, hub(x) + .01), (x - .1, hub(x) + .05), (x + .1, hub(x) + .05), (x + .1, hub(x) + .01)], HOTV, a, b, 32)
    q.build()
casing('Upper casing', 0, pi, True); casing('Lower casing', pi, TAU, False)

# ---------- combustor cans ----------
def cans(name, ids, a, b):
    root = empty(name); p = Part(name + ' cans', root); d = Part(name + ' fuel lines', root, outline=False)
    ax = Vector((-.86, 0, .51)).normalized() # can axis in the (x, radius) plane: upstream and outward
    for i in ids:
        t = CAN[i]; R = Matrix.Rotation(t - pi / 2, 4, 'X')
        M = R @ Matrix.Translation((3.42, 0, 1.94)) @ Vector((1, 0, 0)).rotation_difference(ax).to_matrix().to_4x4()
        at = lambda s, y=0, z=0: M @ Vector((s, y, z))
        way = lambda q, w: (at(1 if w == 0 else 0, *((0, 0) if w == 0 else q)) - at(0)).normalized()
        p.solid([(-.2, .3), (.02, .3), (.03, .285), (.5, .275)], BRASS, 18, M)
        p.turn(soft([(-.06, .25), (-.06, .4), (.0, .4), (.0, .25)], .012), GUN, 0, TAU, 18, M=M)       # boss on the casing
        p.turn(soft([(.46, .2), (.46, .37), (.53, .37), (.53, .2)], .012), BRIGHT, 0, TAU, 18, M=M)      # flange pair
        p.turn(soft([(.538, .2), (.538, .37), (.61, .37), (.61, .2)], .012), BRASS, 0, TAU, 18, M=M)
        p.solid([(.6, .33), (.64, .29), (.7, .2), (.72, .12), (.82, .11), (.83, .09)], BRASS, 18, M)
        for k in range(9): c, z = cos(k * TAU / 9), sin(k * TAU / 9); d.bolt(at(.61, c * .335, z * .335), way(0, 0), .022, .04)
        for k in range(6): # fuel nozzles
            c, z = cos((k + .5) * TAU / 6), sin((k + .5) * TAU / 6); d.rod(at(.62, c * .19, z * .19), at(.77, c * .19, z * .19), .032, BOLT, 8); d.pipe([at(.76, c * .19, z * .19), at(.86, c * .16, z * .16), at(.86, c * .07, z * .07)], .013, FUEL, .03, 4, steps=1)
        d.rod(at(.8), at(.93), .05, FUEL, 10, c=.008)
        m = R @ Vector((2.42, .22, 2.5)); e = at(.92); d.pipe([e, at(1.02), e.lerp(m, .55) + Vector(out(t)) * .1, m], .024, STEEL, .09, 6, steps=2)
        d.rod(m, R @ Vector((2.42, .22, 2.4)), .035, BOLT, 8)
        d.pipe([at(.3, .27, .0), at(.3, .6, .0)] if i not in (6, 13) else [at(.3, .27, 0), at(.3, .33, 0)], .045, BRASS, 0, 8) # cross-fire tube
        # transition piece to the first turbine row
        n = 12; loops = []
        for u in range(6):
            q = u / 5; x = lerp(3.58, 4.62, q); r = lerp(1.76, 1.19, q ** .8); L = []
            for k in range(n):
                g = TAU * k / n + pi / n; cy, cz = cos(g), sin(g); m1 = max(abs(cy), abs(cz)); sq = (cy / m1 * .245, cz / m1 * .13); rd = (cy * .27, cz * .27); y, z = lerp(rd[0], sq[0], q), lerp(rd[1], sq[1], q)
                L.append(R @ Vector((x + z * .35 * (1 - q), y, r + z)))
            loops.append(L)
        d.loft(loops, HOTV, True)
    # fuel ring: gas comes in at the front, where the page's gas pipe ends
    d.pipe([polar(2.42, lerp(a + .015, b - .015, i / 40), 2.4) for i in range(41)], .062, FUEL, 0, 10)
    for t in spread(5, a, b):
        k = Vector((0, -sin(t), cos(t))); d.rod(Vector(polar(2.42, t, 2.4)) - k * .05, Vector(polar(2.42, t, 2.4)) + k * .05, .09, BOLT, 12, c=.01)
        d.rod(polar(2.42, t, 1.5), polar(2.42, t, 2.35), .022, FRAME, 6)
    if a > 1: # lower half: inlet from the gas pipe
        d.pipe([(2.75, -2.92, 0), (2.75, -2.66, 0), (2.42, -2.62, -.12), (2.42, -2.36, -.24)], .1, FUEL, .12, 12)
        d.rod((2.75, -2.95, 0), (2.75, -2.86, 0), .25, BOLT, 20, c=.012); d.rod((2.75, -2.85, 0), (2.75, -2.76, 0), .25, FUEL, 20, c=.012)
        for k in range(8): d.bolt((2.75 + .19 * cos(k * pi / 4), -2.76, .19 * sin(k * pi / 4)), (0, 1, 0), .026, .035)
    p.build(); d.build()
cans('Combustor cans upper', range(7), 0, pi); cans('Combustor cans lower', range(7, 14), pi, TAU)

# ---------- shaft with blades ----------
root = empty('Shaft with blades'); p = Part('Rotor body', root)
p.solid([(-4.62, .3), (-3.52, .3), (-3.5, .34), (-2.62, .34), (-2.6, .36), (-2.6, .53), (-2.58, .55), (-2.5, .55), (-2.49, .54)], BRIGHT, 40)
p.solid([(-2.485, .54), (-2.475, .55), (-2.395, .55), (-2.375, .53), (-2.375, .4), (-2.3, .36), (-.75, .36), (-.5, .42), (-.32, .6)], BRIGHT, 40)
for i in range(12):
    t = i / 12 * TAU
    p.bolt(polar(-2.375, t, .46), (1, 0, 0), .04, .06); p.bolt(polar(-2.6, t, .46), (-1, 0, 0), .04, .06)
prof = [(-.33, .5), (-.3, .62)]
for i in range(14): # drum with a disc under every blade row
    x = i * .225; h = hub(x) - .02; prof += [(x - .085, h - .02), (x - .075, h), (x + .075, h + .008), (x + .085, h - .01), (x + .09, h - .05), (x + .135, h - .05)]
prof += [(3.12, 1.0), (3.25, .86), (3.4, .8), (4.5, .8), (4.66, .88), (4.74, .9)]
p.solid(prof, STEEL, 44)
prof = [(4.74, .7)]
for x in (5, 5.45, 5.92, 6.4): prof += [(x - .15, .86), (x - .14, .97), (x - .12, .985), (x + .12, .985), (x + .14, .97), (x + .15, .86)]
prof += [(6.62, .8), (6.72, .62), (6.8, .5), (7.0, .42), (7.6, .4), (7.62, .38)]
p.solid(prof, HOTV, 44)
for i in range(16): p.bolt(polar(6.585, i / 16 * TAU, .7), (1, 0, 0), .038, .1)
p.build()
p = Part('Compressor blades', root, sharp=50, inside=True)
for i in range(14):
    x = i * .225; n = 28 + i * 2; h = tip(x) - hub(x)
    for k in range(n):
        t = (k + (i % 2) * .5) / n * TAU; c = .17 - i * .0035
        p.blade(x, t, hub(x) - .03, tip(x) - .012, (c * .95, c * 1.02), (-.45 - .1 * h, -.72 - .22 * h), BLADE, .1, .06, 3, False, True, False)
p.build()
p = Part('Turbine blades', root, sharp=50, inside=True)
for i, x in enumerate((5, 5.45, 5.92, 6.4)):
    n = 46 - i * 2
    for k in range(n):
        t = k / n * TAU; M = Matrix.Rotation(t - pi / 2, 4, 'X')
        p.blade(x, t, .99, tip(x) - .035, (.25, .22), (-.35, -.85), HOT, .2, .14, 4, False)
        p.box((x, 0, 1.0), (.27, .118, .035), HOT, 0, M)
    if i > 1: p.turn([(x - .07, tip(x) - .05), (x - .07, tip(x) - .022), (x + .07, tip(x) - .022), (x + .07, tip(x) - .05)], HOT, 0, TAU, 56) # tip shroud
p.build()

# ---------- generator ----------
def gen_half(name, a, b, up):
    root = empty(name); p = Part(name + ' shell', root); d = Part(name + ' inside', root, outline=False); s = 1 if up else -1
    ring = lambda prof, mat=GEN, seg=36, q=None: (q or p).turn(soft(prof), mat, a, b, seg, cut=BRIGHT)
    ring([(-9.3, 1.78), (-9.3, 1.88), (-9.24, 1.9), (-4.16, 1.9), (-4.1, 1.88), (-4.1, 1.78)])
    for i in range(9): x = lerp(-8.9, -4.5, i / 8); ring([(x - .035, 1.88), (x - .035, 2.0), (x + .035, 2.0), (x + .035, 1.88)])
    for x, k in ((-9.3, -1), (-4.1, 1)): # end shields: dished, with bolts and stiffeners
        q = lambda u, r: (x + k * u, r); pr = [q(0, 1.99), q(.07, 1.99), q(.08, 1.72), q(.2, 1.2), q(.25, .72), q(.25, .42), q(.18, .42), q(.16, .7), q(.1, 1.2), q(0, 1.7)]
        ring(pr if k > 0 else pr[::-1])
        for t in spread(20, a, b): d.bolt(polar(x + k * .07, t, 1.86), (k, 0, 0), .036, .05)
        for t in spread(8, a, b): d.bolt(polar(x + k * .25, t, .6), (k, 0, 0), .03, .045)
        for t in spread(6, a, b):
            n, w = Vector(out(t)), Vector((0, -sin(t), cos(t)))
            loop = lambda r, u0, u1: [Vector((x + k * u, 0, 0)) + n * r + w * h for u, h in ((u0, -.03), (u0, .03), (u1, .03), (u1, -.03))]
            d.loft([loop(1.7, .06, .13), loop(1.2, .17, .28), loop(.78, .22, .31)], GEN)
    for y in (-1, 1): # split flange
        d.box((-6.7, y * 2.0, s * .05), (5.3, .28, .1), GEN, .012)
        for x in spread(24, -9.3, -4.1): d.bolt((x, y * 2.06, s * .1), (0, 0, s), .036, .06)
    # stator core with slots, clamping rings and copper end windings
    for i in range(9):
        x0 = lerp(-8.45, -4.95, i / 9); x1 = x0 + 3.5 / 9 - .035; d.turn([(x0, 1.33), (x0, 1.74), (x1, 1.74), (x1, 1.33)], CORE, a, b, 28)
    d.turn([(-8.45, 1.42), (-8.45, 1.7), (-4.985, 1.7), (-4.985, 1.42)], DARK, a, b, 28)
    for x in (-8.53, -4.92): ring([(x - .05, 1.42), (x - .05, 1.77), (x + .05, 1.77), (x + .05, 1.42)], BRIGHT, 28, d)
    for x, k in ((-8.56, -1), (-4.88, 1)):
        for t in spread(20, a, b):
            for z, w in ((1, 1.42), (-1, 1.56)): # two basket layers that lean opposite ways
                d.pipe([polar(x, t, w), polar(x + k * .1, t, w), polar(x + k * .42, t + z * .16, w + .06), polar(x + k * .47, t + z * .2, 1.52)], .042, COPPER, .0, 5)
        d.pipe([polar(x + k * .3, lerp(a + .02, b - .02, i / 30), 1.68) for i in range(31)], .03, COPPER, 0, 6)
    if up: # cooler domes, lifting lugs, vent
        for x in (-8.1, -5.3):
            d.box((x, 0, 1.98), (.86, 1.9, .3), GEN, .03); d.box((x, 0, 2.17), (.96, 2.0, .07), BRIGHT, .012); d.box((x, 0, 2.29), (.8, 1.82, .18), DARK, .04)
            for i in range(9):
                for y in (-.96, .96): d.bolt((x - .42 + i * .105, y, 2.205), (0, 0, 1), .022, .03)
            for y in (-.6, .6): d.pipe([(x, y, 2.36), (x, y, 2.56), (x + (.5 if x < -7 else -.5), y, 2.56)], .07, STEEL, .1, 10); d.rod((x, y, 2.36), (x, y, 2.4), .12, BOLT, 14)
        for y in (-.6, .6): d.pipe([(-7.62, y, 2.56), (-5.78, y, 2.56)], .07, STEEL, 0, 10); d.rod((-6.74, y, 2.56), (-6.66, y, 2.56), .12, BOLT, 14, c=.01)
        for x in (-7.2, -6.2):
            for y in (-1, 1):
                t = pi / 2 + y * .72; d.rod(polar(x, t, 1.88), polar(x, t, 2.12), .1, STEEL, 14, c=.012); d.rod(polar(x, t, 2.12), polar(x, t, 2.17), .15, STEEL, 14, c=.012)
    else: # feet, terminal box
        for y in (-1, 1):
            d.box((-6.7, y * 1.72, -1.12), (4.7, .5, .12), GEN, .015)
            for x in (-8.7, -7.7, -6.7, -5.7, -4.7): d.plate([(0, 0), (.42, 0), (.1, .72), (-.08, .72)], .05, GEN, Matrix(((0, 0, 1, x), (y, 0, 0, y * 1.52), (0, 1, 0, -1.07), (0, 0, 0, 1))))
        d.box((-8.35, -2.02, -.55), (.9, .4, .6), DARK, .03); d.box((-8.35, -2.23, -.55), (.8, .02, .5), FRAME, .006)
        for x in (-8.6, -8.35, -8.1): d.pipe([(x, -2.02, -.8), (x, -2.02, -1.6), (x, -1.8, -2.45)], .045, CABLE, .2, 8)
    p.build(); d.build()
gen_half('Generator casing upper', 0, pi, True); gen_half('Generator casing lower', pi, TAU, False)

root = empty('Generator rotor'); p = Part('Generator rotor body', root)
p.solid([(-11.4, .2), (-10.9, .2), (-10.88, .26), (-10.3, .26), (-10.28, .3), (-9.4, .3), (-9.38, .4), (-8.95, .46), (-8.9, .5)], BRIGHT, 32)
p.solid([(-4.62, .3), (-4.6, .4), (-4.45, .46), (-4.4, .5)][::-1], BRIGHT, 32)
p.solid([(-8.92, .5), (-8.9, 1.08), (-8.4, 1.08), (-8.4, 1.18), (-4.92, 1.18), (-4.92, 1.08), (-4.42, 1.08), (-4.4, .5)], DARK, 48)
for x0, x1 in ((-8.95, -8.36), (-4.96, -4.37)): p.solid([(x0, 1.1), (x0 + .03, 1.23), (x1 - .03, 1.23), (x1, 1.1)], BRIGHT, 48) # retaining rings
for i in range(36): # copper bars in slots, two poles left solid
    t = i / 36 * TAU
    if abs(cos(t)) > .9: continue
    p.box((-6.66, 0, 1.18), (3.38, .1, .1), COPPER, .012, Matrix.Rotation(t - pi / 2, 4, 'X'))
for q in (0, pi):
    for o in (-.28, 0, .28): p.box((-6.66, 0, 1.17), (3.38, .2, .09), STEEL, .012, Matrix.Rotation(q + o - pi / 2, 4, 'X'))
for x, k in ((-9.12, 1), (-4.24, -1)): # shaft fans
    p.turn([(x - .06, .4), (x - .06, .62), (x + .06, .62), (x + .06, .4)], STEEL, 0, TAU, 32)
    for i in range(16): p.blade(x, i / 16 * TAU, .6, .98, (.16, .18), (.7 * k, .9 * k), BLADE, .1, .06, 2, False)
p.build()

# ---------- bearings ----------
def bearing(name, x):
    p = Part(name)
    p.turn(soft([(x - .3, .35), (x - .3, .7), (x - .24, .74), (x + .24, .74), (x + .3, .7), (x + .3, .35)]), STEEL, 0, pi, 32)
    p.box((x, 0, -.27), (.62, 1.5, .56), STEEL, .03)
    for s in (-1, 1):
        p.turn(soft([(x + s * .3, .33), (x + s * .3, .56), (x + s * .37, .53), (x + s * .37, .33)] if s > 0 else [(x + s * .37, .33), (x + s * .37, .53), (x + s * .3, .56), (x + s * .3, .33)], .01), BRIGHT, 0, TAU, 32)
        for i in range(8): p.bolt(polar(x + s * .345, (i + .5) / 8 * TAU, .45), (s, 0, 0), .026, .045)
        p.box((x, s * .84, .05), (.56, .24, .1), STEEL, .015); p.box((x, s * .84, -.05), (.56, .24, .1), STEEL, .015)
        for u in (-.17, .17): p.bolt((x + u, s * .85, .1), (0, 0, 1), .045, .08); p.rod((x + u, s * .85, .17), (x + u, s * .85, .23), .022, BRIGHT, 6)
    p.rod((x, 0, .72), (x, 0, .84), .07, BOLT, 6); p.pipe([(x, 0, .82), (x, 0, .98), (x, -.36, .98)], .028, BRIGHT, .06, 8); p.rod((x, -.36, .98), (x, -.5, .98), .07, DARK, 12, c=.01) # vibration sensor
    p.pipe([(x, -.8, -.42), (x, -.66, -.42)], .11, BOLT, 0, 14)
    p.build()
bearing('Bearing 1', -9.95); bearing('Bearing 2', -3.05)

# ---------- exciter ----------
p = Part('Exciter')
p.turn(soft([(-11.95, .1), (-11.95, .66), (-11.88, .74), (-10.62, .74), (-10.55, .68), (-10.55, .34), (-10.62, .34)]), GEN, 0, TAU, 36)
for i in range(7): x = -11.75 + i * .17; p.turn([(x - .025, .72), (x - .025, .82), (x + .025, .82), (x + .025, .72)], GEN, 0, TAU, 36)
p.box((-11.25, 0, .92), (.8, .6, .34), DARK, .03); p.box((-11.25, 0, -.98), (1.5, 1.2, .74), FRAME, .03); p.box((-11.25, 0, -1.94), (1.3, 1.05, 1.2), DARK, .03)
for i in range(10): p.bolt(polar(-11.95, i / 10 * TAU, .56), (-1, 0, 0), .03, .045)
p.pipe([(-11.25, -.3, .92), (-11.25, -.95, .92), (-11.25, -.95, -2.4)], .05, CABLE, .15, 8)
p.build()

# ---------- base frame, stands and small pipes ----------
p = Part('Base frame'); Z = -2.55 # top of the concrete
def ibeam(x0, x1, y, z0, h, w):
    p.box(((x0 + x1) / 2, y, z0 + .03), (x1 - x0, w, .06), FRAME, .008); p.box(((x0 + x1) / 2, y, z0 + h - .03), (x1 - x0, w, .06), FRAME, .008); p.box(((x0 + x1) / 2, y, z0 + h / 2), (x1 - x0, .05, h - .1), FRAME, 0)
    for i in range(int((x1 - x0) / 1.1) + 1): x = x0 + .1 + i * 1.1; p.box((x, y, z0 + h / 2), (.03, w * .9, h - .1), FRAME, 0)
for s in (-1, 1):
    ibeam(-9.4, -4, s * 1.72, Z, 1.36, .5); ibeam(-.2, 9.8, s * 2.45, Z, .34, .3)
    for x in (-9.1, -7.9, -6.7, -5.5, -4.3): p.bolt((x, s * 1.9, Z + .06), (0, 0, 1), .05, .08)
for x in (-8.7, -6.7, -4.7): p.box((x, 0, Z + .35), (.3, 3.2, .5), FRAME, .02)
for x in (.4, 2.9, 5.3): p.box((x, 0, Z + .13), (.26, 4.8, .26), FRAME, .015)
for x in (7.6, 9.4): # the exhaust casing reaches almost to the floor here, so only short pieces at the sides
    for s in (-1, 1): p.box((x, s * 2.0, Z + .13), (.26, .8, .26), FRAME, .015)
for x, r, y in ((.42, 1.9, 1.5), (5.55, 1.98, 1.55), (8.25, 2.52, 1.75)): # legs that hold the casing
    for s in (-1, 1):
        top = -math.sqrt(r * r - y * y)
        p.plate([(-.36, Z + .25), (.36, Z + .25), (.2, top), (-.2, top)], .09, FRAME, Matrix(((1, 0, 0, x), (0, 0, 1, s * y - .045), (0, 1, 0, 0), (0, 0, 0, 1))))
        p.box((x, s * y, Z + .29), (.86, .4, .07), FRAME, .01)
        for u in (-.34, .34): p.bolt((x + u, s * y, Z + .325), (0, 0, 1), .04, .06)
for x in (-9.95, -3.05): # bearing stands
    lo = lambda z, w, y: [(x - w, -y, z), (x + w, -y, z), (x + w, y, z), (x - w, y, z)]
    p.loft([lo(Z, .46, 1.0), lo(Z + .12, .46, 1.0)], FRAME); p.loft([lo(Z + .12, .38, .9), lo(-.66, .32, .78)], DARK); p.loft([lo(-.66, .38, .86), lo(-.55, .38, .86)], FRAME)
    for s in (-1, 1):
        for y in (-.45, 0, .45): p.loft([[(x + s * a, y + b, z) for a, b in ((.34, -.025), (.46, -.025), (.46, .025), (.34, .025))] for z in (Z + .12, Z + .13)] + [[(x + s * a, y + b, -.67) for a, b in ((.3, -.025), (.37, -.025), (.37, .025), (.3, .025))]], FRAME)
        for y in (-.88, .88): p.bolt((x + s * .4, y, Z + .12), (0, 0, 1), .035, .06)
    p.box((x, -.93, -.8), (.3, .16, .34), FRAME, .02); p.rod((x, -1.0, -.8), (x, -1.03, -.8), .09, BRIGHT, 16)
# oil supply and drain along the back, cable tray along the front
p.pipe([(-9.95, 1.05, -1.2), (-9.95, 2.35, -1.2), (-9.95, 2.35, -2.2), (-3.05, 2.35, -2.2), (-3.05, 2.35, -1.2), (-3.05, 1.05, -1.2)], .075, OIL, .25, 10)
for y in (-2.62, -2.88): p.box((3.4, y, Z + .52), (12.4, .02, .1), FRAME, 0)
for i in range(32): p.box((-2.7 + i * .39, -2.75, Z + .49), (.05, .26, .02), FRAME, 0)
for i in range(5): p.pipe([(-2.75, -2.67 - i * .04, Z + .515), (9.5, -2.67 - i * .04, Z + .515)], .017, CABLE, 0, 6)
for x in (-2.3, .1, 5.1, 7.4, 9.3): p.box((x, -2.75, Z + .22), (.07, .3, .45), FRAME, 0)
p.box((-1.9, -2.72, Z + .95), (.5, .34, .86), DARK, .025); p.box((-1.9, -2.9, Z + .98), (.4, .02, .62), FRAME, .006); p.rod((-1.76, -2.905, Z + .95), (-1.76, -2.93, Z + .95), .03, BRIGHT, 8)
p.build()

# ---------- intake duct ----------
p = Part('Intake duct'); X = -1.3
def ribbed(loops, ribs, mat=DARK, h=.1, w=.07, rib=FRAME):
    p.loft(loops, mat)
    for lp in ribs: # a collar just outside the skin
        c = sum((Vector(q) for q in lp), Vector()) / len(lp); n = (Vector(lp[1]) - Vector(lp[0])).cross(Vector(lp[len(lp) // 2]) - Vector(lp[0])).normalized()
        g = lambda k, s: [Vector(q) + (Vector(q) - c).normalized() * k + n * s for q in lp]
        A, B, C, D = g(-.03, -w / 2), g(h, -w / 2), g(h, w / 2), g(-.03, w / 2); m = len(lp)
        p.add(A + B + C + D, [(a * m + j, a * m + (j + 1) % m, (a + 1) % 4 * m + (j + 1) % m, (a + 1) % 4 * m + j) for a in range(4) for j in range(m)], rib)
# plenum: round bottom, straight sides, narrowing to the rising duct
def ush(x, top=1.5, R=2.42): return [(x, R, top)] + [(x, R * cos(t), R * sin(t)) for t in [-pi * i / 20 for i in range(21)]] + [(x, -R, top)]
ribbed([ush(-2.12), ush(-.46)], [ush(-2.08), ush(-1.3), ush(-.5)])
rect = lambda c, u, v, a, b: [tuple(Vector(c) + Vector(u) * i * a / 2 + Vector(v) * j * b / 2) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
sec = lambda z, wy, y=0: rect((X, y, z), (1, 0, 0), (0, 1, 0), 1.66, wy)
ribbed([sec(1.5, 4.84), sec(2.5, 3.5, .3), sec(3.4, 3.2, .45)], [sec(1.52, 4.84), sec(2.5, 3.5, .3), sec(3.4, 3.2, .45)])
# elbow to the back, then the silencer up to the filter house wall
E = []
for i in range(7):
    t = i / 6 * pi / 2; c = Vector((X, 2.05, 3.4)); e = Vector((0, -cos(t), sin(t))); E.append((c, e, t))
el = [rect(c + e * 1.6, (1, 0, 0), e, 1.66, 3.2 - i * .1) for i, (c, e, t) in enumerate(E)]
ribbed(el, [el[2], el[4], el[6]])
box = lambda y, wx, h, z=5.0: rect((X, y, z), (1, 0, 0), (0, 0, 1), wx, h)
ribbed([box(2.05, 1.66, 2.6), box(3.0, 3.3, 3.1, 5.2)], [box(2.1, 1.7, 2.62)])
ribbed([box(3.0, 3.3, 3.1, 5.2), box(9.25, 3.3, 3.1, 5.2)], [box(y, 3.3, 3.1, 5.2) for y in (3.04, 4.1, 5.2, 6.3, 7.4)], GEN)
for s in (-1, 1):
    for y in (3.57, 4.65, 5.75, 6.85): p.box((X + s * 1.66, y, 5.2), (.05, .7, 2.3), DARK, .02)
for s in (-1, 1): # bolted front and back plates of the plenum, open for the shaft
    x = X + s * .83; p.turn(soft([(x, .8), (x, 2.3), (x + s * .05, 2.3), (x + s * .05, .8)] if s > 0 else [(x + s * .05, .8), (x + s * .05, 2.3), (x, 2.3), (x, .8)], .01), FRAME, 0, TAU, 48)
    for i in range(32): p.bolt(polar(x + s * .05, i / 32 * TAU, 2.2), (s, 0, 0), .03, .04)
    p.turn([(x, .4), (x, .9), (x + s * .12, .82), (x + s * .12, .4)] if s > 0 else [(x + s * .12, .4), (x + s * .12, .82), (x, .9), (x, .4)], STEEL, 0, TAU, 36)
p.turn(soft([(-.5, 1.75), (-.5, 2.2), (-.42, 2.2), (-.42, 1.8)], .01), BRIGHT, 0, TAU, 48)
p.box((X, -2.47, .55), (.7, .06, 1.0), FRAME, .02); p.rod((X + .22, -2.5, .55), (X + .22, -2.56, .55), .05, BRIGHT, 10) # access door
for s in (-1, 1): p.box((X, s * 1.6, -2.05), (1.2, .3, 1.0), FRAME, .02)
p.build()

# ---------- exhaust duct to the boiler ----------
p = Part('Exhaust duct')
def oval(x, q, grow=0): # circle at the turbine, rounded rectangle at the boiler
    c = lerp(0, 1.6, q); L = []
    for i in range(48):
        t = TAU * i / 48; y, z = cos(t), sin(t); m = max(abs(y), abs(z)); k = min(1 / m, 1.32) # clipped corners
        L.append((x, lerp(y * 2.72, y * k * 3.1, q) * (1 + grow), c + lerp(z * 2.72, z * k * 4.0, q) * (1 + grow)))
    return L
p.loft([oval(10.02, 0), oval(10.2, 0)], HEAT)
for i in range(4): x = 10.24 + i * .13; p.turn(soft([(x - .045, 2.6), (x - .045, 2.86), (x + .045, 2.86), (x + .045, 2.6)], .035), DARK, 0, TAU, 48) # bellows
xs = [10.7 + i * .59 for i in range(8)]; Q = lambda x: clamp((x - 10.7) / 4.1, 0, 1) ** .85
loops = [oval(x, Q(x)) for x in xs]; ribbed(loops, loops[:-1] + [oval(14.72, Q(14.72))], GUN, .13, .08, FRAME)
for x in (11.9, 13.9):
    q = Q(x); w = lerp(2.72, 3.1, q) * .72; zb = lerp(0, 1.6, q) - lerp(2.72, 4.0, q)
    for s in (-1, 1): p.box((x, s * w, (zb - 2.95) / 2 + .15), (.4, .4, max(.2, zb + 2.95 + .3)), FRAME, .02)
p.build()

# ---------- shading baked into vertex colours, then export ----------
objs = [o for o in bpy.data.objects if o.type == 'MESH']
if not FAST:
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 48
    sc.world = bpy.data.worlds.new('World'); sc.world.light_settings.distance = .9
    sc.render.bake.target = 'VERTEX_COLORS'
    import numpy as np
    for o in objs:
        a = o.data.color_attributes.new('Shade', 'FLOAT_COLOR', 'POINT'); o.data.color_attributes.active_color = a; o.data.color_attributes.render_color_index = 0
        bpy.ops.object.select_all(action='DESELECT')
        # neighbours that move together shade each other, parts that come apart do not
        for q in objs: q.hide_render = not (q is o or o.parent and q.parent is o.parent)
        o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='AO')
        n = len(o.data.vertices); c = np.empty(n * 4, np.float32); a.data.foreach_get('color', c); c = c.reshape(-1, 4)
        c[:, :3] = .42 + .58 * np.clip(c[:, :3], 0, 1) ** .8; c[:, 3] = 1; a.data.foreach_set('color', c.ravel())
    for q in objs: q.hide_render = False
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'blender', 'gas-turbine.blend'), compress=True)
bpy.ops.export_scene.gltf(filepath=os.path.join(ROOT, 'models', 'gas-turbine.glb'), export_format='GLB', export_yup=True, export_apply=True,
    export_texcoords=False, export_extras=True, export_animations=False, export_vertex_color='NONE' if FAST else 'ACTIVE', export_draco_mesh_compression_enable=False)
tris = {o.name: sum(len(f.vertices) - 2 for f in o.data.polygons) for o in objs}
print('TRIANGLES', sum(tris.values()), tris)
