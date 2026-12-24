"""Builds models/steam-turbine.glb: steam turbine, generator, condenser and the equipment on their table.

  blender -b -P blender/steam-turbine.py            writes models/steam-turbine.glb and blender/steam-turbine.blend
  blender -b -P blender/steam-turbine.py -- fast    same without the baked shading, for quick looks

X runs along the shaft, Z is up, -Y faces the default camera, the origin is on the shaft centre line.
1 unit = 1 m. Shapes are simplified, not a real product. Object names matter: see models/README.md

Steam enters the high pressure end (x 7.8), leaves it for reheat (x 9.2), comes back at x 6.7, crosses over the top
to the middle of the low pressure turbine (x -1), flows to both ends and falls into the condenser below the table.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

Z = -2.2      # top of the table
FLOOR = -5.6
C = -1        # middle of the low pressure turbine
WARM = material('Warm blades', 'c79b6c', .9, .3)

def curve(*pts): return lambda x: next((lerp(r0, r1, clamp((x - x0) / (x1 - x0), 0, 1)) for (x0, r0), (x1, r1) in zip(pts, pts[1:]) if x <= x1), pts[-1][1])
def stand_on(p, d): return Matrix.Translation(p) @ Vector((1, 0, 0)).rotation_difference(Vector(d)).to_matrix().to_4x4()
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

# ---------- generator: the same machine as in the gas turbine train, moved along the shaft ----------
Part.shift = (-4.8, 0, 0)
generator('top', False); exciter(); bearing('Bearing 1', -9.95)
Part.shift = (0, 0, 0)
STANDS = {'Bearing 2': -7.75, 'Bearing 3': -5.95, 'Bearing 4': 3.8, 'Bearing 5': 10.4}
for k, x in STANDS.items(): bearing(k, x)

# ---------- low pressure turbine ----------
# distances u are from the middle, both sides are the same
ROWS = (.5, .95, 1.42, 1.92, 2.45)
tipL = curve((.2, 1.2), (.5, 1.26), (.95, 1.4), (1.42, 1.6), (1.92, 1.88), (2.45, 2.2), (2.62, 2.28))
hubL = curve((.5, .96), (2.45, .84))
END = [(3.2, 2.72), (3.5, 2.5), (3.98, 1.5), (4.06, 1.08), (4.2, 1.0)]
both = lambda pts: [(C - u, r) for u, r in reversed(pts)] + [(C + u, r) for u, r in pts]

def low(name, a, b, up):
    root = empty(name); p = Part(name + ' shell', root); d = Part(name + ' details', root, outline=False, small=9); q = Part(name + ' vanes', root, outline=False, inside=True); s = 1 if up else -1
    ring = lambda prof, mat=GUN, seg=40, to=None: (to or p).turn(soft(prof), mat, a, b, seg, cut=BRIGHT)
    if up: # rounded hood
        ring(both(END + [(4.2, .5)]) + both([(3.15, 2.62), (3.42, 2.42), (3.88, 1.44), (3.96, 1.0), (4.1, .92), (4.1, .5)])[::-1])
        for u in (.85, 1.6, 2.4, 3.12):
            for k in (-1, 1): x = C + k * u; ring([(x - .035, 2.7), (x - .035, 2.85), (x + .035, 2.85), (x + .035, 2.7)])
        for k in (-1, 1): # ribs on the ends and along the hood
            for t in spread(9, a, b):
                n, w = Vector(out(t)), Vector((0, -sin(t), cos(t)))
                loop = lambda u, r, g: [Vector((C + k * (u + g * e), 0, 0)) + n * (r + g * f) + w * h for e, f, h in ((-.2, -.2, -.025), (-.2, -.2, .025), (1, .45, .025), (1, .45, -.025))]
                d.loft([loop(3.24, 2.68, .11), loop(3.52, 2.46, .15), loop(3.96, 1.54, .14), loop(4.05, 1.12, .09)], GUN)
        for k in (-1, 1):
            for t in (pi / 2 - .5, pi / 2 + .5): cover(d, stand_on(polar(C + k * 2.0, t, 2.7), out(t)), .4, .16, 14) # pressure relief covers
            cover(d, stand_on(polar(C + k * 1.22, pi - .62, 2.7), out(pi - .62)), .29, .12, 10, DARK, None, .026) # manholes
            t = pi - .62; e = polar(C + k * 1.22, t, 2.86); d.pipe([(e[0] - .09, e[1], e[2]), (e[0] - .09, *polar(0, t, 2.93)[1:]), (e[0] + .09, *polar(0, t, 2.93)[1:]), (e[0] + .09, e[1], e[2])], .014, BRIGHT, .03, 6)
            for y in (-1, 1): # lifting lugs
                t = pi / 2 + y * .92; M = Matrix.Translation(polar(C + k * 2.76, t, 2.7)) @ Matrix.Rotation(t - pi / 2, 4, 'X') @ Matrix.Rotation(pi / 2, 4, 'X') @ Matrix.Translation((0, 0, -.035))
                d.plate([(-.2, 0), (.2, 0), (.2, .08), (.1, .3), (-.1, .3), (-.2, .08)], .07, BOLT, M); d.turn([(-.045, .035), (-.045, .07), (.045, .07), (.045, .035)], BRIGHT, 0, TAU, 14, M=M @ Matrix.Translation((0, .19, .035)) @ Matrix.Rotation(pi / 2, 4, 'Y'))
        M = Matrix.Translation((C, 0, 0)) @ Matrix.Rotation(-pi / 2, 4, 'Y') # steam inlet on top
        p.turn(soft([(2.5, .5), (2.5, .6), (2.72, .62), (2.98, .57), (2.98, .5)], .02), GUN, 0, TAU, 32, M=M); d.turn(soft([(2.62, .56), (2.62, .8), (2.74, .8), (2.74, .56)], .012), GUN, 0, TAU, 32, M=M)
        q.turn([(1.62, .46), (1.62, .52), (2.6, .52), (2.6, .46)], HEAT, 0, TAU, 28, M=M)
    else: # straight walls down to the table, open to the condenser
        for y in (-1, 1):
            p.box((C, y * 2.77, -1.14), (7.6, .1, 2.12), GUN, .01); d.box((C, y * 2.84, -1.16), (7.6, .12, .07), GUN, .008); d.box((C, y * 2.92, -2.13), (8.0, .5, .13), FRAME, .015)
            for i in range(9): x = C - 3.6 + i * .9; d.box((x, y * 2.89, -1.09), (.06, .18, 1.94), GUN, .008)
            for i in range(18): d.bolt((C - 3.82 + i * .45, y * 3.06, -2.065), (0, 0, 1), .045, .07)
        for k in (-1, 1): # end walls with a round opening for the shaft
            arc = [(1.46 * cos(t), 1.46 * sin(t)) for t in [-pi * i / 24 for i in range(25)]]
            M = Matrix(((0, 0, k, C + k * 3.75), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
            p.plate([(2.82, 0)] + arc + [(-2.82, 0), (-2.82, -2.2), (2.82, -2.2)], .1, GUN, M)
            pr = [(3.76, 1.4), (3.76, 1.5), (3.98, 1.5), (4.06, 1.08), (4.2, 1.0), (4.2, .5), (4.1, .5), (4.1, .92), (3.96, 1.0), (3.88, 1.4)]
            ring([(C + k * u, r) for u, r in (pr if k > 0 else pr[::-1])])
            for y in (-2.45, -1.85, 1.85, 2.45): d.box((C + k * 3.92, y, -1.12), (.16, .06, 2.0), GUN, .008)
            d.box((C + k * 3.98, 0, -2.13), (.4, 5.9, .13), FRAME, .015)
        cover(d, stand_on((C - 1.35, -2.8, -.68), (0, -1, 0)), .3, .13, 10, DARK, None, .026); cover(d, stand_on((C + 1.35, -2.8, -.68), (0, -1, 0)), .3, .13, 10, DARK, None, .026)
        q.box((C, 0, -2.19), (7.4, 5.4, .06), DARK, 0) # opening to the condenser with the first cooling tubes
        for i in range(27): q.rod((C - 3.38 + i * .26, -2.7, -2.08), (C - 3.38 + i * .26, 2.7, -2.08), .05, BRASS, 8)
        for y in (-1.8, 0, 1.8): q.box((C, y, -2.1), (7.4, .05, .2), FRAME, 0)
    # split line
    for y in (-1, 1):
        pts = [(C - u, y * r) for u, r in reversed(END)] + [(C + u, y * r) for u, r in END] + [(C + 4.2, y * 1.3), (C + 3.95, y * 2.6), (C + 3.75, y * 3.02), (C - 3.75, y * 3.02), (C - 3.95, y * 2.6), (C - 4.2, y * 1.3)]
        d.plate(pts, s * .09, GUN, Matrix.Identity(4))
        for x in spread(25, C - 3.6, C + 3.6): d.bolt((x, y * 2.9, s * .09), (0, 0, s), .042, .08)
        for k in (-1, 1):
            for v, w in ((3.98, 1.72), (3.88, 2.05), (3.78, 2.4)): d.bolt((C + k * v, y * w, s * .09), (0, 0, s), .042, .08)
    for k in (-1, 1): ring([(C + k * 4.12 - .1, .345), (C + k * 4.12 - .1, .56), (C + k * 4.12 + .1, .56), (C + k * 4.12 + .1, .345)], BRIGHT, 28, d) # shaft seal
    # inner casing: guides the steam, carries the fixed vanes
    inner = lambda prof, mat=HEAT: q.turn(soft(prof, .012), mat, a, b, 32, cut=BRIGHT)
    inner([(C - .42, 1.26), (C - .42, 1.62), (C - .3, 1.72), (C + .3, 1.72), (C + .42, 1.62), (C + .42, 1.26), (C + .3, 1.26), (C + .26, 1.58), (C - .26, 1.58), (C - .3, 1.26)])
    for k in (-1, 1):
        us = (.4, .95, 1.42, 1.92, 2.45, 2.6); pr = [(C + k * u, tipL(u) + .03) for u in us] + [(C + k * 2.98, 2.5), (C + k * 3.0, 2.56), (C + k * 2.6, 2.44)] + [(C + k * u, tipL(u) + .12) for u in reversed(us[:-1])]
        inner(pr[::-1] if k > 0 else pr)
        for u in (.72, 1.68, 2.2): x, r = C + k * u, tipL(u) + .1; inner([(x - .04, r), (x - .04, r + .16), (x + .04, r + .16), (x + .04, r)])
        for y in (-1, 1): q.box((C + k * 1.2, y * 2.2, s * .1), (.34, 1.05, .18), HEAT, .015)
        for i, u in enumerate((.27, .73, 1.18, 1.66, 2.17)):
            x = C + k * u; w = .17 + i * .025; n = 22 - i * 2
            for t in spread(n, a, b): q.blade(x, t, hubL(u) + .03, tipL(u) + .05, (w, w * 1.25), (.5 * k, .85 * k), VANE, .13, .1, 2, False, False, False)
            q.turn([(x - w * .42, hubL(u) + .01), (x - w * .42, hubL(u) + .05), (x + w * .42, hubL(u) + .05), (x + w * .42, hubL(u) + .01)], VANE, a, b, 28)
    p.build(); d.build(); q.build()
low('LP casing upper', 0, pi, True); low('LP casing lower', pi, TAU, False)

# ---------- high and intermediate pressure turbine in one thick casing ----------
HO = [(4.4, .92), (4.52, 1.0), (4.62, 1.4), (4.8, 1.62), (5.55, 1.62), (5.8, 1.48), (6.4, 1.48), (6.6, 1.6), (7.75, 1.6), (7.95, 1.42), (9.0, 1.34), (9.22, 1.32), (9.44, 1.1), (9.55, .92), (9.7, .88)]
HI = [(4.52, .8), (4.62, .9), (4.74, 1.3), (4.86, 1.46), (5.5, 1.46), (5.78, 1.32), (6.42, 1.32), (6.64, 1.43), (7.7, 1.43), (7.9, 1.25), (9.1, 1.17), (9.26, 1.0), (9.42, .8), (9.58, .74)]
rad = curve(*HO)
IPR = ((6.42, 1.0), (6.1, 1.04), (5.77, 1.1), (5.43, 1.17), (5.06, 1.25))
HPR = ((7.86, .93), (8.12, .94), (8.38, .955), (8.64, .97), (8.9, .985), (9.16, 1.0))

def high(name, a, b, up):
    root = empty(name); p = Part(name + ' shell', root); d = Part(name + ' details', root, outline=False, small=9); q = Part(name + ' vanes', root, outline=False, inside=True); s = 1 if up else -1
    ring = lambda prof, mat=HEAT, seg=40, to=None: (to or p).turn(soft(prof), mat, a, b, seg, cut=BRIGHT)
    ring([(4.4, .5)] + HO + [(9.7, .5), (9.58, .5)] + HI[::-1] + [(4.52, .5)])
    for x in (4.95, 5.4, 6.1, 6.72, 7.62, 8.25, 8.8): r = rad(x); ring([(x - .03, r - .02), (x - .03, r + .07), (x + .03, r + .07), (x + .03, r - .02)])
    for x, k in ((4.4, -1), (9.7, 1)):
        ring([(min(x, x + k * .1), .345), (min(x, x + k * .1), .72), (max(x, x + k * .1), .72), (max(x, x + k * .1), .345)], BRIGHT, 28, d) # shaft seal
        for t in spread(7, a, b): d.bolt(polar(x + k * .1, t, .62), (k, 0, 0), .034, .05)
    # thick flange that follows the casing, with large studs
    xs = [4.62] + [x for x, _ in HO if 4.62 < x < 9.44] + [9.44]
    for y in (-1, 1):
        d.plate([(x, y * (rad(x) - .003)) for x in xs] + [(x, y * (rad(x) + (.2 if x in (4.62, 9.44) else .34))) for x in reversed(xs)], s * .2, HEAT, Matrix.Identity(4))
        for x in spread(20, 4.66, 9.4):
            P = (x, y * (rad(x) + .17)); d.bolt((*P, s * .2), (0, 0, s), .078, .13)
            if up: d.rod((*P, .32), (*P, .41), .042, BRIGHT, 8)
    if up:
        M = Matrix.Translation((5.18, 0, 0)) @ Matrix.Rotation(-pi / 2, 4, 'Y') # outlet to the crossover pipe
        p.turn(soft([(1.5, .5), (1.5, .66), (1.66, .62), (1.9, .56), (1.9, .5)], .02), HEAT, 0, TAU, 32, M=M)
        for x in (4.95, 7.15, 8.95):
            for y in (-1, 1):
                t = pi / 2 + y * .62; M = Matrix.Translation(polar(x, t, rad(x) - .03)) @ Matrix.Rotation(t - pi / 2, 4, 'X') @ Matrix.Rotation(pi / 2, 4, 'X') @ Matrix.Translation((0, 0, -.03))
                d.plate([(-.16, 0), (.16, 0), (.16, .06), (.08, .24), (-.08, .24), (-.16, .06)], .06, BOLT, M); d.turn([(-.036, .025), (-.036, .05), (.036, .05), (.036, .025)], BRIGHT, 0, TAU, 12, M=M @ Matrix.Translation((0, .15, .03)) @ Matrix.Rotation(pi / 2, 4, 'Y'))
        cover(d, stand_on(polar(7.15, pi / 2, 1.57), (0, 0, 1)), .3, .14, 12, HEAT) # balance piston access
    else:
        for x, r in ((4.95, .13), (6.1, .1), (8.5, .1)): d.pipe([(x, .35, -rad(x) + .1), (x, .35, Z - .1)], r, STEEL, 0, 12) # steam taps for feed water heating
        d.pipe([(9.12, 0, -1.2), (9.12, 0, Z - .1)], .27, HEAT, 0, 18); joint(d, stand_on((9.12, 0, -1.72), (0, 0, 1)), .42, .26, 12, .06, HEAT) # to the reheater
    for x, n in ((4.75, 3), (5.68, 3), (6.9, 4), (7.45, 4), (8.5, 4), (9.05, 3)): # temperature probes
        for t in spread(n, a + .32, b - .32): r = rad(x); d.rod(polar(x, t, r - .02), polar(x, t, r + .09), .034, BOLT, 6); d.rod(polar(x, t, r + .09), polar(x, t, r + .2), .02, BRIGHT, 6); d.rod(polar(x, t, r + .2), polar(x, t, r + .27), .045, DARK, 8)
    # fixed vanes and the rings that carry them
    for rows, k in ((IPR, -1), (HPR, 1)):
        pr = [(rows[0][0] - k * .2, rows[0][1] + .03)] + [(x, r + .03) for x, r in rows] + [(rows[-1][0] + k * .05, rows[-1][1] + .13), (rows[0][0] - k * .2, rows[0][1] + .15)]
        q.turn(soft(pr[::-1] if k > 0 else pr, .012), HEAT, a, b, 32, cut=BRIGHT)
        for i, (x, r) in enumerate(rows):
            x -= k * .15; q.turn([(x - .05, .735), (x - .05, .77), (x + .05, .77), (x + .05, .735)], HOTV, a, b, 28)
            for t in spread(15, a, b): q.blade(x, t, .75, r + .05, (.12, .13), (.55 * k, .7 * k), HOTV, .18, .1, 2, False, False, False)
    if not up: q.box((7.14, 0, -.95), (.12, 1.4, .5), HEAT, .01)
    p.build(); d.build(); q.build()
high('HP casing upper', 0, pi, True); high('HP casing lower', pi, TAU, False)

# ---------- crossover pipe, lifts with the upper halves ----------
root = empty('Crossover pipe'); p = Part('Crossover pipe tube', root); d = Part('Crossover pipe details', root, outline=False, small=9); T = 3.72
p.pipe([(5.18, 0, 1.9), (5.18, 0, T), (C, 0, T), (C, 0, 2.98)], .5, GUN, .74, 32, steps=9)
joint(d, stand_on((5.18, 0, 1.94), (0, 0, 1)), .76, .49, 18); joint(d, stand_on((C, 0, 2.9), (0, 0, 1)), .74, .49, 18)
for x in (.35, 3.75): joint(d, Matrix.Translation((x, 0, T)), .72, .49, 18)
for i in range(6): x = 1.62 + i * .17; d.turn(soft([(x - .06, .48), (x - .06, .5), (x - .045, .64), (x + .045, .64), (x + .06, .5), (x + .06, .48)], .02), STEEL, 0, TAU, 24, M=Matrix.Translation((0, 0, T))) # bellows
for x in (1.36, 2.73): d.turn(soft([(x - .035, .49), (x - .035, .74), (x + .035, .74), (x + .035, .49)], .01), DARK, 0, TAU, 32, M=Matrix.Translation((0, 0, T)))
for i in range(4): c, z = .69 * cos(pi / 4 + i * pi / 2), .69 * sin(pi / 4 + i * pi / 2); d.rod((1.28, c, T + z), (2.81, c, T + z), .032, BRIGHT, 8)
p.build(); d.build()

# ---------- shaft with blades ----------
root = empty('Shaft with blades'); p = Part('Rotor body', root)
def coupling(x): # two bolted flanges
    p.solid([(x - .3, .3), (x - .16, .36), (x - .16, .53), (x - .14, .55), (x - .01, .55), (x, .54)], BRIGHT, 40); p.solid([(x + .005, .54), (x + .015, .55), (x + .14, .55), (x + .16, .53), (x + .16, .36), (x + .3, .3)], BRIGHT, 40)
    for i in range(12):
        for s in (-1, 1): p.bolt(polar(x + s * .16, i / 12 * TAU, .45), (s, 0, 0), .04, .06)
p.solid([(-9.42, .3), (-7.15, .3)], BRIGHT, 32); coupling(-6.85); p.solid([(-6.55, .3), (C - 4.3, .3), (C - 4.24, .34), (C - 3.6, .36), (C - 3.0, .46)], BRIGHT, 32)
pr = [(-3.0, .46), (-2.72, .7)]
for u in [-r for r in reversed(ROWS)] + list(ROWS):
    h, w = hubL(abs(u)) - .02, .13 + .02 * abs(u); pr += [(u - w, h - .16), (u - w + .02, h - .02), (u - w + .04, h), (u + w - .04, h), (u + w - .02, h - .02), (u + w, h - .16)]
pr += [(2.72, .7), (3.0, .46)]
p.solid([(C + u, r) for u, r in pr], STEEL, 40)
p.solid([(C + 3.0, .46), (C + 3.6, .36), (C + 4.24, .34), (C + 4.3, .3), (4.2, .3), (4.24, .34), (4.55, .36), (4.75, .5)], BRIGHT, 32)
pr = [(4.75, .5), (4.88, .66)]
for x, _ in sorted(IPR): pr += [(x - .1, .64), (x - .09, .715), (x + .09, .715), (x + .1, .64)]
pr += [(6.62, .66), (6.72, .88), (7.56, .88), (7.66, .66)]
for x, _ in HPR: pr += [(x - .085, .64), (x - .075, .715), (x + .075, .715), (x + .085, .64)]
p.solid(pr + [(9.3, .6), (9.45, .4)], STEEL, 40)
for i in range(5): p.turn([(6.8 + i * .16, .87), (6.8 + i * .16, .91), (6.87 + i * .16, .91), (6.87 + i * .16, .87)], BRIGHT, 0, TAU, 40) # seal strips
p.solid([(9.45, .4), (9.6, .34), (9.85, .3), (10.9, .3), (10.92, .5), (11.08, .5), (11.1, .22), (11.6, .2)], BRIGHT, 32)
p.build()
p = Part('Low pressure blades', root, sharp=50, inside=True)
for k in (-1, 1):
    for i, u in enumerate(ROWS):
        n = (58, 54, 48, 42, 36)[i]; w = .15 + i * .03; h = tipL(u) - hubL(u)
        for j in range(n): p.blade(C + k * u, j / n * TAU, hubL(u) - .03, tipL(u) - .02, (w, w * 1.1), (-.35 * k, -(.6 + .5 * h) * k), BLADE, .13, .1, 4 if i == 4 else 3, False, True, i == 4)
        if i == 4: p.turn([(C + k * u - .02, 1.62), (C + k * u - .02, 1.65), (C + k * u + .02, 1.65), (C + k * u + .02, 1.62)], BRIGHT, 0, TAU, 72) # damping wire
p.build()
p = Part('High pressure blades', root, sharp=50, inside=True)
for rows, k, w in ((IPR, -1, .15), (HPR, 1, .12)):
    for x, r in rows:
        for j in range(44): p.blade(x, j / 44 * TAU, .7, r - .03, (w, w), (-.5 * k, -.7 * k), WARM, .18, .14, 2, False, False, False)
        p.turn([(x - w * .42, r - .035), (x - w * .42, r - .01), (x + w * .42, r - .01), (x + w * .42, r - .035)], WARM, 0, TAU, 56) # shroud band
p.build()

# ---------- steam valves on the table ----------
p = Part('Steam valves')
def valve(x0, x1, y, heads, r, leads):
    """chest along X at height -.7, the page's steam pipe ends at its flange at x1"""
    A = Matrix.Translation((0, y, -.7)); s = 1 if y > 0 else -1
    p.solid([(x0, .16), (x0 + .04, .26), (x0 + .16, .36), (x0 + .3, .39), (x1 - .5, .39), (x1 - .3, .36), (x1 - .2, r + .05), (x1, r + .05)], HEAT, 32, A)
    joint(p, Matrix.Translation((x1, y, -.7)), r + .2, r, 14)
    for x, k in heads: # valve body, bonnet, spring housing, oil cylinder
        M = stand_on((x, y, -.7), (0, 0, 1)); T = lambda pr, m, seg=18: p.solid([(u * k, r * k) for u, r in pr], m, seg, M)
        T([(0, .33), (.44, .33), (.47, .3)], HEAT, 24); T([(.46, .4), (.47, .42), (.55, .42), (.56, .4)], HEAT, 24); T([(.565, .4), (.575, .42), (.65, .42), (.665, .38), (.68, .24), (.8, .2)], BOLT, 24)
        for i in range(12): p.bolt(M @ Vector((.65 * k, .36 * k * cos(i / 12 * TAU), .36 * k * sin(i / 12 * TAU))), (0, 0, 1), .034, .06)
        for i in range(4): c, z = .19 * k * cos(pi / 4 + i * pi / 2), .19 * k * sin(pi / 4 + i * pi / 2); p.rod(M @ Vector((.7 * k, c, z)), M @ Vector((1.06 * k, c, z)), .026, BRIGHT, 8)
        T([(.7, .06), (1.06, .06)], BRIGHT, 12); T([(1.03, .23), (1.04, .25), (1.1, .25), (1.11, .22), (1.46, .22), (1.5, .19)], DARK); T([(1.5, .13), (1.72, .13), (1.75, .1)], STEEL, 18)
        e = Vector((x, y + s * .22 * k, -.7 + 1.25 * k)); p.pipe([e, e + Vector((0, s * .22, 0)), Vector((x, y + s * .44, Z))], .024, STEEL, .08, 6)
    for x in (x0 + .3, x1 - .55):
        for u in (-.2, .2): p.plate([(-.26, 0), (.26, 0), (.3, .5 * (-.7 - Z)), (.34, -.7 - Z), (-.34, -.7 - Z), (-.3, .5 * (-.7 - Z))], .05, FRAME, Matrix(((0, 0, 1, x + u - .025), (1, 0, 0, y), (0, 1, 0, Z), (0, 0, 0, 1))))
        p.box((x, y, Z + .03), (.66, .78, .06), FRAME, .01)
        for u in (-.26, .26):
            for w in (-.33, .33): p.bolt((x + u, y + w, Z + .06), (0, 0, 1), .034, .05)
    for a, b, h in leads: # from the chest to the lower half of the casing
        p.pipe([(a, y - s * .3, -.78), (a, y - s * .78, -.78), (a, y - s * .78, -1.72 - h), (b, y - s * .78, -1.72 - h), (b, s * .62, -1.72 - h), (b, s * .62, -1.3)], .17, HEAT, .3, 16)
        p.turn(soft([(0, .16), (0, .27), (.09, .27), (.09, .16)], .012), BOLT, 0, TAU, 20, M=stand_on((a, y - s * .4, -.78), (0, -s, 0)))
valve(7.95, 10.1, -3.0, ((8.5, .92), (9.32, 1.0)), .3, ((8.3, 7.42, 0), (8.95, 7.66 + .2, 0)))
valve(5.35, 7.7, 3.0, ((5.95, 1.0), (6.85, 1.0)), .3, ((5.75, 6.3, 0), (6.5, 6.88, 0)))
p.build()

# ---------- condenser below the table ----------
root = empty('Condenser'); p = Part('Condenser shell', root); d = Part('Condenser details', root, small=9)
p.box((C, 0, -4.12), (7.0, 5.8, 2.76), GUN, .03); p.box((C, 0, -5.52), (6.4, 5.2, .16), FRAME, .02)
for k in (-1, 1):
    for y in (-2.4, -1.44, -.48, .48, 1.44, 2.4): d.box((C + k * 3.55, y, -4.12), (.14, .07, 2.7), GUN, .008)
    for z in (-4.9, -4.1, -3.3): d.box((C + k * 3.54, 0, z), (.12, 5.7, .07), GUN, .008)
sq = lambda x, y, z, w, h: [(x - w, y, z - h), (x + w, y, z - h), (x + w, y, z + h), (x - w, y, z + h)]
for s in (-1, 1):
    for x in (C - 2, C + 2): # water boxes: cooling water goes in and out at the back and turns round at the front
        d.loft([sq(x, s * 2.92, -4.1, 1.62, 1.24), sq(x, s * 3.02, -4.1, 1.62, 1.24)], FRAME); d.loft([sq(x, s * 3.03, -4.1, 1.62, 1.24), sq(x, s * 3.13, -4.1, 1.62, 1.24)], FRAME)
        p.loft([sq(x, s * 3.1, -4.1, 1.5, 1.12), sq(x, s * 3.34, -4.1, 1.5, 1.12), sq(x, s * 3.62, -4.1, 1.22, .84)], GEN)
        for z in (-4.55, -3.65): d.loft([sq(x, s * 3.1, z, 1.53, .03), sq(x, s * 3.4, z, 1.53, .03), sq(x, s * 3.68, z, 1.2, .03)], GEN)
        for i in range(13):
            for z in (-1.18, 1.18): d.bolt((x - 1.5 + i * .25, s * 3.13, -4.1 + z), (0, s, 0), .034, .05)
        for i in range(9):
            for w in (-1.56, 1.56): d.bolt((x + w, s * 3.13, -5.1 + i * .25), (0, s, 0), .034, .05)
        if s > 0: d.pipe([(x, 3.5, -4.2), (x, 4.02, -4.2)], .66, STEEL, 0, 28); joint(d, stand_on((x, 3.92, -4.2), (0, 1, 0)), .84, .66, 20)
        else: cover(d, stand_on((x, -3.58, -4.1), (0, -1, 0)), .36, .1, 12, FRAME)
d.pipe([(C, -2.85, -4.6), (C, -3.46, -4.6)], .25, STEEL, 0, 18); joint(d, stand_on((C, -3.3, -4.6), (0, 1, 0)), .38, .25, 10, .05) # condensate outlet
p.build(); d.build()

# ---------- frames, front pedestal, railing, stairs and small pipes ----------
p = Part('Base frame')
for s in (-1, 1): ibeam(p, -14.2, -8.8, s * 1.72, Z, 1.02, .5)
for x in (-13.5, -9.5): p.box((x, 0, Z + .35), (.3, 3.2, .5), FRAME, .02)
p.box((-11.5, 0, Z + .16), (1.2, 1.1, .4), DARK, .02) # leads from the bus duct
for x in [-14.75, *STANDS.values()]: stand(p, x, Z)
for x, y in ((4.86, 1.72), (9.12, 1.44)): # feet of the high pressure casing
    for s in (-1, 1): p.box((x, s * y, Z / 2 - .1), (.3, .2, -Z - .24), FRAME, .015); p.box((x, s * y, Z + .03), (.5, .42, .06), FRAME, .01); p.box((x, s * y, -.23), (.42, .34, .06), BRIGHT, .01)
# front pedestal with speed control
p.box((11.62, 0, Z / 2), (1.36, 1.5, -Z), GEN, .03); p.turn(soft([(10.98, .02), (10.98, .7), (12.26, .7), (12.26, .02)], .05), GEN, 0, pi, 28)
p.box((11.62, 0, .03), (1.44, 1.64, .06), BRIGHT, .01); p.box((11.62, -.77, -.75), (.9, .04, .7), DARK, .008)
for i in range(3): p.rod((11.34 + i * .28, -.78, -.58), (11.34 + i * .28, -.83, -.58), .1, BRIGHT, 18, c=.008); p.rod((11.34 + i * .28, -.83, -.58), (11.34 + i * .28, -.835, -.58), .082, DARK, 18)
for x in (11.06, 11.34, 11.62, 11.9, 12.18):
    for s in (-1, 1): p.bolt((x, s * .78, .06), (0, 0, 1), .034, .05)
p.rod((11.62, 0, .68), (11.62, 0, .86), .1, BOLT, 16, c=.01); p.rod((11.62, 0, .86), (11.62, 0, 1.12), .14, DARK, 18, c=.015)
# turning gear beside the coupling
p.box((-6.85, .92, -.5), (.6, .5, .5), GEN, .03); p.rod((-6.85, 1.1, -.42), (-6.85, 1.95, -.42), .22, GEN, 20, c=.02); p.box((-6.85, 1.3, -1.5), (.7, 1.3, 1.4), FRAME, .02)
for i in range(7): p.rod((-6.85, 1.25 + i * .09, -.42), (-6.85, 1.28 + i * .09, -.42), .245, DARK, 20)
# oil supply along the back with a branch to every bearing
p.pipe([(-14.75, 3.5, Z + .16), (10.4, 3.5, Z + .16)], .085, OIL, 0, 10)
for x in [-14.75, *STANDS.values()]: p.pipe([(x, 3.5, Z + .16), (x, 1.5, Z + .16), (x, 1.5, -1.2), (x, .8, -1.2)], .06, OIL, .18, 8); p.rod((x - .12, 3.5, Z + .16), (x + .12, 3.5, Z + .16), .13, BOLT, 12, c=.01)
for x in range(-14, 11, 2): p.box((x, 3.5, Z + .04), (.1, .3, .08), FRAME, 0)
# local panels at the front
for x in (-7.9, -5.7): p.box((x, -3.35, Z + .85), (.8, .42, 1.5), DARK, .025); p.box((x, -3.57, Z + .95), (.66, .02, 1.1), FRAME, .006); p.box((x, -3.35, Z + .05), (.86, .48, .1), FRAME, .01); p.rod((x + .26, -3.58, Z + .9), (x + .26, -3.62, Z + .9), .03, BRIGHT, 8)
# railing around the table, open at the stairs and for the steam pipes
def rail(pts):
    for h in (.55, 1.05): p.pipe([(*q, Z + h) for q in pts], .024, FUEL if h > 1 else FRAME, .1, 6)
    for a, b in zip(pts, pts[1:]):
        l = math.dist(a, b); n = max(1, round(l / 1.6))
        for i in range(n + 1): x, y = (lerp(a[k], b[k], i / n) for k in (0, 1)); p.rod((x, y, Z), (x, y, Z + 1.05), .024, FRAME, 5)
    for a, b in zip(pts, pts[1:]): p.box(((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Z + .06), (abs(a[0] - b[0]) + .02, abs(a[1] - b[1]) + .02, .12), FRAME, 0)
rail([(10.7, -3.92), (-17.1, -3.92), (-17.1, 3.92), (13.4, 3.92), (13.4, -3.92), (11.9, -3.92)])
# stairs at the front
p.box((11.3, -4.5, Z - .05), (1.2, 1.0, .1), FRAME, .01); run = 4.2; rise = Z - FLOOR; n = 17
for i in range(1, n): p.box((10.7 - i * run / n, -4.5, Z - i * rise / n), (.27, .84, .04), STEEL, 0)
for y in (-4.94, -4.06):
    k = Vector((-run, 0, -rise)).normalized(); up_ = Vector((0, 0, 1)); a, b = Vector((10.72, y, Z)), Vector((10.72 - run, y, FLOOR))
    p.loft([[e + up_ * h + Vector((0, w, 0)) for w, h in ((-.02, -.16), (.02, -.16), (.02, .08), (-.02, .08))] for e in (a, b)], FRAME)
    if y > -4.5: continue
    p.pipe([(11.88, -4.02, Z + 1.05), (11.88, y, Z + 1.05), (10.72, y, Z + 1.05), (10.72 - run, y, FLOOR + 1.05)], .024, FUEL, .06, 6)
    for i in range(5): e = a.lerp(b, i / 4); p.rod(e, e + up_ * 1.05, .022, FRAME, 6)
    p.rod((11.88, y, Z), (11.88, y, Z + 1.05), .022, FRAME, 6)
for x in (10.85, 11.75): p.rod((x, -4.9, FLOOR), (x, -4.9, Z - .1), .05, FRAME, 8)
p.build()

finish('steam-turbine')
