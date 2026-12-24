"""Builds models/water.glb: the plant that cleans water from the reservoir.

  blender -b -P blender/water.py            writes models/water.glb and blender/water.blend
  blender -b -P blender/water.py -- fast    same without the baked shading, for quick looks

Z is up, -Y faces the default camera. The origin is on the floor under the gas turbine, so X is the same as on the page and Y is the page's -Z.
1 unit = 1 m. Shapes are simplified, not a real product. Object names matter: see models/README.md

The water runs in an S. Front row, right to left: raw water from the reservoir goes into two clarifiers, where the mud settles.
Middle row, left to right: pumps send the clear water to the cooling towers and through four sand filters. Back row, right to left:
reverse osmosis and ion exchange take out the salt, two tanks store the pure water, pumps send it to the boiler.
The page draws the pipes with moving water and the water surfaces. It also turns the clarifier bridges.
"""
import os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

XA, XB, YA, YB = 46.9, 75.9, -12.0, 13.8          # edge of the paved area
CLX, CLY, CR, CH, WL, WR = (52, 62), -4.5, 4.0, 2.2, 1.95, 3.45 # clarifiers: X, Y, outer radius, height, water level, radius of the overflow
RX, RY, RZ, RR = 74.7, -10.6, .7, .2              # raw water: line at the right, line in front, height, radius
BX0, BX1, BY0, BY1 = 47.6, 50.4, 1.6, 5.2         # clear water basin
PX, PYS, HI, LO, HY = 51.7, (2.3, 3.4, 4.5), 2.1, .95, 1.7 # clear water pumps, heights of the pipes to and from the filters, their Y
FX, FY, FR = (56.0, 58.1, 60.2, 62.3), 3.7, .8    # sand filters
HX0, HX1, HY0, HY1 = 62.6, 73.4, 6.8, 13.0        # hall
MX, RACKS, QY = (63.6, 65.0), ((66.5, 69.3), (70.1, 72.9)), 8.4 # ion exchangers, reverse osmosis racks, their Y
TX, TY, TR, TH = (52.6, 58.2), 9.0, 2.4, 6.2      # pure water tanks
QX, QYS, QZ = 48.7, (7.7, 10.3), .62              # pure water pumps, height of the pipe from the tanks
IX, IY, IZ = (69.0, 71.4), 17.3, 1.3              # intake pumps, height of their deck
rc, rp = .16, .11                                 # radius of the pipes for clear and pure water

CONC = material('Concrete', '6b747d', .1, .8)
SLAB = material('Slab', '30363d', .15, .85)
GRAVEL = material('Gravel', '292e34', .1, .95)
ZINC = material('Galvanised steel', '87919b', .65, .5)
VALVE = material('Valve paint', '4f6f8c', .4, .45)
PLASTIC = material('Plastic', 'c3cbd2', .05, .5)
MEMB = material('Membrane tubes', 'e6ebef', .1, .4)
WATER = material('Water', '2f8fd6', 0, .3)        # the page makes it see-through
SAND, STONE, COAL = material('Filter sand', 'b89f72', 0, .9), material('Filter gravel', '7f858b', 0, .9), material('Filter coal', '2c2e33', 0, .8)
RES1, RES2 = material('Resin light', 'c09a63', 0, .7), material('Resin dark', '6a4a35', 0, .7)
TANK = material('Tank paint', 'a9b4be', .35, .5)
MUD = material('Mud', '5a4a3b', 0, .95)
LIT = material('Lit window', 'ffce85', 0, .6)
n_ = LIT.node_tree.nodes['Principled BSDF']; n_.inputs['Emission Color'].default_value = (1, .62, .24, 1); n_.inputs['Emission Strength'].default_value = .9

FEET = [] # every foundation becomes part of the ground
def footing(x, y, w=.5, d=.5, h=.2): FEET.append((x, y, w, d, h))
v = Part('Water valves', outline=False, small=6); vd = Part('Water valve fittings', outline=False, small=9); s = Part('Water pipe supports', outline=False, small=4)
joint, ends, wheel, valve, _, _, tee, saddle, gauge, sender = pipework(v, vd, s, FEET, LO, rc, VALVE, .75)
def collar(x, y, z, d, q): joint(v, stand_on((x, y, z), d), q * 1.8, q * .96, 6, .042, STEEL)
def post(x, y, z0, z1, w=.1): s.box((x, y, (z0 + z1) / 2), (w, w, z1 - z0), FRAME, .008); s.box((x, y, z0 + .015), (w * 2.4, w * 2.4, .03), FRAME, 0)
def clamp_(x, y, z, q, along): s.turn([(-.05, q * .98), (-.05, q + .025), (.05, q + .025), (.05, q * .98)], FRAME, 0, TAU, 14, M=stand_on((x, y, z), along))

# ---------- pumps ----------
def pump(p, d, x, y, z, k=1, side=1, mat=VALVE):
    """pump with motor. x, y = middle of the pump wheel, z = height of the shaft, side = direction of the motor, k = size"""
    A = Matrix.Translation((x, y, z)) @ Matrix.Rotation(0 if side > 0 else pi, 4, 'Z') @ Matrix.Scale(k, 4)
    p.box((.72, 0, -.45), (2.3, .74, .12), DARK, .02, A); footing(x + side * .72 * k, y, 2.5 * k, .95 * k, z - .5 * k)
    p.solid(soft([(-.2, .02), (-.2, .22), (-.13, .34), (.09, .34), (.16, .22), (.62, .13), (.62, .02)], .02), mat, 20, A) # casing and bearing
    p.box((0, 0, -.32), (.3, .5, .24), mat, .02, A); p.box((.5, 0, -.28), (.1, .3, .26), mat, .01, A)
    p.solid([(-.52, .17), (-.18, .17)], mat, 18, A); joint(p, A @ Matrix.Translation((-.53, 0, 0)), .3, .16, 6, .042, STEEL) # water in
    p.solid([(0, .15), (.5, .14)], mat, 18, A @ UP(0, 0)); joint(p, A @ UP(0, 0, .54), .28, .13, 6, .042, STEEL) # water out
    p.solid([(.6, .05), (.98, .05)], BRIGHT, 10, A); p.turn([(.66, .14), (.66, .16), (.9, .16), (.9, .14)], FUEL, 0, TAU, 18, M=A) # guard over the coupling
    p.solid(soft([(.96, .02), (.96, .29), (1.02, .31), (1.62, .31), (1.68, .28), (1.8, .28), (1.8, .02)], .015), GEN, 20, A) # motor
    for i in range(18):
        a = i / 18 * TAU
        if abs(a - 3 * pi / 2) > .5: d.box((1.32, 0, .325), (.56, .02, .05), GEN, 0, A @ Matrix.Rotation(a - pi / 2, 4, 'X'))
    p.box((1.3, 0, -.32), (.5, .5, .2), GEN, .01, A); p.box((1.3, -.3 * side, .2), (.3, .16, .22), DARK, .015, A)

# ---------- clarifiers: mud sinks to the floor, clear water flows over the edge ----------
cw = Part('Clarifier walls'); cf = Part('Clarifier fittings', outline=False); cd = Part('Clarifier details', outline=False, small=7); cm = Part('Clarifier mud', outline=False, inside=True)
spinners = []
for n, cx in enumerate(CLX):
    U = UP(cx, CLY); O = Matrix.Translation((cx, CLY, 0))
    cw.turn(soft([(.02, CR - .25), (.02, CR), (CH, CR), (CH, CR - .25)], .025), CONC, 0, TAU, 72, M=U)
    cf.turn([(.02, CR), (.02, CR + .2), (.22, CR + .2), (.22, CR)], CONC, 0, TAU, 64, M=U)
    cf.turn([(1.55, WR), (1.55, CR - .25), (1.62, CR - .25), (1.62, WR + .06), (WL - .04, WR + .06), (WL - .04, WR)], STEEL, 0, TAU, 72, M=U) # channel for the clear water
    for i in range(96): cd.box((WR + .03, 0, WL + .01), (.02, .13, .11), BRIGHT, 0, O @ Matrix.Rotation(i / 96 * TAU, 4, 'Z')) # toothed edge
    cf.solid([(.1, .36), (2.42, .36)], CONC, 28, U); cf.turn([(1.1, .98), (1.1, 1.04), (2.22, 1.04), (2.22, .98)], STEEL, 0, TAU, 48, M=U) # the raw water rises inside this ring
    for i in range(3): cf.box((.68, 0, 2.12), (.7, .07, .1), STEEL, 0, O @ Matrix.Rotation(i / 3 * TAU + .3, 4, 'Z'))
    cm.solid([(.05, .02), (.05, CR - .27), (.4, CR - .27), (.24, .9), (.22, .02)], CONC, 56, U); cm.turn([(.23, .38), (.41, CR - .3), (.62, CR - .3), (.56, 2.4), (.62, 1.0), (.66, .38)], MUD, 0, TAU, 56, M=U)
    # box where the clear water leaves
    cf.box((cx, CLY + CR + .34, 1.66), (.86, .72, 1.12), CONC, .025); cd.box((cx, CLY + CR + .34, 2.23), (.7, .56, .03), GRATE, 0); cf.box((cx, CLY + CR + .34, .62), (.5, .4, .84), CONC, 0)
    # platform with a ladder, outside the reach of the bridge
    P = O @ Matrix.Rotation(-1.02, 4, 'Z'); at = lambda x, y, z: tuple(P @ Vector((x, y, z)))
    cd.box((CR + .54, 0, 1.33), (1.0, 1.5, .06), GRATE, .005, P)
    for y in (-.7, .7): cd.box((CR + .95, y, .72), (.08, .08, 1.2), FRAME, 0, P); cd.box((CR + .52, y, 1.24), (.98, .07, .12), FRAME, 0, P)
    rail(cd, [at(CR + .28, -.72, 1.36), at(CR + 1.0, -.72, 1.36), at(CR + 1.0, .22, 1.36)], .95)
    for y in (.28, .7): cd.rod(at(CR + 1.12, y, .1), at(CR + 1.12, y, 2.3), .022, FUEL, 6)
    for i in range(5): cd.rod(at(CR + 1.12, .28, .32 + i * .25), at(CR + 1.12, .7, .32 + i * .25), .015, FRAME, 5)
    # bridge, turns around the middle and carries the scrapers. Its wheels run on the wall
    b = Part('Clarifier %d bridge' % (n + 1), outline=False); br = Part('Clarifier %d bridge railing' % (n + 1), outline=False, small=5); k = Part('Clarifier %d scraper' % (n + 1), outline=False, inside=True); q = lambda x, y, z: (cx + x, CLY + y, z)
    b.box(q(1.85, 0, 2.68), (4.6, .86, .05), FRAME, .005)
    for y in (-.44, .44): b.box(q(1.85, y, 2.56), (4.6, .07, .26), FRAME, .008)
    for i in range(6): b.box(q(-.3 + i * .86, 0, 2.53), (.07, .82, .12), FRAME, 0)
    b.solid([(2.4, .3), (2.44, .5), (2.54, .5), (2.56, .4), (2.66, .4)], GEN, 28, U); b.solid(soft([(2.7, .02), (2.7, .22), (3.3, .22), (3.34, .1), (3.34, .02)], .02), GEN, 20, U)
    br.box(q(.55, .24, 3.1), (.4, .26, .7), DARK, .02); b.box(q(3.55, .2, 2.88), (.42, .34, .32), GEN, .03); b.rod(q(3.55, .2, 2.88), q(3.55, -.24, 2.88), .13, GEN, 18, c=.02)
    for y in (-.34, .34): br.rod(q(3.81, y, 2.355), q(3.94, y, 2.355), .15, CABLE, 20, c=.02); b.box(q(3.98, y, 2.44), (.06, .2, .3), FRAME, 0)
    for y in (-.42, .42): rail(br, [q(-.4, y, 2.7), q(4.08, y, 2.7)])
    for i in range(18): br.box(q(-.3 + i * .25, 0, 2.715), (.03, .8, .02), FRAME, 0)
    br.box(q(2.24, -.3, WL + .02), (2.2, .03, .2), STEEL, 0); [br.rod(q(x, -.3, WL + .1), q(x, -.3, 2.5), .025, STEEL, 6) for x in (1.4, 3.1)] # takes the foam off the surface
    for e in (-1, 1):
        for x in (1.3, 2.3, 3.3): k.rod(q(e * x, 0, 2.45 if e > 0 else 1.1), q(e * x, 0, .72), .035, STEEL, 6)
        k.box(q(e * 2.0, 0, .92), (3.2, .07, .07), STEEL, 0); k.rod(q(e * .4, 0, 1.9), q(e * 3.4, 0, .95), .025, STEEL, 6)
        for i in range(5): k.box((e * (.95 + i * .6), 0, .72), (.66, .03, .24), STEEL, 0, O @ Matrix.Translation((0, 0, 0)) @ Matrix.Translation((e * (.95 + i * .6), 0, .72)) @ Matrix.Rotation(.7, 4, 'Z') @ Matrix.Translation((-e * (.95 + i * .6), 0, -.72)))
    spinners += [b, br, k]
    # raw water comes from the pipe in front and goes under the floor to the middle
    valve((cx, (RY + CLY - CR) / 2 - .12, RZ), Y_, RR * .9); tee((cx, RY, RZ), X_, RR, .42) if cx != CLX[0] else None; footing(cx, CLY - CR - .45, .9, .8, .12); collar(cx, CLY - CR - .45, .25, Z_, RR)
# mud pit between the clarifiers
cf.box((57, -8.2, .45), (1.7, 1.5, .9), CONC, .03); cd.box((57, -8.2, .92), (1.2, 1.0, .04), GRATE, 0); cd.pipe([(56.5, -8.6, .9), (56.5, -8.6, 1.25), (56.5, -9.4, 1.25), (56.5, -9.4, .1)], .06, STEEL, .12, 8)
cd.rod((57.4, -8.0, .92), (57.4, -8.0, 1.5), .13, GEN, 16, c=.02); cd.rod((57.4, -8.0, 1.5), (57.4, -8.0, 1.56), .15, DARK, 16)

# ---------- raw water line, mixer, chemicals ----------
for y in (12.0, 8.6, 5.2, 1.8, -1.6, -8.6): saddle(RX, y, RR, RZ, Y_)
for x in (72.8, 69.4, 66.2, 59.6, 54.4): saddle(x, RY, RR, RZ, X_)
for y in (-2.4, -4.9): collar(RX, y, RZ, Y_, RR)
v.rod((RX, -2.45, RZ), (RX, -4.85, RZ), RR + .05, PLASTIC, 22); [disc(v, stand_on((RX, y, RZ), Y_), RR + .06, .02, STEEL, 22) for y in (-3.05, -3.65, -4.25)] # mixer
m = Vector((RX, -7.0, RZ)); joint(v, stand_on(m + Y_ * .3, Y_), .38, .19, 10, .042, STEEL); joint(v, stand_on(m - Y_ * .3, Y_), .38, .19, 10, .042, STEEL); v.rod(m - Y_ * .28, m + Y_ * .28, .27, GEN, 22); v.box(m + Z_ * .46, (.24, .3, .26), GEN, .02); vd.box(m + Z_ * .48 - Y_ * .16, (.18, .02, .12), SIGN, 0) # flow meter
c = Part('Chemical tanks', outline=False); ch = Part('Chemical fittings', outline=False, small=6); CX0, CX1, CY0, CY1 = 68.7, 73.3, -7.2, -2.6
for x, y, w, l in (((CX0 + CX1) / 2, CY0, CX1 - CX0, .14), ((CX0 + CX1) / 2, CY1, CX1 - CX0, .14), (CX0, (CY0 + CY1) / 2, .14, CY1 - CY0 + .14), (CX1, (CY0 + CY1) / 2, .14, CY1 - CY0 + .14)): c.box((x, y, .3), (w, l, .6), CONC, .02)
for i, x in enumerate((69.7, 71.0, 72.3)):
    c.solid([(.1, .02), (.1, .54), (.16, .56), (1.95, .56), (2.1, .48), (2.22, .2), (2.3, .2), (2.3, .02)], PLASTIC, 28, UP(x, -3.7)); c.turn([(.2, .55), (.2, .575), (.62, .575), (.62, .55)], VALVE, 0, TAU, 28, M=UP(x, -3.7))
    for z in (.95, 1.6): c.turn([(z - .025, .55), (z - .025, .58), (z + .025, .58), (z + .025, .55)], PLASTIC, 0, TAU, 28, M=UP(x, -3.7))
    ch.box((x, -4.28, 1.3), (.42, .02, .3), SIGN, 0); ch.box((x, -4.295, 1.3), (.34, .012, .06), DARK, 0); ch.pipe([(x, -4.2, .3), (x, -5.6, .3), (x, -5.6, .72)], .025, STEEL, .06, 6)
    ch.rod((x - .12, -5.7, .82), (x + .2, -5.7, .82), .1, GEN, 14, c=.015); ch.rod((x + .05, -5.7, .7), (x + .05, -5.7, .98), .07, (VALVE, DARK, STEEL)[i], 12) # dosing pump
    ch.pipe([(x + .05, -5.7, .98), (x + .05, -5.7, 1.35 - i * .1), (74.1, -5.7, 1.35 - i * .1), (74.1, -5.3 + i * .16, 1.35 - i * .1), (RX, -5.3 + i * .16, 1.35 - i * .1), (RX, -5.3 + i * .16, .88)], .02, PLASTIC, .08, 6)
ch.box((71.0, -5.75, .66), (3.4, .5, .05), FRAME, .008); [ch.box((x, -5.75, .35), (.06, .44, .6), FRAME, 0) for x in (69.4, 71.0, 72.6)]
ch.box((71.0, -5.45, 1.3), (3.4, .04, .9), DARK, .01); [ch.box((x, -5.45, .85), (.05, .05, 1.7), FRAME, 0) for x in (69.35, 72.65)]

# ---------- clear water: basin, pumps, pipes to the towers and to the filters ----------
bs = Part('Clear water basin', outline=False, small=4); bd = Part('Clear water basin railing', outline=False, small=5); pm = Part('Water pumps', outline=False, small=6); pd = Part('Water pump fittings', outline=False, small=8)
mx, my, W = (BX0 + BX1) / 2, (BY0 + BY1) / 2, .16
for x, y, w, l in ((mx, BY0, BX1 - BX0 + W, W), (mx, BY1, BX1 - BX0 + W, W), (BX0, my, W, BY1 - BY0), (BX1, my, W, BY1 - BY0)): bs.box((x, y, .62), (w, l, 1.24), CONC, .025)
bs.box((mx, my, .1), (BX1 - BX0, BY1 - BY0, .1), CONC, 0); bs.box((mx, BY1 - .6, 1.26), (BX1 - BX0 + .1, 1.0, .05), GRATE, .005)
for i in range(11): bd.box((BX0 + .1 + i * .26, BY1 - .6, 1.295), (.03, .96, .02), FRAME, 0)
rail(bd, [(BX0, BY1 - 1.1, 1.26), (BX0, BY0, 1.26), (BX1, BY0, 1.26), (BX1, BY1 - 1.1, 1.26), (BX0, BY1 - 1.1, 1.26)], .95)
bs.box((mx + .7, BY1 - .5, 1.46), (.34, .34, .36), GEN, .02); bs.rod((mx + .7, BY1 - .5, 1.6), (mx + .7, BY1 - .5, 1.74), .1, SIGN, 14, c=.02) # level sensor
CZ = -(CLY + CR + .34) # the pipe from the clarifiers comes in here
collar(49.0, BY0 - .16, RZ, Y_, rc); tee((CLX[0], .9, RZ), X_, rc, .3); [saddle(x, .9, rc, RZ, X_) for x in (54.2, 57.0, 59.8)]
for y in PYS: pump(pm, pd, PX, y, .72); collar(BX1 + .16, y, .72, X_, rc); valve((PX, y, 1.74), Z_, rc * .8, None); pd.box((PX, y - .3, 1.74), (.2, .26, .2), GEN, .02); gauge(pd, (PX - .32, y, .86), .2)
for y in PYS[:2]: tee((PX, y, HI), Y_, rc, .26)
valve((49.7, 5.6, HI), X_, rc); [post(x, 5.6, .1, HI - rc) for x in (48.6, 51.0)]; [clamp_(x, 5.6, HI, rc, X_) for x in (48.6, 51.0)]; footing(47.5, 5.6, .8, .7, .14); footing(48.6, 5.6); footing(51.0, 5.6); collar(47.5, 5.6, .32, Z_, rc)
for x in (53.6, 57.05, 59.15, 61.25): post(x, HY, .1, HI - rc); footing(x, HY); clamp_(x, HY, HI, rc, X_); clamp_(x, HY, LO, rc, X_) if x > 55 else None
e = Part('Water switch cabinets', outline=False, small=4); ed = Part('Water switch cabinet doors', outline=False, small=8); cabinet(e, ed, 54.35, 4.9, .15, 1.0, .5, 1.7, 2); footing(54.35, 4.9, 1.2, .7, .16)

# ---------- sand filters ----------
fs = Part('Sand filter shells'); fm = Part('Sand filter layers', outline=False, inside=True); f = Part('Sand filter fittings', outline=False, small=4)
for x in FX:
    U = UP(x, FY, 1.75); G = UP(x, FY); fs.solid([(a, b) for a, b in dished(2.5, FR, .28, 4)], VALVE, 32, U); footing(x, FY, 1.75, 1.75, .16)
    for a in (45, 135, 225, 315): t = math.radians(a); f.box((FR - .06, 0, .56), (.1, .16, .9), FRAME, .006, Matrix.Translation((x, FY, 0)) @ Matrix.Rotation(t, 4, 'Z')); f.box((FR - .06, 0, .18), (.24, .28, .03), FRAME, 0, Matrix.Translation((x, FY, 0)) @ Matrix.Rotation(t, 4, 'Z'))
    for z in (.82, 2.68): f.turn([(z - .02, FR - .01), (z - .02, FR + .012), (z + .02, FR + .012), (z + .02, FR - .01)], STEEL, 0, TAU, 36, M=G)
    for z in (HI, LO): # valves in the pipes to and from the filter
        valve((x, 2.33, z), Y_, rc * .88); f.rod((x, 2.7, z), (x, FY - FR + .06, z), rc + .015, VALVE, 18); tee((x, HY, z), X_, rc, .28) if x != FX[-1] or z == LO else None
    f.rod((x, FY, 2.98), (x, FY, 3.12), .09, STEEL, 14); f.pipe([(x, FY, 3.1), (x, FY, 3.26), (x + .3, FY + .9, 3.26), (x + .3, FY + .9, .3)], .035, STEEL, .12, 8)
    M = stand_on((x + (FR - .02) * cos(-.75), FY + (FR - .02) * sin(-.75), 1.5), (cos(-.75), sin(-.75), 0)); f.solid([(0, .2), (.1, .2), (.1, .26), (.16, .26), (.18, .2), (.18, .02)], VALVE, 20, M) # hand hole
    gauge(f, (x - .3, FY - .78, 2.5), .14); f.rod((x - .3, FY - .6, 2.5), (x - .3, FY - .79, 2.5), .016, BRIGHT, 6)
    for z0, z1, mat in ((.86, 1.1, STONE), (1.1, 1.62, SAND), (1.62, 1.98, COAL), (1.98, 2.6, WATER)): fm.solid([(z0, .02), (z0, FR - .05), (z1, FR - .05), (z1, .02)], mat, 30, G)
    fm.rod((x, FY - .6, LO), (x, FY + .6, LO), .05, STEEL, 8)

# ---------- hall: reverse osmosis and ion exchange ----------
hs = Part('Water hall shell', sharp=25); h = Part('Water hall frame', outline=False, small=5); hd = Part('Water hall details', outline=False, small=5)
hx, hw, ZF, ZB = (HX0 + HX1) / 2, HX1 - HX0, 4.55, 4.15 # eaves in front and at the back
hs.box((hx, HY1, .12 + ZB / 2), (hw, .1, ZB), GEN, .01); [hs.plate([(HY0 + .1, .12), (HY1, .12), (HY1, ZB), (HY0 + .1, ZF)], .1, GEN, Matrix(((0, 0, 1, x), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))) for x in (HX0 - .05, HX1 - .05)]
roof = lambda y: lerp(ZF, ZB, (y - HY0) / (HY1 - HY0)) + .1
lo = lambda x0, x1, dz0, dz1: [[(x0, y, roof(y) + dz) for y, dz in ((HY0 - .25, dz0), (HY1 + .3, dz0), (HY1 + .3, dz1), (HY0 - .25, dz1))], [(x1, y, roof(y) + dz) for y, dz in ((HY0 - .25, dz0), (HY1 + .3, dz0), (HY1 + .3, dz1), (HY0 - .25, dz1))]]
hs.loft(lo(HX0 - .3, HX1 + .3, 0, .1), DARK)
for i in range(19): x = lerp(HX0 - .2, HX1 + .2, i / 18); hs.loft(lo(x - .025, x + .025, .1, .16), DARK)
for i in range(16): x = lerp(HX0 + .2, HX1 - .2, i / 15); hs.box((x, HY1 - .07, ZB / 2), (.05, .04, ZB - .2), GEN, 0)
for s_, x in ((-1, HX0 - .05), (1, HX1 + .05)):
    for i in range(9): y = lerp(HY0 + .4, HY1 - .3, i / 8); hs.box((x + s_ * .02, y, ZB / 2 + .05), (.04, .05, ZB - .1), GEN, 0)
for x in (HX0 + .12, 66.2, 69.7, HX1 - .12):
    for y in (HY0 + .1, HY1 - .2): hbeam(h, (x, y, .1), (x, y, roof(y) - .1), .18); h.box((x, y, .14), (.34, .34, .05), DARK, 0)
    h.box((x, (HY0 + HY1) / 2, 0), (.1, HY1 - HY0 - .2, .2), FRAME, 0, Matrix(((1, 0, 0, 0), (0, 1, 0, 0), (0, (ZB - ZF) / (HY1 - HY0), 1, roof((HY0 + HY1) / 2) - .12 - (ZB - ZF) / (HY1 - HY0) * (HY0 + HY1) / 2), (0, 0, 0, 1))))
h.box((hx, HY0 + .1, ZF - .1), (hw, .14, .26), FRAME, .01); sign(hd, 'Water purification', 67.95, HY0 - .02, ZF - .46, 3.2, .44, .3)
for x in (64.4, 68.0, 71.5): h.box((x, 9.6, roof(9.6) - .2), (2.0, .16, .08), LIT, 0)
o_ = Part('Reverse osmosis tubes', outline=False, small=5); of = Part('Reverse osmosis racks', outline=False, small=4)
ROWS, COLS = (.78, 1.13, 1.48, 1.83, 2.18, 2.53), (QY - .36, QY, QY + .36)
for n, (x0, x1) in enumerate(RACKS):
    for y in (QY - .56, QY + .56):
        for x in (x0 + .3, x1 - .3): of.box((x, y, 1.42), (.08, .08, 2.6), FRAME, 0)
    for z in (.56, *[r_ + .175 for r_ in ROWS]):
        for x in (x0 + .3, x1 - .3): of.box((x, QY, z), (.06, 1.12, .05), FRAME, 0)
    for z in (.2, 2.72): of.box(((x0 + x1) / 2, QY - .56, z), (x1 - x0 - .6, .08, .08), FRAME, 0); of.box(((x0 + x1) / 2, QY + .56, z), (x1 - x0 - .6, .08, .08), FRAME, 0)
    xi, xo = (x1, x0) if n == 0 else (x0, x1); k = 1 if n == 0 else -1 # salt water comes in between the racks, pure water leaves at the outer ends
    for z in ROWS:
        for y in COLS:
            o_.solid([(x0, .02), (x0, .1), (x0 + .03, .125), (x0 + .12, .125), (x0 + .121, .105), (x1 - .121, .105), (x1 - .12, .125), (x1 - .03, .125), (x1, .1), (x1, .02)], MEMB, 9, Matrix.Translation((0, y, z)))
        for x, q in ((xi + k * .1, .035), (xo - k * .1, .028)): of.rod((x, COLS[0], z), (x, COLS[2], z), q, BRIGHT, 8); [of.rod((x, y, z), (x - k * .12 if x == xi + k * .1 else x + k * .12, y, z), q, BRIGHT, 6) for y in COLS]
        of.rod((xi + k * .1, QY, z), (69.7, QY, z), .04, BRIGHT, 8); of.rod((xo - k * .1, QY, z), (66.2 if n == 0 else 73.1, QY, z), .035, BRIGHT, 8)
    of.box(((x0 + x1) / 2, QY - .64, 2.86), (.0 + 1.0, .04, .22), DARK, 0); label(of, 'Rack %d' % (n + 1), .16, FRONT((x0 + x1) / 2, QY - .665, 2.855))
for x in (66.9, 68.3): # upright pumps push the water through the membranes
    U = UP(x, HY0 + .6); footing(x, HY0 + .6, .55, .5, .14); h.solid(soft([(.14, .02), (.14, .2), (.2, .2), (.24, .17), (.52, .17), (.56, .13), (1.0, .13), (1.04, .17), (1.1, .17), (1.12, .15), (1.5, .15), (1.53, .1), (1.53, .02)], .01), STEEL, 20, U); h.turn([(1.12, .14), (1.12, .165), (1.46, .165), (1.46, .14)], GEN, 0, TAU, 20, M=U)
    [collar(x + k * .3, HY0 + .6, .35, X_, rc * .85) for k in (-1, 1)]
ms = Part('Ion exchanger shells', small=5); mr = Part('Ion exchanger layers', outline=False, inside=True); md = Part('Ion exchanger fittings', outline=False, small=5)
for x in MX:
    ms.solid(dished(2.2, .5, .2, 4), GEN, 22, UP(x, QY, 1.7)); G = UP(x, QY)
    for a in (45, 135, 225, 315): t = math.radians(a); md.rod((x + .42 * cos(t), QY + .42 * sin(t), .1), (x + .42 * cos(t), QY + .42 * sin(t), 1.0), .04, FRAME, 6)
    for z in (.85, 2.55): md.turn([(z - .02, .495), (z - .02, .515), (z + .02, .515), (z + .02, .495)], STEEL, 0, TAU, 28, M=G)
    collar(x, QY, 2.86, Z_, rp); collar(x, QY, .5, Z_, rp); md.box((x, QY - .5, 1.75), (.34, .03, .2), SIGN, 0); md.rod((x - .22, QY - .47, 1.2), (x - .22, QY - .47, 1.5), .04, BRIGHT, 10)
    for z0, z1, mat in ((.9, 1.5, RES2), (1.5, 2.05, RES1), (2.05, 2.45, WATER)): mr.solid([(z0, .02), (z0, .46), (z1, .46), (z1, .02)], mat, 26, G)
cabinet(h, hd, 65.0, HY1 - .5, .12, 2.2, .55, 1.9, 3, FRAME); cabinet(h, hd, 68.0, HY1 - .5, .12, 1.6, .55, 1.9, 2, FRAME)
h.solid([(.12, .02), (.12, .7), (1.7, .7), (1.85, .5), (1.9, .1)], PLASTIC, 28, UP(71.9, 11.5)) # tank for washing the membranes
for x in (66.2, 73.1): post(x, QY + .22, .1, 3.0, .07)

# ---------- pure water tanks ----------
ts = Part('Pure water tank shells'); tw = Part('Pure water level', outline=False, inside=True); t = Part('Pure water tank fittings', outline=False, small=5); td = Part('Pure water tank railing', outline=False, small=4)
for n, x in enumerate(TX):
    U = UP(x, TY); O = Matrix.Translation((x, TY, 0)); ts.solid([(.2, .02), (.2, TR), (TH, TR), (TH + .02, TR + .05), (TH + .08, TR + .05), (TH + .09, TR - .02), (TH + .5, .05)], TANK, 60, U)
    tw.solid([(.24, .02), (.24, TR - .06), (5.5, TR - .06), (5.5, .02)], WATER, 48, U); footing(x, TY, .1, .1, .1); t.turn([(.0, TR - .4), (.0, TR + .22), (.2, TR + .22), (.2, TR - .4)], CONC, 0, TAU, 56, M=U)
    for z in (1.7, 3.2, 4.7): t.turn([(z - .015, TR - .005), (z - .015, TR + .014), (z + .015, TR + .014), (z + .015, TR - .005)], STEEL, 0, TAU, 60, M=U)
    for i in range(18): t.box((TR + .06, 0, .24), (.12, .1, .08), STEEL, 0, O @ Matrix.Rotation((i + .5) / 18 * TAU, 4, 'Z'))
    collar(x, TY, TH + .62, Z_, rp); t.rod((x, TY, TH + .4), (x, TY, TH + .6), rp + .02, STEEL, 14); t.rod((x - .8, TY + .8, TH + .2), (x - .8, TY + .8, TH + .72), .12, STEEL, 14); t.solid([(TH + .72, .24), (TH + .78, .24), (TH + .9, .04)], GEN, 16, UP(x - .8, TY + .8)) # inlet, vent
    ring_ = [(x + 2.3 * cos(i / 40 * TAU), TY + 2.3 * sin(i / 40 * TAU), TH + .1) for i in range(40)]
    for z in (.5, 1.0): td.pipe([(a, b, c_ + z) for a, b, c_ in ring_], .024, FUEL if z == 1 else FRAME, 0, 5, True)
    for a, b, c_ in ring_[::3]: td.rod((a, b, c_), (a, b, c_ + 1.0), .022, FRAME, 5)
    t.rod((x, TY - TR + .05, QZ), (x, TY - TR - .1, QZ), rp + .03, STEEL, 16); collar(x, TY - TR - .15, QZ, Y_, rp) # outlet
    a = -.85; M = stand_on((x + (TR - .03) * cos(a), TY + (TR - .03) * sin(a), .95), (cos(a), sin(a), 0)); t.solid([(0, .3), (.14, .3), (.14, .38), (.2, .38), (.22, .3), (.22, .02)], CLAD, 24, M)
    t.box((x, TY - TR - .07, 5.2), (1.9, .05, .42), DARK, .01); label(t, 'Pure water %d' % (n + 1), .27, FRONT(x, TY - TR - .1, 5.19)); [t.box((x + k * .8, TY - TR + .06, 5.2), (.06, .24, .06), FRAME, 0) for k in (-1, 1)]
    a = -2.2; gx, gy = x + (TR + .1) * cos(a), TY + (TR + .1) * sin(a); t.rod((gx, gy, .6), (gx, gy, 5.9), .035, BRIGHT, 8); t.rod((gx, gy, .6), (gx, gy, 5.5), .045, WATER, 8); [t.rod((gx, gy, z), (x + TR * cos(a), TY + TR * sin(a), z), .03, STEEL, 6) for z in (.65, 3.2, 5.8)] # level glass
t.box(((TX[0] + TX[1]) / 2, TY, TH + .1), (1.3, .8, .05), GRATE, 0); [t.box(((TX[0] + TX[1]) / 2, TY + y, TH + .04), (1.5, .06, .14), FRAME, 0) for y in (-.38, .38)]
# stairs around the second tank
A0, A1, N = -2.6, -.12, 30; way = lambda q, r_, dz=0: Vector((TX[1] + r_ * cos(lerp(A0, A1, q)), TY + r_ * sin(lerp(A0, A1, q)), .1 + (TH - .02) * q + dz)); RI, RO = TR + .1, TR + .92
st = Part('Pure water tank stairs', outline=False, small=3)
for i in range(N): q = (i + .5) / N; st.box((0, 0, 0), (RO - RI, .28, .035), GRATE, 0, Matrix.Translation(way(q, (RI + RO) / 2)) @ Matrix.Rotation(lerp(A0, A1, q), 4, 'Z'))
for r_ in (RI, RO): st.loft([[way(q / 24, r_ + o, z) for o, z in ((-.02, -.16), (.02, -.16), (.02, .08), (-.02, .08))] for q in range(25)], FRAME)
for z in (.52, 1.02): td.pipe([way(q / 24, RO, z) for q in range(25)], .024, FUEL if z > 1 else FRAME, 0, 5)
for i in range(11): td.rod(way(i / 10, RO), way(i / 10, RO, 1.02), .022, FRAME, 5)
for q in (.2, .42, .64, .86): w = way(q, TR - .02, -.5); st.rod(w, way(q, RO, -.14), .035, FRAME, 6); st.rod(way(q, TR - .02, -.12), way(q, RO, -.12), .03, FRAME, 6)
footing(TX[1] + 2.9 * cos(A0), TY + 2.9 * sin(A0) - .1, 1.1, 1.0, .12)

# ---------- pure water: pipe over the tanks, pumps to the boiler ----------
RISE, BACK = 62.0, 9.9
clamp_(RISE, BACK, 2.0, rp, Z_); clamp_(RISE, BACK, 3.6, rp, Z_); [s.box((HX0 - .3, BACK, z), (.5, .05, .05), FRAME, 0) for z in (2.0, 3.6)]; post(RISE + .2, BACK, .1, 6.95, .09); footing(RISE + .1, BACK, .6, .5); tee((TX[1], TY, 7.1), X_, rp, .24)
for x in (54.0, 56.7): post(x, TY, TH + .3 if x < 55.3 else TH + .3, 7.0, .06)
for x in (54.9, 60.4): saddle(x, 6.1, rp, QZ, X_)
tee((TX[0], 6.1, QZ), X_, rp, .24); [collar(49.45, y, QZ, X_, rp) for y in QYS]; saddle(49.6, 9.0, rp, QZ, Y_)
for y in QYS: pump(pm, pd, QX, y, QZ, .8, -1, STEEL); valve((QX, y, 1.36), Z_, rp * .9, None); pd.box((QX, y - .24, 1.36), (.16, .2, .16), GEN, .02)
tee((QX, 9.0, 1.8), Y_, rp, .24); footing(46.95, 9.0, .7, .7, .14)

# ---------- intake: screens and two pumps on a deck over the water ----------
i_ = Part('Intake deck', outline=False, small=3); ip = Part('Intake pumps', outline=False, small=5); il = Part('Intake details', outline=False, small=4); X0, X1, Y0, Y1 = 67.6, 73.2, 14.9, 19.6; mx = (X0 + X1) / 2
i_.box((mx, (Y0 + Y1) / 2, IZ - .12), (X1 - X0, Y1 - Y0, .24), CONC, .03)
for x in (X0 + .3, mx, X1 - .3):
    for y in (Y0 + .4, Y1 - .3): i_.box((x, y, .5), (.36, .36, 1.6), CONC, .02)
for x in IX:
    U = UP(x, IY); ip.solid([(-.1, .24), (IZ - .2, .24)], VALVE, 20, U); ip.solid(soft([(IZ, .02), (IZ, .46), (IZ + .06, .46), (IZ + .08, .3), (IZ + .76, .3), (IZ + .8, .4), (IZ + .86, .4), (IZ + .86, .02)], .015), VALVE, 28, U)
    for k in range(4): a = (k + .5) * pi / 2; ip.box((.26, 0, IZ + 1.05), (.07, .12, .4), VALVE, 0, Matrix.Translation((x, IY, 0)) @ Matrix.Rotation(a, 4, 'Z'))
    ip.rod((x, IY, IZ + .86), (x, IY, IZ + 1.26), .05, BRIGHT, 10); ip.solid(soft([(IZ + 1.24, .02), (IZ + 1.24, .4), (IZ + 1.3, .4), (IZ + 1.32, .33), (IZ + 2.1, .33), (IZ + 2.12, .37), (IZ + 2.26, .37), (IZ + 2.34, .26), (IZ + 2.34, .02)], .015), GEN, 28, U)
    for k in range(20): il.box((.35, 0, IZ + 1.7), (.05, .025, .7), GEN, 0, Matrix.Translation((x, IY, 0)) @ Matrix.Rotation(k / 20 * TAU, 4, 'Z'))
    ip.box((x + .42, IY, IZ + 1.7), (.2, .32, .34), DARK, .015); z = IZ + .45; ip.rod((x, IY - .24, z), (x, IY - .5, z), RR + .03, VALVE, 20); joint(ip, stand_on((x, IY - .52, z), Y_), .36, .19, 10, .042, STEEL); valve((x, IY - .98, z), Y_, RR * .92)
    for k in range(8): a = k / 8 * TAU; ip.bolt((x + .4 * cos(a), IY + .4 * sin(a), IZ + .06), Z_, .026, .04)
tee((IX[1], 15.7, IZ + .45), X_, RR, .36); [post(x, 15.7, IZ, IZ + .24) for x in (70.2, 72.7)]; [clamp_(x, 15.7, IZ + .45, RR, X_) for x in (70.2, 72.7)]; saddle(RX, 14.2, RR, RZ, Y_)
for x in [X0 + .5 + k * .16 for k in range(30)]: il.pipe([(x, Y1 + .1, IZ), (x, Y1 + .5, -.1)], .018, STEEL, 0, 4) # screen that keeps leaves out
for x in (X0 + .3, X1 - .3): i_.box((x, Y1 + .1, IZ + .5), (.14, .14, 1.3), FRAME, 0)
i_.box((mx, Y1 + .1, IZ + 1.16), (X1 - X0 - .3, .16, .18), FRAME, .01); i_.box((mx + .8, Y1 + .1, IZ + 1.42), (.6, .4, .36), GEN, .03)
rail(il, [(X0 + .06, 15.9, IZ), (X0 + .06, Y1 - .1, IZ)]); rail(il, [(X0 + .06, Y0 + .06, IZ), (X1 - .06, Y0 + .06, IZ), (X1 - .06, Y1 - .1, IZ)])
for k in range(6): il.box((X0 - .16 - k * .27, 15.4, IZ - .06 - k * .2), (.26, .9, .04), GRATE, 0)
for y in (14.95, 15.85): il.pipe([(X0, y, IZ - .06), (X0 - 1.75, y, .1)], .05, FRAME, 0, 6); rail(il, [(X0 - .02, y, IZ), (X0 - 1.7, y, .16)])
for x in (X0 + .35, X1 - .35): i_.box((x, IY, IZ + 1.9), (.14, .14, 3.8), FRAME, .01) # crane over the pumps
i_.box((mx, IY, IZ + 3.86), (X1 - X0 - .4, .14, .24), FRAME, .01); i_.box((mx + .1, IY, IZ + 3.62), (.36, .26, .26), FUEL, .02); il.rod((mx + .1, IY, IZ + 3.5), (mx + .1, IY, IZ + 2.7), .012, BRIGHT, 5); il.box((mx + .1, IY, IZ + 2.66), (.1, .1, .14), FUEL, .01)

# ---------- reservoir bank, along the same outline as the page's water ----------
BEZ = (((48.7, 18), (47.9, 32), (58, 36), (66, 33)), ((66, 33), (74, 31), (82, 36), (83, 27)), ((83, 27), (84, 19), (76, 15), (66, 17)), ((66, 17), (59, 18), (50, 13), (48.7, 18)))
shore = [sum((Vector(p) * w for p, w in zip(c_, ((1 - u) ** 3, 3 * (1 - u) ** 2 * u, 3 * (1 - u) * u * u, u ** 3))), Vector((0, 0))) for c_ in BEZ for u in [i / 30 for i in range(30)]]
rb = Part('Reservoir bank', outline=False, sharp=20); rf = Part('Reservoir railing', outline=False, small=4); M_ = len(shore)
nrm = [Vector((-(b_ - a_).y, (b_ - a_).x)).normalized() for a_, b_ in ((shore[i - 1], shore[(i + 1) % M_]) for i in range(M_))]
off = lambda i, d_, z: (*(shore[i % M_] + nrm[i % M_] * d_), z)
rb.loft([[off(i, d_, z) for d_, z in ((-.12, -.2), (.42, .36), (.82, .36), (1.25, -.05))] for i in range(M_ + 1)], CONC, False)
for i in range(0, M_, 3): rb.loft([[off(i, d_, z) for d_, z in ((-.1, -.05), (.42, .42), (.82, .42), (1.27, .02), (1.2, -.1), (0, -.1))], [(*(Vector(off(i, d_, z)[:2]) + (shore[(i + 1) % M_] - shore[i]).normalized() * .14), z) for d_, z in ((-.1, -.05), (.42, .42), (.82, .42), (1.27, .02), (1.2, -.1), (0, -.1))]], CONC)
run = []
for i in range(M_ + 1): # railing on the bank, open at the intake
    p_ = off(i, .62, .36); gap = 66.9 < p_[0] < 74.0 and p_[1] < 20
    if not gap: run.append(p_)
    if (gap or i == M_) and len(run) > 1:
        for z in (.45, .9): rf.pipe([(a_, b_, c_ + z) for a_, b_, c_ in run], .022, FRAME, 0, 4)
        for q_ in run[::3]: rf.rod(q_, (q_[0], q_[1], q_[2] + .9), .024, FRAME, 5)
    if gap: run = []

# ---------- ground and signs ----------
g = Part('Water plant ground', outline=False)
PAVED = ((47.1, 75.7, -11.4, -9.0), (47.1, 48.0, -11.4, 1.2), (56.3, 57.7, -11.4, 1.2), (47.1, 64.6, .4, 6.4), (66.4, 75.7, -9.2, 1.2), (62.2, 75.7, 5.2, 13.6), (47.1, 50.0, 6.2, 11.8), (72.0, 75.7, -2, 13.6))
paving(g, XA, XB, YA, YB, 48, 43, PAVED, .06, GRAVEL, SLAB)
for x, y, w_, l in ((XA, (YA + YB) / 2, .2, YB - YA + .2), (XB, (YA + YB) / 2, .2, YB - YA + .2), ((XA + XB) / 2, YA, XB - XA, .2), ((XA + XB) / 2, YB, XB - XA, .2)): g.box((x, y, .07), (w_, l, .16), CONC, .02)
g.box((hx, (HY0 + HY1) / 2, .06), (hw + .4, HY1 - HY0 + .5, .12), CONC, .02)
for x, y, w_, l, h_ in FEET: g.box((x, y, h_ / 2), (w_, l, h_), CONC, .03)
k = Part('Water plant signs', outline=False, small=8)
for text, x, y, z, l in (('Raw water', 73.2, -11.5, .8, 1.5), ('Clarifiers', 57.0, -11.5, .8, 1.5), ('Chemicals', 71.0, CY0 - .1, .75, 1.5), ('Sand filters', 59.15, HY - .2, 2.75, 1.9), ('Clear water', 49.0, BY0 - .3, 2.5, 1.7), ('To the boiler', 48.0, 6.75, 1.35, 1.8)):
    sign(k, text, x, y, z, l, .36, .22)
    for e_ in (-1, 1): k.box((x + e_ * (l / 2 - .12), y + .03, z / 2), (.05, .05, z), FRAME, 0)

for o in (cw, cf, cd, cm, *spinners, v, vd, s, c, ch, bs, bd, pm, pd, e, ed, fs, fm, f, hs, h, hd, o_, of, ms, mr, md, ts, tw, t, td, st, i_, ip, il, rb, rf, g, k): o.build()

# neighbours darken each other. Shells that fade, parts inside them and the turning bridges do not
IN = re.compile('mud|scraper|layers|level'); TURN = re.compile(r'Clarifier \d'); FADE = ('Water hall shell',)
def shades(o, q):
    if o is q: return True
    if IN.search(o.name) or IN.search(q.name) or TURN.match(o.name) or TURN.match(q.name): return False
    if q.name in FADE and o.name != 'Water plant ground': return False
    return q.name.removesuffix(' bolts') != 'Water plant signs'
finish('water', .9, shades)
