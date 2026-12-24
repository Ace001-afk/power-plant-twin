"""Builds models/switchyard.glb: transformers, switchyard and pylons.

  blender -b -P blender/switchyard.py            writes models/switchyard.glb and blender/switchyard.blend
  blender -b -P blender/switchyard.py -- fast    same without the baked shading, for quick looks

Z is up, -Y faces the default camera. The origin is on the floor under the gas turbine, so X is the same as on the page and Y is the page's -Z.
1 unit = 1 m. Shapes are simplified, not a real product. Object names matter: see models/README.md

Each generator feeds its transformer through three round bus ducts. The transformers raise the voltage. Two bays bring the power to
the busbar, two bays take it to the lines, and a small station transformer takes the power used on site. Every bay has, from its
gantry to the busbar: surge arrester, disconnector, circuit breaker and current transformer. The page draws the live wires.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

TX, UNITS = -24, (0, 26)                # transformers
BAYS, MID = (2.5, 24.5), 13.5           # middle of the bays and of the field between them
IN, OUT = -36.5, -55.5                  # gantries
BUS, HB, H = -46, 6.3, 4.4              # busbar, its height, height of the wires in the bays
PH = (-3, 0, 3)                         # phases in a bay. Phase o joins the bus tube at BUS + o / 2
CONC = material('Concrete', '565f68', .15, .78)
SLAB = material('Slab', '363d45', .15, .85)
GRAVEL = material('Gravel', '292e34', .1, .95)
PORC = material('Porcelain', '3a261f', .05, .45)
ZINC = material('Galvanised steel', '87919b', .65, .5)
ALU = material('Aluminium', 'aab2ba', .5, .42)
LIT = material('Lit window', 'ffce85', 0, .6)
n_ = LIT.node_tree.nodes['Principled BSDF']; n_.inputs['Emission Color'].default_value = (1, .62, .24, 1); n_.inputs['Emission Strength'].default_value = .9

# ---------- shapes used more than once ----------
def ring(z, hx, hy, r=.12, n=3):
    """rounded rectangle at height z"""
    return [(sx * (hx - r) + r * cos(a), sy * (hy - r) + r * sin(a), z) for sx, sy, k in ((1, 1, 0), (-1, 1, 1), (-1, -1, 2), (1, -1, 3)) for a in [(k + i / n) * pi / 2 for i in range(n + 1)]]
def insulator(core, shed, M, l, r0, r1, n, metal, seg=15, cap=STEEL):
    """porcelain body with n sheds between two metal caps. M maps the X axis to its direction"""
    core.solid([(0, r0), (l, r0)], PORC, 10, M); g = (l - .16) / n
    shed.solid([q for i in range(n) for z in [.08 + i * g] for q in ((z, r0 * 1.02), (z + g * .16, r1 if i % 2 else r1 * .84), (z + g * .62, r0 * 1.02))], PORC, seg, M)
    for z in (-.02, l - .05): metal.solid([(z, r0 * 1.35), (z + .07, r0 * 1.35)], cap, 12, M)
def torus(p, x, y, z, R, r, mat, n=20, seg=6): p.pipe([(x + R * cos(i / n * TAU), y + R * sin(i / n * TAU), z) for i in range(n)], r, mat, 0, seg, True)
def strut(p, a, b, r, mat=ZINC, seg=3): p.rod(a, b, r, mat, seg)
def tower(p, g, A, B, levels, r, rb, cross=True):
    """steel lattice: four posts from quad A to quad B go to p, the bracing goes to g. levels: 0..1 along the way"""
    A, B = [Vector(v) for v in A], [Vector(v) for v in B]; at = lambda k, t: A[k % 4].lerp(B[k % 4], t)
    for k in range(4): strut(p, A[k], B[k], r, ZINC, 4)
    for i, (s, t) in enumerate(zip(levels, levels[1:])):
        for k in range(4):
            if cross: strut(g, at(k, s), at(k + 1, t), rb); strut(g, at(k + 1, s), at(k, t), rb)
            else: strut(g, at(k + i % 2, s), at(k + 1 - i % 2, t), rb)
            if i < len(levels) - 2: strut(g, at(k, t), at(k + 1, t), rb)
def quad(x, y, z, hx, hy): return [(x - hx, y - hy, z), (x + hx, y - hy, z), (x + hx, y + hy, z), (x - hx, y + hy, z)]
FEET = [] # every foundation becomes part of the ground, one object is faster to draw than many
def footing(x, y, w=.8, d=.8, h=.22): FEET.append((x, y, w, d, h))
def sign(p, text, x, y, z, w, h, size):
    """board that faces the camera"""
    p.box((x, y, z), (w, .04, h), DARK, .01); label(p, text, size, FRONT(x, y - .022, z - .01))
def cabinet(p, d, x, y, z, w, t, h, doors=1, mat=GEN, front=-1):
    p.box((x, y, z + h / 2), (w, t, h), mat, .025); p.box((x, y, z + h + .03), (w + .1, t + .1, .06), DARK, .015)
    for i in range(doors):
        u = w / doors; c = x - w / 2 + u * (i + .5); d.box((c, y + front * t / 2, z + h * .5), (u - .06, .03, h - .14), mat, .01)
        d.box((c + u * .32, y + front * (t / 2 + .025), z + h * .5), (.035, .04, .16), BRIGHT, .005); d.box((c, y + front * (t / 2 + .016), z + h * .82), (u * .5, .012, h * .1), DARK, 0)

# ---------- transformers ----------
root = empty('Transformer 1'); N = root.name
b = Part('Transformer pits', outline=False); t = Part(N + ' tank', root); f = Part(N + ' radiators', root, outline=False)
c = Part(N + ' bushings', root, outline=False); s = Part(N + ' bushing sheds', root, outline=False, small=5); d = Part(N + ' fittings', root, outline=False, small=6)
for Y in UNITS: # pits filled with gravel that catch oil, rails under the tanks
    for x, y, w, l in ((-2.7, 0, .2, 7.9), (2.7, 0, .2, 7.9), (0, -3.85, 5.2, .2), (0, 3.85, 5.2, .2)): b.box((TX + x, Y + y, .2), (w, l, .4), CONC, .03)
    b.box((TX, Y, .08), (5.2, 7.5, .16), GRAVEL, 0)
    for y in (-1.3, 1.3):
        b.box((TX, Y + y, .24), (4.6, .5, .2), CONC, .02); b.box((TX, Y + y, .38), (4.5, .1, .1), DARK, .01)
        for x in (-.8, .8): b.box((TX + x, Y + y, .5), (.5, .3, .16), DARK, .02)
t.loft([ring(.56, 1.16, 2.1), ring(3.12, 1.16, 2.1)], GEN)
t.loft([ring(3.1, 1.3, 2.24), ring(3.2, 1.3, 2.24)], GEN); t.loft([ring(3.215, 1.3, 2.24), ring(3.3, 1.3, 2.24), ring(3.36, 1.1, 2.05), ring(3.42, .8, 1.75)], GEN)
for y in (-1.95, -1.17, -.39, .39, 1.17, 1.95):
    for x in (-1.2, 1.2): t.box((x, y, 1.84), (.12, .1, 2.5), GEN, .015)
for x in (-.9, 0, .9):
    for y in (-2.13, 2.13): t.box((x, y, 1.84), (.1, .1, 2.5), GEN, .015)
t.box((0, 0, .6), (2.5, 4.4, .1), GEN, .015)
P = ring(3.3, 1.235, 2.175)
for i in range(4): # bolts around the cover
    p, q = Vector(P[i * 4 + 3]), Vector(P[(i * 4 + 4) % 16]); m = 17 if (q - p).length > 3 else 10
    for k in range(m): d.bolt(p.lerp(q, (k + .5) / m), (0, 0, 1), .034, .05)
for e in (-1, 1): # radiators at both ends: thin plates between two headers, fans in front
    for i in range(4):
        x = -.93 + i * .62
        for z in (.98, 2.86): f.rod((x, e * 2.1, z), (x, e * 3.22, z), .07, GEN, 10); d.rod((x, e * 2.17, z), (x, e * 2.24, z), .12, STEEL, 12)
        for k in range(10): f.box((x, e * (2.36 + k * .093), 1.92), (.52, .024, 2.08), GEN, 0)
        for k in range(5): f.box((x - .2 + k * .1, e * 3.215, 1.92), (.04, .02, 1.94), GEN, 0)
    for x in (-.62, .62):
        M = stand_on((x, e * 3.3, 1.5), (0, e, 0)); r = .47
        f.turn([(0, r), (0, r + .03), (.2, r + .03), (.2, r)], DARK, 0, TAU, 28, M=M); f.solid([(.04, .12), (.16, .12), (.19, .07)], DARK, 14, M)
        for k in range(6): f.box((.1, 0, .28), (.02, .2, .36), STEEL, 0, M @ Matrix.Rotation(k / 6 * TAU, 4, 'X') @ Matrix.Rotation(.5, 4, 'Z'))
        for q in (.16, .27, .38): d.turn([(.2, q), (.2, q + .014), (.214, q + .014), (.214, q)], STEEL, 0, TAU, 24, M=M)
        for k in range(4): d.box((.2, 0, .24), (.014, .016, .48), STEEL, 0, M @ Matrix.Rotation(k / 4 * TAU, 4, 'X'))
    for z in (.98, 2.02): f.box((0, e * 3.29, z), (2.5, .05, .07), GEN, .008)
for y in (-1.25, 0, 1.25): # high voltage bushings
    U = UP(-.5, y, 3.36); c.solid(soft([(0, .02), (0, .36), (.06, .36), (.06, .29), (.36, .29), (.36, .36), (.42, .36), (.42, .02)], .01), GEN, 24, U)
    for i in range(10): a = i / 10 * TAU; d.bolt((-.5 + .325 * cos(a), y + .325 * sin(a), 3.78), (0, 0, 1), .025, .04)
    insulator(c, s, UP(-.5, y, 3.8), 1.42, .13, .27, 12, c, 16); c.solid([(1.42, .1), (1.44, .12), (1.54, .12), (1.58, .05), (1.72, .04)], STEEL, 12, UP(-.5, y, 3.8))
    torus(d, -.5, y, 5.2, .27, .03, ALU)
    for i in range(3): a = i / 3 * TAU; d.rod((-.5, y, 5.3), (-.5 + .27 * cos(a), y + .27 * sin(a), 5.2), .014, BRIGHT, 5)
insulator(c, s, UP(-.1, -1.85, 3.36), .5, .07, .15, 5, c); d.pipe([(-.1, -1.85, 3.9), (-.1, -2.3, 3.9), (-.1, -2.3, 3.3)], .025, COPPER, .08, 6) # neutral
for y in (-.65, 0, .65): # low voltage side, the bus ducts start here
    M = stand_on((1.1, y, 2.25), (1, 0, 0)); c.solid([(0, .27), (.35, .27)], GEN, 20, M); joint(d, stand_on((1.42, y, 2.25), (1, 0, 0)), .32, .24, 10, .03, STEEL)
c.solid([(x, r) for x, r in dished(3.4, .43, .14, 4)], GEN, 24, Matrix.Translation((.72, 0, 4.42)) @ Matrix.Rotation(pi / 2, 4, 'Z')) # oil conservator
for y in (-1.1, 1.1):
    for x in (.42, 1.02): c.box((x, y, 3.72), (.08, .1, .84), GEN, .01)
    c.box((.72, y, 4.02), (.8, .12, .1), GEN, .01); d.turn([(-.04, .43), (-.04, .45), (.04, .45), (.04, .43)], STEEL, 0, TAU, 24, M=stand_on((.72, y, 4.42), (0, 1, 0)))
d.rod((.72, -1.69, 4.42), (.72, -1.76, 4.42), .17, BRIGHT, 18, c=.01); d.rod((.72, -1.75, 4.42), (.72, -1.775, 4.42), .13, DARK, 18) # oil level gauge
d.pipe([(.72, -.35, 4.05), (.72, -.35, 3.74), (.2, -.35, 3.64), (.2, -.35, 3.4)], .045, STEEL, .1, 8); d.box((.47, -.35, 3.7), (.24, .18, .2), BRASS, .02) # gas relay
d.pipe([(1.0, 1.5, 4.42), (1.38, 1.5, 4.42), (1.38, 1.5, 1.9)], .03, STEEL, .1, 6); d.rod((1.38, 1.5, 1.56), (1.38, 1.5, 1.9), .08, FUEL, 14, c=.015); d.rod((1.38, 1.5, 1.5), (1.38, 1.5, 1.57), .1, DARK, 14) # breather
for x in (-.95, .95):
    for y in (-1.6, 1.6): d.plate([(-.1, 0), (.1, 0), (.07, .18), (-.07, .18)], .04, STEEL, Matrix(((0, 0, 1, x), (1, 0, 0, y), (0, 1, 0, 3.32), (0, 0, 0, 1))))
d.solid(soft([(0, .02), (0, .2), (.12, .2), (.2, .1), (.2, .02)], .01), BRASS, 16, UP(.25, 1.25, 3.42)) # pressure relief
f.box((-1.42, -1.05, 1.62), (.36, 1.1, 1.5), GEN, .025); d.box((-1.61, -1.05, 1.62), (.025, 1.0, 1.4), GEN, .01); d.box((-1.63, -.66, 1.62), (.03, .035, .18), BRIGHT, .005); d.box((-1.625, -1.18, 2.02), (.015, .42, .24), DARK, 0) # control cabinet
for i in range(4): y = -1.45 + i * .2; d.pipe([(-1.42, y, 2.34), (-1.42, y, 3.0 + i * .03), (-1.42, y + .9 + i * .3, 3.0 + i * .03), (-1.42, y + .9 + i * .3, 3.36), (-.9, y + .9 + i * .3, 3.4)], .02, CABLE, .06, 5)
for i in range(3): d.pipe([(-1.42, -1.35 + i * .25, .9), (-1.42, -1.35 + i * .25, .12)], .035, CABLE, 0, 6)
for y in (-1.75, 1.75): d.rod((-1.1, y, .84), (-1.42, y, .84), .06, STEEL, 10); d.rod((-1.42, y, .84), (-1.46, y, .84), .12, STEEL, 14); d.rod((-1.32, y, .84), (-1.32, y, 1.06), .025, BRIGHT, 8); torus(d, -1.32, y, 1.06, .08, .012, DARK, 12, 5) # drain valves
for q in (b, t, f, c, s, d): q.build()
kroot = empty('Transformer 1 core'); k = Part('Transformer 1 core windings', kroot, outline=False, inside=True) # laminated core with three wound limbs
k.box((0, 0, .95), (.62, 3.5, .36), CORE, .03); k.box((0, 0, 2.84), (.62, 3.5, .36), CORE, .03)
for z in (.95, 2.84):
    for x in (-.36, .36): k.box((x, 0, z), (.07, 3.6, .26), FRAME, .01)
for y in (-1.25, 0, 1.25):
    k.rod((0, y, 1.1), (0, y, 2.7), .29, CORE, 20); k.rod((0, y, 1.2), (0, y, 2.6), .4, BRASS, 28)
    for i in range(17): z = 1.21 + i * .081; k.solid([(z, .55), (z + .012, .575), (z + .05, .575), (z + .062, .55)], COPPER, 32, UP(0, y))
    for z in (1.15, 2.61): k.solid([(z, .57), (z + .035, .57)], SIGN, 32, UP(0, y))
    for i in range(8): a = (i + .5) / 8 * TAU; k.box((.585 * cos(a), y + .585 * sin(a), 1.9), (.03, .03, 1.44), SIGN, 0)
    k.pipe([(-.5, y, 2.45), (-.5, y + .1, 2.9), (-.5, y, 3.36)], .035, COPPER, .1, 8); k.pipe([(.5, y * .8, 2.3), (.8, y * .6, 2.25), (1.1, y * .52, 2.25)], .05, COPPER, .1, 8)
k.build()
move(root, (TX, UNITS[0], 0)); move(kroot, (TX, UNITS[0], 0)); copy(root, 'Transformer 2', (TX, UNITS[1], 0)); copy(kroot, 'Transformer 2 core', (TX, UNITS[1], 0))

# ---------- bus ducts from the generators ----------
p = Part('Bus ducts', outline=False); d = Part('Bus duct fittings', outline=False, small=5); Z = 2.25; O = (-.65, 0, .65); r = .24
def trestle(x, y, w, along=True):
    """stand under three ducts that run along X, or along Y"""
    v = lambda u, z: (x, y + u, z) if along else (x + u, y, z)
    for u in (-w, w): p.box(v(u, (Z - .3) / 2), (.14, .14, Z - .3), FRAME, .01); d.box(v(u, .02), (.34, .34, .04), STEEL, .008)
    p.box(v(0, Z - .3), (.14, 2 * w + .2, .12) if along else (2 * w + .2, .14, .12), FRAME, .01)
def band(c, n): c, n = Vector(c), Vector(n); d.rod(c - n * .05, c + n * .05, r + .035, BRIGHT, 20, c=.008)
Y0, X0, X1 = 3.5, -19.7, -6.7 # gas turbine: around the exciter, into the back of the generator
for o in O:
    p.pipe([(-22.56, o, Z), (X0 - o, o, Z), (X0 - o, Y0 + o, Z), (X1 + o, Y0 + o, Z), (X1 + o, 1.66, Z)], r, STEEL, .42, 20, steps=5)
    for x in (-22.5, -21.3): band((x, o, Z), (1, 0, 0))
    band((X0 - o, 1.75, Z), (0, 1, 0)); band((X1 + o, 2.2, Z), (0, 1, 0))
    for x in (-17, -15, -13, -11, -9): band((x, Y0 + o, Z), (1, 0, 0))
trestle(X0, 1.45, 1.15, False)
for x in (-16, -12.2, -8.8): trestle(x, Y0, 1.15)
p.box((-18, Y0, Z), (.1, 2.5, .9), FRAME, .01) # seal in the wall of the hall
for o in O: # steam turbine: under the table, then up into the generator
    y = UNITS[1] + o; p.pipe([(-22.56, y, Z), (-11.5, y, Z), (-11.5, y, 3.8)], r, STEEL, .42, 20, steps=5)
    for x in (-22.5, -20.6, -18, -16.2, -14.4, -12.6): band((x, y, Z), (1, 0, 0))
for x in (-21.0, -17.2, -13.4): trestle(x, UNITS[1], 1.15)
p.box((-19, UNITS[1], Z), (.1, 2.5, .9), FRAME, .01)
p.build(); d.build()

# ---------- one bay: u = 0 at the gantry, the busbar is at u = 9.5 ----------
root = empty('Bay line 1'); N = root.name
p = Part(N + ' steel', root, outline=False); c = Part(N + ' equipment', root, outline=False); s = Part(N + ' sheds', root, outline=False, small=5); d = Part(N + ' fittings', root, outline=False, small=7)
def clamp_(u, y, z=H): d.box((u, y, z), (.16, .13, .15), ALU, .012)
for y in PH:
    # surge arrester with grading ring and counter
    u = 1.2; footing(u, y); p.rod((u, y, .2), (u, y, 2.12), .1, ZINC, 12); p.box((u, y, 2.13), (.44, .44, .05), ZINC, 0); p.box((u, y, .24), (.4, .4, .05), ZINC, 0)
    for z, l in ((2.2, .95), (3.2, .95)): insulator(c, s, UP(u, y, z), l, .1, .2, 7, c)
    c.rod((u, y, 4.15), (u, y, H), .05, ALU, 10); clamp_(u, y); torus(c, u, y, 3.86, .36, .03, ALU)
    for i in range(3): a = i / 3 * TAU; d.rod((u, y, 4.17), (u + .36 * cos(a), y + .36 * sin(a), 3.86), .013, ALU, 5)
    d.box((u, y - .16, 1.6), (.16, .12, .22), GEN, .015); d.rod((u, y - .22, 1.64), (u, y - .235, 1.64), .055, SIGN, 14); d.pipe([(u + .14, y - .16, 2.16), (u + .14, y - .16, 1.6), (u + .14, y - .1, .2)], .014, COPPER, .05, 5)
    # disconnector: two turning posts whose arms meet in the middle
    for u in (2.5, 4.2):
        footing(u, y); hbeam(p, (u, y, .2), (u, y, 2.1), .2, ZINC, .025); c.rod((u, y, 2.27), (u, y, 2.38), .15, GEN, 14); insulator(c, s, UP(u, y, 2.38), 1.8, .09, .19, 11, c)
        c.box((u, y, 4.3), (.24, .24, .2), ALU, .02); k = 1 if u < 3 else -1
        for q in (-.075, .075): c.box((u + k * .42, y + q, H), (.88, .03, .1), ALU, 0)
    for q in (-.09, .09): p.box((3.35, y + q, 2.19), (2.1, .06, .16), ZINC, 0)
    c.box((3.35, y, H), (.16, .24, .2), STEEL, .02); d.pipe([(3.35, y, H + .1), (3.35, y, H + .3), (3.5, y, H + .42)], .014, ALU, .06, 5)
    # circuit breaker: drive below, porcelain post, two breaking chambers in a T
    u = 5.4; footing(u, y, 1.0, 1.0)
    for a, e in ((-.3, -.3), (.3, -.3), (-.3, .3), (.3, .3)): p.rod((u + a, y + e, .2), (u + a * .8, y + e * .8, 2.05), .04, ZINC, 6)
    p.box((u, y, 2.08), (.62, .62, .07), ZINC, 0); c.box((u, y, 1.5), (.4, .42, .72), GEN, .03); d.box((u, y - .22, 1.5), (.32, .02, .6), GEN, .008); d.box((u + .1, y - .235, 1.5), (.03, .02, .1), ALU, 0)
    c.solid(soft([(0, .02), (0, .19), (.14, .19), (.2, .13), (.2, .02)], .01), GEN, 18, UP(u, y, 2.11)); insulator(c, s, UP(u, y, 2.31), 1.86, .11, .22, 12, c)
    c.rod((u, y - .2, H), (u, y + .2, H), .2, GEN, 20, c=.03); c.rod((u, y, 4.12), (u, y, 4.25), .13, GEN, 14)
    for k in (-1, 1):
        insulator(c, s, stand_on((u + k * .17, y, H), (k, 0, 0)), .6, .1, .185, 6, c); c.rod((u + k * .76, y, H), (u + k * .93, y, H), .15, STEEL, 18, c=.025)
        insulator(d, s, stand_on((u + k * .14, y, H + .33), (k, 0, 0)), .66, .045, .085, 6, d, 10); d.box((u + k * .84, y, H + .22), (.06, .06, .34), STEEL, 0); d.box((u + k * .1, y, H + .25), (.05, .06, .24), STEEL, 0)
    # current transformer: ring core in the head
    u = 6.9; footing(u, y); p.rod((u, y, .2), (u, y, 1.98), .12, ZINC, 12); p.box((u, y, 2.0), (.5, .5, .06), ZINC, 0); p.box((u, y, .24), (.44, .44, .05), ZINC, 0)
    c.box((u, y, 2.2), (.44, .44, .34), GEN, .03); d.box((u, y - .25, 2.18), (.24, .08, .22), GEN, .01); insulator(c, s, UP(u, y, 2.37), 1.72, .12, .23, 11, c)
    c.rod((u - .22, y, H), (u + .22, y, H), .3, GEN, 24, c=.05); c.solid(soft([(4.62, .02), (4.62, .2), (4.9, .2), (4.95, .12), (4.95, .02)], .012), STEEL, 18, UP(u, y))
    for k in (-1, 1): c.rod((u + k * .2, y, H), (u + k * .36, y, H), .075, ALU, 12); d.box((u + k * .4, y, H), (.05, .16, .2), ALU, .01)
    d.pipe([(u + .2, y - .25, 2.1), (u + .2, y - .25, .3)], .02, CABLE, 0, 5)
for u in (2.5, 4.2): d.rod((u + .12, -3, 2.0), (u + .12, 3, 2.0), .025, ZINC, 6) # rods that turn all three phases together
d.rod((5.4, -3, 1.72), (5.4, 3, 1.72), .03, ZINC, 6)
d.box((2.5, -3.2, 1.2), (.36, .26, .5), GEN, .02); d.rod((2.5, -3.2, 1.4), (2.62, -3.05, 2.0), .02, ZINC, 6)
cabinet(c, d, 5.4, -4.45, .12, 1.1, .5, 1.5, 2); footing(5.4, -4.45, 1.3, .7, .12)
for q in (p, c, s, d): q.build()

root2 = empty('Gantry line 1'); N = root2.name; p = Part(N + ' frame', root2, outline=False); g = Part(N + ' bracing', root2, outline=False, small=4); c = Part(N + ' insulators', root2, outline=False, small=3); s = Part(N + ' sheds', root2, outline=False, small=5)
COL = 5.4
for y in (-COL, COL):
    for a in (-.45, .45):
        for e in (-.38, .38): footing(a, y + e, .34, .34, .24)
    tower(p, g, quad(0, y, .2, .45, .38), quad(0, y, 8.55, .25, .25), [0, .17, .33, .48, .62, .75, .88, 1], .045, .022)
    tower(p, g, quad(0, y, 8.55, .25, .25), quad(0, y, 9.15, .25, .25), [0, 1], .045, .022)
    tower(p, g, quad(0, y, 9.15, .25, .25), quad(0, y, 11.2, .05, .05), [0, .4, .75, 1], .035, .018); p.rod((0, y, 11.1), (0, y, 12.6), .03, ZINC, 6, r2=.008)
L = 2 * COL - .5; beam_ = lambda y: [(-.25, y, 8.55), (.25, y, 8.55), (.25, y, 9.15), (-.25, y, 9.15)]
tower(p, g, beam_(-L / 2), beam_(L / 2), [i / 16 for i in range(17)], .045, .02, False)
for y in PH: # strings that hold the wires
    M = stand_on((-.27, y, 8.82), (-1.28, 0, -.12)); c.box((-.25, y, 8.85), (.1, .3, .7), ALU, .01); c.rod((-.25, y, 8.82), (-1.55, y, 8.7), .025, ALU, 6)
    s.solid([q for i in range(8) for x in [.16 + i * .125] for q in ((x, .035), (x + .02, .15), (x + .045, .15), (x + .08, .04))], PORC, 14, M); c.box((-1.5, y, 8.705), (.18, .06, .12), ALU, .01)
for q in (p, g, c, s): q.build()
at_bay, FEET = FEET, []
for name, x, y, turn in (('line 1', OUT, BAYS[0], 0), ('line 2', OUT, BAYS[1], 0), ('gas turbine', IN, BAYS[0], pi), ('steam turbine', IN, BAYS[1], pi)):
    for e, k in ((root, 'Bay '), (root2, 'Gantry ')): move(e, (x, y, 0), turn) if name == 'line 1' else copy(e, k + name, (x, y, 0), turn)
    k = -1 if turn else 1; FEET += [(x + k * u, y + k * v, w, d, h) for u, v, w, d, h in at_bay]

# ---------- busbar ----------
p = Part('Busbar', outline=False); s = Part('Busbar sheds', outline=False, small=5); d = Part('Busbar fittings', outline=False, small=7)
for o in PH:
    x = BUS + o / 2; p.rod((x, -3.2, HB), (x, 30.2, HB), .07, ALU, 12)
    for y in (-3.2, 30.2): d.solid([(-.13, .02), (-.1, .09), (0, .13), (.1, .09), (.13, .02)], ALU, 14, stand_on((x, y, HB), (0, 1, 0)))
    for y in BAYS: d.box((x, y + o, HB), (.2, .2, .2), ALU, .02); d.box((x, y + o, H), (.18, .16, .16), ALU, .015)
    d.box((x, MID + o / 2, HB), (.2, .2, .2), ALU, .02)
for y in (-2.3, 8.2, 18.8, 29.3):
    for x in (BUS - 2.1, BUS + 2.1): footing(x, y, .9, .9); hbeam(p, (x, y, .2), (x, y, 4.6), .26, ZINC, .03); strut(p, (x, y, 3.6), (x + (.9 if x < BUS else -.9), y, 4.6), .035, ZINC, 4)
    hbeam(p, (BUS - 2.35, y, 4.72), (BUS + 2.35, y, 4.72), .24, ZINC, .03)
    for o in PH: x = BUS + o / 2; insulator(p, s, UP(x, y, 4.86), 1.3, .1, .2, 9, p, cap=ALU); d.box((x, y, 6.2), (.22, .12, .14), STEEL, .015); d.turn([(-.05, .07), (-.05, .13), (.05, .13), (.05, .07)], STEEL, 0, TAU, 16, M=stand_on((x, y, HB), (0, 1, 0)))
for q in (p, s, d): q.build()

# ---------- station transformer and its switchgear, relay house ----------
root = empty('Station transformer'); p = Part('Station transformer body', root, outline=False); s = Part('Station transformer sheds', root, outline=False, small=7); d = Part('Station transformer fittings', root, outline=False, small=7)
X, Y = -40, MID
for x, y, w, l in ((-1.5, 0, .16, 3.6), (1.5, 0, .16, 3.6), (0, -1.72, 2.84, .16), (0, 1.72, 2.84, .16)): footing(X + x, Y + y, w, l, .3)
for y in (-.6, .6): p.box((X, Y + y, .24), (2.2, .16, .2), DARK, .01)
p.box((X, Y, 1.1), (1.0, 2.0, 1.5), GEN, .04); p.box((X, Y, 1.88), (1.16, 2.16, .08), GEN, .015)
for i in range(15):
    for x in (-.68, .68): p.box((X + x, Y - .91 + i * .13, 1.12), (.36, .03, 1.14), GEN, 0)
for i in range(7):
    for y in (-1.14, 1.14): p.box((X - .39 + i * .13, Y + y, 1.12), (.03, .28, 1.14), GEN, 0)
p.rod((X + .4, Y - .85, 2.36), (X + .4, Y + .85, 2.36), .2, GEN, 18, c=.03); d.rod((X + .4, Y - .85, 2.36), (X + .4, Y - .9, 2.36), .1, BRIGHT, 14)
for y in (-.5, .5): p.box((X + .4, Y + y, 2.05), (.1, .08, .34), GEN, 0)
for i in range(9):
    for y in (-1.0, 1.0): d.bolt((X - .48 + i * .12, Y + y, 1.92), (0, 0, 1), .022, .035)
for y in (-.65, 0, .65): p.rod((X - .25, Y + y, 1.9), (X - .25, Y + y, 2.05), .13, GEN, 14); insulator(p, s, UP(X - .25, Y + y, 2.05), .95, .06, .14, 8, p); p.rod((X - .25, Y + y, 2.98), (X - .25, Y + y, 3.2), .03, STEEL, 8)
p.box((X + 1.0, Y - .0, 1.1), (.3, .8, .7), DARK, .02)
for y in (-.2, 0, .2): d.pipe([(X + 1.0, Y + y, .8), (X + 1.0, Y + y, .1)], .05, CABLE, 0, 8)
footing(X, Y - 3.35, 3.1, 1.5, .12); cabinet(p, d, X, Y - 3.35, .12, 2.8, 1.1, 1.9, 4) # switchgear for the plant's own supply
for q in (p, s, d): q.build()

root = empty('Relay house'); p = Part('Relay house walls', root, outline=False); d = Part('Relay house details', root, outline=False, small=5); X, Y = -52, MID; W, D, T = 4.6, 6.4, 3.1; F = Y - D / 2
footing(X, Y, W + .5, D + .5, .24); footing(X - .95, F - .42, 1.5, .8, .25); p.box((X, Y, .2 + T / 2), (W, D, T), SLAB, .03); p.box((X, Y, T + .28), (W + .5, D + .5, .18), DARK, .03); p.box((X, Y, T + .4), (W + .1, D + .1, .08), SLAB, .01)
for i in range(8): # wall panels
    y = F + .4 + i * .8
    for x in (-1, 1): d.box((X + x * W / 2, y, 1.75), (.05, .07, 2.9), FRAME, 0)
for x in (-1.2, 1.2): d.box((X + x * 1.9, F, 1.75), (.07, .05, 2.9), FRAME, 0)
p.box((X - .95, F - .02, 1.3), (1.1, .08, 2.12), GEN, .015); p.box((X - .95, F - .07, 1.28), (.94, .05, 2.0), DARK, .01); d.box((X - .6, F - .11, 1.25), (.04, .05, .2), BRIGHT, .005); p.box((X - .95, F - .35, 2.56), (1.5, .8, .08), DARK, .015)
for x in (.55, 1.45): p.box((X + x, F - .01, 1.85), (.76, .06, .96), GEN, .01); p.box((X + x, F - .05, 1.85), (.64, .03, .84), LIT, 0); d.box((X + x, F - .07, 1.85), (.03, .02, .84), FRAME, 0)
for y in (-1.7, 0, 1.7): p.box((X + W / 2 + .01, Y + y, 2.0), (.06, 1.1, .7), GEN, .01); p.box((X + W / 2 + .045, Y + y, 2.0), (.03, .98, .58), LIT, 0)
for y in (-1.6, 1.4): # air conditioners on the roof
    p.box((X + .6, Y + y, T + .82), (1.3, 1.1, .74), GEN, .03); M = UP(X + .6, Y + y, T + 1.19); d.turn([(0, .38), (0, .43), (.08, .43), (.08, .38)], DARK, 0, TAU, 24, M=M)
    for a in range(5): d.box((.03, 0, .2), (.02, .12, .34), STEEL, 0, M @ Matrix.Rotation(a / 5 * TAU, 4, 'X') @ Matrix.Rotation(.5, 4, 'Z'))
    for i in range(6): d.box((X + .6, Y + y - .56, T + .56 + i * .09), (1.1, .02, .03), DARK, 0)
d.rod((X - 1.7, Y + 2.4, T + .4), (X - 1.7, Y + 2.4, T + 3.4), .04, STEEL, 8)
for i in range(4): d.rod((X - 2.1 + i * .02, Y + 2.4, T + 2.4 + i * .28), (X - 1.3 - i * .02, Y + 2.4, T + 2.4 + i * .28), .014, STEEL, 5)
sign(d, '400 kV switchyard', X + .98, F - .05, 2.76, 2.2, .34, .2)
for q in (p, d): q.build()

# ---------- ground, cable trenches, signs ----------
XA, XB, YA, YB = -56.9, -34.2, -9.4, 35.4; rnd = lambda i, j: math.sin(i * 12.9898 + j * 78.233) * 43758.5453 % 1
p = Part('Yard ground', outline=False); nx, ny = 46, 90; dx, dy = (XB - XA) / nx, (YB - YA) / ny
p.add([(XA + i * dx, YA + j * dy, .06) for j in range(ny + 1) for i in range(nx + 1)], [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)], GRAVEL)
for x, y, w, l in ((XA, (YA + YB) / 2, .24, YB - YA + .24), (XB, (YA + YB) / 2, .24, YB - YA + .24), ((XA + XB) / 2, YA, XB - XA, .24), ((XA + XB) / 2, YB, XB - XA, .24)): p.box((x, y, .07), (w, l, .16), CONC, .02)
for x, y, w, l, h in FEET: p.box((x, y, h / 2), (w, l, h), CONC, .03)
GY = -6.4 # inner road from the gate
p.box(((XA + XB) / 2 + .4, GY, .06), (XB - XA - 1.4, 3.0, .08), SLAB, .01)
d = Part('Yard trench covers', outline=False, small=5)
def trench(a, b_):
    a, b_ = Vector((*a, .1)), Vector((*b_, .1)); n = round((b_ - a).length / .6); al = abs(b_.x - a.x) > abs(b_.y - a.y)
    for i in range(n): q = a.lerp(b_, (i + .5) / n); d.box(q, (.56, .7, .07) if al else (.7, .56, .07), CONC, 0)
for y in BAYS: # along the breakers of each bay, across to the relay house
    for x in (OUT + 6.15, IN - 6.15): trench((x, y - 3.9), (x, y + 3.9))
trench((OUT + 6.15, BAYS[0] + 3.9), (OUT + 6.15, BAYS[1] - 3.9)); trench((IN - 6.15, BAYS[0] + 3.9), (IN - 6.15, BAYS[1] - 3.9))
trench((OUT + 6.5, MID + 4.4), (IN - 6.5, MID + 4.4))
p.build(); d.build()
d = Part('Yard signs', outline=False, small=9)
for text, x, y in (('Gas turbine', IN, BAYS[0]), ('Steam turbine', IN, BAYS[1]), ('Line 1', OUT, BAYS[0]), ('Line 2', OUT, BAYS[1])): sign(d, text, x, y - COL - .4, 2.7, 1.7 if x == IN else 1.1, .42, .24)
for text, y in (('Gas turbine transformer', 0), ('Steam turbine transformer', 26)):
    sign(d, text, TX, y - 4.0, 1.15, 2.9, .4, .22)
    for x in (-1.2, 1.2): d.box((TX + x, y - 3.96, .6), (.06, .06, 1.2), FRAME, 0)
d.build()

# ---------- fence with a gate to the road ----------
p = Part('Yard fence', outline=False, small=2); d = Part('Yard fence pales', outline=False, small=7); HF = 2.1
def fence(a, b_):
    a, b_ = Vector((*a, 0)), Vector((*b_, 0)); l = (b_ - a).length; n = max(1, round(l / 2.8)); al = abs(b_.x - a.x) > abs(b_.y - a.y)
    for i in range(n + 1): q = a.lerp(b_, i / n); p.box((q.x, q.y, HF / 2 + .05), (.09, .09, HF + .1), FRAME, 0)
    for z in (.35, HF - .35): q = (a + b_) / 2; p.box((q.x, q.y, z), (l, .04, .06) if al else (.04, l, .06), FRAME, 0)
    m = round(l / .28)
    for i in range(m): q = a.lerp(b_, (i + .5) / m); d.box((q.x, q.y, HF / 2 + .06), (.07, .018, HF) if al else (.018, .07, HF), ZINC, 0)
e = .12; XA, XB, YA, YB = XA + e, XB - e, YA + e, YB - e; G0, G1 = GY - 1.9, GY + 1.9
fence((XA, YA), (XB, YA)); fence((XA, YB), (XB, YB)); fence((XA, YA), (XA, YB)); fence((XB, YA), (XB, G0)); fence((XB, G1), (XB, YB))
for y, k in ((G0, 1), (G1, -1)): # gate with two leaves
    p.box((XB, y, 1.25), (.16, .16, 2.5), FRAME, .01)
    for z in (.3, 1.15, 2.0): p.box((XB, y + k * .97, z), (.05, 1.78, .06), FRAME, 0)
    for i in range(8): d.box((XB, y + k * (.2 + i * .22), 1.15), (.03, .03, 1.7), ZINC, 0)
for q in (p, d): q.build()

# ---------- pylons and earth wires ----------
root = empty('Pylon 1'); p = Part('Pylon 1 frame', root, outline=False, sharp=20); g = Part('Pylon 1 bracing', root, outline=False, small=2, sharp=20); c = Part('Pylon 1 insulators', root, outline=False, small=3)
WAIST, LO, HI, PEAK = 14, 18.8, 19.9, 23.4; w0, w1 = 2.5, .7; ARM = 4.9
tower(p, g, quad(0, 0, .2, w0, w0), quad(0, 0, WAIST, w1, w1), [0, .27, .49, .67, .81, .92, 1], .1, .045)
for e in (-1, 1): # fork around the middle wire
    A = [(-w1, e * w1, WAIST), (w1, e * w1, WAIST), (w1, 0, WAIST), (-w1, 0, WAIST)]; B = [(-.5, e * 3.3, LO), (.5, e * 3.3, LO), (.5, e * 2.3, LO), (-.5, e * 2.3, LO)]
    tower(p, g, A, B, [0, .3, .56, .79, 1], .075, .035)
    tower(p, g, [(-.5, e * 3.3, HI), (.5, e * 3.3, HI), (.5, e * 2.3, HI), (-.5, e * 2.3, HI)], quad(0, e * 2.8, PEAK, .06, .06), [0, .36, .68, 1], .06, .03)
    end = [(-.12, e * 5.6, LO + .12), (.12, e * 5.6, LO + .12), (.12, e * 5.6, LO + .42), (-.12, e * 5.6, LO + .42)]
    tower(p, g, [(-.5, e * 2.3, LO), (.5, e * 2.3, LO), (.5, e * 2.3, HI), (-.5, e * 2.3, HI)], end, [0, .25, .47, .67, .85, 1], .065, .03, False)
tower(p, g, [(-.5, -2.3, LO), (.5, -2.3, LO), (.5, -2.3, HI), (-.5, -2.3, HI)], [(-.5, 2.3, LO), (.5, 2.3, LO), (.5, 2.3, HI), (-.5, 2.3, HI)], [0, .2, .4, .6, .8, 1], .065, .03, False)
for y in (-ARM, 0, ARM):
    c.box((0, y, LO + .1), (1.0 if y == 0 else .6, .1, .1), ZINC, 0); c.rod((0, y, LO + .1), (0, y, 17.05), .03, STEEL, 6); c.box((0, y, 17), (.5, .09, .14), ALU, 0)
    c.solid([q for i in range(11) for x in [.12 + i * .135] for q in ((x, .04), (x + .02, .17), (x + .05, .17), (x + .09, .045))], PORC, 12, stand_on((0, y, LO + .05), (0, 0, -1)))
c.box((-w0 + .15, 0, 3.1), (.05, .9, .6), DARK, .01)
for q in (p, g, c): q.build()
XP = (-72, -112, -156)
for i, (x, y) in enumerate((x, y) for x in XP for y in BAYS): move(root, (x, y, 0)) if not i else copy(root, 'Pylon %d' % (i + 1), (x, y, 0))
p = Part('Pylon footings', outline=False)
for x in XP:
    for y in BAYS:
        for a in (-1, 1):
            for e in (-1, 1): p.box((x + a * w0, y + e * w0, .15), (.8, .8, .5), CONC, .03)
p.build(); p = Part('Earth wires', outline=False, small=3)
def span(a, b_, sag, n=14): a, b_ = Vector(a), Vector(b_); p.pipe([a.lerp(b_, i / n) - Vector((0, 0, sag * 4 * i / n * (1 - i / n))) for i in range(n + 1)], .018, STEEL, 0, 4)
for y in BAYS:
    for e in (-1, 1):
        span((IN, y + e * COL, 11.2), (OUT, y + e * COL, 11.2), .5); span((OUT, y + e * COL, 11.2), (XP[0], y + e * 2.8, PEAK), .7)
        for a, b_ in zip(XP, XP[1:]): span((a, y + e * 2.8, PEAK), (b_, y + e * 2.8, PEAK), 1.4)
p.build()

# gravel: every patch a little different. The ground is darkened by all that stands on it, everything else only by its own group
def tint(o, v): return .82 + .3 * rnd(round(v.x * 7), round(v.y * 7)) if o.name == 'Yard ground' and v.z < .065 and len(o.data.materials) else 1
finish('switchyard', 1.4, lambda o, q: o.name in ('Yard ground', 'Transformer pits') or group(o) == group(q), tint)
