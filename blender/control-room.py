"""Builds models/control-room.glb: the control building with its surroundings.

  blender -b -P blender/control-room.py            writes models/control-room.glb and blender/control-room.blend
  blender -b -P blender/control-room.py -- fast    same without the baked shading, for quick looks

Z is up, -Y faces the default camera. The origin is on the floor under the gas turbine, so X is the same as on the page and Y is the page's -Z.
1 unit = 1 m. Shapes are simplified, not a real building. Object names matter: see models/README.md

Upper floor: the control room. Its front and roof fade when the area is selected. Ground floor: equipment room, lobby and batteries, seen with X-ray.
The page draws what is on the video wall and on the monitors, so their places must match `screens` in js/scene.js.
"""
import os, re, sys, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

GX0, GX1, YB, GY0 = -15.5, 1.6, -22.4, -30.0      # ground floor: left, right, back, front
UX0, UX1, UY0, LEAN = -14.6, -1.0, -32.0, .5      # upper floor: left, right, front, how far the glass leans out
G0, SL, F1, RF = .12, 3.7, 4.0, 7.55              # ground floor, underside of the slab, upper floor, underside of the roof
HX0, HX1, HY0, HY1 = -2.6, -1.4, -28.8, -24.4     # opening for the stairs
WX0, WX1, WZ0, WZ1, WY = -12.6, -3.6, 5.02, 7.08, -23.2 # video wall, its front
CX, CY, DR0, DR1, SPAN = -8.1, -20.9, 5.55, 6.5, .72 # curved desk: centre of the curve, inner and outer edge, half angle
SEATS, MR, SCR = (-.46, 0, .46), 5.85, (.62, .36) # operators, radius of their monitors, size of a screen
BOSS = ((-12.55, -30.0), (-11.85, -30.0))         # monitors of the shift leader
TILT = .08

CONC = material('Concrete', '6b747d', .1, .8)
PANEL = material('Facade panels', 'a3acb5', .3, .55)
CLADD = material('Dark cladding', '3f4954', .55, .45)
ASPH = material('Asphalt', '262b31', .1, .95)
SLAB = material('Paving slabs', '3d454d', .1, .85)
LAWN = material('Lawn', '2c3a31', 0, 1)
LEAF = material('Leaves', '48614c', 0, .9)
BARK = material('Bark', '4b4138', 0, .9)
LINE = material('Road marking', 'c9d0d6', 0, .7)
FLOOR = material('Light floor', '737d87', .1, .6)
CARPET, CARPET2 = material('Carpet', '232a32', 0, .95), material('Light carpet', '39434e', 0, .95)
WOOD = material('Wood', 'b08d62', 0, .55)
WHITE = material('White plastic', 'ccd3d9', .05, .45)
BLACK = material('Black plastic', '1a1e23', .2, .45)
SEAT = material('Seat fabric', '2b3540', 0, .9)
WORK, WORK2, PANTS = material('Blue work wear', '3f668f', 0, .85), material('Grey work wear', '7a8792', 0, .85), material('Trousers', '272d35', 0, .9)
SKIN = [material('Skin %d' % (i + 1), c, 0, .6) for i, c in enumerate(('c99772', '8f6043', 'ddb08e'))]
HAIR = material('Hair', '2b221d', 0, .8)
PAINT = [material(n, c, .55, .32) for n, c in (('Silver car', 'b9c1c8'), ('Blue car', '35567c'), ('Dark car', '3b434c'))]
def shining(name, colour, glow, k, rough=.6):
    m = material(name, colour, 0, rough); n = m.node_tree.nodes['Principled BSDF']; n.inputs['Emission Color'].default_value = (*glow, 1); n.inputs['Emission Strength'].default_value = k; return m
LIT = shining('Lit window', 'ffce85', (1, .62, .24), .9)
GLASS = shining('Blue glass', '24425a', (.1, .3, .5), .34, .12)
LAMP = shining('Lamp', 'fff0d8', (1, .86, .66), 1.6)
LED = [shining('Status light %d' % (i + 1), '1d5a4c', (.03, .62, .4), 1.0) for i in (0, 1)] # they blink on the page

rnd = random.Random(7)
def loft(p, loops, mat, M=None, caps=True): p.loft([[M @ Vector(q) for q in l] for l in loops] if M else loops, mat, caps)
def tiles(p, x0, x1, y0, y1, step, z, pick):
    """floor in small squares, so that shadows can be baked into it. pick(x, y) gives the material or None"""
    nx, ny = round((x1 - x0) / step), round((y1 - y0) / step); row = nx + 1; dx, dy = (x1 - x0) / nx, (y1 - y0) / ny; by = {}
    for j in range(ny):
        for i in range(nx): by.setdefault(pick(x0 + (i + .5) * dx, y0 + (j + .5) * dy), []).append((j * row + i, j * row + i + 1, (j + 1) * row + i + 1, (j + 1) * row + i))
    for mat, f in by.items():
        if not mat: continue
        at = {k: n for n, k in enumerate(sorted({i for q in f for i in q}))}; p.add([(x0 + k % row * dx, y0 + k // row * dy, z) for k in at], [tuple(at[i] for i in q) for q in f], mat)
inside = lambda x, y, *R: any(a < x < b and c < y < d for a, b, c, d in R)

w = Part('Control building walls', sharp=25); fl = Part('Control building floor', outline=False); cp = Part('Control room carpet', outline=False, inside=True); lf = Part('Lobby floor', outline=False, inside=True); d = Part('Control building details', outline=False, small=6)
def wall(along, c, a, b, z0, z1, holes=(), mat=PANEL, t=.25, glass=LIT, bars=1.0):
    """wall along 'x' or 'y' at position c from a to b. holes = (from, to, bottom, top), filled with glass in a frame"""
    B = lambda p, u0, u1, h0, h1, m, th=t, o=0: u1 - u0 > .01 and h1 - h0 > .01 and p.box(((u0 + u1) / 2, c + o, (h0 + h1) / 2) if along == 'x' else (c + o, (u0 + u1) / 2, (h0 + h1) / 2), (u1 - u0, th, h1 - h0) if along == 'x' else (th, u1 - u0, h1 - h0), m, 0)
    at = a
    for u0, u1, h0, h1 in sorted(holes):
        B(w, at, u0, z0, z1, mat); B(w, u0, u1, z0, h0, mat); B(w, u0, u1, h1, z1, mat); at = u1
        if glass: B(w, u0, u1, h0, h1, glass, .04)
        for q in (u0 + .03, u1 - .03): B(d, q - .03, q + .03, h0, h1, FRAME, t + .06)
        for q in (h0 + .03, h1 - .03): B(d, u0, u1, q - .03, q + .03, FRAME, t + .06)
        n = max(1, round((u1 - u0) / bars))
        for i in range(1, n): q = lerp(u0, u1, i / n); B(d, q - .02, q + .02, h0, h1, FRAME, .1)
    B(w, at, b, z0, z1, mat)

# ---------- ground floor ----------
wall('x', GY0 + .125, GX0, GX1, G0, SL, [(-14.7, -12.9, 1.15, 2.75), (-12.3, -10.5, 1.15, 2.75), (-9.9, -8.1, 1.15, 2.75), (-5.35, -1.25, G0 + .02, 3.2)])
wall('x', YB - .125, GX0, GX1, G0, SL, [(-14.4, -12.8, 1.4, 2.7), (-11.6, -10.0, 1.4, 2.7), (-8.8, -7.2, 1.4, 2.7)])
wall('y', GX0 + .125, GY0 + .25, YB - .25, G0, SL, [(-28.6, -26.8, 1.15, 2.75), (-25.8, -24.0, 1.15, 2.75)]); wall('y', GX1 - .125, GY0 + .25, YB - .25, G0, SL, [(-25.4, -24.0, 1.6, 2.7)])
for x in (-5.65, -.85): wall('y', x, GY0 + .25, YB - .25, G0, SL, (), CLADD, .12)
for z in (1.02, 2.88): w.box(((GX0 - 7.0) / 2 - .35, GY0 - .01, z), (8.0, .05, .05), CLADD, 0)
w.box(((GX0 + GX1) / 2, GY0 - .02, .3), (GX1 - GX0 + .04, .06, .36), CLADD, 0); w.box((GX1 + .02, (GY0 + YB) / 2, .3), (.06, YB - GY0, .36), CLADD, 0); w.box((GX0 - .02, (GY0 + YB) / 2, .3), (.06, YB - GY0, .36), CLADD, 0)
d.box((.35, GY0 - .03, 1.25), (1.7, .08, 2.2), FRAME, .01) # steel doors to the batteries
for x in (-.07, .77): d.box((x, GY0 - .08, 1.23), (.78, .05, 2.08), CLADD, .01); d.box((x + (.28 if x < 0 else -.28), GY0 - .13, 1.2), (.04, .06, .2), BRIGHT, .01); [d.box((x, GY0 - .11, .5 + i * .08), (.5, .02, .03), FRAME, 0) for i in range(5)]
for x in (-4.2, -2.4): # glass doors
    for k in (-1, 1): d.box((x + k * .06, GY0 - .06, 1.2), (.03, .05, .6), BRIGHT, .008)
    d.box((x, GY0 - .02, 2.36), (1.7, .1, .07), FRAME, 0); [d.box((x + k * .85, GY0 - .02, 1.23), (.06, .1, 2.2), FRAME, 0) for k in (-1, 1)]
fl.box(((GX0 + GX1) / 2, (GY0 + YB) / 2, .055), (GX1 - GX0 + .3, YB - GY0 + .3, .13), CONC, .02)
tiles(lf, GX0 + .25, GX1 - .25, GY0 + .25, YB - .25, .6, G0 + .008, lambda x, y: WOOD if -5.65 < x < -.85 else FLOOR)

# ---------- slab between the floors, columns, low roof ----------
for x0, x1, y0, y1 in ((UX0, HX0, UY0, YB), (GX0, UX0, GY0, YB), (HX0, HX1, UY0, HY0), (HX0, HX1, HY1, YB), (HX1, GX1, GY0, YB), (HX1, UX1, UY0, GY0)): fl.box(((x0 + x1) / 2, (y0 + y1) / 2, (SL + F1) / 2 - .005), (x1 - x0, y1 - y0, F1 - SL - .01), CONC, 0)
tiles(cp, UX0, UX1, UY0, YB, .4, F1, lambda x, y: None if inside(x, y, (HX0, HX1, HY0, HY1)) else CARPET2)
cp.loft([[(CX + q * sin(a), CY - q * cos(a), F1 + z) for q, z in ((3.0, 0), (7.9, 0), (7.9, .008), (3.0, .008))] for a in [lerp(-.76, .76, i / 26) for i in range(27)]], CARPET) # dark carpet under the curved desk
tiles(fl, UX1, GX1, GY0, YB, .65, F1, lambda x, y: CLADD)
for x, y, a, b in ((GX1 - .1, (GY0 + YB) / 2, .2, YB - GY0), ((UX1 + GX1) / 2, GY0 + .1, GX1 - UX1, .2), ((UX1 + GX1) / 2, YB - .1, GX1 - UX1, .2)): fl.box((x, y, F1 + .2), (a, b, .5), PANEL, .01); fl.box((x, y, F1 + .47), (a + .06, b + .06, .05), CLADD, 0)
fl.box(((UX0 + UX1) / 2, UY0 - .04, 3.9), (UX1 - UX0 + .1, .12, .62), CLADD, .01) # board with the name
for x in (-14.1, -10.0, -5.9, -1.5): fl.rod((x, UY0 + .5, .06), (x, UY0 + .5, SL), .17, CONC, 22); fl.rod((x, UY0 + .5, .06), (x, UY0 + .5, .2), .24, CLADD, 22, c=.02)
for i in range(8): d.rod((-13.2 + i * 1.6, UY0 + 1.05, SL - .015), (-13.2 + i * 1.6, UY0 + 1.05, SL + .01), .11, LAMP, 14)
label(d, 'Control room', .44, FRONT((UX0 + UX1) / 2, UY0 - .105, 3.89))

# ---------- upper floor: walls, slanted glass front, roof ----------
Z0, Z1 = 5.05, 6.65 # side windows
front = lambda z: UY0 - LEAN * (z - F1) / (RF - F1)
def side(x, t, holes, mat):
    """side wall that follows the slanted front"""
    M = Matrix(((0, 0, 1, x), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))); P = lambda a, b, c_, e: w.plate([(a[0], a[1]), (b[0], b[1]), (c_[0], c_[1]), (e[0], e[1])], t, mat, M)
    P((front(F1), F1), (YB, F1), (YB, Z0), (front(Z0), Z0)); P((front(Z1), Z1), (YB, Z1), (YB, RF), (front(RF), RF)); at = None
    y = front(Z0); first = True
    for a, b in holes:
        P((front(Z0) if first else y, Z0), (a, Z0), (a, Z1), (front(Z1) if first else y, Z1)); first = False; y = b
        w.box((x + t / 2, (a + b) / 2, (Z0 + Z1) / 2), (.04, b - a, Z1 - Z0), GLASS, 0); n = round((b - a) / 1.1)
        for i in range(n + 1): d.box((x + t / 2, lerp(a, b, i / n), (Z0 + Z1) / 2), (t + .05, .05, Z1 - Z0), FRAME, 0)
        for z in (Z0, Z1): d.box((x + t / 2, (a + b) / 2, z), (t + .05, b - a, .05), FRAME, 0)
    P((y, Z0), (YB, Z0), (YB, Z1), (y, Z1))
side(UX0, .2, ((-31.2, -26.8),), CLADD); side(UX1 - .2, .2, ((-31.2, -29.0), (-27.6, -26.5)), CLADD)
w.box(((UX0 + UX1) / 2, YB - .1, (F1 + RF) / 2), (UX1 - UX0, .2, RF - F1), CLADD, 0)
for i in range(24): x = lerp(UX0 + .15, UX1 - .15, i / 23); w.box((x, YB + .02, (F1 + RF) / 2), (.05, .05, RF - F1), CLADD, 0)
for x, s in ((UX0, -1), (UX1, 1)):
    for i in range(9): y = lerp(-26.3, YB - .1, i / 8); w.box((x + s * .02, y, (F1 + RF) / 2), (.05, .05, RF - F1), CLADD, 0)
d.box((UX1 + .03, -25.4, F1 + 1.06), (.06, .95, 2.1), FRAME, .01); d.box((UX1 + .07, -25.05, F1 + 1.05), (.05, .05, .2), BRIGHT, .01) # door to the low roof
f = Part('Control room front', sharp=25); r = Part('Control room roof', sharp=25)
S = Matrix.Translation((0, 0, 0)); n = 10; slope = lambda x, z, o=0: (x, front(z) - o, z)
f.loft([[slope(UX0 + .1, 4.2, .02), slope(UX1 - .1, 4.2, .02), slope(UX1 - .1, 4.2, -.02), slope(UX0 + .1, 4.2, -.02)], [slope(UX0 + .1, RF, .02), slope(UX1 - .1, RF, .02), slope(UX1 - .1, RF, -.02), slope(UX0 + .1, RF, -.02)]], GLASS)
for i in range(n + 1): x = lerp(UX0 + .06, UX1 - .06, i / n); f.loft([[slope(x - .04, z, .08), slope(x + .04, z, .08), slope(x + .04, z, -.06), slope(x - .04, z, -.06)] for z in (4.2, RF)], FRAME)
for z in (4.24, 5.0, RF - .05): f.loft([[slope(x, z - .035, .06), slope(x, z + .035, .06), slope(x, z + .035, -.05), slope(x, z - .035, -.05)] for x in (UX0 + .05, UX1 - .05)], FRAME)
RX0, RX1, RY0, RY1 = UX0 - .55, UX1 + .55, UY0 - LEAN - .75, YB + .3
r.box(((RX0 + RX1) / 2, (RY0 + RY1) / 2, RF + .17), (RX1 - RX0, RY1 - RY0, .32), PANEL, .03); r.box(((RX0 + RX1) / 2, (RY0 + RY1) / 2, RF + .35), (RX1 - RX0 - .5, RY1 - RY0 - .5, .06), CLADD, 0)
for x0, x1, y0, y1 in ((-12.4, -10.2, -29.6, -27.6), (-9.2, -7.0, -29.6, -27.6), (-6.0, -3.8, -29.6, -27.6)): r.box(((x0 + x1) / 2, (y0 + y1) / 2, RF + .46), (x1 - x0, y1 - y0, .2), CLADD, .02); r.box(((x0 + x1) / 2, (y0 + y1) / 2, RF + .58), (x1 - x0 - .16, y1 - y0 - .16, .06), GLASS, .02) # roof lights
r.box(((RX0 + RX1) / 2, RY0 + .5, RF - .005), (RX1 - RX0 - 1.2, .1, .03), LAMP, 0); r.box((-3.0, -24.2, RF + .55), (1.2, 1.0, .4), CLADD, .03)
for x in (-12.6, -11.4): r.solid([(RF + .35, .16), (RF + .8, .16), (RF + .8, .26), (RF + .95, .2), (RF + 1.0, .05)], CLADD, 18, UP(x, -24.0))

# ---------- control room ----------
room = lambda name, **k: Part('Control room ' + name, outline=False, inside=True, **k)
dk, sc_, ch, op, fu, vw = room('desks'), room('screens'), room('chairs'), room('operators'), room('furniture', sharp=70), room('video wall')
F = lambda a, q, z=F1: Matrix.Translation((CX + q * sin(a), CY - q * cos(a), z)) @ Matrix.Rotation(a, 4, 'Z') # place on the curve, local +Y looks at the video wall
arc = lambda r0, r1, z0, z1, a0=-SPAN, a1=SPAN, m=22: [[(CX + q * sin(a), CY - q * cos(a), F1 + z) for q, z in ((r0, z0), (r1, z0), (r1, z1), (r0, z1))] for a in [lerp(a0, a1, i / m) for i in range(m + 1)]]
vw.box(((WX0 + WX1) / 2, WY + .26, (WZ0 + WZ1) / 2), (WX1 - WX0 + .24, .5, WZ1 - WZ0 + .24), BLACK, .02); vw.box(((WX0 + WX1) / 2, WY + .3, F1 + .5), (WX1 - WX0 - .2, .3, 1.0), CLADD, .01)
for i in range(1, 8): vw.box((lerp(WX0, WX1, i / 8), WY + .14, F1 + .5), (.02, .02, .96), FRAME, 0)
for x in (WX0 - .75, WX1 + .55): vw.box((x, WY + .35, F1 + 1.0), (.5, .4, 1.9), CLADD, .03); vw.box((x, WY + .13, F1 + 1.35), (.36, .04, .8), BLACK, .01) # speakers
dk.loft(arc(DR0, DR1, .72, .765), WOOD); dk.loft(arc(DR0 + .02, DR0 + .06, .05, 1.0), WHITE); dk.loft(arc(DR0 - .01, DR0 + .16, 1.0, 1.03), CLADD); dk.loft(arc(DR0 + .12, DR1 - .25, .6, .72), CLADD)
for a in (-SPAN, -.23, .23, SPAN): dk.box((0, 0, .37), (.05, DR1 - DR0 - .1, .72), WHITE, .01, F(a, (DR0 + DR1) / 2))
for a in SEATS: # monitors, keyboard, phone, papers
    for k in (-1, 0, 1):
        M = F(a + k * .108, MR); sc_.box((0, .02, 1.12), (SCR[0] + .03, .035, SCR[1] + .03), BLACK, .008, M @ Matrix.Translation((0, 0, 1.12)) @ Matrix.Rotation(-TILT, 4, 'X') @ Matrix.Translation((0, 0, -1.12)))
        sc_.rod(M @ Vector((0, .05, .77)), M @ Vector((0, .05, 1.1)), .02, BLACK, 8); sc_.box((0, .05, .775), (.24, .18, .015), BLACK, 0, M)
    M = F(a, 6.28); sc_.box((0, 0, .775), (.44, .15, .02), BLACK, .005, M); sc_.box((.32, 0, .775), (.06, .1, .025), BLACK, .008, M); sc_.box((-.55, .02, .785), (.2, .2, .05), BLACK, .01, M); sc_.box((-.6, .02, .82), (.05, .22, .04), BLACK, .01, M)
    dk.box((.6, -.02, .77), (.21, .3, .01), WHITE, 0, M); dk.rod(M @ Vector((.5, .14, .765)), M @ Vector((.5, .14, .86)), .035, WHITE, 12)
def chair(p, M):
    p.box((0, .02, .46), (.5, .48, .09), SEAT, .03, M); B = M @ Matrix.Translation((0, -.25, .56)) @ Matrix.Rotation(.12, 4, 'X'); p.box((0, 0, .32), (.46, .07, .6), SEAT, .03, B); p.box((0, 0, .73), (.26, .06, .16), SEAT, .025, B)
    p.rod(M @ Vector((0, 0, .1)), M @ Vector((0, 0, .42)), .035, FRAME, 10)
    for i in range(5): a = i / 5 * TAU + .3; q = M @ Vector((.3 * cos(a), .3 * sin(a), .07)); p.rod(M @ Vector((0, 0, .12)), q, .022, FRAME, 6); p.rod(q - Vector((0, .02, .03)), q + Vector((0, .02, -.03)), .035, BLACK, 8)
    for k in (-1, 1): p.box((k * .28, .02, .68), (.05, .28, .035), BLACK, .01, M); p.box((k * .28, -.04, .57), (.03, .05, .2), FRAME, 0, M)
def oval(rx, ry, z, y=0, m=10): return [(rx * cos(i / m * TAU), y + ry * sin(i / m * TAU), z) for i in range(m)]
def ball(p, c, q, mat, M, seg=12, m=7): loft(p, [oval(q[0] * sin(pi * i / m), q[1] * sin(pi * i / m), c[2] - q[2] * cos(pi * i / m), c[1], seg) if 0 < i < m else oval(.004, .004, c[2] + (q[2] if i else -q[2]), c[1], seg) for i in range(m + 1)], mat, M @ Matrix.Translation((c[0], 0, 0)))
def person(p, M, cloth, skin, sit=True, tablet=False, turn=0):
    """simple figure, looks along local +Y"""
    h = 0 if sit else .4; limb = lambda pts, q, mat: p.pipe([M @ Vector(t) for t in pts], q, mat, .07, 8, steps=2)
    loft(p, [oval(.16, .115, .47 + h), oval(.165, .115, .6 + h), oval(.17, .115, .78 + h, .01), oval(.195, .115, .95 + h, .01), oval(.18, .095, 1.04 + h, .005), oval(.06, .055, 1.09 + h)], cloth, M)
    p.rod(M @ Vector((0, .01, 1.06 + h)), M @ Vector((0, .02, 1.18 + h)), .05, skin, 10); H = M @ Matrix.Rotation(turn, 4, 'Z'); ball(p, (0, .03, 1.28 + h), (.082, .098, .122), skin, H); ball(p, (0, .008, 1.315 + h), (.09, .1, .108), HAIR, H)
    for k in (-1, 1):
        if sit: limb([(k * .09, .02, .54), (k * .12, .42, .54), (k * .12, .4, .1)], .072, PANTS); p.box((k * .12, .46, .05), (.1, .26, .09), BLACK, .02, M)
        else: limb([(k * .09, 0, .9), (k * .1, .02, .5), (k * .1, 0, .1)], .075, PANTS); p.box((k * .1, .06, .05), (.1, .27, .09), BLACK, .02, M)
        s = Vector((k * .2, 0, .98 + h)); e = Vector((k * .27, .13, .74 + h)) if sit or tablet else Vector((k * .29, -.06, .72 + h)); g = Vector((k * .15, .4, .81)) if sit else Vector((k * .1, .33, .86 + h)) if tablet else Vector((k * .27, .06, .5 + h))
        limb([s - Vector((k * .04, 0, 0)), s, e, e.lerp(g, .75)], .047, cloth); limb([e.lerp(g, .7), g], .034, skin); ball(p, tuple(g), (.045, .06, .035), skin, M, 8, 4)
    if tablet: p.box((0, .38, .89 + h), (.24, .17, .015), BLACK, .004, M)
for i, a in enumerate(SEATS): M = F(a, 7.02); chair(ch, M); person(op, M, WORK, SKIN[i], turn=(.25, 0, -.2)[i])
sx, sy = (BOSS[0][0] + BOSS[1][0]) / 2, BOSS[0][1] # shift leader and the second row
dk.box((sx, sy - .12, F1 + .742), (2.4, .85, .045), WOOD, .01); [dk.box((sx + k * 1.15, sy - .12, F1 + .36), (.05, .75, .72), WHITE, .01) for k in (-1, 1)]; dk.box((sx, sy + .26, F1 + .45), (2.25, .04, .6), WHITE, .01)
for x, y in BOSS: sc_.box((x, y + .02, F1 + 1.12), (SCR[0] + .03, .035, SCR[1] + .03), BLACK, .008, Matrix.Translation((x, y, F1 + 1.12)) @ Matrix.Rotation(-TILT, 4, 'X') @ Matrix.Translation((-x, -y, -F1 - 1.12))); sc_.rod((x, y + .05, F1 + .77), (x, y + .05, F1 + 1.1), .02, BLACK, 8); sc_.box((x, y + .05, F1 + .775), (.24, .18, .015), BLACK, 0)
sc_.box((sx, sy - .36, F1 + .775), (.44, .15, .02), BLACK, .005)
M = Matrix.Translation((sx, sy - 1.0, F1)); chair(ch, M); person(op, M, WORK2, SKIN[2])
person(op, Matrix.Translation((-9.7, -29.35, F1)) @ Matrix.Rotation(-.25, 4, 'Z'), WORK2, SKIN[0], False, True, .1)
tx, ty = -5.6, -30.2; dk.solid([(F1 + .72, .02), (F1 + .72, .75), (F1 + .76, .75), (F1 + .76, .02)], WOOD, 32, UP(tx, ty)); dk.rod((tx, ty, F1), (tx, ty, F1 + .72), .06, FRAME, 12); dk.solid([(F1, .02), (F1, .36), (F1 + .03, .34), (F1 + .03, .02)], FRAME, 24, UP(tx, ty)) # round table
for a in (.5, 2.4, 4.4): chair(ch, Matrix.Translation((tx + 1.15 * cos(a), ty + 1.15 * sin(a), F1)) @ Matrix.Rotation(a + pi / 2, 4, 'Z'))
dk.box((tx - .1, ty + .1, F1 + .767), (.6, .42, .008), WHITE, 0)
for i in range(3): # shelves with folders, printer
    y = -28.4 + i * 1.0; fu.box((UX0 + .42, y, F1 + 1.0), (.4, .96, 2.0), WHITE, .01)
    for z in (.2, .8, 1.4): fu.box((UX0 + .63, y, F1 + z + .22), (.02, .86, .46), BLACK, 0); [fu.box((UX0 + .62, y - .38 + q * .085, F1 + z + .2), (.06, .07, .36), (WORK, PANEL, FRAME)[(q + i) % 3], 0) for q in range(10)]
fu.box((UX0 + .5, -25.3, F1 + .5), (.6, .7, 1.0), WHITE, .03); fu.box((UX0 + .5, -25.3, F1 + 1.08), (.5, .6, .16), BLACK, .03)
fu.box((UX1 - .52, -30.6, F1 + .45), (.6, 1.9, .9), WHITE, .01); fu.box((UX1 - .52, -30.6, F1 + .92), (.64, 1.96, .04), WOOD, .008); fu.box((UX1 - .5, -30.1, F1 + 1.14), (.36, .3, .4), BLACK, .03); fu.box((UX1 - .5, -30.9, F1 + 1.05), (.4, .4, .22), FRAME, .04) # coffee
def bush(p, x, y, z, q, mat=LEAF, seg=9, m=6):
    v_ = [[(x + q[0] * sin(pi * i / m) * cos(j / seg * TAU + i * .35) * (k := rnd.uniform(.82, 1.1)), y + q[1] * sin(pi * i / m) * sin(j / seg * TAU + i * .35) * k, z - q[2] * cos(pi * i / m) * k) for j in range(seg)] for i in range(1, m)]; p.loft(v_, mat)
for x, y in ((-13.7, -23.2), (-3.2, -31.5)): fu.solid([(F1, .02), (F1, .17), (F1 + .4, .22), (F1 + .4, .02)], WHITE, 18, UP(x, y)); fu.rod((x, y, F1 + .4), (x, y, F1 + .8), .02, BARK, 6); bush(fu, x, y, F1 + 1.05, (.33, .33, .42)); bush(fu, x + .1, y - .06, F1 + 1.4, (.22, .22, .26))
st = Part('Control building stairs', outline=False, inside=True); N = 20 # up from the lobby
for i in range(N): q = (i + .5) / N; st.box(((HX0 + HX1) / 2, lerp(HY0, HY1, q), lerp(G0, F1, (i + 1) / N) - .025), (HX1 - HX0 - .14, .25, .05), WOOD, 0)
for x in (HX0 + .05, HX1 - .05): st.loft([[(x + a, HY0 - .05 if not q else HY1, lerp(G0, F1 - .05, q) + b) for a, b in ((-.025, -.16), (.025, -.16), (.025, .12), (-.025, .12))] for q in (0, 1)], FRAME)
rail(st, [(HX0 + .05, HY0, G0 + .1), (HX0 + .05, HY1, F1)], .95); rail(st, [(HX0 - .04, HY1, F1), (HX0 - .04, HY0 - .04, F1), (HX1 + .02, HY0 - .04, F1)], 1.0)

# ---------- ground floor rooms, seen with X-ray ----------
eq = Part('Equipment room cabinets', outline=False, inside=True); el = Part('Equipment room lights', outline=False, inside=True); b = Part('Battery racks', outline=False, inside=True); lo = Part('Lobby furniture', outline=False, inside=True)
for k, y in enumerate((-28.3, -26.2, -24.1)):
    eq.box((-10.4, y, G0 + 1.1), (8.0, .62, 2.1), CLADD, .02); eq.box((-10.4, y, G0 + 2.19), (8.1, .7, .08), DARK, 0)
    for i in range(8):
        x = -13.9 + i; eq.box((x, y - .325, G0 + 1.1), (.93, .03, 1.96), BLACK, .01); eq.box((x + .38, y - .35, G0 + 1.1), (.03, .03, .22), BRIGHT, 0)
        for z in range(7):
            if rnd.random() < .85: eq.box((x - .06, y - .345, G0 + .42 + z * .24), (.66, .012, .17), FRAME if (z + i) % 3 else PANEL, 0); [el.box((x - .32 + q * .07, y - .355, G0 + .42 + z * .24 + .04), (.032, .012, .032), LED[rnd.random() < .4], 0) for q in range(rnd.randint(2, 5))]
    for o in (-.2, .2): eq.box((-10.4, y + o, G0 + 2.75), (8.6, .03, .09), STEEL, 0)
    for i in range(18): eq.box((-14.5 + i * .48, y, G0 + 2.72), (.04, .4, .02), STEEL, 0)
    for o in (-.1, 0, .1): eq.pipe([(-14.6, y + o, G0 + 2.77), (-6.2, y + o, G0 + 2.77)], .035, CABLE, 0, 6)
    for x in (-13.4, -9.4): eq.pipe([(x, y, G0 + 2.2), (x, y, G0 + 2.75)], .05, CABLE, 0, 8)
for y in (-28.6, -26.9): # batteries in racks, for power cuts
    for z in (.35, 1.0, 1.65):
        b.box((.35, y, G0 + z - .03), (1.9, .62, .05), FRAME, 0)
        for i in range(7): b.box((-.42 + i * .256, y, G0 + z + .19), (.22, .5, .38), WHITE, .015); b.box((-.42 + i * .256, y, G0 + z + .395), (.16, .4, .03), WORK, 0)
    for x in (-.6, 1.3):
        for o in (-.29, .29): b.box((x, y + o, G0 + 1.05), (.05, .05, 2.1), FRAME, 0)
for x in (-.15, .8): b.box((x, -24.4, G0 + 1.0), (.85, .7, 1.95), GEN, .02); b.box((x, -24.77, G0 + 1.4), (.4, .03, .28), BLACK, 0); el.box((x, -24.79, G0 + 1.05), (.12, .02, .05), LED[0], 0); b.box((x, -24.77, G0 + .5), (.6, .02, .5), DARK, 0)
lo.box((-4.5, -26.0, G0 + .52), (1.6, .6, 1.04), WHITE, .02); lo.box((-4.5, -26.0, G0 + 1.07), (1.72, .74, .05), WOOD, .01); chair(lo, Matrix.Translation((-4.5, -25.2, G0)) @ Matrix.Rotation(pi, 4, 'Z')); person(lo, Matrix.Translation((-4.5, -25.2, G0)) @ Matrix.Rotation(pi, 4, 'Z'), WORK2, SKIN[1])
lo.box((-5.0, -28.4, G0 + .22), (.8, 1.9, .3), SEAT, .06); lo.box((-5.32, -28.4, G0 + .55), (.18, 1.9, .5), SEAT, .06)

# ---------- cooling units on the low roof, mast, emergency generator ----------
ru = Part('Control building roof units', outline=False, small=5)
for y in (-28.4, -25.9):
    ru.box((.3, y, F1 + .72), (1.5, 1.9, 1.1), PANEL, .03); ru.box((.3, y, F1 + .1), (1.3, 1.7, .16), FRAME, 0)
    for o in (-.45, .45): ru.turn([(F1 + 1.27, .36), (F1 + 1.27, .42), (F1 + 1.38, .42), (F1 + 1.38, .36)], FRAME, 0, TAU, 24, M=UP(.3, y + o)); ru.solid([(F1 + 1.28, .02), (F1 + 1.28, .36), (F1 + 1.29, .36), (F1 + 1.29, .02)], BLACK, 24, UP(.3, y + o)); [ru.box((.3, y + o, F1 + 1.32), (.66, .1, .02), STEEL, 0, Matrix.Translation((.3, y + o, 0)) @ Matrix.Rotation(q * pi / 3, 4, 'Z') @ Matrix.Translation((-.3, -y - o, 0))) for q in range(3)]
    for i in range(9): ru.box((.3, y - .96, F1 + .35 + i * .09), (1.3, .03, .03), DARK, 0)
    ru.pipe([(-.45, y + .5, F1 + .5), (-.75, y + .5, F1 + .5), (-.75, y + .5, F1 + 1.2), (-1.0, y + .5, F1 + 1.2)], .06, CLAD, .1, 8)
ma = Part('Radio mast', outline=False, small=4); mxx, myy, HM = -17.3, -23.0, 14.0
leg = lambda i, z: Vector((mxx + lerp(.62, .2, z / HM) * cos(i / 3 * TAU + .5), myy + lerp(.62, .2, z / HM) * sin(i / 3 * TAU + .5), z)); levels = [HM * (1 - (1 - i / 13) ** 1.12) for i in range(14)]
for i in range(3):
    ma.rod(leg(i, .1), leg(i, HM), .035, STEEL, 7)
    for a, c in zip(levels, levels[1:]): ma.rod(leg(i, max(a, .15)), leg(i + 1, c), .016, STEEL, 4); ma.rod(leg(i, c), leg(i + 1, c), .016, STEEL, 4)
ma.rod((mxx, myy, HM - .1), (mxx, myy, HM + 1.8), .025, BRIGHT, 6); [ma.rod((mxx + o, myy, HM - .9), (mxx + o, myy, HM + .7), .02, BRIGHT, 6) for o in (-.45, .45)]; ma.box((mxx, myy, HM - .85), (1.0, .05, .05), STEEL, 0)
for z, a, q in ((11.4, -1.1, .55), (9.3, -2.3, .42), (12.6, .4, .32)): e = Vector((cos(a), sin(a), 0)); c = Vector((mxx, myy, z)); ma.solid([(.3, .05), (.32, q * .5), (.4, q * .85), (.52, q), (.54, q), (.45, q * .8), (.38, .03)], WHITE, 22, stand_on(c, e)); ma.rod(c, c + e * .34, .05, STEEL, 8)
ge = Part('Emergency generator', outline=False, small=3); gd = Part('Emergency generator details', outline=False, small=7); X0, X1, Y0, Y1, H = 4.2, 9.6, -29.2, -26.8, 2.75
ge.box(((X0 + X1) / 2, (Y0 + Y1) / 2, .17), (X1 - X0 + .5, Y1 - Y0 + .5, .34), CONC, .03); ge.box(((X0 + X1) / 2, (Y0 + Y1) / 2, .35 + H / 2 - .1), (X1 - X0, Y1 - Y0, H - .2), PANEL, .03); ge.box(((X0 + X1) / 2, (Y0 + Y1) / 2, H + .2), (X1 - X0 + .12, Y1 - Y0 + .12, .12), CLADD, .02)
for i in range(3): # doors with air slots
    x = X0 + .95 + i * 1.7; gd.box((x, Y0 - .02, 1.5), (1.5, .05, 2.05), PANEL, .015); gd.box((x + .6, Y0 - .06, 1.5), (.05, .05, .24), BRIGHT, .01)
    for z in range(11): gd.box((x - .1, Y0 - .06, 1.0 + z * .09), (.95, .03, .035), DARK, 0)
for z in range(18): gd.box((X1 + .02, (Y0 + Y1) / 2, .75 + z * .1), (.05, 1.8, .05), DARK, 0)
ge.rod((X0 + 1.4, -28.0, H + .62), (X0 + 3.4, -28.0, H + .62), .3, CLAD, 22, c=.04); [ge.box((X0 + x, -28.0, H + .32), (.08, .5, .2), FRAME, 0) for x in (1.7, 3.1)]; ge.pipe([(X0 + 3.3, -28.0, H + .62), (X0 + 4.1, -28.0, H + .62), (X0 + 4.1, -28.0, H + 1.7)], .12, CLAD, .25, 14)
ge.rod((10.5, -28.0, 1.05), (13.0, -28.0, 1.05), .62, PANEL, 26, c=.12); [ge.box((x, -28.0, .3), (.18, 1.0, .6), CONC, .02) for x in (11.0, 12.5)]; ge.pipe([(10.6, -28.0, .7), (10.1, -28.0, .7), (9.6, -28.0, .7)], .045, FUEL, .1, 8); ge.rod((11.7, -28.0, 1.6), (11.7, -28.0, 1.8), .16, FRAME, 16) # fuel tank

# ---------- parked cars ----------
ca = Part('Parked cars', outline=False, small=3); cd = Part('Parked car details', outline=False, small=7)
def car(x, y, a, paint, van=0):
    M = Matrix.Translation((x, y, .07)) @ Matrix.Rotation(a, 4, 'Z'); q = lambda X, w_, z0, z1: [(X, -w_, z0), (X, w_, z0), (X, w_ + .03, (z0 + z1) / 2), (X, w_ - .05, z1), (X, -w_ + .05, z1), (X, -w_ - .03, (z0 + z1) / 2)]
    loft(ca, [q(-2.18, .72, .4, .72), q(-2.08, .84, .28, .92), q(-1.2, .88, .24, .96), q(.8, .88, .24, .93), q(1.8, .84, .26, .78), q(2.15, .74, .36, .62)], paint, M)
    top = lambda z, x0, x1, w_: [(x0, -w_, z), (x1, -w_, z), (x1, w_, z), (x0, w_, z)]; t = 1.75 if van else 1.42; a0, a1 = (-2.0, -1.85) if van else (-1.75, -1.15); loft(ca, [top(.92, a0, 1.05, .8), top(t, a1, .3, .64)], BLACK, M); loft(ca, [top(t, a1 - .02, .32, .66), top(t + .05, a1 + .08, .2, .58)], paint, M)
    for X in (-1.35, 1.3):
        for s in (-1, 1): o = M @ Vector((X, s * .76, .32)); e = (M @ Vector((X, s * .92, .32))) - o; ca.rod(o, o + e, .33, BLACK, 18, c=.03); cd.rod(o + e, o + e * 1.08, .2, STEEL, 12)
    for s in (-1, 1): cd.box((2.02, s * .58, .6), (.16, .34, .1), SIGN, .02, M); cd.box((-2.12, s * .6, .76), (.08, .3, .1), FRAME, .02, M); cd.box((.72, s * .95, .95), (.16, .16, .11), BLACK, .03, M)
    for s in (-1, 1): cd.box((-.35, s * .78, 1.17), (.07, .04, .46), BLACK, 0, M)
BAY = [-23.9 - i * 2.6 for i in range(5)]
for i, (paint, van) in enumerate(((PAINT[0], 0), (PAINT[1], 0), (PAINT[2], 1), None, (PAINT[0], 1))[k] if k != 3 else (None, 0) for k in range(5)):
    if paint: car(-23.6 + rnd.uniform(-.15, .15), BAY[i], pi + rnd.uniform(-.03, .03) if i != 1 else rnd.uniform(-.02, .02), paint, van)
gd2 = Part('Control room garden', outline=False, small=4, sharp=70)
for y in BAY[1:3]: gd2.box((-26.35, y + 1.3, .7), (.28, .4, 1.3), WHITE, .04); gd2.box((-26.2, y + 1.3, 1.05), (.03, .24, .2), BLACK, 0) # charging posts

# ---------- garden and lamps ----------
def tree(x, y, h=1): gd2.rod((x, y, .05), (x + .08, y, 1.7 * h), .1, BARK, 8, .06); bush(gd2, x, y, 2.5 * h, (1.05, 1.0, .95), seg=10, m=7); bush(gd2, x + .45, y + .25, 3.2 * h, (.75, .8, .7)); bush(gd2, x - .5, y - .2, 2.9 * h, (.65, .65, .6))
for x, y, h in ((5.0, -34.6, 1), (8.4, -31.9, 1.15), (12.2, -34.4, 1.05), (12.8, -30.9, .9)): tree(x, y, h)
for x in (-14.2, -11.3, -8.4): # planters in front of the building
    gd2.box((x, -34.9, .3), (2.2, .8, .5), CONC, .03); [bush(gd2, x - .8 + i * .4, -34.9, .72, (.33, .36, .34), seg=8, m=5) for i in range(5)]
for x in (-5.7, .4): [gd2.box((x, -35.0 + k * .17, .5), (1.8, .13, .05), WOOD, .01) for k in (-1, 0, 1)]; [gd2.box((x + k * .7, -35.0, .26), (.08, .45, .44), FRAME, 0) for k in (-1, 1)]
for x, y in ((-15.6, -33.4), (-10.6, -33.4), (-5.8, -33.4), (-.8, -33.4), (2.4, -31.2), (2.4, -35.6)): gd2.rod((x, y, .05), (x, y, .85), .06, FRAME, 10); gd2.rod((x, y, .85), (x, y, 1.0), .062, LAMP, 10); gd2.rod((x, y, 1.0), (x, y, 1.05), .08, FRAME, 10)

# ---------- ground, signs ----------
g = Part('Control room ground', outline=False); PX0, PX1, PY0, PY1, KX, KY = -26.8, 14.0, -36.4, -20.4, 1.9, -25.6
LAWNS = ((3.0, 13.8, -36.2, -30.2), (-16.4, -15.7, -30.2, -20.6)); PATH = ((3.0, 13.8, -33.4, -32.6),); WALK = ((-16.4, 3.0, -36.4, -30.0), (-15.7, 1.9, -30.4, -20.4)); GRAV = ((1.9, 14.0, -30.2, -25.6),)
tiles(g, PX0, PX1, PY0, PY1, .8, .06, lambda x, y: None if x > KX and y > KY else SLAB if inside(x, y, *PATH) else LAWN if inside(x, y, *LAWNS) else SLAB if inside(x, y, *WALK, *GRAV) else ASPH)
for x0, y0, x1, y1 in ((PX0, PY0, PX1, PY0), (PX1, PY0, PX1, KY), (KX, KY, PX1, KY), (KX, KY, KX, PY1), (-16.4, PY1, KX, PY1), (PX0, PY1, -21.2, PY1), (PX0, PY0, PX0, PY1), (-16.4, -36.2, -16.4, PY1), (3.0, -36.2, 3.0, -30.2), (3.0, -30.2, 13.8, -30.2)): g.box(((x0 + x1) / 2, (y0 + y1) / 2, .07), (abs(x1 - x0) + .16, abs(y1 - y0) + .16, .17), CONC, .02)
for i in range(6): g.box((-23.7, -22.6 - i * 2.6, .066), (4.8, .1, .012), LINE, 0)
g.box((-18.8, -20.2, .05), (4.8, .6, .06), ASPH, 0) # way out to the road
si = Part('Control room signs', outline=False, small=8)
for text, x, y, z, l in (('Emergency generator', 6.9, -30.05, .95, 2.6), ('Assembly point', 7.2, -36.05, 1.35, 2.0), ('Parking', -20.6, -36.0, 1.35, 1.2)):
    sign(si, text, x, y, z, l, .36, .22)
    for e_ in (-1, 1): si.box((x + e_ * (l / 2 - .12), y + .03, z / 2), (.05, .05, z), FRAME, 0)

ROOM = (cp, lf, dk, sc_, ch, op, fu, vw, st, eq, el, b, lo)
for o in (w, fl, d, f, r, *ROOM, ru, ma, ge, gd, ca, cd, gd2, g, si): o.build()

# neighbours darken each other. The front and the roof fade, so they leave the room alone. People and furniture do not darken the building
IN = {p.name for p in ROOM}; FADE = {f.name, r.name}
def shades(o, q):
    if o is q: return True
    if q.name in FADE: return o.name in FADE
    if q.name in IN: return o.name in IN
    return q.name != si.name
finish('control-room', .9, shades)
