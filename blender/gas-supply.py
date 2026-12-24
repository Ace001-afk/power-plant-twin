"""Builds models/gas-supply.glb: the station that receives natural gas from the pipeline.

  blender -b -P blender/gas-supply.py            writes models/gas-supply.glb and blender/gas-supply.blend
  blender -b -P blender/gas-supply.py -- fast    same without the baked shading, for quick looks

Z is up, -Y faces the default camera. The origin is on the floor under the gas turbine, so X is the same as on the page and Y is the page's -Z.
1 unit = 1 m. Shapes are simplified, not a real product. Object names matter: see models/README.md

Gas flows from right to left: pipeline inlet with emergency shut-off valve, two filters, two flow meters, water bath heater,
three lines that lower the pressure, and the pipe to the gas turbine. The page draws the gas pipes, also the coil inside the heater.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

XA, XB, YA, YB = 14.6, 39.6, -36.4, -21.8       # edge of the station
H, R, r = 1.2, .2, .14                          # height of the pipes, radius of the main pipe and of the parallel lines
MID = -29.5                                     # line of the inlet
TWO, THREE = (-30.7, -28.3), (-31.2, -29.5, -27.8) # lines of the filters and meters, lines of the pressure control
XIN, XF, XD, XM = 35.7, 33.9, 32.5, 28.4        # inlet header, filters, drop behind the filters, header behind the meters
HX, HY0, HY1, HZ, HR = 25.2, -25.1, -31.5, 1.8, 1.2 # heater: X, back end, front end, height of the axis, radius
XR, XO = 22.3, 16.9                             # headers in front of and behind the pressure control
CONC = material('Concrete', '565f68', .15, .78)
SLAB = material('Slab', '30363d', .15, .85)
GRAVEL = material('Gravel', '292e34', .1, .95)
ZINC = material('Galvanised steel', '87919b', .65, .5)
LIT = material('Lit window', 'ffce85', 0, .6)
n_ = LIT.node_tree.nodes['Principled BSDF']; n_.inputs['Emission Color'].default_value = (1, .62, .24, 1); n_.inputs['Emission Strength'].default_value = .9
FIRE = material('Fire tube', 'd18a4a', .8, .35)  # the page makes it glow while the gas turbine runs

FEET = [] # every foundation becomes part of the ground
def footing(x, y, w=.5, d=.5, h=.2): FEET.append((x, y, w, d, h))
X_, Y_, Z_ = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))
def disc(p, M, R0, t, mat, seg=20): p.turn([(-t, R0 - t), (-t, R0 + t), (t, R0 + t), (t, R0 - t)], mat, 0, TAU, seg, M=M)

# ---------- valves, supports and pipe joints ----------
def joint(p, M, R0, r0, n, w, mat):
    """pair of flanges with bolts, plainer than the one in kit.py because there are so many"""
    ax = M.to_3x3() @ X_
    for k in (-1, 1):
        a, b = sorted((k * .005, k * w)); p.turn([(a, r0), (a, R0), (b, R0), (b, r0)], mat, 0, TAU, 18, M=M)
        for i in range(n): t = i / n * TAU; p.bolt(M @ Vector((k * w, (R0 + r0) / 2 * cos(t), (R0 + r0) / 2 * sin(t))), ax * k, .032, .045)
v = Part('Gas valves', outline=False); vd = Part('Gas valve fittings', outline=False, small=9)
def ends(c, d, q, l=.36, n=8):
    """flange pairs at both ends of a valve or a meter"""
    for s in (-1, 1): joint(v, stand_on(c + d * s * l, d), q * 1.95, q * .96, n, .042, STEEL)
def wheel(c, d, R0=.15):
    """hand wheel in front of point c"""
    M = stand_on(c, d); disc(vd, M, R0, .013, FUEL)
    for i in range(3): a = i / 3 * TAU; vd.rod(c, M @ Vector((0, R0 * cos(a), R0 * sin(a))), .009, FUEL, 5)
def valve(c, d=X_, q=r, top='wheel'):
    c = Vector(c); M = stand_on(c, d); ends(c, d, q)
    v.solid([(-.33, q * 1.15), (-.24, q * 1.5), (-.11, q * 2.0), (.11, q * 2.0), (.24, q * 1.5), (.33, q * 1.15)], GEN, 20, M)
    z = q * 2; v.rod(c + Z_ * (z - .04), c + Z_ * (z + .05), .1, STEEL, 14); v.rod(c + Z_ * z, c + Z_ * (z + .24), .045, STEEL, 10)
    if top == 'wheel':
        g = c + Z_ * (z + .28); v.box(g, (.17, .19, .15), GEN, .02); vd.rod(g, g - Y_ * .26, .02, BRIGHT, 8); wheel(g - Y_ * .26, -Y_)
    elif top == 'motor': # gas driven cylinder that shuts the valve in an emergency
        g = c + Z_ * (z + .36); e = Vector((d.y, d.x, 0)) if d.x else X_; v.box(g, (.3, .3, .3), GEN, .03)
        for s, l, q2 in ((-1, .85, .19), (1, .62, .15)):
            v.rod(g + e * s * .14, g + e * s * (.14 + l), q2, GEN, 20, c=.03)
            for k in (.18, .1 + l): disc(v, stand_on(g + e * s * k, e), q2 + .005, .022, STEEL, 20)
        vd.rod(g + Z_ * .15, g + Z_ * .24, .06, FUEL, 14, c=.01); v.box(g + Z_ * .06 - Y_ * .0 + Vector((.24, 0, .0)), (.22, .26, .3), DARK, .02)
        v.rod(g + Vector((.32, .34, -.1)), g + Vector((.32, .34, .62)), .1, STEEL, 16, c=.05) # gas bottle for the drive
def regulator(c, q=r, spring=True):
    """lowers the pressure: globe body with a wide diaphragm on top"""
    c = Vector(c); M = stand_on(c, X_); ends(c, X_, q); z = c.z
    v.solid([(-.33, q * 1.15), (-.24, q * 1.8), (-.1, q * 2.35), (.1, q * 2.35), (.24, q * 1.8), (.33, q * 1.15)], STEEL, 20, M)
    U = UP(c.x, c.y, z); v.solid([(.28, .13), (.36, .13), (.37, .08), (.56, .08)], STEEL, 16, U)
    v.solid([(.54, .1), (.57, .3), (.62, .37), (.665, .4), (.715, .4), (.76, .37), (.82, .28), (.85, .1)], GEN, 28, U); v.turn([(.67, .39), (.67, .425), (.71, .425), (.71, .39)], STEEL, 0, TAU, 28, M=U)
    for i in range(12): a = i / 12 * TAU; v.bolt((c.x + .385 * cos(a), c.y + .385 * sin(a), z + .72), Z_, .02, .035)
    v.solid([(.84, .085), (1.12, .085), (1.13, .1), (1.17, .1), (1.2, .05), (1.24, .03)] if spring else [(.84, .085), (.94, .085), (.97, .05)], STEEL, 16, U)
    vd.pipe([c + Vector((.12, -.3, .66)), c + Vector((.12, -.5, .66)), c + Vector((.12, -.5, .1)), c + Vector((.52, -.5, .1)), c + Vector((.52, -.12, .04))], .014, BRIGHT, .08, 6) # senses the pressure behind it
def slam(c, q=r):
    """shuts by itself when the pressure gets too high"""
    c = Vector(c); valve(c, X_, q, None); g = c + Z_ * .56; v.box(g, (.3, .28, .3), DARK, .025); v.rod(g + Vector((-.1, 0, .15)), g + Vector((-.1, 0, .32)), .09, GEN, 16, c=.02)
    vd.rod(g - Y_ * .14, g - Y_ * .16, .08, SIGN, 16); vd.box(g + Vector((.12, -.16, .05)), (.03, .03, .3), FUEL, .006)
    vd.pipe([g + Vector((-.1, 0, .32)), g + Vector((-.1, 0, .42)), g + Vector((-.1, .3, .42)), g + Vector((-.1, .3, -.5))], .012, BRIGHT, .06, 6)
def tee(c, d, q, l=.36): c = Vector(c); d = Vector(d); v.rod(c - d * l, c + d * l, q * 1.22, STEEL, 20, c=.015)
def saddle(x, y, q=r, z=H, along=X_):
    """foot under a pipe"""
    footing(x, y); s.box((x, y, .1 + (z - q - .06) / 2), (.1, .1, z - q - .2), FRAME, .008); s.box((x, y, .215), (.24, .24, .03), FRAME, 0)
    s.box((x, y, z - q - .04), (.18, .34, .06) if along == X_ else (.34, .18, .06), FRAME, .008)
    M = stand_on((x, y, z), along); s.turn([(-.05, q * .98), (-.05, q + .025), (.05, q + .025), (.05, q * .98)], FRAME, 0, TAU, 20, M=M)
def gauge(p, c, h=.22):
    """pressure gauge on a short pipe, faces the camera"""
    c = Vector(c); p.rod(c, c + Z_ * h, .012, BRIGHT, 6); g = c + Z_ * (h + .07); p.rod(g + Y_ * .02, g - Y_ * .025, .08, DARK, 16); p.rod(g - Y_ * .02, g - Y_ * .032, .066, SIGN, 16)
def sender(p, c, h=.2):
    """measuring head with a cable"""
    c = Vector(c); p.rod(c, c + Z_ * h, .02, BRIGHT, 8); p.rod(c + Z_ * h, c + Z_ * (h + .15), .06, GEN, 14, c=.012); p.rod(c + Vector((-.09, 0, h + .09)), c + Vector((.09, 0, h + .09)), .045, GEN, 12, c=.01)
s = Part('Gas pipe supports', outline=False, small=4)

# ---------- inlet from the pipeline ----------
XI, XE = 38.4, 37.05
joint(v, stand_on((XI, MID, .42), (0, 0, 1)), R * 1.85, R * .96, 10, .05, STEEL); disc(v, stand_on((XI, MID, .13), (0, 0, 1)), R + .05, .04, DARK, 20); footing(XI, MID, 1.0, 1.0, .1)
valve((XE, MID, H), X_, R, 'motor'); saddle(36.35, MID, R); saddle(37.75, MID, R); tee((XIN, MID, H), Y_, R)
gauge(vd, (36.2, MID, H + R)); sender(vd, (37.82, MID, H + R))

# ---------- filters ----------
fs = Part('Gas filter shells'); fc = Part('Gas filter cartridges', outline=False, inside=True); f = Part('Gas filter fittings', outline=False, small=5)
BODY = [(.75 + .3 - .3 * cos(pi / 2 * i / 6), max(.03, .66 * sin(pi / 2 * i / 6))) for i in range(7)] + [(lerp(1.05, 3.3, i / 8), .66) for i in range(1, 9)]
for y in TWO:
    U = UP(XF, y); footing(XF, y, 1.7, 1.7, .22)
    fs.solid(BODY + [(3.31, .72), (3.46, .72)], GEN, 40, U); fs.solid([(3.47, .72), (3.6, .72), (3.66, .6), (3.74, .42), (3.78, .2), (3.79, .03)], GEN, 40, U)
    f.turn(soft([(.2, .6), (.2, .64), (1.05, .64), (1.05, .6)], .004), GEN, 0, TAU, 32, M=U); f.turn(soft([(.2, .58), (.2, .8), (.25, .8), (.25, .58)], .005), GEN, 0, TAU, 32, M=U)
    for i in range(10): a = i / 10 * TAU; f.bolt((XF + .73 * cos(a), y + .73 * sin(a), .25), Z_, .03, .05)
    for i in range(16): # clamps around the lid
        a = i / 16 * TAU; f.box((.735, 0, 0), (.09, .07, .24), STEEL, .01, Matrix.Translation((XF, y, 3.47)) @ Matrix.Rotation(a, 4, 'Z')); f.bolt((XF + .74 * cos(a), y + .74 * sin(a), 3.59), Z_, .026, .05)
    # arm that lifts the lid
    f.pipe([(XF + .3, y + .82, 2.6), (XF + .3, y + .82, 4.35), (XF, y, 4.35)], .045, FUEL, .25, 8); f.rod((XF, y, 4.35), (XF, y, 3.79), .018, BRIGHT, 6); disc(f, stand_on((XF, y, 3.84), Y_), .055, .014, BRIGHT, 12)
    for z in (2.62, 3.05): f.box((XF + .28, y + .7, z), (.1, .28, .08), GEN, .01)
    for k, z in ((1, H), (-1, 2.2)): f.rod((XF + k * .6, y, z), (XF + k * .93, y, z), r + .025, GEN, 20); joint(f, stand_on((XF + k * .95, y, z), X_), .27, r * .97, 8, .042, STEEL); disc(f, stand_on((XF + k * .66, y, z), X_), r + .06, .03, GEN, 20)
    # level glass, gauges, drain
    f.rod((XF + .5, y - .62, 1.25), (XF + .5, y - .62, 2.35), .03, BRIGHT, 8)
    for z in (1.32, 2.28): f.rod((XF + .3, y - .5, z), (XF + .5, y - .62, z), .022, STEEL, 6); f.rod((XF + .5, y - .62, z - .05), (XF + .5, y - .62, z + .05), .05, STEEL, 10)
    gauge(f, (XF - .1, y - .74, 2.5), .16); f.rod((XF - .1, y - .6, 2.5), (XF - .1, y - .75, 2.5), .02, BRIGHT, 6)
    f.box((XF, y - .665, 1.75), (.36, .03, .22), SIGN, .004); f.pipe([(XF, y, .8), (XF, y, .42), (XF, y + .95, .42)], .04, STEEL, .1, 8)
    # tube sheet with 19 pleated cartridges
    fc.solid([(1.6, .64), (1.66, .64)], BRIGHT, 36, U); fc.solid([(3.12, .6), (3.15, .6)], FRAME, 36, U)
    for q, a in [(0, 0)] + [(.245, i * TAU / 6) for i in range(6)] + [(.47 if i % 2 else .425, i * TAU / 12) for i in range(12)]:
        cx, cy = XF + q * cos(a), y + q * sin(a); fc.loft([[(cx + k * cos(t), cy + k * sin(t), z) for j in range(24) for k, t in [(.105 if j % 2 else .08, j / 24 * TAU)]] for z in (1.72, 3.06)], SIGN); fc.solid([(1.66, .1), (1.73, .1)], FUEL, 12, UP(cx, cy)); fc.solid([(3.05, .1), (3.12, .1)], FUEL, 12, UP(cx, cy))
    saddle(35.25, y); tee((XIN, y, H), X_, r, .01)
# platform behind the filters, for changing the cartridges
w = Part('Gas filter platform', outline=False); wr = Part('Gas filter railing', outline=False, small=5); P0, P1, Q0, Q1, PZ = 31.75, 32.98, -32.1, -26.9, 2.75
w.box(((P0 + P1) / 2, (Q0 + Q1) / 2, PZ), (P1 - P0, Q1 - Q0, .05), GRATE, .005)
for x in (P0 + .05, P1 - .05): w.box((x, (Q0 + Q1) / 2, PZ - .09), (.1, Q1 - Q0, .16), FRAME, .008)
for y in (Q0 + .06, MID, Q1 - .06):
    w.box(((P0 + P1) / 2, y, PZ - .09), (P1 - P0, .08, .14), FRAME, 0)
    for x in (P0 + .06, P1 - .06): w.box((x, y, .2 + (PZ - .35) / 2), (.1, .1, PZ - .35), FRAME, .008); footing(x, y, .4, .4)
for i in range(25): wr.box(((P0 + P1) / 2, lerp(Q0 + .1, Q1 - .1, i / 24), PZ + .03), (P1 - P0 - .06, .03, .02), FRAME, 0)
rail(wr, [(P1 - .03, Q1 + .0, PZ), (P0 + .03, Q1, PZ), (P0 + .03, Q0 + .02, PZ), (P0 + .42, Q0 + .02, PZ)])
for x in (P1 - .62, P1 - .12): wr.rod((x, Q0 - .12, .1), (x, Q0 - .12, PZ + 1.0), .026, FUEL, 6)
for i in range(11): wr.rod((P1 - .62, Q0 - .12, .3 + i * .25), (P1 - .12, Q0 - .12, .3 + i * .25), .015, FRAME, 5)

# ---------- flow meters ----------
m = Part('Gas flow meters', outline=False); md = Part('Gas flow meter fittings', outline=False, small=9)
for y in TWO:
    valve((31.75, y, H)); valve((29.2, y, H)); c = Vector((30.42, y, H)); M = stand_on(c, X_)
    m.solid([(-.4, r * 1.15), (-.36, r * 1.65), (.36, r * 1.65), (.4, r * 1.15)], STEEL, 24, M); ends(c, X_, r, .44)
    for k in (-1, 1): # sound pulses cross the gas between these heads
        for u in (-.17, .17):
            a = c + Vector((u, k * .16, .05)); b = a + Vector((u * .75, k * .24, .04)); m.rod(a, b, .06, GEN, 14); m.rod(b, b + (b - a) * .3, .075, DARK, 14, c=.01); md.pipe([b + (b - a) * .3, b + (b - a) * .55, c + Vector((u * .6, k * .3, .52)), c + Vector((u * .4, k * .06, .58))], .012, CABLE, .08, 5)
    m.rod(c + Z_ * .2, c + Z_ * .46, .045, STEEL, 10); m.box(c + Z_ * .6, (.42, .24, .3), GEN, .03); md.box(c + Vector((0, -.125, .62)), (.26, .02, .14), SIGN, .004); md.box(c + Vector((0, -.137, .62)), (.22, .01, .1), DARK, 0)
    gauge(md, (29.72, y, H + r)); saddle(31.2, y); saddle(29.72, y)
tee((XM, TWO[0], H), Y_, r * 1.1, .3); saddle(XM, -32.1, r, H, Y_)

# ---------- water bath heater: a gas burner warms the water, the water warms the gas in the coil ----------
hs = Part('Gas heater shell'); h = Part('Gas heater fittings', outline=False); hd = Part('Gas heater details', outline=False, small=6); hc = Part('Gas heater coil', outline=False, inside=True)
L = HY0 - HY1; M = stand_on((HX, HY0, HZ), (0, -1, 0)); at = lambda u, x=0, z=0: (HX + x, HY0 - u, HZ + z)
hs.solid([(0, .03), (0, HR - .04), (.04, HR), (L - .04, HR), (L, HR - .04), (L, .03)], CLAD, 56, M)
for u in (.16, 1.35, 2.55, 3.75, 4.95, L - .16): h.turn([(u - .035, HR - .01), (u - .035, HR + .012), (u + .035, HR + .012), (u + .035, HR - .01)], STEEL, 0, TAU, 48, M=M)
h.turn(soft([(L - .12, HR + .01), (L - .12, HR + .12), (L - .06, HR + .12), (L - .06, HR + .01)], .008), GEN, 0, TAU, 48, M=M)
for i in range(28): h.bolt(M @ Vector((L - .05, (HR + .065) * cos(i / 28 * TAU), (HR + .065) * sin(i / 28 * TAU))), -Y_, .028, .045)
for u in (1.35, 4.95): # feet
    a = [pi * (1.18 + .64 * i / 12) for i in range(13)]; pts = [(HR * 1.005 * cos(t), HR * 1.005 * sin(t)) for t in a] + [(.95, .22 - HZ), (-.95, .22 - HZ)]
    h.plate(pts, .2, DARK, Matrix(((1, 0, 0, HX), (0, 0, -1, HY0 - u + .1), (0, 1, 0, HZ), (0, 0, 0, 1)))); h.box((HX, HY0 - u, .24), (2.1, .44, .05), DARK, .008); footing(HX, HY0 - u, 2.5, .8, .22)
NZ = HZ + .2; NX = (.65, -.65) # gas in, gas out
for x in NX: h.rod(at(L - .02, x, .2), at(L + .22, x, .2), r + .02, STEEL, 20); joint(h, stand_on(at(L + .27, x, .2), Y_), .27, r * .97, 8, .042, STEEL); disc(h, stand_on(at(L + .02, x, .2), Y_), r + .07, .02, GEN, 24)
hd.box((HX, HY1 - .02, HZ + .72), (.9, .03, .3), DARK, .01); label(hd, 'Gas heater', .17, FRONT(HX, HY1 - .037, HZ + .715))
gauge(hd, (HX, HY1 - .1, HZ - .25), .06); hd.rod((HX, HY1, HZ - .25), (HX, HY1 - .11, HZ - .25), .02, BRIGHT, 6); hd.pipe([(HX, HY1, HZ - .95), (HX, HY1 - .2, HZ - .95), (HX, HY1 - .2, .3)], .04, STEEL, .06, 8)
# expansion tank for the water
EX = [(q[0], q[1]) for q in dished(1.7, .32, .13, 4)]; h.solid(EX, CLAD, 24, stand_on((HX + .25, HY0 - 3.1, HZ + HR + .75), Y_))
for y in (-.5, .5): h.rod((HX + .25, HY0 - 3.1 + y, HZ + HR - .06), (HX + .25, HY0 - 3.1 + y, HZ + HR + .5), .05, STEEL, 10)
hd.rod((HX + .25, HY0 - 3.1, HZ + HR + 1.06), (HX + .25, HY0 - 3.1, HZ + HR + 1.24), .05, STEEL, 10); hd.rod((HX + .25, HY0 - 3.1, HZ + HR + 1.24), (HX + .25, HY0 - 3.1, HZ + HR + 1.3), .09, STEEL, 14)
hd.rod((HX + .25, HY1 + 2.36, HZ + HR + .55), (HX + .25, HY1 + 2.36, HZ + HR + .95), .025, BRIGHT, 8)
# burner at the back, stack for its flue gas
FX, FZ = .42, -.55
h.box((HX + FX, HY0 + .5, HZ + FZ), (1.0, .95, .95), GEN, .03); h.rod((HX + FX, HY0 + .95, HZ + FZ), (HX + FX, HY0 + 1.35, HZ + FZ), .36, DARK, 24, c=.03); footing(HX + FX, HY0 + .5, 1.1, 1.1); h.box((HX + FX, HY0 + .5, .5), (.7, .7, .6), DARK, .02)
SX, SY = HX - FX, HY0 - .42
h.rod((SX, SY, HZ + 1.0), (SX, SY, 6.5), .19, CLAD, 24); h.solid([(0, .3), (.14, .24), (.2, .24)], GEN, 24, UP(SX, SY, HZ + 1.05))
for z in (4.3, 6.42): h.turn([(-.04, .18), (-.04, .27), (.04, .27), (.04, .18)], STEEL, 0, TAU, 24, M=UP(SX, SY, z))
for i in range(3): a = i / 3 * TAU + .4; hd.rod((SX + .16 * cos(a), SY + .16 * sin(a), 6.45), (SX + .16 * cos(a), SY + .16 * sin(a), 6.74), .014, STEEL, 5)
h.solid([(6.7, .34), (6.72, .34), (6.88, .04)], GEN, 20, UP(SX, SY))
hd.pipe([(HX - 1.45, -33.0, H - r), (HX - 1.45, -33.0, .35), (HX - 1.45, HY0 + .5, .35), (HX - .3, HY0 + .5, .35), (HX - .3, HY0 + .5, 1.1), (HX + FX - .5, HY0 + .5, 1.1)], .03, FUEL, .1, 8) # fuel for the burner
# inside: fire tube, coil supports
hc.pipe([at(.05, FX, FZ), at(L - 1.0, FX, FZ), at(L - 1.0, -FX, FZ), at(.42, -FX, FZ), at(.42, -FX, 1.0)], .25, FIRE, .42, 20, steps=8)
for u in (.9, 2.3, 3.7, 5.1):
    for x in (-.86, .86): hc.box(at(u, x, .42), (.05, .05, .78), STEEL, 0)
    for z in (.06, .42, .78): hc.box(at(u, 0, z), (1.72, .05, .04), STEEL, 0)
hc.box(at(L / 2, 0, -1.02), (.7, L - .5, .05), STEEL, 0)

# ---------- pressure control: three lines side by side ----------
for y in THREE:
    valve((21.5, y, H)); slam((20.52, y, H)); regulator((19.56, y, H)); regulator((18.6, y, H), r, False); valve((17.64, y, H))
    v.pipe([(20.04, y + .02, H + r), (20.04, y + .02, 2.9), (20.04, y - .22, 2.9)], .028, STEEL, .1, 8); v.box((20.04, y + .02, H + .46), (.1, .1, .16), GEN, .015) # relief valve
    gauge(vd, (21.02, y, H + r), .3); gauge(vd, (18.12, y, H + r), .3)
    for x in (21.02, 19.08, 17.16): saddle(x, y)
for y in THREE[:2]: tee((XR, y, H), Y_, r, .3); tee((XO, y, H), Y_, R * .9, .3)
tee((XO, THREE[2], H), Y_, R * .9, .3)
sk = Part('Gas skid frames', outline=False, small=4)
for x0, x1, ys in ((16.95, 22.0, (-31.95, -30.35, -28.65, -27.0)), (28.75, 32.2, (-31.2, -27.8))): # steel frames under the lines
    for y in ys: ibeam(sk, x0, x1, y, .1, .14, .14)
    for x in (x0 + .07, x1 - .07): sk.box((x, (ys[0] + ys[-1]) / 2, .17), (.14, ys[-1] - ys[0], .13), FRAME, .008)

# ---------- outlet to the gas turbine ----------
valve((XO, -25.75, H), Y_, R, 'motor'); saddle(XO, -26.65, R, H, Y_); saddle(XO, -24.95, R, H, Y_); sender(vd, (XO, -26.95, H + R))
for x in (14.2, 11.4, 8.6, 5.8): s.box((x, -24.4, .09), (.3, 1.0, .18), CONC, .02); s.turn([(-.05, R * .98), (-.05, R + .03), (.05, R + .03), (.05, R * .98)], FRAME, 0, TAU, 20, M=stand_on((x, -24.4, .4), X_))
for y in (-12.2, -9.6, -6.8): s.box((2.75, y, .09), (1.0, .3, .18), CONC, .02); s.turn([(-.05, R * .98), (-.05, R + .03), (.05, R + .03), (.05, R * .98)], FRAME, 0, TAU, 20, M=stand_on((2.75, y, .4), Y_))

# ---------- vent stack, drain tank, gas analyser house ----------
a = Part('Gas vent stack', outline=False); VX, VY = 38.4, -23.4
footing(VX, VY, 1.2, 1.2, .3); a.box((VX, VY, .33), (.6, .6, .06), ZINC, .008); a.rod((VX, VY, .3), (VX, VY, 4.2), .13, ZINC, 16); a.rod((VX, VY, 4.2), (VX, VY, 9.0), .09, ZINC, 14); a.solid([(4.15, .13), (4.3, .09)], ZINC, 16, UP(VX, VY)); a.solid([(8.9, .16), (9.25, .16), (9.35, .11), (9.5, .11)], ZINC, 16, UP(VX, VY))
for i in range(3): t = i / 3 * TAU + .5; a.rod((VX + .55 * cos(t), VY + .55 * sin(t), .3), (VX + .1 * cos(t), VY + .1 * sin(t), 2.6), .035, ZINC, 6)
a.pipe([(VX - .13, VY, 1.0), (36.7, VY, 1.0), (36.7, VY, .38), (36.7, -26.6, .38)], .06, ZINC, .2, 10)
a.pipe([(XE + .75, MID + R, 1.2), (XE + .75, -28.6, 1.2), (XE + .75, -28.6, .38), (XE + .75, -26.6, .38), (36.7, -26.6, .38)], .06, ZINC, .2, 10)
TX, TY = 34.3, -25.0; footing(TX, TY, 2.6, 1.3, .16); a.solid([(q[0], q[1]) for q in dished(2.2, .45, .18, 5)], GEN, 28, Matrix.Translation((TX, TY, .98)))
for x in (-.65, .65): a.box((TX + x, TY, .4), (.14, .7, .5), GEN, .01)
a.rod((TX + .4, TY, 1.4), (TX + .4, TY, 1.62), .14, GEN, 16); a.rod((TX + .4, TY, 1.62), (TX + .4, TY, 1.68), .2, STEEL, 18)
a.pipe([(XF, TWO[0] + .95, .42), (XF - .55, TWO[0] + .95, .42), (XF - .55, TY - .35, .42), (XF - .55, TY - .35, .7)], .04, STEEL, .1, 8); a.pipe([(TX - .5, TY, 1.4), (TX - .5, TY, 1.9), (TX - .5, TY + .9, 1.9), (TX - .5, VY, 1.0), (36.7, VY, 1.0)], .035, ZINC, .15, 8)

b = Part('Gas analyser house walls', outline=False); d = Part('Gas analyser house details', outline=False, small=6); GX, GY, W, D, T = 30.0, -23.9, 4.0, 2.4, 2.5; F = GY - D / 2
footing(GX, GY, W + .5, D + .5, .22); footing(GX - 1.1, F - .4, 1.3, .8, .16)
b.box((GX, GY, .2 + T / 2), (W, D, T), GEN, .03); b.box((GX, GY, T + .26), (W + .4, D + .5, .14), DARK, .03)
for i in range(6): d.box((GX - W / 2 + .3 + i * .68, F, .2 + T / 2), (.05, .04, T - .1), FRAME, 0)
for i in range(4): d.box((GX + W / 2, GY - .9 + i * .6, .2 + T / 2), (.04, .05, T - .1), FRAME, 0)
b.box((GX - 1.1, F - .03, 1.24), (.98, .08, 2.04), DARK, .012); d.box((GX - .78, F - .09, 1.2), (.04, .05, .2), BRIGHT, .005); b.box((GX - 1.1, F - .03, 1.75), (.5, .1, .46), LIT, 0)
b.box((GX + .75, F - .02, 1.6), (1.3, .06, .76), DARK, .01); b.box((GX + .75, F - .05, 1.6), (1.18, .03, .64), LIT, 0); d.box((GX + .75, F - .07, 1.6), (.03, .02, .64), FRAME, 0)
sign(d, 'Gas quality', GX + .75, F - .06, 2.3, 1.5, .3, .19)
b.box((GX + 1.0, GY + .2, T + .62), (1.1, .9, .6), GEN, .03); U = UP(GX + 1.0, GY + .2, T + .92); d.turn([(0, .32), (0, .37), (.07, .37), (.07, .32)], DARK, 0, TAU, 22, M=U)
for i in range(5): d.box((.03, 0, .17), (.02, .1, .29), STEEL, 0, U @ Matrix.Rotation(i / 5 * TAU, 4, 'X') @ Matrix.Rotation(.5, 4, 'Z'))
for i in range(4): x = GX + W / 2 + .3; y = GY - .7 + i * .34; d.rod((x, y, .2), (x, y, 1.45), .12, (GEN, STEEL, DARK, STEEL)[i], 14, c=.05); d.rod((x, y, 1.45), (x, y, 1.6), .045, BRASS, 8) # test gas bottles
d.box((GX + W / 2 + .3, GY - .2, .95), (.3, 1.5, .05), FRAME, 0); footing(GX + W / 2 + .35, GY - .2, .6, 1.7, .2)
for y in TWO: d.pipe([(29.86, y, H + r), (29.86, y, .5 if y > MID else .42), (29.86, y + .3, .32), (29.86 if y > MID else 29.92, F - .06, .32), (29.86 if y > MID else 29.92, F - .06, .9), (29.86 if y > MID else 29.92, F, .9)], .014, BRIGHT, .08, 5) # gas samples

# ---------- ground, signs, fence, pipeline markers ----------
g = Part('Gas station ground', outline=False); nx, ny = 50, 29; dx, dy = (XB - XA) / nx, (YB - YA) / ny; GA, GB = 18.6, 22.6
PAVED = ((16.2, 22.9, -32.6, -26.2), (23.7, 26.7, -33.6, -23.5), (27.8, 39.0, -32.6, -26.2), (15.2, 39.0, -35.2, -33.9), (GA, GB, -26.2, -21.0), (26.9, 27.7, -34, -22.6))
grid = [(i, j) for j in range(ny) for i in range(nx)]; paved = lambda i, j: any(x0 < XA + (i + .5) * dx < x1 and y0 < YA + (j + .5) * dy < y1 for x0, x1, y0, y1 in PAVED); quad4 = lambda i, j: (j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i)
V = [(XA + i * dx, YA + j * dy, .06) for j in range(ny + 1) for i in range(nx + 1)]
g.add(V, [quad4(*q) for q in grid if not paved(*q)], GRAVEL); g.add(V, [quad4(*q) for q in grid if paved(*q)], SLAB)
for x, y, w_, l in ((XA, (YA + YB) / 2, .2, YB - YA + .2), (XB, (YA + YB) / 2, .2, YB - YA + .2), ((XA + XB) / 2, YA, XB - XA, .2), ((XA + GA) / 2, YB, GA - XA, .2), ((GB + XB) / 2, YB, XB - GB, .2)): g.box((x, y, .07), (w_, l, .16), CONC, .02)
g.box(((GA + GB) / 2, YB + .9, .05), (GB - GA, 1.9, .06), SLAB, .01)
for x, y, w_, l, h_ in FEET: g.box((x, y, h_ / 2), (w_, l, h_), CONC, .03)
for y in (-21.6, -13.6): g.box((2.75, y, .07), (1.4, 1.4, .14), CONC, .03) # here the pipe goes under the road
k = Part('Gas station signs', outline=False, small=8)
for text, x, l in (('Pressure control', 19.6, 2.3), ('Flow meters', 30.4, 1.7), ('Filters', 34.2, 1.1), ('Pipeline', 37.4, 1.25)):
    sign(k, text, x, -33.45, .78, l, .36, .22)
    for e in (-1, 1): k.box((x + e * (l / 2 - .15), -33.42, .35), (.05, .05, .7), FRAME, 0)
for y in (-37.6, -40.6, -44.4): k.rod((38.4, y, 0), (38.4, y, 1.15), .05, SIGN, 10); k.rod((38.4, y, 1.15), (38.4, y, 1.4), .06, FUEL, 10, c=.02) # the pipeline runs under these
p = Part('Gas station fence', outline=False, small=2); q = Part('Gas station fence pales', outline=False, small=12); e = .1; x0, x1, y0, y1 = XA + e, XB - e, YA + e, YB - e
for a_, b_ in (((x0, y0), (x1, y0)), ((x0, y0), (x0, y1)), ((x1, y0), (x1, y1)), ((x0, y1), (GA - .1, y1)), ((GB + .1, y1), (x1, y1))): fence(p, q, a_, b_, ZINC, 1.9, .3)
for x, e in ((GA - .1, 1), (GB + .1, -1)): # gate with two leaves
    p.box((x, y1, 1.15), (.16, .16, 2.3), FRAME, .01)
    for z in (.3, 1.05, 1.8): p.box((x + e * 1.05, y1, z), (1.9, .05, .06), FRAME, 0)
    for i in range(7): q.box((x + e * (.25 + i * .27), y1, 1.05), (.03, .03, 1.5), ZINC, 0)

for o in (v, vd, s, fs, fc, f, w, wr, m, md, hs, h, hd, hc, sk, a, b, d, g, k, p, q): o.build()

# neighbours darken each other, the shells and what is inside them do not
IN = ('Gas filter cartridges', 'Gas heater coil'); OUT = ('Gas filter shells', 'Gas heater shell')
def shades(o, q):
    if o is q: return True
    if o.name in IN or q.name in IN: return False
    return q.name.removesuffix(' bolts') not in ('Gas station fence pales', 'Gas station signs')
finish('gas-supply', .9, shades)
