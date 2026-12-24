"""Builds models/boiler.glb: heat recovery boiler with drums, steel frame, feed pumps and stack.

  blender -b -P blender/boiler.py            writes models/boiler.glb and blender/boiler.blend
  blender -b -P blender/boiler.py -- fast    same without the baked shading, for quick looks

Z is up, -Y faces the default camera. The origin is on the floor and X is the same as on the page: 0 is the gas turbine.
1 unit = 1 m. Shapes are simplified, not a real product. Object names matter: see models/README.md

Exhaust enters at x 14.85, crosses seven groups of tubes from hot to cold and leaves through the stack at x 38.7.
Water moves the other way. Each of the three drums sits above the tubes that fill it with steam.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

X0, X1, W = 18.5, 34.6, 4.2     # casing: ends and half width
LOW, TOP = .9, 17.5             # casing: floor and roof
LEVELS = (5.87, 11.73, 17.6)    # platforms
POSTS = (18.62, 21.3, 24.4, 28.45, 32.15, 34.48)  # columns stand between the tube groups
STACK, SR = 38.7, 1.9
PAINT = material('Casing paint', '8c98a5', .35, .46)
LINER = material('Casing liner', '8e8a84', .8, .42)
CLAD = material('Insulation cladding', 'b3bbc3', .88, .38)
GRATE = material('Grating', '39424b', .6, .55)
SIGN = material('Sign', 'dfe5ea', .1, .6)

# name, first and last row, colour from hot to cold. The page lets materials called "... tubes" glow with the heat
BANKS = [('Superheater', 19.4, 20.7, 5, 'e8743a'), ('High pressure evaporator', 21.95, 23.9, 7, 'dc6448'), ('Hot economiser', 24.95, 25.9, 4, 'c25d74'),
         ('Intermediate pressure evaporator', 26.75, 27.95, 5, '9c62a2'), ('Cold economiser', 28.95, 29.6, 3, '7570c0'), ('Low pressure evaporator', 30.45, 31.7, 5, '5284d4'), ('Preheater', 32.65, 33.6, 4, '3f9be0')]
DRUMS = [('High pressure', 22.9, .95), ('Intermediate pressure', 27.35, .75), ('Low pressure', 31.05, 1.05)]
DZ = 19.8 # height of the drums

def slab(p, us, vs, t, mat, M, back=None):
    """flat wall with a grid of points on both faces, so the baked shading has detail. M maps (u, v, 0..t)"""
    n, m = len(us), len(vs); g = lambda w: [(u, v, w) for u in us for v in vs]
    face = lambda k: [(k + i * m + j, k + i * m + j + 1, k + (i + 1) * m + j + 1, k + (i + 1) * m + j) for i in range(n - 1) for j in range(m - 1)]
    k = n * m; rim = [i * m for i in range(n)] + [(n - 1) * m + j for j in range(1, m)] + [i * m + m - 1 for i in range(n - 2, -1, -1)] + [j for j in range(m - 2, 0, -1)]
    p.add(g(0) + g(t), face(0) + face(k) + [(q, r, r + k, q + k) for q, r in zip(rim, rim[1:] + rim[:1])], mat, M)
    if back:
        if back not in p.mats: p.mats.append(back)
        e = len(p.m) - len(rim); p.m[e - (n - 1) * (m - 1) * 2:e - (n - 1) * (m - 1)] = [p.mats.index(back)] * ((n - 1) * (m - 1))
def near(ps, a, b, d=.22): return sorted({round(v, 3) for q in ps for v in (q - d, q, q + d) if a < v < b} | {a, b})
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
ALONG = lambda x, z: Matrix.Translation((x, 0, z)) @ Matrix.Rotation(pi / 2, 4, 'Z')        # turned bodies that lie across the boiler
def dished(l, r, d, n=6): return [(-l / 2 + d - d * cos(pi / 2 * i / n), max(.02, r * sin(pi / 2 * i / n))) for i in range(n + 1)] + [(lerp(d - l / 2, l / 2 - d, i / 14), r) for i in range(1, 14)] + [(l / 2 - d + d * sin(pi / 2 * i / n), max(.02, r * cos(pi / 2 * i / n))) for i in range(n + 1)]

# ---------- casing ----------
RIBS = [X0 + .06 + i * (X1 - X0 - .12) / 15 for i in range(16)]
STAYS = (3.4, 8.6, 14.6); LINES = (LOW + .06, 1.9, 5.0, 7.0, 10.2, 12.9, 16.1, TOP - .06)
def wall(name, s):
    root = empty(name); p = Part(name + ' wall', root); d = Part(name + ' ribs', root, outline=False); e = Part(name + ' doors', root, outline=False, small=6)
    M = Matrix(((1, 0, 0, 0), (0, 0, s, s * (W - .14)), (0, 1, 0, 0), (0, 0, 0, 1)))
    slab(p, near(RIBS, X0, X1), near([*STAYS, *LINES], LOW, TOP), .14, PAINT, M, LINER)
    for x in RIBS: d.box((x, s * (W + .07), (LOW + TOP) / 2), (.05, .14, TOP - LOW), PAINT, 0); d.box((x, s * (W + .145), (LOW + TOP) / 2), (.16, .025, TOP - LOW), PAINT, 0)
    for z in LINES: d.box(((X0 + X1) / 2, s * (W + .04), z), (X1 - X0, .08, .05), PAINT, 0)
    for z in STAYS: # heavy beams that keep the wall flat
        d.box(((X0 + X1) / 2, s * (W + .15), z), (X1 - X0, .26, .04), PAINT, 0)
        d.box(((X0 + X1) / 2, s * (W + .27), z), (X1 - X0, .03, .3), PAINT, 0)
    for x in (26.32, 30.02): # doors into the spaces between the tubes
        for z in (1.6, LEVELS[0] + .35, LEVELS[1] + .35):
            e.box((x, s * (W + .1), z + .75), (.86, .2, 1.4), FRAME, .02); e.box((x, s * (W + .22), z + .75), (.74, .06, 1.26), DARK, .02)
            for q in (.35, 1.15): e.box((x - .42, s * (W + .24), z + q), (.12, .08, .16), BRIGHT, .01); e.box((x + .38, s * (W + .25), z + q), (.18, .06, .06), BRIGHT, .01)
            e.pipe([(x + .2, s * (W + .24), z + .6), (x + .2, s * (W + .34), z + .6), (x + .2, s * (W + .34), z + .9), (x + .2, s * (W + .24), z + .9)], .018, BRIGHT, .03, 6)
    for x in (19.0, 21.3, 24.4, 28.45, 32.15): # peep holes and thermometers
        for z in (7.6, 13.4): e.rod((x + .32, s * W, z), (x + .32, s * (W + .3), z), .09, BOLT, 14, c=.012); e.rod((x + .32, s * (W + .3), z), (x + .32, s * (W + .33), z), .065, BRIGHT, 12)
    p.build(); d.build(); e.build()
wall('Casing front', -1); wall('Casing back', 1)

p = Part('Casing roof and floor')
ys = near([-3, -1.5, 0, 1.5, 3], -W, W); FLAT = lambda z: Matrix(((1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 1, z), (0, 0, 0, 1)))
slab(p, near(RIBS, X0, X1), ys, .14, PAINT, FLAT(TOP - .14), LINER); slab(p, near(RIBS, X0, X1), ys, .14, LINER, FLAT(LOW), PAINT)
for x in RIBS: p.box((x, 0, TOP + .06), (.06, 2 * W, .12), PAINT, 0)
for x in RIBS[::3]: p.box((x, 0, LOW / 2 + .02), (.3, 2 * W - .3, LOW - .06), DARK, 0)
p.build()

# ---------- ducts ----------
def ring(x, w, z0, z1, corner=1.42):
    L = []
    for i in range(48):
        t = TAU * i / 48; y, z = cos(t), sin(t); k = min(1 / max(abs(y), abs(z)), corner); L.append((x, y * k * w, (z0 + z1) / 2 + z * k * (z1 - z0) / 2))
    return L
def between(a, b, n): return [[tuple(lerp(u, v, i / n) for u, v in zip(p1, p2)) for p1, p2 in zip(a, b)] for i in range(n + 1)]
root = empty('Inlet duct'); p = Part('Inlet duct skin', root); d = Part('Inlet duct details', root, outline=False)
a, b, c = ring(15.3, 3.1, .6, 8.6, 1.32), ring(15.7, 3.15, .6, 9.0, 1.36), ring(X0, W, LOW, TOP)
steep = between(b, c, 6); ribbed(p, between(a, b, 1)[:1] + steep, [], PAINT); ribbed(d, [ring(x, 3.02, .68, 8.52, 1.32) for x in (14.86, 15.32)], [ring(14.9 + i * .1, 3.02, .68, 8.52, 1.32) for i in range(5)], CABLE, .16, .05, CABLE) # flexible joint
def collar(p, lp, h, w, mat):
    c0 = sum((Vector(q) for q in lp), Vector()) / len(lp); g = lambda k, s: [(q[0] + s, q[1] + (Vector(q) - c0).normalized().y * k, q[2] + (Vector(q) - c0).normalized().z * k) for q in lp]
    m = len(lp); p.add(g(-.03, -w / 2) + g(h, -w / 2) + g(h, w / 2) + g(-.03, w / 2), [(i * m + j, i * m + (j + 1) % m, (i + 1) % 4 * m + (j + 1) % m, (i + 1) % 4 * m + j) for i in range(4) for j in range(m)], mat)
for lp in between(b, c, 6)[:-1]: collar(d, lp, .17, .07, PAINT)
for k, s in ((8, 1), (16, 1), (32, 1), (40, 1), (0, 1), (24, 1), (4, 1), (20, 1)): # long stiffeners from the turbine to the casing
    d.pipe([steep[0][k], steep[-1][k]], .06, PAINT, 0, 6)
for x, z in ((15.9, .55), (17.6, .72)):
    for y in (-2.2, 2.2): hbeam(d, (x, y, 0), (x, y, z), .3); d.box((x, y, .06), (.6, .6, .12), DARK, .01)
p.build(); d.build()
root = empty('Outlet duct'); p = Part('Outlet duct skin', root); d = Part('Outlet duct details', root, outline=False)
a, b, c = ring(X1, W, LOW, TOP), ring(35.0, W, LOW, TOP), ring(37.0, 1.5, 3.4, 13.4)
steep = between(b, c, 5); p.loft([a] + steep + [ring(37.6, 1.4, 3.5, 13.3)], PAINT)
for lp in steep: collar(d, lp, .15, .07, PAINT)
for q in range(4): collar(d, ring(34.64 + q * .09, W - .06, LOW + .06, TOP - .06), .17, .045, CABLE)
for y in (-2.6, 2.6): hbeam(d, (35.2, y, 0), (35.2, y, .95), .3); d.box((35.2, y, .06), (.6, .6, .12), DARK, .01)
p.build(); d.build()

# ---------- tubes ----------
for i, (name, xa, xb, n, col) in enumerate(BANKS):
    mat = material(name + ' tubes', col, .55, .42); root = empty(name); p = Part(name + ' tubes', root, outline=False, inside=True); h = Part(name + ' headers', root, outline=False, inside=True); R = 21
    for r in range(n):
        x = lerp(xa, xb, r / (n - 1)); o = .09 * (1 if r % 2 else -1)
        for j in range(R):
            y = -3.7 + j * .37 + o
            p.add([(x + .072 * cos(TAU * k / 7), y + .072 * sin(TAU * k / 7), z) for z in (1.5, 5.4, 9.1, 12.8, 16.75) for k in range(7)], [(a * 7 + k, a * 7 + (k + 1) % 7, (a + 1) * 7 + (k + 1) % 7, (a + 1) * 7 + k) for a in range(4) for k in range(7)], mat)
        for z in (1.45, 16.8): h.rod((x, -3.98, z), (x, 3.98, z), .12, LINER, 10, c=.03)
        for z in (4.2, 7.3, 10.4, 13.5): # bars that keep the tubes apart
            h.box((x + .16, 0, z), (.025, 7.6, .14), DARK, 0)
    for z in (4.2, 7.3, 10.4, 13.5):
        for s in (-1, 1): h.box(((xa + xb) / 2, s * 3.91, z), (xb - xa + .36, .05, .13), LINER, 0)
    p.build(); h.build()

# ---------- drums ----------
root = empty('Drums'); p = Part('Drum shells', root); d = Part('Drum fittings', root, outline=False, small=6)
for name, x, r in DRUMS:
    M = ALONG(x, DZ); L = 9.3
    p.solid(dished(L, r, r * .55), CLAD, 36, M)
    for i in range(7): u = -3.6 + i * 1.2; d.turn([(u - .04, r - .01), (u - .04, r + .022), (u + .04, r + .022), (u + .04, r - .01)], BRIGHT, 0, TAU, 36, M=M)
    for s in (-1, 1):
        d.turn(soft([(s * (L / 2 - r * .55) - .05, r - .02), (s * (L / 2 - r * .55) - .05, r + .05), (s * (L / 2 - r * .55) + .05, r + .05), (s * (L / 2 - r * .55) + .05, r - .02)], .01), FRAME, 0, TAU, 36, M=M)
        cover(d, stand_on((x, s * (L / 2 - .06), DZ), (0, s, 0)), .34, .1, 12, FRAME)
        for u in (-.17, .17): d.box((x + u, s * (L / 2 + .07), DZ), (.05, .05, .5), BRIGHT, .01)
        p.loft([[(x + a, s * 2.9 + b, z) for a, b in ((-w, -.16), (w, -.16), (w, .16), (-w, .16))] for w, z in ((r * .95, 18.06), (r * .95, 18.12), (r * .8, 18.12), (r * .8, DZ - r * .45))], FRAME) # saddle
        # level gauge
        g = x + r * .62; y = s * (L / 2 - r * .16)
        d.pipe([(g, y - s * .25, DZ + r * .5), (g, y + s * .2, DZ + r * .5), (g, y + s * .2, DZ - r * .5), (g, y - s * .25, DZ - r * .5)], .025, BRIGHT, .05, 6); d.box((g, y + s * .2, DZ), (.12, .09, r * .7), DARK, .01); d.box((g, y + s * .25, DZ), (.045, .02, r * .6), SIGN, 0)
    # name plates on the handrail
    d.box((x, -6.02, LEVELS[2] + .8), (3.3, .03, .46), DARK, .01); label(d, name + ' drum', .28, FRONT(x, -6.036, LEVELS[2] + .79))
p.build(); d.build()

# ---------- pipes on and around the boiler ----------
p = Part('Boiler pipes', outline=False); d = Part('Boiler pipe fittings', outline=False, small=6)
def clamp_ring(c, n, r): d.rod(Vector(c) - Vector(n) * .05, Vector(c) + Vector(n) * .05, r + .035, BRIGHT, 16)
for name, x, r in DRUMS:
    for s in (-1, 1): # steam and water rise from the tubes into both sides of the drum
        for y in (-3.7, -2.2, -.75, .75, 2.2, 3.7): p.pipe([(x + s * (r + .22), y, TOP - .05), (x + s * (r + .22), y, DZ - .1), (x + s * r * .8, y, DZ + .16)], .1, CLAD, .3, 8, steps=5)
        q = [(x, s * 3.95, DZ - r * .8), (x, s * 3.95, 18.45), (x, s * 4.9, 18.45), (x, s * 4.9, 1.5), (x, s * 4.1, 1.5)] # water returns down the outside
        p.pipe(q, .21, CLAD, .4, 14, steps=6)
        for z in (3.2, 8.2, 14.2): clamp_ring((x, s * 4.9, z), (0, 0, 1), .21); d.box((x, s * 4.55, z), (.12, .5, .1), FRAME, 0)
        for z in LEVELS: d.rod((x, s * 4.9, z + .02), (x, s * 4.9, z + .12), .3, FRAME, 18)
for x, r, to, ys in ((22.9, .95, 21.35, (-2.1, 2.1)), (27.35, .75, 26.05, (-1.5, 1.5)), (31.05, 1.05, 29.55, (-1.5, 1.5))): # dry steam goes back to hotter tubes
    for y in ys: p.pipe([(x, y, DZ + r * .9), (x, y, DZ + r + .75), (to, y, DZ + r + .75), (to, y, TOP - .05)], .15, CLAD, .35, 12, steps=6); joint(d, stand_on((x, y, DZ + r + .16), (0, 0, 1)), .25, .15, 8, .05)
for x, r in ((19.4, .3), (20.5, .25)): # headers where the page's steam pipes begin
    p.solid(dished(6.8, r, r * .6, 4), CLAD, 24, ALONG(x, 18.62))
    for y in (-3, -1.8, -.6, .6, 1.8, 3): p.rod((x, y, TOP - .05), (x, y, 18.6), .09, CLAD, 10)
    joint(d, stand_on((x, 0, 19.12), (0, 0, 1)), r + .17, r - .02, 10, .06); p.rod((x, 0, 18.7), (x, 0, 19.1), r - .01, CLAD, 20)
for x, r, y in ((22.9, .95, .2), (27.35, .75, 0), (31.05, 1.05, .2)): # safety valves blow through silencers
    z = DZ + r
    for k in (-.55, .55):
        d.rod((x, y + k, z - .1), (x, y + k, z + .3), .09, STEEL, 12); joint(d, stand_on((x, y + k, z + .24), (0, 0, 1)), .17, .08, 6, .035)
        d.rod((x, y + k, z + .3), (x, y + k, z + .58), .15, GEN, 16, c=.03); d.rod((x, y + k, z + .58), (x, y + k, z + 1.0), .085, GEN, 14, c=.02); d.rod((x, y + k, z + 1.0), (x, y + k, z + 1.1), .05, BRIGHT, 10)
    sx = x + r + .75; p.pipe([(x + .1, y + .55, z + .44), (sx, y + .55, z + .44), (sx, y + .55, z + .95)], .1, STEEL, .2, 10); p.pipe([(x + .1, y - .55, z + .44), (sx - .02, y - .55, z + .44), (sx - .02, y + .5, z + .44)], .1, STEEL, .2, 10)
    p.solid([(z + .9, .16), (z + 1.1, .42), (z + 2.5, .42), (z + 2.62, .3), (z + 2.85, .3)], CLAD, 24, UP(sx, y + .55)); p.solid([(z + 2.84, .25), (z + 2.86, .25)], CABLE, 20, UP(sx, y + .55))
    for k in (1.25, 2.3): d.turn([(z + k - .03, .41), (z + k - .03, .445), (z + k + .03, .445), (z + k + .03, .41)], BRIGHT, 0, TAU, 24, M=UP(sx, y + .55))
    for a, b in ((-.3, -.3), (.3, -.3), (0, .4)): p.rod((sx + a, y + .55 + b, TOP), (sx + a, y + .55 + b, z + 1.2), .035, FRAME, 6)
for x, r, y0 in ((33.1, .22, 5.35), (34.1, .18, 5.35)): # feed water and make-up water from the page's pipes
    p.pipe([(x, y0, 1.0), (x, 4.86, 1.0), (x, 4.86, 1.9), (x, 4.1, 1.9)], r, CLAD, .3, 16, steps=6); joint(d, stand_on((x, y0 - .08, 1.0), (0, 1, 0)), r + .14, r - .02, 10, .06)
# blow-down tank at the back
p.solid(soft([(.75, .02), (.75, .3), (1.0, .72), (3.4, .72), (3.65, .3), (3.65, .02)], .06), CLAD, 32, UP(23.6, 7.2))
for a in (.5, 2.6, 4.7): p.rod((23.6 + .6 * cos(a), 7.2 + .6 * sin(a), 0), (23.6 + .6 * cos(a), 7.2 + .6 * sin(a), 1.2), .06, FRAME, 8)
p.pipe([(23.6, 7.2, 3.6), (23.6, 7.2, 8.4)], .16, STEEL, 0, 14); p.pipe([(22.9, 4.9, 1.2), (22.9, 5.7, 1.2), (22.9, 5.7, 2.6), (23.0, 7.0, 2.6)], .08, STEEL, .2, 8)

# ---------- feed pumps ----------
q = Part('Feed pumps', outline=False); t = Part('Feed pump fittings', outline=False, small=6)
def drive(x, y):
    """motor and pump on one base, x = middle"""
    q.box((x, y, .16), (4.5, 1.5, .32), DARK, .03)
    for s in (-1, 1): q.box((x, y + s * .42, .43), (4.0, .16, .22), FRAME, .015)
    A = Matrix.Translation((x, y, 1.12)); T = lambda pr, mat, n=32: q.solid(soft(pr, .02), mat, n, A)
    T([(-1.95, .02), (-1.95, .44), (-1.7, .5), (-.55, .5), (-.42, .42), (-.42, .02)], GEN)
    for i in range(20): # cooling fins
        a = i / 20 * TAU
        if abs(a - 3 * pi / 2) > .5: t.box((-1.13, 0, .52), (1.05, .03, .1), GEN, 0, A @ Matrix.Rotation(a - pi / 2, 4, 'X'))
    q.box((x - 1.12, y - .56, 1.3), (.5, .24, .4), DARK, .02); q.box((x - 1.12, y, .72), (1.2, .8, .4), GEN, .02)
    T([(-.44, .02), (-.44, .09), (.2, .09), (.2, .02)], BRIGHT, 16); q.turn(soft([(-.34, .2), (-.34, .24), (.02, .24), (.02, .2)], .01), FUEL, 0, TAU, 24, M=A) # guard over the coupling
    T([(.1, .02), (.1, .2), (.34, .22), (.36, .4), (.46, .4), (.48, .34), (1.62, .34), (1.64, .4), (1.74, .4), (1.76, .22), (2.0, .2), (2.0, .02)], STEEL)
    for i in range(6): u = .6 + i * .18; t.turn([(u - .025, .33), (u - .025, .375), (u + .025, .375), (u + .025, .33)], BOLT, 0, TAU, 32, M=A)
    for i in range(12): t.bolt(A @ Vector((1.74, .36 * cos(i / 12 * TAU), .36 * sin(i / 12 * TAU))), (1, 0, 0), .035, .06); t.bolt(A @ Vector((.36, .36 * cos(i / 12 * TAU), .36 * sin(i / 12 * TAU))), (-1, 0, 0), .035, .06)
    for u in (.55, 1.55): q.box((x + u, y, .72), (.16, .8, .4), FRAME, .015)
PY = -8.6
for x in (24.6, 30.4):
    drive(x, PY)
    for u, r, z, y in ((.62, .15, 3.1, -7.4), (1.45, .12, 2.5, -6.7)): # water in, water out
        q.pipe([(x + u, PY, 1.4), (x + u, PY, z), (x + u, y, z)], r, CLAD, .3, 14, steps=6); joint(t, stand_on((x + u, PY, 1.62), (0, 0, 1)), r + .12, r - .01, 8, .05)
        zv = 2.15; t.rod((x + u, PY, zv - .16), (x + u, PY, zv + .16), r + .07, GEN, 16, c=.02); t.rod((x + u, PY - .1, zv), (x + u, PY - .5, zv), .045, BRIGHT, 8); w = stand_on((x + u, PY - .5, zv), (0, -1, 0)); t.turn([(-.015, .16), (-.015, .2), (.015, .2), (.015, .16)], FRAME, 0, TAU, 20, M=w) # valve with hand wheel
        for a in (0, pi / 2): t.box((0, 0, 0), (.02, .36, .025), FRAME, 0, w @ Matrix.Rotation(a, 4, 'X'))
q.pipe([(31.75, -3.1, 18.95), (31.75, -3.1, 18.35), (32.95, -3.1, 18.35), (32.95, -4.95, 18.35), (32.95, -4.95, 3.1), (32.95, -7.4, 3.1), (25.0, -7.4, 3.1)], .19, CLAD, .4, 14, steps=6) # from the low pressure drum
q.pipe([(32.1, -6.7, 2.5), (25.6, -6.7, 2.5)], .15, CLAD, 0, 14); q.pipe([(29.3, -6.7, 2.5), (29.3, -4.9, 2.5), (29.3, -4.9, 1.5), (29.3, -4.1, 1.5)], .15, CLAD, .3, 14, steps=6) # to the economisers
for x in (26.8, 28.9, 32.5): # pipe stands
    for y in (-7.75, -6.35): q.rod((x, y, 0), (x, y, 3.1 if y < -7 else 2.9), .06, FRAME, 8); q.box((x, y, .03), (.3, .3, .06), FRAME, 0)
    q.box((x, -7.05, 2.86), (.12, 1.5, .1), FRAME, 0); q.box((x, -7.05, 2.3), (.1, 1.5, .1), FRAME, 0)

p.build(); d.build(); q.build(); t.build()

# ---------- steel frame, platforms and stairs ----------
root = empty('Steel frame'); f = Part('Steel frame beams', root, outline=False); g = Part('Steel frame platforms', root, outline=False); r = Part('Steel frame railing', root, outline=False, small=6); t = Part('Steel frame steps', root, outline=False, small=7)
IN, OUT, XA, XB = 4.7, 5.95, 18.2, 35.0
for s in (-1, 1):
    for x in POSTS:
        hbeam(f, (x, s * 4.52, .1), (x, s * 4.52, 18.05), .3); f.box((x, s * 4.52, .06), (.8, .8, .12), DARK, .015); f.box((x, s * 4.52, .14), (.5, .5, .04), FRAME, 0)
        for a in (-.18, .18):
            for b in (-.18, .18): f.bolt((x + a, s * 4.52 + b, .16), (0, 0, 1), .034, .07)
        for z in LEVELS: # brackets under the platforms
            f.box((x, s * (IN + OUT) / 2, z - .14), (.14, OUT - IN + .1, .16), FRAME, 0); f.pipe([(x, s * 4.68, z - 1.15), (x, s * (OUT - .12), z - .2)], .05, FRAME, 0, 6)
    for z in LEVELS:
        f.box(((POSTS[0] + POSTS[-1]) / 2, s * 4.52, z - .22), (POSTS[-1] - POSTS[0], .16, .3), FRAME, 0)
        g.box(((XA + XB) / 2, s * (IN + OUT) / 2, z - .03), (XB - XA, OUT - IN, .04), GRATE, 0)
        for y in (IN, OUT): g.box(((XA + XB) / 2, s * y, z - .04), (XB - XA, .05, .2), FRAME, 0)
        for i in range(68): t.box((XA + .13 + i * .248, s * (IN + OUT) / 2, z), (.03, OUT - IN - .06, .025), FRAME, 0)
        if z < 17: rail(r, [(XA, s * IN, z), (XA, s * OUT, z), (XB, s * OUT, z), (XB, s * IN, z)] if s > 0 else [(XA, -OUT, z), (XB, -OUT, z), (XB, -IN, z)])
    for a, b in ((0, 1), (4, 5)): # cross bracing
        for z0, z1 in ((.2, LEVELS[0] - .4), (LEVELS[0], LEVELS[1] - .4), (LEVELS[1], LEVELS[2] - .4)):
            for u, v in ((a, b), (b, a)): f.pipe([(POSTS[u], s * 4.52, z0), (POSTS[v], s * 4.52, z1)], .055, FRAME, 0, 6)
z = LEVELS[2]
rail(r, [(XA, -OUT, z), (XB, -OUT, z), (XB, OUT, z), (XA, OUT, z), (XA, -4.9, z)])
for x in (XA + .02, XB - .02): g.box((x, 0, z - .04), (.06, 2 * OUT, .2), FRAME, 0)
g.box((XA + .5, 0, z - .03), (1.0, 2 * IN, .04), GRATE, 0); g.box((XB - .5, 0, z - .03), (1.0, 2 * IN, .04), GRATE, 0)
for x in POSTS: f.box((x, 0, 17.82), (.22, 9.0, .34), FRAME, 0)
for s in (-1, 1): ibeam(f, 18.5, 34.6, s * 2.9, 17.99 - .3, .36, .32)
# stair tower beside the inlet duct, landings turn every half level
TX, TY = (12.6, 18.2), (-4.95, -7.2); HALF = [LEVELS[0] / 2 * (i + 1) for i in range(6)]; HALF[1], HALF[3], HALF[5] = LEVELS
for x in TX:
    for y in TY: hbeam(f, (x, y, .1), (x, y, 18.7), .2, t=.025); f.box((x, y, .06), (.6, .6, .12), DARK, .015)
for i, z in enumerate(HALF):
    xa, xb = (TX[1] - 1.1, TX[1]) if i % 2 else (TX[0], TX[0] + 1.1)
    g.box(((xa + xb) / 2, sum(TY) / 2, z - .03), (xb - xa, TY[0] - TY[1], .04), GRATE, 0)
    for y in TY: f.box((sum(TX) / 2, y, z - .12), (TX[1] - TX[0], .1, .18), FRAME, 0)
    for x in (xa, xb): f.box((x, sum(TY) / 2, z - .12), (.1, TY[0] - TY[1], .18), FRAME, 0)
    if i % 2: rail(r, [(xa, TY[1], z), (xb, TY[1], z), (xb, -OUT, z)]); rail(r, [(xa, TY[0], z), (xb, TY[0], z)])
    else: rail(r, [(xb, TY[0], z), (xa, TY[0], z), (xa, TY[1], z), (xb, TY[1], z)])
    # flight up to this landing
    z0 = HALF[i - 1] if i else 0; a, b = (TX[1] - 1.1, TX[0] + 1.1) if i % 2 == 0 else (TX[0] + 1.1, TX[1] - 1.1); y = -5.5 if i % 2 == 0 else -6.65; n = 13
    for k in range(1, n): t.box((lerp(a, b, k / n), y, lerp(z0, z, k / n)), (.27, .84, .035), STEEL, 0)
    for s in (-.45, .45):
        e = [Vector((a, y + s, z0)), Vector((b, y + s, z))]; f.loft([[v + Vector((0, w, h)) for w, h in ((-.02, -.17), (.02, -.17), (.02, .07), (-.02, .07))] for v in e], FRAME)
        r.pipe([v + Vector((0, 0, 1.0)) for v in e], .026, FUEL, 0, 5)
        for k in range(1, 4): v = e[0].lerp(e[1], k / 4); r.rod(v, v + Vector((0, 0, 1.0)), .024, FRAME, 5)
for z0, z1 in ((0, HALF[1]), (HALF[1], HALF[3]), (HALF[3], HALF[5])): f.pipe([(TX[0], TY[0], z0 + .2), (TX[0], TY[1], z1 - .2)], .04, FRAME, 0, 6)
for o in (f, g, r, t): o.build()

# ---------- stack ----------
root = empty('Stack'); p = Part('Stack shell', root); d = Part('Stack platforms', root, outline=False); h = Part('Stack ladder', root, outline=False, small=7); S = UP(STACK, 0); R = SR
z1 = 36.2; bulge = [(17.4, R), (17.9, R + .22), (23.4, R + .22), (23.9, R)]
row = lambda a, b, n: [(lerp(a, b, i / n), R) for i in range(n + 1)] # many short pieces keep the shading even
p.turn(row(0, 17.35, 16) + bulge[:2] + [(18, R + .22), (20.6, R + .22), (23.3, R + .22)] + bulge[2:] + row(23.95, z1, 12) + [(z1, R - .09), (z1 - 2.5, R - .09), (z1 - 2.6, .3)] + [(.2, .3)], PAINT, 0, TAU, 44, M=S)
p.solid([(z1 - 2.7, R - .12), (z1 - 2.6, R - .12)], CABLE, 40, S)
band = lambda q, z, w, o, mat=FRAME, r0=R: q.turn([(z - w, r0 - .02), (z - w, r0 + o), (z + w, r0 + o), (z + w, r0 - .02)], mat, 0, TAU, 44, M=S)
for z in (4.2, 8.6, 13, 15.2, 28.2, 30.4, 32.6): band(p, z, .025, .02, PAINT)
for z in (2.4, 14.6, 16.6): band(p, z, .06, .14)
for z in (18.6, 20.6, 22.6): band(p, z, .05, .08, FRAME, R + .22)
band(p, z1 - .1, .1, .12, STEEL); band(p, .06, .06, .42); band(p, .5, .03, .42)
for i in range(24): # feet with anchor bolts
    a = i / 24 * TAU; M = Matrix.Translation((STACK, 0, 0)) @ Matrix.Rotation(a, 4, 'Z')
    for s in (-.09, .09): d.box((R + .2, s, .3), (.42, .025, .4), FRAME, 0, M)
    d.bolt(M @ Vector((R + .28, 0, .53)), (0, 0, 1), .05, .12)
p.box((STACK, 0, .02), (5.0, 5.0, .04), DARK, 0)
def deck(z, r1):
    d.turn([(z - .04, R + .02), (z - .04, r1), (z, r1), (z, R + .02)], GRATE, 0, TAU, 40, M=S); d.turn([(z - .14, r1 - .03), (z - .14, r1 + .03), (z + .1, r1 + .03), (z + .1, r1 - .03)], FRAME, 0, TAU, 40, M=S)
    P = [(STACK + r1 * cos(k / 28 * TAU), r1 * sin(k / 28 * TAU), z) for k in range(28)]
    for k in (.55, 1.08): h.pipe([(x, y, z + k) for x, y, _ in P], .026, FUEL if k > 1 else FRAME, 0, 5, True)
    for x, y, _ in P[::2]: h.rod((x, y, z), (x, y, z + 1.08), .026, FRAME, 5)
    for k in range(10): a = (k + .5) / 10 * TAU; c, s = cos(a), sin(a); d.pipe([(STACK + R * c, R * s, z - .95), (STACK + (r1 - .05) * c, (r1 - .05) * s, z - .1)], .045, FRAME, 0, 6); d.pipe([(STACK + R * c, R * s, z - .1), (STACK + r1 * c, r1 * s, z - .1)], .045, FRAME, 0, 6)
deck(26, 3.0); deck(34, 2.8)
for k in range(4): # gas samples are taken at the lower platform
    a = k * pi / 2 + .5; n = Vector((cos(a), sin(a), 0)); c0 = Vector((STACK, 0, 27.1)); h.rod(c0 + n * (R - .05), c0 + n * (R + .28), .11, STEEL, 14); h.rod(c0 + n * (R + .28), c0 + n * (R + .34), .18, BOLT, 14, c=.01)
d.box((STACK + 2.42 * cos(-1.9), 2.42 * sin(-1.9), 26.7), (.6, .5, 1.3), GEN, .03)
# ladder with a safety cage on the side
LA = -.42; n = Vector((cos(LA), sin(LA), 0)); w = Vector((-sin(LA), cos(LA), 0)); c0 = Vector((STACK, 0, 0)); off = R + .5
for s in (-.23, .23): h.pipe([c0 + n * off + w * s + Vector((0, 0, z)) for z in (.1, 35.1)], .03, STEEL, 0, 6)
for i in range(98): h.rod(c0 + n * off - w * .23 + Vector((0, 0, .5 + i * .35)), c0 + n * off + w * .23 + Vector((0, 0, .5 + i * .35)), .016, STEEL, 4)
hoop = lambda z: [c0 + n * (off + .72 * sin(pi * i / 8)) + w * (-.36 * cos(pi * i / 8)) + Vector((0, 0, z)) for i in range(9)]
for i in range(30):
    z = 2.8 + i * 1.08
    if not (25.6 < z < 27.6 or 33.8 < z): h.pipe(hoop(z), .022, FRAME, 0, 4)
for a, b in ((2.8, 25.4), (27.8, 33.6)):
    for i in (1, 3, 4, 5, 7): q0 = hoop(a)[i]; h.rod(q0, q0 + Vector((0, 0, b - a)), .018, FRAME, 4)
for z in range(2, 35, 4): d.box(c0 + n * (R + .25) + Vector((0, 0, z)), (.1, .1, .06), FRAME, 0); d.pipe([c0 + n * (R - .02) + w * .2 + Vector((0, 0, z)), c0 + n * off + w * .22 + Vector((0, 0, z))], .025, FRAME, 0, 5); d.pipe([c0 + n * (R - .02) - w * .2 + Vector((0, 0, z)), c0 + n * off - w * .22 + Vector((0, 0, z))], .025, FRAME, 0, 5)
# damper that keeps the boiler warm when it stands still
d.box((STACK, -(R + .35), 15.6), (.9, .6, .7), GEN, .04); d.rod((STACK, -(R + .1), 15.6), (STACK, R + .3, 15.6), .1, BRIGHT, 14); d.box((STACK, -(R + .3), 15.15), (1.1, .8, .08), FRAME, .01)
for a in (-1.2, 1.9): v = c0 + Vector((cos(a) * R, sin(a) * R, z1)); d.rod(v, v + Vector((0, 0, .3)), .04, FRAME, 6); d.rod(v + Vector((0, 0, .3)), v + Vector((0, 0, .5)), .09, SIGN, 12, c=.02)
p.build(); d.build(); h.build()

# the front wall fades on its own, so it does not darken the rest
finish('boiler', 1.3, lambda o, q: group(q) != 'Casing front' or group(o) == 'Casing front')
