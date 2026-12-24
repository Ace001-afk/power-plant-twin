"""Shared by the model scripts in this folder: materials, a small mesh builder, parts used more than once, shading and export.

X runs along the shaft, Z is up, -Y faces the default camera. 1 unit = 1 m.
"""
import bpy, math, os, sys
from math import pi, sin, cos
from mathutils import Matrix, Vector, Quaternion

FAST = 'fast' in sys.argv
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TAU = 2 * pi
clamp = lambda v, a, b: min(b, max(a, v))
lerp = lambda a, b, t: a + (b - a) * t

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
CLAD = material('Insulation cladding', 'b3bbc3', .88, .38)
GRATE = material('Grating', '39424b', .6, .55)
SIGN = material('Sign', 'dfe5ea', .1, .6)

# ---------- mesh collector ----------
class Part:
    shift = (0, 0, 0)  # parts made while this is set are moved by it
    def __init__(self, name, parent=None, outline=True, sharp=32, inside=False, small=0):
        self.name, self.parent, self.outline, self.sharp, self.inside, self.small = name, parent, outline, sharp, inside, small
        self.v, self.f, self.m, self.mats = [], [], [], []
        self.at, self.bolts = Part.shift, None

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
        # bolts get their own object, the page leaves them out when the camera is far away
        if not self.bolts: self.bolts = Part(self.name + ' bolts', self.parent, False, self.sharp, small=24)
        self.bolts.add(v, f, mat)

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
        me = bpy.data.meshes.new(self.name); me.from_pydata([tuple(a + b for a, b in zip(p, self.at)) for p in self.v], [], self.f)
        for m in self.mats: me.materials.append(m)
        me.polygons.foreach_set('material_index', self.m)
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
        me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(self.sharp))
        o = bpy.data.objects.new(self.name, me); bpy.context.collection.objects.link(o)
        if self.parent: o.parent = self.parent
        if not self.outline: o['outline'] = False  # the page then leaves it out of the X-ray outline
        if self.inside: o['inside'] = True  # the page draws it only with X-ray or open casings
        if self.small: o['small'] = self.small  # drawn only while 1 m is at least this many pixels high on the screen
        if self.bolts: self.bolts.build()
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
def move(e, at, turn=0): e.location = at; e.rotation_euler = (0, 0, turn); bpy.context.view_layer.update(); return e
def copy(e, name, at, turn=0):
    """the parts of a named empty once more in another place. They share the mesh, so the file stays small"""
    c = empty(name)
    for o in e.children:
        q = bpy.data.objects.new(o.name.replace(e.name, name), o.data); bpy.context.collection.objects.link(q); q.parent = c
        for k in o.keys(): q[k] = o[k]
    return move(c, at, turn)

def flange(p, x, r, h, w, a, b, bolts, mat=GUN):
    """ring flange with bolts on both faces"""
    p.turn([(x - w, r - .04), (x - w, r + h - .015), (x - w + .015, r + h), (x + w - .015, r + h), (x + w, r + h - .015), (x + w, r - .04)], mat, a, b, 36, cut=BRIGHT)
    p.turn([(x - .006, r), (x - .006, r + h + .004), (x + .006, r + h + .004), (x + .006, r)], DARK, a, b, 36)
    for t in spread(bolts, a, b):
        for s in (-1, 1): p.bolt(polar(x + s * w, t, r + h * .55), (s, 0, 0), .034, .05)

CAN = [(i + .5) / 14 * TAU for i in range(14)]

def ribbed(p, loops, ribs, mat=DARK, h=.1, w=.07, rib=FRAME):
    p.loft(loops, mat)
    for lp in ribs: # a collar just outside the skin
        c = sum((Vector(q) for q in lp), Vector()) / len(lp); n = (Vector(lp[1]) - Vector(lp[0])).cross(Vector(lp[len(lp) // 2]) - Vector(lp[0])).normalized()
        g = lambda k, s: [Vector(q) + (Vector(q) - c).normalized() * k + n * s for q in lp]
        A, B, C, D = g(-.03, -w / 2), g(h, -w / 2), g(h, w / 2), g(-.03, w / 2); m = len(lp)
        p.add(A + B + C + D, [(a * m + j, a * m + (j + 1) % m, (a + 1) % 4 * m + (j + 1) % m, (a + 1) % 4 * m + j) for a in range(4) for j in range(m)], rib)

# ---------- covers and flanges ----------
def stand_on(p, d):
    """matrix that moves the X axis to point p and turns it to direction d"""
    return Matrix.Translation(p) @ Vector((1, 0, 0)).rotation_difference(Vector(d)).to_matrix().to_4x4()
def cover(p, M, R, h, n, mat=GUN, top=BRIGHT, r=.03):
    """round bolted cover, M maps the X axis to its direction"""
    p.solid(soft([(-.12, R * .86), (h * .5, R * .86), (h * .5, R), (h, R), (h, R * .7), (h + .03, R * .62)], .012), mat, 28, M)
    if top: p.solid([(h, R * .6), (h + .045, R * .58), (h + .05, R * .5)], top, 24, M)
    ax = M.to_3x3() @ Vector((1, 0, 0))
    for i in range(n): p.bolt(M @ Vector((h, R * .85 * cos(i / n * TAU), R * .85 * sin(i / n * TAU))), ax, r, r * 1.5)
def joint(p, M, R, r, n, w=.07, mat=GUN):
    """pair of pipe flanges, centre plane at the origin of M"""
    for s in (-1, 1): p.turn(soft([(min(s * .005, s * w), r), (min(s * .005, s * w), R), (max(s * .005, s * w), R), (max(s * .005, s * w), r)], .01), mat, 0, TAU, 28, M=M)
    ax = M.to_3x3() @ Vector((1, 0, 0))
    for i in range(n):
        for s in (-1, 1): p.bolt(M @ Vector((s * w, (R + r) / 2 * cos(i / n * TAU), (R + r) / 2 * sin(i / n * TAU))), ax * s, .034, .05)

# ---------- generator ----------
def gen_half(name, a, b, up, cooler, leads):
    root = empty(name); p = Part(name + ' shell', root); d = Part(name + ' inside', root, outline=False, small=9); s = 1 if up else -1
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
    if up: c = Part(name + ' cooler', root, outline=False)
    if up and cooler == 'domes':
        for x in (-8.1, -5.3):
            c.box((x, 0, 1.98), (.86, 1.9, .3), GEN, .03); c.box((x, 0, 2.17), (.96, 2.0, .07), BRIGHT, .012); c.box((x, 0, 2.29), (.8, 1.82, .18), DARK, .04)
            for i in range(9):
                for y in (-.96, .96): c.bolt((x - .42 + i * .105, y, 2.205), (0, 0, 1), .022, .03)
            for y in (-.6, .6): c.pipe([(x, y, 2.36), (x, y, 2.56), (x + (.5 if x < -7 else -.5), y, 2.56)], .07, STEEL, .1, 10); c.rod((x, y, 2.36), (x, y, 2.4), .12, BOLT, 14)
        for y in (-.6, .6): c.pipe([(-7.62, y, 2.56), (-5.78, y, 2.56)], .07, STEEL, 0, 10); c.rod((-6.74, y, 2.56), (-6.66, y, 2.56), .12, BOLT, 14, c=.01)
    if up and cooler == 'top': # one long air cooler with louvres along the top
        lo = lambda z, w, l: [(-6.7 - l, -w, z), (-6.7 + l, -w, z), (-6.7 + l, w, z), (-6.7 - l, w, z)]
        c.loft([lo(1.7, .95, 2.0), lo(2.12, .95, 2.0), lo(2.2, .98, 2.04), lo(2.62, .98, 2.04), lo(2.74, .82, 1.88)], GEN)
        c.box((-6.7, 0, 2.17), (4.2, 2.08, .07), BRIGHT, .012)
        for i in range(17):
            for y in (-1, 1): c.bolt((-8.7 + i * .25, y * 1.015, 2.205), (0, 0, 1), .022, .03)
        for i in range(5):
            x = -8.3 + i * .8
            for y in (-1, 1):
                c.box((x, y * .985, 2.41), (.66, .03, .32), DARK, .006)
                for q in range(4): c.box((x, y * 1.0, 2.31 + q * .068), (.6, .03, .02), STEEL, 0)
        for y in (-.42, .42): # cooling water in and out
            c.pipe([(-8.45, y, 2.7), (-8.45, y, 2.95), (-8.0, y, 2.95), (-5.4, y, 2.95), (-4.95, y, 2.95), (-4.95, y, 2.7)], .07, STEEL, .12, 10)
            for x in (-7.4, -6.0): c.rod((x - .04, y, 2.95), (x + .04, y, 2.95), .12, BOLT, 14, c=.01)
    if up: # lifting lugs
        for x in (-7.2, -6.2):
            for y in (-1, 1):
                t = pi / 2 + y * .72; d.rod(polar(x, t, 1.88), polar(x, t, 2.12), .1, STEEL, 14, c=.012); d.rod(polar(x, t, 2.12), polar(x, t, 2.17), .15, STEEL, 14, c=.012)
    else: # feet, terminal box
        for y in (-1, 1):
            d.box((-6.7, y * 1.72, -1.12), (4.7, .5, .12), GEN, .015)
            for x in (-8.7, -7.7, -6.7, -5.7, -4.7): d.plate([(0, 0), (.42, 0), (.1, .72), (-.08, .72)], .05, GEN, Matrix(((0, 0, 1, x), (y, 0, 0, y * 1.52), (0, 1, 0, -1.07), (0, 0, 0, 1))))
        if leads:
            d.box((-8.35, -2.02, -.55), (.9, .4, .6), DARK, .03); d.box((-8.35, -2.23, -.55), (.8, .02, .5), FRAME, .006)
            for x in (-8.6, -8.35, -8.1): d.pipe([(x, -2.02, -.8), (x, -2.02, -1.6), (x, -1.8, -2.45)], .045, CABLE, .2, 8)
    p.build(); d.build()
    if up: c.build()

def generator(cooler='domes', leads=True):
    """casing halves and rotor. cooler: 'domes' or 'top', leads: cable box at the front"""
    gen_half('Generator casing upper', 0, pi, True, cooler, leads); gen_half('Generator casing lower', pi, TAU, False, cooler, leads)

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

# ---------- exciter ----------
def exciter():
    p = Part('Exciter')
    p.turn(soft([(-11.95, .1), (-11.95, .66), (-11.88, .74), (-10.62, .74), (-10.55, .68), (-10.55, .34), (-10.62, .34)]), GEN, 0, TAU, 36)
    for i in range(7): x = -11.75 + i * .17; p.turn([(x - .025, .72), (x - .025, .82), (x + .025, .82), (x + .025, .72)], GEN, 0, TAU, 36)
    p.box((-11.25, 0, .92), (.8, .6, .34), DARK, .03); p.box((-11.25, 0, -.98), (1.5, 1.2, .74), FRAME, .03); p.box((-11.25, 0, -1.94), (1.3, 1.05, 1.2), DARK, .03)
    for i in range(10): p.bolt(polar(-11.95, i / 10 * TAU, .56), (-1, 0, 0), .03, .045)
    p.pipe([(-11.25, -.3, .92), (-11.25, -.95, .92), (-11.25, -.95, -2.4)], .05, CABLE, .15, 8)
    p.build()


# ---------- frames ----------
def ibeam(p, x0, x1, y, z0, h, w):
    p.box(((x0 + x1) / 2, y, z0 + .03), (x1 - x0, w, .06), FRAME, .008); p.box(((x0 + x1) / 2, y, z0 + h - .03), (x1 - x0, w, .06), FRAME, .008); p.box(((x0 + x1) / 2, y, z0 + h / 2), (x1 - x0, .05, h - .1), FRAME, 0)
    for i in range(int((x1 - x0) / 1.1) + 1): x = x0 + .1 + i * 1.1; p.box((x, y, z0 + h / 2), (.03, w * .9, h - .1), FRAME, 0)

def stand(p, x, Z):
    """bearing stand on a floor at height Z"""
    lo = lambda z, w, y: [(x - w, -y, z), (x + w, -y, z), (x + w, y, z), (x - w, y, z)]
    p.loft([lo(Z, .46, 1.0), lo(Z + .12, .46, 1.0)], FRAME); p.loft([lo(Z + .12, .38, .9), lo(-.66, .32, .78)], DARK); p.loft([lo(-.66, .38, .86), lo(-.55, .38, .86)], FRAME)
    for s in (-1, 1):
        for y in (-.45, 0, .45): p.loft([[(x + s * a, y + b, z) for a, b in ((.34, -.025), (.46, -.025), (.46, .025), (.34, .025))] for z in (Z + .12, Z + .13)] + [[(x + s * a, y + b, -.67) for a, b in ((.3, -.025), (.37, -.025), (.37, .025), (.3, .025))]], FRAME)
        for y in (-.88, .88): p.bolt((x + s * .4, y, Z + .12), (0, 0, 1), .035, .06)
    p.box((x, -.93, -.8), (.3, .16, .34), FRAME, .02); p.rod((x, -1.0, -.8), (x, -1.03, -.8), .09, BRIGHT, 16)

# ---------- steel frames, handrails, signs, vessels ----------
def hbeam(p, a, b, w, mat=FRAME, t=.035, turn=0):
    """H section between two points"""
    a, b = Vector(a), Vector(b); d = b - a; M = Matrix.Translation(a) @ Vector((0, 0, 1)).rotation_difference(d).to_matrix().to_4x4() @ Matrix.Rotation(turn, 4, 'Z'); l = d.length
    for s in (-1, 1): p.box((0, s * (w / 2 - t / 2), l / 2), (w, t, l), mat, 0, M)
    p.box((0, 0, l / 2), (t, w - 2 * t, l), mat, 0, M)
def rail(p, pts, h=1.08):
    """handrail along points on a platform"""
    P = [Vector(q) for q in pts]
    for k in (.55, h): p.pipe([q + Vector((0, 0, k)) for q in P], .026, FUEL if k == h else FRAME, .1, 5, steps=2)
    for a, b in zip(P, P[1:]):
        n = max(1, round((b - a).length / 1.7))
        for i in range(n + (b == P[-1])): q = a.lerp(b, i / n); p.rod(q, q + Vector((0, 0, h)), .026, FRAME, 5)
def label(p, text, size, M, mat=SIGN):
    import bmesh
    c = bpy.data.curves.new('t', 'FONT'); c.body = text; c.size = size; c.extrude = .008; c.align_x = c.align_y = 'CENTER'; c.resolution_u = 2
    o = bpy.data.objects.new('t', c); bpy.context.collection.objects.link(o)
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    p.add([tuple(v.co) for v in bm.verts], [tuple(v.index for v in f.verts) for f in bm.faces], mat, M); bm.free(); bpy.data.objects.remove(o)
FRONT = lambda x, y, z: Matrix(((1, 0, 0, x), (0, 0, -1, y), (0, 1, 0, z), (0, 0, 0, 1)))  # flat drawing that faces the camera
UP = lambda x, y, z=0: Matrix.Translation((x, y, z)) @ Matrix.Rotation(-pi / 2, 4, 'Y')     # turned bodies that stand upright
def dished(l, r, d, n=6): return [(-l / 2 + d - d * cos(pi / 2 * i / n), max(.02, r * sin(pi / 2 * i / n))) for i in range(n + 1)] + [(lerp(d - l / 2, l / 2 - d, i / 14), r) for i in range(1, 14)] + [(l / 2 - d + d * sin(pi / 2 * i / n), max(.02, r * cos(pi / 2 * i / n))) for i in range(n + 1)]

def ring(z, hx, hy, r=.12, n=3):
    """rounded rectangle at height z"""
    return [(sx * (hx - r) + r * cos(a), sy * (hy - r) + r * sin(a), z) for sx, sy, k in ((1, 1, 0), (-1, 1, 1), (-1, -1, 2), (1, -1, 3)) for a in [(k + i / n) * pi / 2 for i in range(n + 1)]]
def torus(p, x, y, z, R, r, mat, n=20, seg=6): p.pipe([(x + R * cos(i / n * TAU), y + R * sin(i / n * TAU), z) for i in range(n)], r, mat, 0, seg, True)
def sign(p, text, x, y, z, w, h, size):
    """board that faces the camera"""
    p.box((x, y, z), (w, .04, h), DARK, .01); label(p, text, size, FRONT(x, y - .022, z - .01))
def cabinet(p, d, x, y, z, w, t, h, doors=1, mat=GEN, front=-1):
    p.box((x, y, z + h / 2), (w, t, h), mat, .025); p.box((x, y, z + h + .03), (w + .1, t + .1, .06), DARK, .015)
    for i in range(doors):
        u = w / doors; c = x - w / 2 + u * (i + .5); d.box((c, y + front * t / 2, z + h * .5), (u - .06, .03, h - .14), mat, .01)
        d.box((c + u * .32, y + front * (t / 2 + .025), z + h * .5), (.035, .04, .16), BRIGHT, .005); d.box((c, y + front * (t / 2 + .016), z + h * .82), (u * .5, .012, h * .1), DARK, 0)
def fence(p, d, a, b_, mat, HF=2.1, gap=.28):
    """steel fence between two points on the ground: posts and rails go to p, the pales to d"""
    a, b_ = Vector((*a, 0)), Vector((*b_, 0)); l = (b_ - a).length; n = max(1, round(l / 2.8)); al = abs(b_.x - a.x) > abs(b_.y - a.y)
    for i in range(n + 1): q = a.lerp(b_, i / n); p.box((q.x, q.y, HF / 2 + .05), (.09, .09, HF + .1), FRAME, 0)
    for z in (.35, HF - .35): q = (a + b_) / 2; p.box((q.x, q.y, z), (l, .04, .06) if al else (.04, l, .06), FRAME, 0)
    m = round(l / gap)
    for i in range(m): q = a.lerp(b_, (i + .5) / m); d.box((q.x, q.y, HF / 2 + .06), (.07, .018, HF) if al else (.018, .07, HF), mat, 0)

# ---------- valves, pipe supports and paving of outdoor areas ----------
X_, Y_, Z_ = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))
def disc(p, M, R0, t, mat, seg=20): p.turn([(-t, R0 - t), (-t, R0 + t), (t, R0 + t), (t, R0 - t)], mat, 0, TAU, seg, M=M)
def pipework(v, vd, s, feet, H, r, paint=GEN, fine=1):
    """valves (into part v), their fittings (vd) and pipe supports (s) for pipes at height H with radius r. Foundations are added to feet.
    fine: below 1 for fewer sides and bolts"""
    def footing(x, y, w=.5, d=.5, h=.2): feet.append((x, y, w, d, h))
    def joint(p, M, R0, r0, n, w, mat):
        """pair of flanges with bolts, plainer than the one above because there are so many"""
        ax = M.to_3x3() @ X_
        for k in (-1, 1):
            a, b = sorted((k * .005, k * w)); p.turn([(a, r0), (a, R0), (b, R0), (b, r0)], mat, 0, TAU, round(18 * fine), M=M)
            for i in range(n): t = i / n * TAU; p.bolt(M @ Vector((k * w, (R0 + r0) / 2 * cos(t), (R0 + r0) / 2 * sin(t))), ax * k, .032, .045)
    def ends(c, d, q, l=.36, n=round(8 * fine)):
        """flange pairs at both ends of a valve or a meter"""
        for s in (-1, 1): joint(v, stand_on(c + d * s * l, d), q * 1.95, q * .96, n, .042, STEEL)
    def wheel(c, d, R0=.15):
        """hand wheel in front of point c"""
        M = stand_on(c, d); disc(vd, M, R0, .013, FUEL)
        for i in range(3): a = i / 3 * TAU; vd.rod(c, M @ Vector((0, R0 * cos(a), R0 * sin(a))), .009, FUEL, 5)
    def valve(c, d=X_, q=r, top='wheel'):
        c = Vector(c); M = stand_on(c, d); ends(c, d, q)
        v.solid([(-.33, q * 1.15), (-.24, q * 1.5), (-.11, q * 2.0), (.11, q * 2.0), (.24, q * 1.5), (.33, q * 1.15)], paint, round(20 * fine), M)
        z = q * 2; v.rod(c + Z_ * (z - .04), c + Z_ * (z + .05), .1, STEEL, 14); v.rod(c + Z_ * z, c + Z_ * (z + .24), .045, STEEL, 10)
        if top == 'wheel':
            g = c + Z_ * (z + .28); v.box(g, (.17, .19, .15), paint, .02); vd.rod(g, g - Y_ * .26, .02, BRIGHT, 8); wheel(g - Y_ * .26, -Y_)
        elif top == 'motor': # gas driven cylinder that shuts the valve in an emergency
            g = c + Z_ * (z + .36); e = Vector((d.y, d.x, 0)) if d.x else X_; v.box(g, (.3, .3, .3), paint, .03)
            for s, l, q2 in ((-1, .85, .19), (1, .62, .15)):
                v.rod(g + e * s * .14, g + e * s * (.14 + l), q2, paint, 20, c=.03)
                for k in (.18, .1 + l): disc(v, stand_on(g + e * s * k, e), q2 + .005, .022, STEEL, 20)
            vd.rod(g + Z_ * .15, g + Z_ * .24, .06, FUEL, 14, c=.01); v.box(g + Z_ * .06 - Y_ * .0 + Vector((.24, 0, .0)), (.22, .26, .3), DARK, .02)
            v.rod(g + Vector((.32, .34, -.1)), g + Vector((.32, .34, .62)), .1, STEEL, 16, c=.05) # gas bottle for the drive
    def regulator(c, q=r, spring=True):
        """lowers the pressure: globe body with a wide diaphragm on top"""
        c = Vector(c); M = stand_on(c, X_); ends(c, X_, q); z = c.z
        v.solid([(-.33, q * 1.15), (-.24, q * 1.8), (-.1, q * 2.35), (.1, q * 2.35), (.24, q * 1.8), (.33, q * 1.15)], STEEL, 20, M)
        U = UP(c.x, c.y, z); v.solid([(.28, .13), (.36, .13), (.37, .08), (.56, .08)], STEEL, 16, U)
        v.solid([(.54, .1), (.57, .3), (.62, .37), (.665, .4), (.715, .4), (.76, .37), (.82, .28), (.85, .1)], paint, 28, U); v.turn([(.67, .39), (.67, .425), (.71, .425), (.71, .39)], STEEL, 0, TAU, 28, M=U)
        for i in range(12): a = i / 12 * TAU; v.bolt((c.x + .385 * cos(a), c.y + .385 * sin(a), z + .72), Z_, .02, .035)
        v.solid([(.84, .085), (1.12, .085), (1.13, .1), (1.17, .1), (1.2, .05), (1.24, .03)] if spring else [(.84, .085), (.94, .085), (.97, .05)], STEEL, 16, U)
        vd.pipe([c + Vector((.12, -.3, .66)), c + Vector((.12, -.5, .66)), c + Vector((.12, -.5, .1)), c + Vector((.52, -.5, .1)), c + Vector((.52, -.12, .04))], .014, BRIGHT, .08, 6) # senses the pressure behind it
    def slam(c, q=r):
        """shuts by itself when the pressure gets too high"""
        c = Vector(c); valve(c, X_, q, None); g = c + Z_ * .56; v.box(g, (.3, .28, .3), DARK, .025); v.rod(g + Vector((-.1, 0, .15)), g + Vector((-.1, 0, .32)), .09, paint, 16, c=.02)
        vd.rod(g - Y_ * .14, g - Y_ * .16, .08, SIGN, 16); vd.box(g + Vector((.12, -.16, .05)), (.03, .03, .3), FUEL, .006)
        vd.pipe([g + Vector((-.1, 0, .32)), g + Vector((-.1, 0, .42)), g + Vector((-.1, .3, .42)), g + Vector((-.1, .3, -.5))], .012, BRIGHT, .06, 6)
    def tee(c, d, q, l=.36): c = Vector(c); d = Vector(d); v.rod(c - d * l, c + d * l, q * 1.22, STEEL, 20, c=.015)
    def saddle(x, y, q=r, z=H, along=X_):
        """foot under a pipe"""
        footing(x, y); s.box((x, y, .1 + (z - q - .06) / 2), (.1, .1, z - q - .2), FRAME, .008); s.box((x, y, .215), (.24, .24, .03), FRAME, 0)
        s.box((x, y, z - q - .04), (.18, .34, .06) if along == X_ else (.34, .18, .06), FRAME, .008)
        M = stand_on((x, y, z), along); s.turn([(-.05, q * .98), (-.05, q + .025), (.05, q + .025), (.05, q * .98)], FRAME, 0, TAU, round(20 * fine), M=M)
    def gauge(p, c, h=.22):
        """pressure gauge on a short pipe, faces the camera"""
        c = Vector(c); p.rod(c, c + Z_ * h, .012, BRIGHT, 6); g = c + Z_ * (h + .07); p.rod(g + Y_ * .02, g - Y_ * .025, .08, DARK, 16); p.rod(g - Y_ * .02, g - Y_ * .032, .066, SIGN, 16)
    def sender(p, c, h=.2):
        """measuring head with a cable"""
        c = Vector(c); p.rod(c, c + Z_ * h, .02, BRIGHT, 8); p.rod(c + Z_ * h, c + Z_ * (h + .15), .06, paint, 14, c=.012); p.rod(c + Vector((-.09, 0, h + .09)), c + Vector((.09, 0, h + .09)), .045, paint, 12, c=.01)
    return joint, ends, wheel, valve, regulator, slam, tee, saddle, gauge, sender

def paving(g, XA, XB, YA, YB, nx, ny, areas, z, mat, paved_mat):
    """ground in small squares, so that shadows can be baked into it. areas = (x0, x1, y0, y1) with the other material"""
    dx, dy = (XB - XA) / nx, (YB - YA) / ny; grid = [(i, j) for j in range(ny) for i in range(nx)]; row = nx + 1
    paved = lambda i, j: any(x0 < XA + (i + .5) * dx < x1 and y0 < YA + (j + .5) * dy < y1 for x0, x1, y0, y1 in areas); quad4 = lambda i, j: (j * row + i, j * row + i + 1, (j + 1) * row + i + 1, (j + 1) * row + i)
    V = [(XA + i * dx, YA + j * dy, z) for j in range(ny + 1) for i in range(row)]
    g.add(V, [quad4(*q) for q in grid if not paved(*q)], mat); g.add(V, [quad4(*q) for q in grid if paved(*q)], paved_mat)

# ---------- shading baked into vertex colours, then export ----------
def group(o): return o.parent.name if o.parent else o.name.removesuffix(' bolts')
def finish(name, reach=.9, shades=lambda o, q: group(o) == group(q), tint=None):
    """writes models/<name>.glb and blender/<name>.blend
    reach: how far shading looks for neighbours, in m. shades(o, q): does object q darken o. Parts that come apart should not
    tint(o, point): extra shade for a vertex, 1 = none"""
    objs = [o for o in bpy.data.objects if o.type == 'MESH']
    if not FAST:
        sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 48
        sc.world = bpy.data.worlds.new('World'); sc.world.light_settings.distance = reach
        sc.render.bake.target = 'VERTEX_COLORS'
        import numpy as np
        for o in objs:
            if o.data.color_attributes: continue # copies share one mesh, shaded with the first of them
            a = o.data.color_attributes.new('Shade', 'FLOAT_COLOR', 'POINT'); o.data.color_attributes.active_color = a; o.data.color_attributes.render_color_index = 0
            bpy.ops.object.select_all(action='DESELECT')
            for q in objs: q.hide_render = not shades(o, q)
            o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='AO')
            n = len(o.data.vertices); c = np.empty(n * 4, np.float32); a.data.foreach_get('color', c); c = c.reshape(-1, 4)
            c[:, :3] = .42 + .58 * np.clip(c[:, :3], 0, 1) ** .8; c[:, 3] = 1
            if tint: c[:, :3] = np.clip(c[:, :3] * np.array([tint(o, v.co) for v in o.data.vertices], np.float32)[:, None], 0, 1)
            a.data.foreach_set('color', c.ravel())
        for q in objs: q.hide_render = False
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'blender', name + '.blend'), compress=True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(ROOT, 'models', name + '.glb'), export_format='GLB', export_yup=True, export_apply=True,
        export_texcoords=False, export_extras=True, export_animations=False, export_vertex_color='NONE' if FAST else 'ACTIVE', export_draco_mesh_compression_enable=False)
    tris = {o.name: sum(len(f.vertices) - 2 for f in o.data.polygons) for o in objs}
    print('TRIANGLES', sum(tris.values()), tris)
