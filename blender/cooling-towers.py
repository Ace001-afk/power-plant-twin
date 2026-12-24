"""Builds models/cooling-towers.glb: one cooling tower and the two cooling water pumps.

  blender -b -P blender/cooling-towers.py            writes models/cooling-towers.glb and blender/cooling-towers.blend
  blender -b -P blender/cooling-towers.py -- fast    same without the baked shading, for quick looks

Z is up, -Y faces the default camera. The origin is on the floor in the middle of the tower.
The page draws the tower twice and the pumps once, beside the first tower.
1 unit = 1 m. Shapes are simplified, not a real product. Object names matter: see models/README.md

Warm water rises in the pipe on the left, sprays from many small pipes over the fill and falls as rain into the basin.
Air enters between the columns, moves up through the rain and takes the heat out at the top as vapour.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

LOW, TOP, CUT = 3.4, 36.4, 12.8         # shell: lower edge, rim, top of the front panel that fades
N = 48                                  # ribs on the shell
FIRST, WIDE = 28, 15                    # front panel: first rib and number of fields
R = lambda z: 7.6 * math.sqrt(1 + 1.05 * ((z - 27) / 21) ** 2)
WALL = .34
ang = lambda i: -pi / 2 + (i - 34.17) * TAU / N    # rib 34 faces the camera
at = lambda a, r, z: (r * cos(a), r * sin(a), z)
spin = lambda a, z=0: Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((0, 0, z))
CONC = material('Concrete', '7c858f', .15, .74)
SLAB = material('Slab', '5b646e', .15, .8)
EDGE = material('Concrete cut', 'b4bcc4', .1, .7)
FILL = material('Fill', '5f8796', .15, .55)
WARM = material('Warm water pipes', '7fc3d6', .35, .4)
MIST = material('Drift eliminators', 'd5dde3', .05, .65)
VALVE = material('Valve paint', '4f6f8c', .4, .45)

# ---------- shell ----------
ZS = [LOW, 3.95, 4.05, 4.9, 6, 7.2, 8.6, 10, 11.4, CUT] + [CUT + (TOP - .9 - CUT) * (i + 1) / 9 for i in range(9)] + [TOP]
def skin(p, has, cut):
    """closed wall made of fields (i, j) between two ribs and two heights"""
    v, at_, f, e = [], {}, [], []
    def pt(k, i, j):
        q = (k, i % (N * (5 if k else 2)), j)
        if q not in at_:
            z = ZS[j]; r = R(z)
            if k: # five points for each field: the rib and the middle of the flat part
                n, s = divmod(q[1], 5); a = ang(n) + (-.16, -.06, .06, .16)[s] / r if s < 4 else ang(n + .5); r += (.0, .06, .06, .0, .0)[s] + (.12 if j < 2 else 0)
            else: n, s = divmod(q[1], 2); a = ang(n) - .16 / r if s == 0 else ang(n + .5); r -= WALL
            at_[q] = len(v); v.append(at(a, r, z))
        return at_[q]
    for i in range(N):
        for j in range(len(ZS) - 1):
            if not has(i, j): continue
            o = lambda q, k=0: pt(1, 5 * i + q, j + k); n = lambda q, k=0: pt(0, 2 * i + q, j + k)
            f += [(o(q), o(q + 1), o(q + 1, 1), o(q, 1)) for q in range(5)] + [(n(q + 1), n(q), n(q, 1), n(q + 1, 1)) for q in range(2)]
            for side, q, w in ((-1, 0, 0), (1, 5, 2)):
                if not has((i + side) % N, j): e.append((o(q), n(w), n(w, 1), o(q, 1)))
            for up, k in ((-1, 0), (1, 1)):
                if not (0 <= j + up < len(ZS) - 1 and has(i, j + up)): (e if 0 < j + k < len(ZS) - 1 else f).append(tuple(o(q, k) for q in range(6)) + tuple(n(q, k) for q in (2, 1, 0)))
    p.add(v, f, CONC); p.f += e; p.m += [len(p.mats) - (cut is CONC)] * len(e)
    if cut is not CONC: p.mats.append(cut)
cj = ZS.index(CUT); front = lambda i, j: j < cj and (i - FIRST) % N < WIDE
root = empty('Tower shell'); p = Part('Tower shell wall', root); skin(p, lambda i, j: not front(i, j), EDGE)
root2 = empty('Tower front shell'); q = Part('Tower front shell wall', root2); skin(q, front, CONC)
RT = R(TOP); Z = UP(0, 0)
p.turn(soft([(TOP - .5, RT - .1), (TOP - .16, RT + .62), (TOP + .04, RT + .62), (TOP + .04, RT - .4), (TOP - .1, RT - .4), (TOP - .1, RT - .1)], .02), CONC, 0, TAU, 72, M=Z) # walkway around the rim
p.build(); q.build()
d = Part('Tower walkway railing', root, outline=False, small=3)
for r in (RT + .55, RT - .28):
    P = [at(k / 48 * TAU, r, TOP) for k in range(48)]
    for h in (.55, 1.08): d.pipe([(x, y, z + h) for x, y, z in P], .026, FUEL if h > 1 else FRAME, 0, 5, True)
    for x, y, z in P[::2]: d.rod((x, y, z), (x, y, z + 1.08), .026, FRAME, 5)
for k in range(4): # warning lights and lightning rods
    a = -pi / 2 + k * pi / 2; d.rod(at(a, RT + .2, TOP), at(a, RT + .2, TOP + .5), .05, FRAME, 6); d.rod(at(a, RT + .2, TOP + .5), at(a, RT + .2, TOP + .74), .13, SIGN, 12, c=.03)
    d.rod(at(a + .5, RT + .2, TOP), at(a + .5, RT + .2, TOP + 2.2), .03, STEEL, 6, r2=.012)
d.build()

# ---------- columns, basin ----------
root = empty('Tower columns'); p = Part('Tower columns outside', root); d = Part('Tower columns inside', root, outline=False)
K = 28; r1 = R(LOW) - WALL / 2 + .06
for i in range(K):
    a = (i + .5) / K * TAU
    for s in (-.5, .5): p.rod(at(a + s * .1, 12.3, .9), at(a + s * TAU / K * .94, r1, LOW + .1), .19, CONC, 10)
    p.box((12.3, 0, .55), (.9, 1.7, .9), CONC, .06, spin(a))
for i in range(-4, 5):
    for j in range(-4, 5):
        x, y = i * 2.4, j * 2.4
        if math.hypot(x, y) < 10.3: d.box((x, y, 2.4), (.26, .26, 4.6), CONC, 0)
    w = math.sqrt(10.7 ** 2 - (i * 2.4) ** 2); d.box((0, i * 2.4, 4.52), (2 * w, .2, .3), CONC, 0)
d.solid([(4.68, 10.95), (4.74, 10.95)], DARK, 60, Z) # grid under the fill
p.build(); d.build()
p = Part('Tower basin')
p.turn(soft([(0, 12.86), (0, 13.2), (.78, 13.2), (.8, 13.32), (.98, 13.32), (.98, 12.86)], .02), CONC, 0, TAU, 84, M=Z)
p.solid([(.02, 12.9), (.1, 12.9)], DARK, 60, Z)
for i in range(K): p.box((13.28, 0, .39), (.2, .34, .78), CONC, 0, spin(i / K * TAU))
CY = -5.8 # cold water leaves through a chamber at the edge
p.box((-12.55, CY, .75), (2.1, 3.0, 1.5), CONC, .04)
p.build()

# ---------- inside: fill, spray pipes, drift eliminators ----------
chord = lambda y, r: math.sqrt(max(0, r * r - y * y))
p = Part('Tower fill', outline=False, inside=True)
for k in range(3): # three layers of thin sheets, each turned a quarter
    r = 10.62 - k * .12; n = 64; z = 5.0 + k * .42
    for i in range(1, n):
        y = lerp(-r, r, i / n); w = chord(y, r)
        if w > .4: p.box((0, y, z) if k % 2 else (y, 0, z), (2 * w, .035, .38) if k % 2 else (.035, 2 * w, .38), FILL, 0)
p.build()
p = Part('Tower spray pipes', outline=False, inside=True); H = 7.15
for a, b, r in ((-10.7, -3.6, .56), (-3.7, 3.6, .44), (3.5, 9.6, .32)): p.rod((a, 0, H), (b, 0, H), r, WARM, 24, c=.03)
for x in (-3.65, 3.55): p.rod((x - .06, 0, H), (x + .06, 0, H), .64 if x < 0 else .52, STEEL, 24, c=.01)
for i in range(16):
    x = -9.3 + i * 1.24; w = chord(x, 10.15)
    p.rod((x, -w, H - .2), (x, w, H - .2), .11, WARM, 8)
    for k in range(int(w / 1.2) + 1):
        for s in ((-1, 1) if k else (1,)): y = s * (k * 1.2 + .6) if k else .0; abs(y) < w - .15 and p.rod((x, y, H - .3), (x, y, H - .52), .045, BRIGHT, 6, r2=.13)
for x in (-7.2, -2.4, 2.4, 7.2): p.box((x, 0, H - .4), (.2, 2 * chord(x, 10.25), .2), CONC, 0)
p.build()
p = Part('Tower drift eliminators', outline=False, inside=True) # stops drops from leaving with the air. Left out above the front half, so the pipes can be seen
for i in range(34):
    y = .7 + i * .28; w = chord(y, 9.75)
    if w > .5:
        for s in (-1, 1): p.box((0, 0, 0), (2 * w, .02, .22), MIST, 0, Matrix.Translation((0, y + s * .07, 8.2 + s * .08)) @ Matrix.Rotation(s * .85, 4, 'X'))
for x in (-7.2, -4.8, -2.4, 0, 2.4, 4.8, 7.2): w = chord(x, 9.8); p.box((x, w / 2 + .3, 7.98), (.14, w - .6, .16), FRAME, 0)
p.build()

# ---------- pipes of the tower ----------
root = empty('Tower pipes'); p = Part('Tower pipes body', root, outline=False); d = Part('Tower pipe fittings', root, outline=False, small=3)
RX = -14.2 # warm water goes up outside and enters above the fill
p.pipe([(-14.9, 0, .9), (RX, 0, .9), (RX, 0, H), (-10.4, 0, H)], .6, CLAD, .7, 28, steps=8); joint(d, stand_on((-14.86, 0, .9), (1, 0, 0)), .8, .6, 16)
p.box((RX, 0, .12), (1.3, 1.3, .24), CONC, .03); p.rod((RX, 0, .2), (RX, 0, .5), .3, FRAME, 16)
def ringband(q, c, n, r, w=.06, o=.05, mat=STEEL): q.rod(Vector(c) - Vector(n) * w, Vector(c) + Vector(n) * w, r + o, mat, 28, c=.01)
for z in (1.9, 5.7): ringband(d, (RX, 0, z), (0, 0, 1), .6)
for z in (2.72, 3.48): joint(d, stand_on((RX, 0, z), (0, 0, 1)), .8, .6, 16)
d.rod((RX, 0, 2.8), (RX, 0, 3.4), .74, VALVE, 28, c=.04); d.rod((RX, -.7, 3.1), (RX, -1.0, 3.1), .16, BRIGHT, 14); d.box((RX, -1.22, 3.1), (.56, .46, .5), GEN, .05); d.box((RX, -1.47, 3.16), (.3, .05, .24), DARK, .01) # valve with motor
ringband(p, (-R(H) - .12, 0, H), (1, 0, 0), .6, .1, .22, CONC)
for s in (-1, 1): p.pipe([(RX, s * .5, 5.7), (-R(5.4) + .1, s * 1.5, 5.4)], .07, FRAME, 0, 8); p.pipe([(RX, s * .5, 5.7), (-R(4.4), s * .5, 4.4)], .06, FRAME, 0, 8)
p.rod((-13.5, CY, .9), (-14.52, CY, .9), .6, CLAD, 28); ringband(p, (-13.66, CY, .9), (1, 0, 0), .6, .08, .2, CONC); joint(d, stand_on((-14.44, CY, .9), (1, 0, 0)), .8, .6, 16)
d.pipe([(-12.4, CY - 1.0, 1.5), (-12.4, CY - 1.0, 2.2), (-12.4, CY - .2, 2.2)], .05, STEEL, .1, 8); d.box((-12.4, CY, 2.2), (.5, .4, .34), GEN, .03) # level gauge
r = Part('Tower chamber railing', root, outline=False, small=3)
r.box((-12.55, CY, 1.53), (1.7, 2.6, .06), GRATE, .01)
for i in range(11): r.box((-13.3 + i * .15, CY, 1.57), (.03, 2.5, .03), FRAME, 0)
rail(r, [(-11.7, CY - 1.42, 1.5), (-13.52, CY - 1.42, 1.5), (-13.52, CY + 1.42, 1.5), (-11.7, CY + 1.42, 1.5)])
p.build(); d.build(); r.build()

# ---------- stairs to the door above the fill, ladder to the rim ----------
root = empty('Tower stairs'); f = Part('Tower stairs frame', root, outline=False); t = Part('Tower stairs steps', root, outline=False, small=3); r = Part('Tower stairs railing', root, outline=False, small=3)
A0, A1, A2, DZ = .66, -.2, -.38, 8.6 # start on the floor, end at the platform, end of the platform
near_ = lambda q: lerp(13.85, R(DZ) + .22, q); STEPS = 42
way = lambda q, w, h=0: Vector(at(lerp(A0, A1, q), near_(q) + w, DZ * q + h))
for i in range(1, STEPS):
    q = i / STEPS; c = way(q, .47); a = lerp(A0, A1, q); t.box((0, 0, 0), (.92, .27, .035), STEEL, 0, Matrix.Translation(c) @ Matrix.Rotation(a, 4, 'Z'))
for w in (0, .94):
    f.loft([[way(q / 30, w + o, h) for o, h in ((-.022, -.18), (.022, -.18), (.022, .08), (-.022, .08))] for q in range(31)], FRAME)
    for h in (.55, 1.05): r.pipe([way(q / 30, w, h) for q in range(31)], .026, FUEL if h > 1 else FRAME, 0, 5)
    for i in range(13): r.rod(way(i / 12, w), way(i / 12, w, 1.05), .024, FRAME, 5)
for q in (.14, .32, .5, .68, .86): # posts below, brackets from the shell above
    a = lerp(A0, A1, q); z = DZ * q - .18; f.rod(way(q, 0, -.16), way(q, .94, -.16), .05, FRAME, 6)
    if z < LOW + 1.4: [f.rod((*way(q, w).xy, 0), way(q, w, -.16), .07, FRAME, 8) for w in (.05, .9)]
    else: f.rod(at(a, R(z) - .1, z), way(q, .1, -.16), .06, FRAME, 6); f.rod(at(a, R(z - 1.3) - .1, z - 1.3), way(q, .9, -.18), .05, FRAME, 6)
arc = lambda a, b, r, z, n=8: [at(lerp(a, b, i / n), r, z) for i in range(n + 1)]
def deck(a, b, z, w):
    """grating that follows the shell, with brackets"""
    r0 = R(z); f.loft([[at(k, r0 - .05, z - .05), at(k, r0 + w, z - .05), at(k, r0 + w, z), at(k, r0 - .05, z)] for k in [lerp(a, b, i / 6) for i in range(7)]], GRATE)
    f.pipe(arc(a, b, r0 + w, z - .08), .06, FRAME, 0, 6)
    for k in (lerp(a, b, .12), lerp(a, b, .88)): f.rod(at(k, r0, z - .1), at(k, r0 + w, z - .1), .05, FRAME, 6); f.rod(at(k, R(z - 1.3), z - 1.3), at(k, r0 + w - .05, z - .1), .05, FRAME, 6)
deck(A2, A1, DZ, 1.3); R8 = R(DZ)
rail(r, [at(A2, R8 + .1, DZ)] + arc(A2, A1, R8 + 1.3, DZ, 3) + [at(A1, R8 + 1.2, DZ)])
DA = -.25; t.box((R8 - .02, 0, DZ + 1.02), (.3, 1.06, 2.1), FRAME, .03, spin(DA)); t.box((R8 + .1, 0, DZ + 1.0), (.16, .86, 1.94), DARK, .02, spin(DA)); t.box((R8 + .2, .3, DZ + 1.0), (.06, .05, .2), BRIGHT, .01, spin(DA)) # door
t.rod(at(DA, R8 + .1, DZ + 2.35), at(DA, R8 + .32, DZ + 2.35), .1, SIGN, 10)
LA = -.345; off = .5; L = lambda z, o=0, w=0: Matrix.Rotation(LA, 4, 'Z') @ Vector((R(z) + off + o, w, z)); zs = [DZ + .02 + i * (TOP - DZ - .02) / 24 for i in range(25)]
h = Part('Tower ladder', root, outline=False, small=3)
for s in (-.23, .23): h.pipe([L(z, 0, s) for z in zs] + [L(TOP, 0, s) + Vector((0, 0, 1.0))], .03, STEEL, 0, 5)
for i in range(68): z = DZ + .4 + i * .4; h.rod(L(z, 0, -.23), L(z, 0, .23), .017, STEEL, 4)
hoop = lambda z: [L(z, .72 * sin(pi * i / 8), -.36 * cos(pi * i / 8)) for i in range(9)]
zc = [DZ + 2.4 + i * 1.16 for i in range(22)]
for z in zc: h.pipe(hoop(z), .022, FRAME, 0, 4)
for i in (1, 3, 4, 5, 7): h.pipe([hoop(z)[i] for z in zc], .018, FRAME, 0, 4)
for i in range(12):
    z = DZ + 1 + i * 2.35
    for s in (-.22, .22): h.pipe([L(z, -off - .02, s), L(z, 0, s)], .025, FRAME, 0, 5)
for o in (f, t, r, h): o.build()

# ---------- cooling water pumps, beside the first tower ----------
PX, PY, DY = (-16.6, -19.4), -8.4, -11.6 # the page's pipes run along Y -5.8 (to the pumps) and Y -11.6 (from the pumps)
p = Part('Cooling water pump base', outline=False); d = Part('Cooling water pump fittings', outline=False, small=3)
p.box((-18.0, -8.4, .06), (7.4, 8.0, .12), SLAB, .02)
def pump(name, x):
    b = Part(name, outline=False, small=3); U = UP(x, PY); Y = lambda y, z=.9: stand_on((x, y, z), (0, 1, 0))
    p.box((x, PY, .24), (1.9, 1.9, .26), CONC, .04)
    b.solid(soft([(.34, .02), (.34, .6), (.46, .66), (.54, .92), (.74, 1.02), (1.06, 1.02), (1.26, .92), (1.38, .62), (1.52, .56), (1.52, .02)], .03), VALVE, 40, U) # casing
    b.turn(soft([(.82, 1.0), (.82, 1.14), (.98, 1.14), (.98, 1.0)], .012), VALVE, 0, TAU, 40, M=U)
    for i in range(24):
        a = (i + .5) / 24 * TAU
        if abs(sin(a)) < .9: d.bolt((x + 1.085 * cos(a), PY + 1.085 * sin(a), .98), (0, 0, 1), .034, .06)
    for s in (-1, 1): b.rod((x, PY + s * .7, .9), (x, PY + s * 1.3, .9), .56, VALVE, 24, r2=.42); joint(d, Y(PY + s * 1.32), .6, .42, 12, .05)
    for i in range(4): a = (i + .5) * pi / 2; b.box((.4, 0, 1.84), (.12, .2, .68), VALVE, .015, Matrix.Translation((x, PY, 0)) @ spin(a)) # open frame with the shaft
    b.rod((x, PY, 1.5), (x, PY, 2.2), .08, BRIGHT, 14); b.rod((x, PY, 1.66), (x, PY, 2.04), .2, FUEL, 20, c=.02)
    b.solid(soft([(2.16, .02), (2.16, .68), (2.26, .68), (2.28, .54), (3.62, .54), (3.64, .62), (3.86, .62), (4.0, .44), (4.0, .02)], .02), GEN, 36, U) # motor
    for i in range(30): a = i / 30 * TAU; d.box((.585, 0, 2.95), (.1, .03, 1.24), GEN, 0, Matrix.Translation((x, PY, 0)) @ spin(a))
    for r in (.14, .24, .34): d.turn([(3.99, r - .02), (3.99, r + .02), (4.03, r + .02), (4.03, r - .02)], DARK, 0, TAU, 20, M=U)
    for i in range(8): a = i / 8 * TAU; d.bolt((x + .61 * cos(a), PY + .61 * sin(a), 2.26), (0, 0, 1), .034, .06)
    b.box((x - .74, PY, 2.8), (.34, .5, .56), DARK, .03); d.pipe([(x - .74, PY, 2.55), (x - .74, PY, .16)], .045, CABLE, 0, 8)
    b.box((x, PY - .68, 3.0), (.92, .06, .36), DARK, .01); label(d, name[-6:].capitalize(), .24, FRONT(x, PY - .716, 2.99))
    # water in: gate valve with hand wheel
    p.rod((x, CY - .5, .9), (x, PY + 1.3, .9), .4, CLAD, 24); d.rod((x, CY - .5, .9), (x, CY - .68, .9), .5, STEEL, 24, c=.02)
    y = CY - 1.0; d.rod((x, y - .1, .9), (x, y + .1, .9), .56, VALVE, 24, c=.02); d.box((x, y, 1.42), (.62, .2, .8), VALVE, .04); d.rod((x, y, 1.8), (x, y, 2.3), .05, BRIGHT, 10); W = stand_on((x, y, 2.2), (0, 0, 1)); d.turn([(-.02, .26), (-.02, .31), (.02, .31), (.02, .26)], FRAME, 0, TAU, 24, M=W)
    for a in (0, pi / 2): d.box((0, 0, 0), (.025, .56, .03), FRAME, 0, W @ Matrix.Rotation(a, 4, 'X'))
    # water out: check valve, then a valve with a motor
    p.rod((x, PY - 1.3, .9), (x, DY + .4, .9), .4, CLAD, 24); d.rod((x, DY + .5, .9), (x, DY + .68, .9), .5, STEEL, 24, c=.02)
    d.rod((x, PY - 1.4, .9), (x, PY - 1.9, .9), .5, VALVE, 24, c=.05); d.rod((x, PY - 1.65, .9), (x, PY - 1.65, 1.56), .28, VALVE, 18); d.rod((x, PY - 1.65, 1.5), (x, PY - 1.65, 1.6), .36, BOLT, 18, c=.01)
    y = PY - 2.2; d.rod((x, y - .1, .9), (x, y + .1, .9), .58, VALVE, 24, c=.02); d.rod((x, y, 1.4), (x, y, 1.72), .1, BRIGHT, 12); d.box((x, y, 1.92), (.5, .42, .42), GEN, .04); d.box((x, y - .23, 1.95), (.26, .04, .2), DARK, .01)
    b.build()
for i, x in enumerate(PX): pump('Cooling water pump %d' % (i + 1), x)
E0 = stand_on((-15.62, DY, .9), (1, 0, 0)); p.solid([(-.06, .66), (.02, .66), (.1, .6), (.2, .4), (.24, .02)], CLAD, 28, E0) # end of the pipe from the pumps
for x in (-15.3, -18.0, -20.6): # blocks under the pipes
    for y in (CY, DY):
        p.box((x, y, .2), (.4, 1.3, .3), CONC, .03)
d.box((-21.1, -8.4, 1.06), (.6, 2.3, 1.9), GEN, .03); d.box((-21.1, -8.4, 2.05), (.76, 2.46, .08), FRAME, .02) # switch cabinet
for y in (-9.12, -8.4, -7.68): d.box((-20.78, y, 1.06), (.05, .66, 1.7), GEN, .015); d.box((-20.74, y + .24, 1.1), (.04, .05, .2), BRIGHT, .005); d.box((-20.75, y, 1.6), (.03, .3, .18), DARK, .005)
p.build(); d.build()

# ---------- weather marks: fields differ a little, darker under the rim and near the rain ----------
def tint(o, v):
    if o.name == 'Tower drift eliminators': return 1.6 # in deep shade, would be black
    if not o.name.endswith('shell wall'): return 1
    a, z = math.atan2(v.y, v.x), v.z; h = lambda i, j: math.sin(i * 12.9898 + j * 78.233) * 43758.5453 % 1
    i = round((a + pi / 2) / TAU * N) % N; k = 1 - .1 * h(i, 1) * clamp((z - 20) / 15, 0, 1) - .16 * h(i, 2) ** 2 * clamp((z - 28) / 8, 0, 1)
    return k * (1 - .1 * clamp((8 - z) / 5, 0, 1)) * (.97 + .03 * (round(z / 1.5) % 2))
# the front panel fades on its own, so it does not darken the rest. The shell does not darken the panel either, or its edges would show when it is closed
finish('cooling-towers', 2.2, lambda o, q: group(q) != ('Tower shell' if group(o) == 'Tower front shell' else 'Tower front shell'), tint)
