from kit import *
import kit
pi = math.pi
PALETTE.update(parquet=(.24, .115, .045, .28, 0), checker=(.62, .59, .54, .12, 0), tile=(.55, .56, .54, .25, 0), slab=(.36, .35, .33, .55, 0), carpet=(.16, .025, .035, .95, 0), carpet_blue=(.03, .06, .12, .95, 0), panel=(.13, .058, .024, .38, 0), panel_white=(.62, .58, .50, .45, 0), damask_green=(.035, .10, .07, .7, 0), damask_red=(.22, .025, .03, .7, 0), damask_blue=(.05, .09, .17, .7, 0), damask_gold=(.42, .30, .13, .65, 0), ceiling=(.66, .62, .55, .8, 0), timber=(.085, .042, .02, .7, 0), timber_light=(.26, .14, .065, .65, 0), rubble=(.22, .205, .19, .9, 0), slate=(.05, .055, .065, .6, 0), flag=(.27, .26, .255, .8, 0), stucco=(.56, .50, .41, .85, 0), cedar=(.36, .19, .09, .55, 0))
OUT = {}
def put(group, bm, m): OUT.setdefault(group, []).append((bm, m))
def b2(group, x0, x1, y0, y1, z0, z1, m, bevel=.01): put(group, box(x1 - x0, y1 - y0, z1 - z0, ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), bevel, seg=1), m)
def mesh(verts, faces, m, group):
    bm = bmesh.new(); vs = [bm.verts.new(v) for v in verts]
    for f in faces: bm.faces.new([vs[i] for i in f])
    put(group, bm, m)
def prism(group, P, at, d, m, axis='z'):
    v = lambda a, b, k: (a, b, at + k) if axis == 'z' else (at + k, b, a); n = len(P); bm = bmesh.new(); A, B = ([bm.verts.new(v(a, b, k)) for a, b in P] for k in (-d / 2, d / 2)); bm.faces.new(A[::-1]); bm.faces.new(B)
    for i in range(n): bm.faces.new((A[i], A[(i + 1) % n], B[(i + 1) % n], B[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); put(group, bm, m)
def ribbon(group, P, w, z, m, close=False):
    n = len(P); V = []
    for i, (x, y) in enumerate(P):
        a, b = P[(i - 1) % n if close else max(i - 1, 0)], P[(i + 1) % n if close else min(i + 1, n - 1)]; dx, dy = b[0] - a[0], b[1] - a[1]; L = math.hypot(dx, dy); V += [(x - dy / L * w / 2, y + dx / L * w / 2, z), (x + dy / L * w / 2, y - dx / L * w / 2, z)]
    mesh(V, [(2 * i, 2 * i + 1, (2 * i + 3) % (2 * n), (2 * i + 2) % (2 * n)) for i in range(n if close else n - 1)], m, group)
def flat(group, P, z, m): turn = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(P, P[1:] + P[:1])); mesh([(x, y, z) for x, y in (P if turn > 0 else P[::-1])], [range(len(P))], m, group)
def arc(cx, cy, r, n, a0=0, a1=2 * pi): return [(cx + math.sin(a) * r, cy + math.cos(a) * r) for a in (a0 + (a1 - a0) * i / n for i in range(n if abs(a1 - a0) > 6.28 else n + 1))]
def beam(group, p, q, w, d, m, bevel=0):
    p, q = Vector(p), Vector(q); bm = box(w, (q - p).length, d, (0, 0, 0), bevel, seg=1); bmesh.ops.transform(bm, matrix=Matrix.Translation((p + q) / 2) @ Vector((0, 1, 0)).rotation_difference(q - p).to_matrix().to_4x4(), verts=bm.verts); put(group, bm, m)
LOOK = dict(service=('slab', None, 'rubble', 'slab'), kitchen=('tile', None, 'tile', 'ceiling'), dining=('parquet', 'panel_white', 'damask_gold', 'ceiling'), hall=('checker', 'panel', 'damask_green', 'timber'), bar=('parquet', 'panel', 'damask_red', 'panel'), spa=('slab', None, 'cedar', 'cedar'), library=('parquet', 'panel', 'damask_green', 'panel'), suite_w=('carpet', 'panel_white', 'damask_blue', 'ceiling'), suite_e=('carpet_blue', 'panel_white', 'damask_gold', 'ceiling'), suite_r=('carpet', 'panel_white', 'damask_red', 'ceiling'))
ROOM = dict(service=(-40, -30, 0, 4.4, -12), kitchen=(-30, -18, 0, 4.4, -12), dining=(-18, -4, 0, 4.4, -12), hall=(-4, 11, 0, 9.4, -14), bar=(11, 21, 0, 4.4, -12), spa=(21, 34, 0, 4.4, -12), library=(-30, -17, 5, 8.8, -12), suite_w=(-17, -4, 5, 8.8, -12), suite_e=(11, 22, 5, 8.8, -12), suite_r=(22, 34, 5, 8.8, -12))
DOORS = [(-30, 0, -2.4), (-18, 0, -6), (-4, 0, -2.6), (11, 0, -2.6), (21, 0, -6), (-17, 5, -6), (22, 5, -6), (-4, 5, -11.1), (11, 5, -11.1)]

def wall_run(g, along, a0, a1, y0, y1, fixed, face, look):
    floor, wains, paper, _ = look; L = a1 - a0; top = y0 + 1.15
    def slab(p, q, r, s, d, m, bev=.008):
        if along == 'x': b2(g, p, q, r, s, min(fixed, fixed + face * d), max(fixed, fixed + face * d), m, bev)
        else: b2(g, min(fixed, fixed + face * d), max(fixed, fixed + face * d), r, s, p, q, m, bev)
    slab(a0, a1, y0, y1, .03, paper, 0)
    if wains:
        slab(a0, a1, y0, top, .05, wains, 0); slab(a0, a1, y0, y0 + .16, .075, wains); slab(a0, a1, top - .02, top + .06, .09, wains); n = max(1, round(L / .85)); w = L / n
        for i in range(n): c = a0 + (i + .5) * w; h = w / 2 - .09; slab(c - h, c + h, y0 + .26, top - .12, .062, wains); slab(c - h + .07, c + h - .07, y0 + .33, top - .19, .078, wains, .014)
        slab(a0, a1, y1 - .55, y1 - .50, .06, wains)
    else:
        slab(a0, a1, y0, y0 + .17, .055, 'stone')
        if paper == 'tile': slab(a0, a1, y0 + 1.46, y0 + 1.53, .042, 'cobalt', 0); slab(a0, a1, y0 + 1.40, y0 + 1.42, .04, 'cobalt', 0)
        if paper == 'cedar':
            n = max(1, round(L / 2.6)); slab(a0, a1, y0 + 1.02, y0 + 1.10, .055, 'timber_light')
            for i in range(n + 1): c = a0 + L * i / n; slab(max(a0, c - .07), min(a1, c + .07), y0 + .17, y1 - .22, .05, 'timber_light', 0)
    slab(a0, a1, y1 - .22, y1 - .10, .10, wains or paper, .03); slab(a0, a1, y1 - .12, y1, .17, wains or paper, .03)

for r, (x0, x1, y0, y1, z0) in ROOM.items():
    look = LOOK[r]; b2(r, x0, x1, y0 - .12, y0, z0, 0, look[0], 0); b2(r, x0, x1, y1, y1 + .05, z0, 0, look[3], 0); wall_run(r, 'x', x0, x1, y0, y1, z0, 1, look)
    for side, x, face in ((0, x0, 1), (1, x1, -1)):
        cuts = sorted(z for X, Y, z in DOORS if X == x and abs(Y - y0) < .5 or X == x and r == 'hall' and Y == 5); z = z0
        for c in cuts + [None]:
            hi = 0 if c is None else c - .75
            if hi - z > .05: wall_run(r, 'z', z, hi, y0, y1, x, face, look)
            if c is not None:
                dy = 5 if r == 'hall' and c == -11.1 else y0; b2(r, *sorted((x, x + face * .03)), dy + 2.45, y1, c - .75, c + .75, look[2], 0)
                if dy > y0: wall_run(r, 'z', c - .75, c + .75, y0, dy - .1, x, face, look)
                for zz in (c - .82, c + .82): b2(r, *sorted((x, x + face * .11)), dy, dy + 2.5, zz - .08, zz + .08, look[1] or 'timber')
                b2(r, *sorted((x, x + face * .14)), dy + 2.42, dy + 2.62, c - .98, c + .98, look[1] or 'timber', .02); z = c + .75
    if r in ('hall', 'bar', 'library'):
        n = 5 if r == 'hall' else 4
        for i in range(n + 1): x = x0 + (x1 - x0) * i / n; b2(r, max(x0, x - .11), min(x1, x + .11), y1 - .30, y1, z0, 0, 'timber', .02)
    if r in ('dining', 'suite_w', 'suite_e', 'suite_r'): put(r, ring(.55, .05, ((x0 + x1) / 2, y1 - .02, -6)), look[3]); put(r, ring(.85, .03, ((x0 + x1) / 2, y1 - .02, -6)), look[3])

def stairs(g, x0, x1, z0, z1, y0, y1, open_x):
    n = 28; dz, dy = (z1 - z0) / n, (y1 - y0) / n; grand = g == 'hall'; rail = n if grand else 19
    for i in range(n): z = z0 + dz * i; b2(g, x0, x1, y0 + dy * i, y0 + dy * (i + 1), z + dz, z + .02, 'marble' if grand else 'oak', .008)
    if grand:
        path = [(y0, z0 + .028)] + [q for i in range(n) for q in ((y0 + dy * (i + 1) + .008, z0 + dz * i + .028), (y0 + dy * (i + 1) + .008, z0 + dz * (i + 1) + .028))]
        for a, b, m in ((x0 + .20, x0 + .25, 'cheese'), (x0 + .25, x1 - .25, 'red'), (x1 - .25, x1 - .20, 'cheese')): mesh([(x, y, z) for y, z in path for x in (a, b)], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(path) - 1)], m, g)
        for i in range(n): put(g, tube([(x, y0 + dy * i + .024, z0 + dz * i + .040) for x in (x0 + .16, x1 - .16)], .013, 6), 'brass')
    slope = [(open_x, y0 + dy * i - .25, z0 + dz * i) for i in (0, n)]; put(g, tube(slope, .13, 8), 'panel')
    for i in range(rail): z = z0 + dz * (i + .5); put(g, lathe([(.018, 0), (.03, .08), (.016, .2), (.028, .42), (.014, .62), (.02, .86)], (open_x, y0 + dy * (i + 1), z), n=8), 'gold' if grand else 'iron')
    put(g, tube([(open_x, y0 + dy * (i + 1) + .88, z0 + dz * (i + .5)) for i in (0, rail - 1)], .045, 10), 'walnut')
    for k in (0, n) if grand else (0,): put(g, lathe([(.10, 0), (.11, .10), (.075, .16), (.07, .95), (.11, 1.02), (.10, 1.08), (.05, 1.10), (.11, 1.2), (.10, 1.3), (0, 1.36)], (open_x, y0 + dy * k, z0 + dz * k), n=14), 'walnut')
stairs('hall', -3.95, -2.45, -4.9, -10.35, 0, 5, -2.45); stairs('hall', 9.45, 10.95, -4.9, -10.35, 0, 5, 9.45); stairs('kitchen', -29.95, -28.5, -4.4, -10.3, 0, 4.98, -28.5)
for x0, x1, rx, wx in ((-3.95, -2.45, -2.45, -3.95), (9.45, 10.95, 9.45, 10.95)):
    b2('hall', x0, x1, 4.8, 5, -12.0, -10.35, 'marble'); [put('hall', lathe([(.018, 0), (.03, .08), (.016, .2), (.028, .42), (.014, .62), (.02, .86)], (rx, 5, -10.45 - i * .2), n=8), 'gold') for i in range(8)]; put('hall', tube([(rx, 5.88, -10.4), (rx, 5.88, -12), (wx, 5.88, -12)], .045, 10, smooth=False), 'walnut')
    [put('hall', lathe([(.018, 0), (.03, .08), (.016, .2), (.028, .42), (.014, .62), (.02, .86)], (x0 + .1 + i * .217, 5, -11.97), n=8), 'gold') for i in range(7)]
    b2('hall', x0, x1, 5, 5.008, -11.9, -10.35, 'red', 0); b2('hall', min(rx, rx + (wx - rx) * .04), max(rx, rx + (wx - rx) * .04), 4.62, 4.82, -12, -10.35, 'panel'); s = 1 if rx > wx else -1
    for z in (-10.6, -11.75): b2('hall', *sorted((wx, wx + s * .16)), 3.7, 4.8, z - .07, z + .07, 'panel'); beam('hall', (wx + s * .12, 3.78, z), (wx + s * 1.2, 4.74, z), .13, .13, 'panel', .01)

HEAD = 2.45
def leaf_door(room, x, side, y):
    x0, x1 = sorted((x, x + side * .74)); box_ = lambda a, b, c, d, z0=-.165, z1=-.115, m='oak': b2(room, a, b, y + c, y + d, z0, z1, m, 0)
    box_(x0, x0 + .10, .02, 2.42); box_(x1 - .10, x1, .02, 2.42); box_(x0, x1, 2.30, 2.42); box_(x0, x1, .02, .20); box_(x0, x1, .80, .92); box_(x0 + .09, x1 - .09, .18, .82, -.15, -.13); box_(x0 + .20, x1 - .20, .30, .70, -.145, -.118)
    for k in (1, 2): box_(x0 + .1, x1 - .1, .92 + k * .46 - .014, .92 + k * .46 + .014, -.15, -.13)
    box_((x0 + x1) / 2 - .014, (x0 + x1) / 2 + .014, .92, 2.30, -.15, -.13); h = x + side * .69; box_(h - .025, h + .025, .98, 1.22, -.115, -.105, 'brass'); put(room, tube([(h, y + 1.12, -.11), (h, y + 1.12, -.075), (h - side * .13, y + 1.12, -.075)], .011, 6, smooth=False), 'brass')
def doorway(room, x, y, grand):
    a, b = x - .83, x + .83; w = .17 if grand else .11
    for s, e in ((-1, a), (1, b)): b2('facade', *sorted((e - s * .08, e + s * w)), y, y + HEAD + .06, -.12, .20, 'timber_light', .015); b2('facade', *sorted((e - s * .08, e + s * (w + .05))), y, y + .34, -.12, .24, 'timber', .02); leaf_door(room, x + s * .93, s, y)
    b2('facade', a - w - .08, b + w + .08, y + HEAD, y + HEAD + .17, -.12, .24, 'timber_light', .02); b2('facade', a - w - .14, b + w + .14, y + HEAD + .17, y + HEAD + .23, -.10, .30, 'timber', .015); b2('facade', a, b, y - .02, y + .015, -.12, .22, 'brass', 0)
    if y == 0: b2('facade', a - w - .12, b + w + .12, y + HEAD + .23, y + HEAD + .28, .02, .29, 'snow', .02)
    if grand:
        prism('facade', [(a - .30, HEAD + .23), (b + .30, HEAD + .23), (x + .34, HEAD + .62), (x, HEAD + .70), (x - .34, HEAD + .62)], .16, .10, 'timber'); star(room, x, HEAD + .44, .17, .225, 'cream')
        for s in (-1, 1): lantern('facade', x + s * 1.28, 2.02, .30, .16)
def star(group, x, y, r, z, m, n=8):
    for i in range(n): a = 2 * pi * i / n; k = lambda t, o: (x + math.sin(a + o) * r * t, y + math.cos(a + o) * r * t); flat(group, [k(.16, 0), k(.62, .26), k(1, 0), k(.62, -.26)], z, m)
def lantern(group, x, y, z, wall=0):
    if wall: beam(group, (x, y + .46, z - wall), (x, y + .46, z + .02), .03, .03, 'iron'); b2(group, x - .05, x + .05, y + .20, y + .56, z - wall, z - wall + .03, 'iron', 0)
    b2(group, x - .10, x + .10, y, y + .03, z - .10, z + .10, 'iron', 0); [beam(group, (x + a * .085, y + .03, z + b * .085), (x + a * .10, y + .30, z + b * .10), .016, .016, 'iron') for a in (-1, 1) for b in (-1, 1)]; put(group, lathe([(.155, .30), (.05, .40), (.03, .41), (0, .46)], (x, y, z), (0, pi / 4, 0), n=4), 'copper'); put(group, tube([(x, y + .03, z), (x, y + .13, z)], .022, 6), 'wax'); put(group, lathe([(0, 0), (.028, .03), (.018, .075), (0, .13)], (x, y + .13, z), n=6), 'ember')
def glazing(x0, x1, y0, y1, bay, trans, m='timber', door=None, room=None):
    even = lambda a, b: [a + (b - a) * i / k for k in (max(1, round((b - a) / bay)),) for i in range(k + 1)]; E = even(x0, x1) if door is None else even(x0, door - .83) + even(door + .83, x1); gap = None if door is None else door - .83
    BELOW.extend(E if y0 == 0 else [])
    for x in E: e = .16 if min(x - x0, x1 - x) < .01 else .07; b2('facade', x - e, x + e, y0, y1, -.10, .12, m, .02)
    for a, b in ((x0, x1),) if door is None else ((x0, door - .83), (door + .83, x1)): b2('facade', a, b, y0, y0 + .10, -.08, .10, m)
    b2('facade', x0, x1, y1 - .14, y1, -.10, .14, m, .02)
    for t in trans: b2('facade', x0, x1, y0 + t - .035, y0 + t + .035, -.05, .07, m)
    for a, b in zip(E, E[1:]):
        way = gap is not None and abs(a - gap) < .01; [b2('facade', x - .012, x + .012, y0 + trans[-1], y1 - .1, -.02, .03, m, 0) for x in (a + (b - a) * k / 3 for k in (1, 2))]
        PANES.append((round(a + .08, 3), round(b - .08, 3), round(y0 + HEAD + .17 if way else y0 + .1, 3), round(y1 - .14, 3)))
    if door is not None: doorway(room, door, y0, room == 'hall')
PANES = []; BELOW = []
for x0, x1, room, door in ((-30, -18, 'kitchen', -24), (-18, -4, 'dining', -11), (11, 21, 'bar', 16), (21, 34, 'spa', 28)): glazing(x0, x1, 0, 4.4, 2.4, (3.3,), door=door, room=room)
for x0, x1, room, door in ((-30, -17, 'library', None), (-17, -4, 'suite_w', -10.5), (11, 22, 'suite_e', 16.5), (22, 34, 'suite_r', 28)): glazing(x0, x1, 5, 8.8, 2.2, (2.75,), door=door, room=room)
glazing(-4, 11, 0, 9.4, 2.5, (3.3, 6.4), door=3.5, room='hall'); glazing(-40, -30, 0, 4.4, 2.5, (3.0,), 'iron')
for x0, x1 in ((-40, -4), (11, 34)):
    b2('facade', x0, x1, 4.4, 5, -.05, .24, 'timber', .02); b2('facade', x0, x1, 4.62, 4.78, .20, .29, 'timber_light', .02); n = round((x1 - x0) / .5)
    for i in range(n): x = x0 + (i + .5) * (x1 - x0) / n; put('facade', cyl(.13, .05, (x, 4.42, .24), (pi / 2, 0, 0), n=12), 'timber_light')
for x0, x1 in ((-17, -4), (11, 22), (22, 34)):
    b2('facade', x0, x1, 4.80, 5.0, 0, 2.2, 'timber', .02); b2('facade', x0, x1, 4.70, 4.92, 2.1, 2.26, 'timber_light', .02); n = round((x1 - x0) / .26)
    for i in range(n + 1): b2('facade', x0 + (x1 - x0) * i / n - .06, x0 + (x1 - x0) * i / n + .06, 4.62, 4.72, 2.12, 2.21, 'timber_light', .005)
    for x in [q for q in BELOW if x0 + .5 < q < x1 - .5 and abs(q - 21) > .5]: b2('facade', x - .08, x + .08, 3.62, 4.70, .10, .25, 'timber', .02); b2('facade', x - .075, x + .075, 4.58, 4.76, .10, 1.95, 'timber', .02); beam('facade', (x, 3.74, .20), (x, 4.66, 1.42), .13, .13, 'timber', .02)
    drift = lambda u, v, x0=x0, x1=x1: (x0 + (x1 - x0) * u, 5.012 + (.035 + .022 * math.sin(u * (x1 - x0) * 2.3 + x0) + .012 * math.sin(u * (x1 - x0) * 6.1)) * math.sin(min(v * 1.25, 1) * pi) ** .6, 2.23 - (.26 + .07 * math.sin(u * (x1 - x0) * 1.7 + x0)) * v); put('facade', sheet(drift, round((x1 - x0) * 2.5), 3, .012), 'snow')
def fence(x0, x1, z=2.14, y=5):
    n = max(1, round((x1 - x0) / .94)); w = (x1 - x0) / n; t = y + 1.1; a0, a1 = y + .123, t - .161; cy = (a0 + a1) / 2; r = .0215; swirl = lambda cx, c, s, k: [(cx + s * math.sin(a) * q, c + k * math.cos(a) * q) for a, q in ((i * 1.15, .056 - i * .0062) for i in range(8))]
    for lo, hi, d in ((1.070, 1.100, .070), (1.052, 1.068, .036), (.939, .961, .030), (.097, .123, .034)): b2('facade', x0, x1, y + lo, y + hi, z - d / 2, z + d / 2, 'iron', 0)
    for i in range(n + 1):
        x = min(max(x0 + w * i, x0 + .025), x1 - .025); b2('facade', x - .021, x + .021, y, t, z - .021, z + .021, 'iron', 0)
        for q in (.10, .96): b2('facade', x - .028, x + .028, y + q, y + q + .022, z - .028, z + .028, 'brass', 0)
    for i in range(n):
        c = x0 + w * (i + .5); k = w / .94; m = max(4, round(w / .0965)); [ribbon('facade', arc(x0 + w * i + w * (j + .5) / m, t - .0935, .044, 8), .012, z, 'iron', True) for j in range(m)]; ribbon('facade', arc(c, cy, .175, 18), .021, z, 'iron', True); ribbon('facade', arc(c, cy, .150, 18), .010, z, 'brass', True); star('facade', c, cy, .143, z, 'iron'); flat('facade', arc(c, cy, .036, 8), z + .004, 'brass')
        for s in (-1, 1):
            for q in (.235, .385): ribbon('facade', [(c + s * q * k, a0), (c + s * q * k, a1)], .019, z, 'iron')
            ribbon('facade', [(c, cy + s * .175), (c, cy + s * (a1 - a0) / 2)], .019, z, 'iron'); x = c + s * .310 * k; S = [(x + s * .052 * math.sin(v * pi), cy + v * .26) for v in (-1, -.75, -.5, -.25, 0, .25, .5, .75, 1)]; ribbon('facade', S, .017, z, 'iron')
            for e in (-1, 1): ribbon('facade', swirl(x, cy + e * .316, -s * e, -e), .013, z, 'iron'); ribbon('facade', swirl(c + s * .122 * k, cy + e * .285, s, e), .015, z, 'iron')
            for q, v in ((.235, 0), (.385, .20), (.385, -.20)): X = c + s * q * k; flat('facade', [(X - r, cy + v), (X, cy + v - r * 1.3), (X + r, cy + v), (X, cy + v + r * 1.3)], z + .010, 'brass')
def returns(x, z0=.32, z1=2.14, y=5):
    for lo, hi, d in ((1.070, 1.100, .070), (.939, .961, .030), (.097, .123, .034)): b2('facade', x - d / 2, x + d / 2, y + lo, y + hi, z0, z1, 'iron', 0)
    [b2('facade', x - .009, x + .009, y + .12, y + .95, z - .009, z + .009, 'iron', 0) for z in (z0 + (z1 - z0) * i / 13 for i in range(13))]
FENCES = ((-17, -12), (-9, -4), (11, 15), (18, 22), (22, 23.5), (26.5, 29.5), (32.5, 34))
for x0, x1 in FENCES: fence(x0, x1)
for x in (-16.97, -4.03, 11.03, 22, 33.97): returns(x)
for x in (-17, -12, -9, -4, 11, 15, 18, 22, 23.5, 26.5, 29.5, 32.5, 34): b2('facade', x - .034, x + .034, 5, 6.14, 2.106, 2.174, 'iron', .006); put('facade', lathe([(.030, 0), (.044, .012), (.020, .026), (.043, .062), (.030, .098), (0, .115)], (x, 6.14, 2.14), n=8), 'brass')
for x, y0, y1, m in ((-40, 0, 4.4, 'rubble'), (-30, 0, 8.8, 'timber'), (-18, 0, 4.5, 'timber'), (-17, 4.95, 8.8, 'timber'), (-4, 0, 9.4, 'rubble'), (11, 0, 9.4, 'rubble'), (21, 0, 4.5, 'timber'), (22, 4.95, 8.8, 'timber'), (34, 0, 8.8, 'rubble')):
    b2('facade', x - .32, x + .32, y0, y1, -.35, .30, m, .04)
    if y0 == 0: b2('facade', x - .40, x + .40, 0, .5, -.4, .42, 'rubble', .05)
    if m == 'timber': b2('facade', x - .37, x + .37, y1 - .34, y1 - .12, -.35, .35, 'timber_light', .02)
for x0, x1, y1, z0 in ((-40.3, -40, 4.4, -12), (34, 34.3, 8.8, -12)): b2('shell', x0, x1, 0, y1, z0, 0, 'rubble', 0)
b2('shell', -40.3, -30, 0, 4.4, -12.4, -12.05, 'rubble', 0); b2('shell', -30.3, -4.05, 0, 8.8, -12.4, -12.05, 'rubble', 0); b2('shell', -30.3, -30.03, 4.4, 8.8, -12.4, -.3, 'rubble', 0); b2('shell', 11.05, 34.3, 0, 8.8, -12.4, -12.05, 'rubble', 0); [b2('shell', x, x + .25, 0, 13, -14.4, -12.05, 'stucco', 0) for x in (-4.3, 11.05)]; b2('shell', -4.3, 11.3, 0, 13, -14.4, -14.05, 'stucco', 0)

def roof(x0, x1, eave, ridge, zf, zb, ends=.8, gables=()):
    zm = (zf + zb) / 2; k = (ridge - eave) / (zf - zm); under = lambda z: ridge - .10 - k * abs(z - zm)
    for x, foot in gables: prism('roof', [(-.1, foot), (-.1, under(-.1)), (zm, under(zm)), (-12.4, under(-12.4)), (-12.4, foot)], x, .24, 'cedar', 'x')
    a, b = x0 - ends, x1 + ends; b2('roof', a, b, eave - .10, eave + .13, zf + .10, zf + .135, 'timber_light', 0); n = round((b - a) / .34); w = (b - a) / n; mesh([(a + w * i, eave - .09, zf + .118) for i in range(n + 1)] + [(a + w * (i + (1 - math.cos(t)) / 2), eave - .10 - .10 * math.sin(t), zf + .118) for i in range(n) for t in (.7, pi / 2, pi - .7)], [(i, n + 1 + 3 * i, n + 2 + 3 * i, n + 3 + 3 * i, i + 1) for i in range(n)], 'timber_light', 'roof')
    for z in (zf, zb):
        s = 1 if z > zm else -1; dz, dy = abs(z - zm), ridge - eave; L = math.hypot(dz, dy); a = math.atan2(dy, dz)
        put('roof', box(x1 - x0 + 2 * ends, .16, L, ((x0 + x1) / 2, (eave + ridge) / 2, (z + zm) / 2), .02, (s * a, 0, 0)), 'slate'); n = int((x1 - x0) / .8)
        lump = random.Random(int(x0 * 7 + z)); ph = [lump.uniform(0, 6) for _ in range(4)]
        def snow(u, v, s=s, z=z): x = x0 - ends + (x1 - x0 + 2 * ends) * u; k = min(v * 1.0, 1); zz = zm + (z - zm) * k * (1.015 + .012 * math.sin(x * .9 + ph[0])); yy = ridge + (eave - ridge) * k; w = min(1, k * 5); t = .34 + (.05 * math.sin(x * .8) + .03 * math.sin(x * 1.9 + 1)) * (1 - w) + (.07 * math.sin(x * .7 + ph[1]) * math.sin(k * 5 + ph[2]) + .04 * math.sin(x * 2.1 + ph[3])) * w; edge = min(1, (1 - k) * 9 + .25) * min(1, u * 40 + .3, (1 - u) * 40 + .3); return (x, yy + .06 + t * edge ** .5, zz)
        put('roof', sheet(snow, int((x1 - x0) * 1.3), 16, .04), 'snow')
        for i in range(n + 1): x = x0 + (x1 - x0) * i / n; put('roof', box(.10, .14, 1.5, (x, eave + math.tan(a) * .55 - .14, z - s * .55), .01, (s * a, 0, 0), 1), 'timber_light')
    for x in (x0 - ends, x1 + ends):
        for z in (zf, zb): s = 1 if z > zm else -1; dz, dy = abs(z - zm), ridge - eave; put('roof', box(.09, .34, math.hypot(dz, dy) + .1, (x, (eave + ridge) / 2 - .05, (z + zm) / 2), .02, (s * math.atan2(dy, dz), 0, 0)), 'timber_light')
roof(-30, -4.4, 8.9, 13.6, 1.6, -13.4, gables=((-30.17, 8.8), (-3.85, 9.46))); roof(11.4, 34, 8.9, 13.6, 1.6, -13.4, gables=((34.17, 8.8), (10.85, 9.46))); roof(-40, -30.5, 4.5, 7.0, 1.0, -12.8, .4, gables=((-40.17, 4.4),))
def chalet(cx, half, eave, ridge, zb, zf, seed=0, thick=.18, nz=26):
    rise = ridge - eave; a = math.atan2(rise, half); L = math.hypot(rise, half); mid = (ridge + eave) / 2; zc = (zb + zf) / 2
    for s in (-1, 1):
        put('roof', box(L, thick, zf - zb, (cx + s * half / 2, mid, zc), .02, (0, 0, -s * a)), 'slate')
        def snow(u, v, s=s): z = zb - .05 + (zf - zb + .2) * v; return (cx + s * (half + .05) * u, ridge - rise * u + (.30 + .08 * math.sin(z * .8 + s + seed) * math.sin(u * 6)) * min(1, (1 - u) * 9 + .2) ** .5 * min(1, v * 30 + .3, (1 - v) * 30 + .3) ** .5 + .08, z)
        put('roof', sheet(snow, 18, nz, .04), 'snow'); put('roof', box(L + .1, .42, .10, (cx + s * half / 2, mid - .13, zf), .02, (0, 0, -s * a)), 'timber_light'); put('roof', box(L + .1, .10, .14, (cx + s * half / 2, mid - .39, zf + .03), .02, (0, 0, -s * a)), 'gold')
chalet(3.5, 9, 9.55, 15.95, -14.95, 2.55)
G = 'hall'; under = lambda x: 15.80 - 6.4 / 9 * abs(x - 3.5); CX, CY, RAIL = 3.5, 12.1, 11.55
prism(G, [(-5.5, 9.4), (12.5, 9.4), (3.5, 15.8)], 0, .10, 'plaster'); b2('facade', -4.4, 11.4, 9.3, 9.75, -.1, .36, 'timber', .03); b2('facade', -4.4, 11.4, 9.44, 9.54, .30, .41, 'timber_light', .02)
for s in (-1, 1):
    X = lambda d: CX + s * d; beam(G, (X(.10), 15.52, .12), (X(6.4), 11.04 , .12), .30, .16, 'timber', .02); beam(G, (X(6.3), 11.10, .12), (X(8.6), 9.47, .12), .30, .16, 'timber', .02)
    for d in (2.55, 4.75): b2(G, *sorted((X(d - .13), X(d + .13))), 9.7, under(X(d)) - .2, .04, .21, 'timber', .02)
    b2(G, *sorted((X(1.5), X(5.7))), RAIL - .11, RAIL + .11, .04, .19, 'timber', .02); b2(G, *sorted((X(0), X(2.2))), 13.76, 13.98, .04, .20, 'timber', .02)
    for p, q in (((2.68, 9.78), (4.62, 11.42)), ((4.62, 9.78), (2.68, 11.42)), ((4.88, 9.78), (6.35, 10.95))): beam(G, (X(p[0]), p[1], .10), (X(q[0]), q[1], .10), .17, .11, 'timber_light', .015)
    for x, y, r, q in ((1.74, 13.10, .70, 0), (1.84, 10.86, .60, 0), (1.84, 10.33, .60, 1), (3.36, 12.34, .70, 2)): ribbon(G, [(X(u), v) for u, v in arc(x, y, r, 7, q * pi / 2, (q + 1) * pi / 2)], .16, .13, 'timber')
    star(G, X(3.65), 10.60, .29, .19, 'cream')
    beam('facade', (X(.12), 14.62, 2.40), (X(1.45), 14.62, 2.40), .16, .12, 'timber_light', .015); ribbon('facade', [(X(.98 - .86 * math.cos(t)), 14.08 + .46 * math.sin(t)) for t in (pi / 2 * i / 6 for i in range(7))], .12, 2.44, 'timber_light')
b2(G, CX - .13, CX + .13, 13.7, 15.5, .04, .22, 'timber', .02); b2(G, CX - .13, CX + .13, 9.7, 10.5, .04, .22, 'timber', .02)
b2('facade', CX - .10, CX + .10, 14.05, 16.35, 2.44, 2.70, 'timber', .02); put(G, lathe([(.10, 0), (.13, -.05), (.07, -.12), (.12, -.24), (.05, -.38), (.07, -.42), (0, -.50)], (CX, 14.05, 2.57), n=14), 'gold'); put('roof', lathe([(.09, 0), (.12, .06), (.05, .14), (.09, .28), (.03, .44), (.05, .50), (0, .80)], (CX, 16.35, 2.57), n=14), 'gold')

def rose(R=1.30, z=.16):
    put(G, ring(R + .09, .10, (CX, CY, z + .06), (pi / 2, 0, 0)), 'gold'); O, I = arc(CX, CY, R + .36, 36), arc(CX, CY, R + .12, 36); n = 36
    mesh([(x, y, .24) for x, y in O] + [(x, y, .24) for x, y in I] + [(x, y, .04) for x, y in O], [q for i in range(n) for q in ((i, n + i, n + (i + 1) % n, (i + 1) % n), (2 * n + i, i, (i + 1) % n, 2 * n + (i + 1) % n))], 'timber', G)
    at = lambda a, r: (CX + math.sin(a) * r, CY + math.cos(a) * r); flat(G, arc(CX, CY, R + .02, 36), z - .05, 'amber'); lead = lambda P, w=.034, close=True: ribbon(G, P, w, z + .02, 'iron', close); K = 12
    for i in range(K):
        a = 2 * pi * i / K; h = pi / K; petal = [at(a, .24), at(a + h * .62, .46), at(a + h * .52, .62), at(a, .80), at(a - h * .52, .62), at(a - h * .62, .46)]; flat(G, petal, z - .02, 'mirror'); mid = at(a, .54); flat(G, [(mid[0] + (u - mid[0]) * .76, mid[1] + (v - mid[1]) * .83) for u, v in petal], z - .01, 'cheese'); lead(petal)
        c = at(a + h, 1.01); lobe = arc(*c, .215, 16); flat(G, lobe, z - .02, 'mirror'); lead(lobe); flat(G, arc(*c, .168, 14), z, 'orange' if i % 2 else 'cobalt'); lead(arc(*c, .168, 14), .022); star(G, *c, .10, z + .01, 'cheese', 6)
        d = [at(a, .92), at(a + .055, 1.10), at(a, 1.26), at(a - .055, 1.10)]; flat(G, d, z - .015, 'red' if i % 2 else 'lime'); lead(d, .024); lead([at(a + h, .24), at(a + h, .79)], .026, False)
    flat(G, arc(CX, CY, .20, 12), z, 'mirror'); lead(arc(CX, CY, .22, 12), .045); star(G, CX, CY, .17, z + .03, 'red', 6)
rose()
for x, z, y in ((-24, -7, 11.8), (-11, -4.5, 12.2), (17, -7, 11.8), (28, -4.5, 12.2)):
    b2('roof', x - .55, x + .55, y, y + 3.4, z - .45, z + .45, 'rubble', .05); b2('roof', x - .68, x + .68, y + 3.3, y + 3.55, z - .58, z + .58, 'stone', .03); b2('roof', x - .60, x + .60, y + 3.55, y + 3.78, z - .5, z + .5, 'snow', .1); [put('roof', cyl(.14, .5, (x + k * .28, y + 3.9, z)), 'copper') for k in (-1, 1)]
    r = 13.6 - .627 * abs(z + 5.9); b2('roof', x - .60, x + .60, r - .5, r + .72, z - .50, z + .50, 'copper', .02); b2('roof', x - .62, x + .62, y + 2.55, y + 2.68, z - .52, z + .52, 'stone', .02)
put('roof', cyl(.17, 2.6, (-36.5, 7.5, -7.4), n=12), 'iron'); put('roof', lathe([(.34, 0), (.30, .06), (.17, .34)], (-36.5, 6.55, -7.4), n=12), 'copper'); put('roof', lathe([(.17, 0), (.34, .10), (.30, .16), (0, .34)], (-36.5, 8.92, -7.4), n=12), 'iron'); [put('roof', cyl(.19, .06, (-36.5, y, -7.4), n=12), 'copper') for y in (7.5, 8.6)]
for y, r, m in ((3.72, .05, 'copper'), (3.92, .075, 'iron')):
    put('service', tube([(-39.75, .1, -11.86), (-39.75, y, -11.86), (-30.05, y, -11.86)] if m == 'copper' else [(-39.95, y, -11.86), (-30.05, y, -11.86)], r, 8, smooth=False), m); [b2('service', x - .02, x + .02, y - r - .03, y + r + .03, -11.98, -11.78, 'steel', 0) for x in (-38.6, -36.2, -33.8, -31.4)]
b2('ground', -40.45, 34, -.14, 0, 0, 16, 'flag', 0); b2('ground', 34, 46, -.14, 0, -6.6, 16, 'flag', 0)
for x0, x1, z0, z1 in ((46, 46.24, -6.6, 16.24), (34.24, 46, 16, 16.24)): b2('ground', x0, x1, -.2, .13, z0, z1, 'stone', .02); b2('ground', x0 + .02, x1 - .02, .13, .20, z0 + .02, z1 - .02, 'snow', .03)
b2('ground', -40.45, -40.08, 0, .92, .45, 15.6, 'rubble', 0); b2('ground', -40.50, -40.03, .92, 1.04, .45, 15.6, 'stone', .02); b2('ground', -40.46, -40.07, 1.04, 1.14, .45, 15.6, 'snow', .04)

ROPE, RX = 3.16, 40
def ropes():
    spans = [(-6, ROPE), (-34, 17), (-118, 33), (-205, 48), (-290, 88), (-342, 124)]; line = [(-342, 124)]
    for (z0, y0), (z1, y1) in list(zip(spans, spans[1:]))[::-1]: L = math.hypot(z1 - z0, y1 - y0); line += [(z1 + (z0 - z1) * t, y1 + (y0 - y1) * t - .045 * L * t * (1 - t)) for t in (i / 5 for i in range(1, 6))]
    line += [(-1.1, ROPE), (25.567, ROPE + 7.5), (36, ROPE + 7.5)] + [(z, ROPE + 7.5 + .0021 * (z - 36) ** 2) for z in [36 + i * 2.5 for i in range(1, 29)]]
    for up, r in ((0, .030), (.9, .022)): put('cableway', tube([(RX, y + up, z) for z, y in line], [max(r, r * (103 - z) / 96) for z, _ in line], 4, smooth=False), 'iron')
def mast(z, ry, y0, k):
    X = RX + 2.8; top = ry + 1.5; r = .05 * max(1, (103 - z) / 150); g = 'station' if z > -50 else 'cableway'; hw = lambda y: .95 - .59 * (y - y0) / (top - y0); c = lambda sx, sz, y: (X + sx * hw(y), y, z + sz * hw(y)); ring_ = ((-1, 1), (1, 1), (1, -1), (-1, -1)); lv = [y0 + (top - y0) * (1 - (1 - i / k) ** 1.25) for i in range(k + 1)]
    for a in ring_: beam(g, c(*a, y0), c(*a, top), 2 * r, 2 * r, 'steel')
    for i in range(1, k + 1):
        for a, b in zip(ring_, ring_[1:] + ring_[:1]): beam(g, c(*a, lv[i]), c(*b, lv[i]), 1.2 * r, 1.2 * r, 'steel'); beam(g, c(*(a if i % 2 else b), lv[i - 1]), c(*(b if i % 2 else a), lv[i]), r, r, 'steel')
    for d in (-.22, .22): beam(g, (X + .9, top - .1, z + d), (RX - .3, top - .22, z + d), .09, .17, 'steel')
    for x in (RX - .2, RX + 1.1, X + .85): b2(g, x - .04, x + .04, top - .25, top - .08, z - .24, z + .24, 'steel', 0)
    beam(g, (X, top - .3, z), (X, top + 1.1, z), .15, .15, 'steel'); beam(g, (X, top + 1.05, z), (RX, top - .15, z), .05, .05, 'iron'); beam(g, (X, top + 1.05, z), (X + .88, top - .1, z), .05, .05, 'iron')
    b2(g, RX + .24, RX + .33, ry - .13, top - .15, z - .06, z + .06, 'iron', 0); b2(g, RX - .06, RX + .33, ry - .13, ry - .04, z - .6, z + .6, 'iron', 0); put(g, cyl(.19, .07, (RX, ry + .68, z), (0, 0, pi / 2), n=12), 'red')
    b2(g, X - 1.25, X + 1.25, y0 - 1, y0 + .35, z - 1.25, z + 1.25, 'stone', .05); b2(g, X - 1.2, X + 1.2, y0 + .35, y0 + .47, z - 1.2, z + 1.2, 'snow', .05)
def station():
    g = 'station'; W, Q = 5.6, 'timber'; chalet(RX, W, 5.5, 8.7, -7.2, 1.8, 2, .16, 14); a = math.atan2(3.2, W); L = math.hypot(3.2, W)
    for s in (-1, 1): put(g, box(L - .1, .03, 8.8, (RX + s * W / 2, 6.98, -2.7), 0, (0, 0, -s * a)), 'cedar'); [put(g, box(L - .1, .17, .11, (RX + s * W / 2, 6.88, z), 0, (0, 0, -s * a)), Q) for z in (-6.4, -4.4, -2.4, -.4, 1.55)]
    for x0, x1 in ((34.42, 34.68), (45.32, 45.58)): b2(g, x0, x1, 5.18, 5.42, -7.0, 1.7, Q, .02)
    for z in (1.55, -2.4, -6.4):
        b2(g, 34.42, 45.58, 5.40, 5.66, z - .11, z + .11, Q, .02); b2(g, RX - .11, RX + .11, 5.6, 8.45, z - .10, z + .10, Q, .02); b2(g, 45.31, 45.59, .5, 5.2, z - .14, z + .14, Q, .02); b2(g, 45.18, 45.72, -.2, .55, z - .27, z + .27, 'stone', .03); beam(g, (45.42, 4.1, z), (44.35, 5.42, z), .15, .15, Q, .01)
        for s in (-1, 1): beam(g, (RX + s * .1, 5.75, z), (RX + s * 2.6, 6.98, z), .14, .14, Q, .01)
        if z < 0: b2(g, 34.30, 34.56, 3.7, 5.2, z - .13, z + .13, Q, .02); beam(g, (34.5, 4.05, z), (35.6, 5.42, z), .15, .15, Q, .01)
    beam(g, (34.50, 3.95, -.2), (34.55, 5.22, 1.25), .15, .15, Q, .01); b2(g, 34.30, 34.62, 3.6, 5.2, -.45, -.15, Q, .02); beam(g, (45.45, 4.1, 1.45), (45.45, 5.2, .35), .13, .13, Q, .01)
    prism(g, arc(RX, 6.82, .56, 24), 1.71, .06, 'red'); put(g, ring(.56, .045, (RX, 6.82, 1.74), (pi / 2, 0, 0), 24, 6), 'gold'); star(g, RX, 6.82, .44, 1.76, 'gold')
    b2(g, RX + .22, RX + .29, ROPE - .12, 5.45, -5.44, -5.36, 'iron', 0); b2(g, RX - .06, RX + .29, ROPE - .12, ROPE - .04, -5.7, -5.1, 'iron', 0); b2(g, 34.6, 45.4, 5.40, 5.56, -5.5, -5.3, Q, 0)
    for x0, x1 in ((34.32, 38.1), (41.9, 45.4)): b2(g, x0, x1, .5, 5.42, -6.50, -6.36, 'cedar', 0); b2(g, x0, x1, -.1, .55, -6.56, -6.28, 'rubble', 0); b2(g, x0, x1, .55, .63, -6.55, -6.26, 'stone', .02)
    for x in (38.1, 41.9): b2(g, x - .13, x + .13, 0, 5.42, -6.55, -6.27, Q, .02)
    prism(g, [(34.6, 5.5), (45.4, 5.5), (RX, 8.55)], -6.45, .10, 'cedar')
    for x0, x1, y0, y1 in ((35.1, 37.3, 1.15, 2.55), (42.55, 44.85, 1.15, 2.75)):
        for p, q, u, v in ((x0, x1, y0 - .09, y0), (x0, x1, y1, y1 + .09), (x0 - .09, x0, y0 - .09, y1 + .09), (x1, x1 + .09, y0 - .09, y1 + .09)): b2(g, p, q, u, v, -6.37, -6.27, 'timber_light', 0)
    flat('suite_r', [(35.1, 1.15), (37.3, 1.15), (37.3, 2.55), (35.1, 2.55)], -6.345, 'mirror'); [b2(g, x - .02, x + .02, 1.15, 2.55, -6.35, -6.29, 'timber_light', 0) for x in (35.65, 36.2, 36.75)]; b2(g, 35.1, 37.3, 2.02, 2.06, -6.35, -6.29, 'timber_light', 0); b2(g, 34.95, 37.45, .98, 1.06, -6.36, -6.06, 'oak', .01); beam(g, (36.2, 2.98, -6.36), (36.2, 2.76, -6.02), 2.7, .05, 'slate')
    flat(g, [(42.55, 1.15), (44.85, 1.15), (44.85, 2.75), (42.55, 2.75)], -6.35, 'cobalt'); flat(g, [(42.55, 1.15), (44.85, 1.15), (44.85, 1.62), (44.35, 2.02), (44.05, 1.88), (43.55, 2.62), (43.25, 2.30), (43.0, 2.42), (42.55, 1.80)], -6.34, 'porcelain')
    for m, P in (('red', [(43.55, 2.5), (43.68, 2.2), (43.50, 1.95), (43.74, 1.65), (43.60, 1.25)]), ('navy', [(43.02, 2.3), (43.10, 2.0), (42.90, 1.75), (43.06, 1.45), (43.0, 1.25)]), ('black', [(43.62, 2.4), (43.95, 1.8), (44.22, 1.6), (44.2, 1.25)])): ribbon(g, P, .045, -6.33, m)
    for x in (37.1, 42.9): beam(g, (x, 5.05, 1.75), (x, 5.42, 1.62), .025, .025, 'iron'); lantern(g, x, 4.60, 1.75)
ropes(); station(); mast(25.567, ROPE + 7.5, .5, 7); mast(-34, 17, 1.7, 7); mast(-118, 33, 7.4, 6); mast(-205, 48, 18.2, 5); mast(-290, 88, 60, 5)
b2('cableway', 35, 45, 108, 121.5, -353, -342.6, 'rubble', 0); b2('cableway', 35.6, 44.4, 121.5, 127, -352, -343, 'timber', 0); prism('cableway', [(34.4, 126.2), (45.6, 126.2), (40, 130.6)], -347.5, 11.4, 'snow'); b2('cableway', 39.2, 42.2, 121.6, 125.6, -343.1, -342.95, 'black', 0); [b2('cableway', x, x + .8, 123, 123.8, -343.1, -342.85, 'bulb', 0) for x in (36.4, 38.0, 43.0)]
def cap(x, y, z):
    q = random.Random(round(x * 100)); o = [q.uniform(0, 6.28) for _ in range(5)]; tall = q.uniform(1, 1.16); lx, lz = q.uniform(-.014, .014), q.uniform(-.012, .012)
    def wide(a, v): p = 2 + 2.4 * max(0, 1 - v / .16); return (abs(math.sin(a)) ** p + abs(math.cos(a)) ** p) ** (-1 / p) * (1 + .020 * math.sin(2 * a + o[0] + v * 7) + .014 * math.sin(3 * a + o[1] - v * 11) + .008 * math.sin(5 * a + o[2]))
    bm = lathe([(.19, -.026), (.216, -.036), (.232, -.031), (.241, -.016)] + [(.244 * math.cos(t) ** .78, .249 * math.sin(t) ** .94) for t in (pi / 2 * i / 13 for i in range(13))] + [(0, .249)], n=32, fn=wide)
    for v in bm.verts: k = max(v.co.y, 0) / .25; v.co.x += lx * k * k; v.co.z += lz * k * k; v.co.y *= tall * (1 + .05 * k * math.sin(v.co.x * 9 + o[3]) + .04 * k * math.sin(v.co.z * 11 + o[4]))
    return xf(bm, (x, y, z), (0, 0, 0))
def railing(x0, x1, z):
    n = max(1, round((x1 - x0) / 5)); posts = [x0 + (x1 - x0) * i / n for i in range(n + 1)]; g = 'ground'; rod = lambda x, y0, y1, r, k=8: put(g, tube([(x, y0, z), (x, y1, z)], r, k), 'iron')
    for x in posts: b2(g, x - .22, x + .22, 0, 1.22, z - .22, z + .22, 'stone', .03); put(g, cap(x, 1.22, z), 'snow')
    for p, q in zip(posts, posts[1:]):
        a, b, c = p + .20, q - .20, (p + q) / 2; k = 2 * round((q - p - .44) / .38); gap = (q - p - .44) / k
        b2(g, a, b, 0, .075, z - .13, z + .13, 'stone', .02); b2(g, a, b, .070, .095, z - .115, z + .115, 'snow', .011); b2(g, a, b, 1.058, 1.086, z - .025, z + .025, 'iron', .006); b2(g, a, b, 1.084, 1.10, z - .021, z + .021, 'snow', .007)
        for x in (p + .224, q - .224): b2(g, x - .008, x + .008, .995, 1.082, z - .045, z + .045, 'iron', .004)
        for i in range(1, k): rod(p + .22 + gap * i, .07, 1.065, .013 if 2 * i == k else .008)
        put(g, ball(.026, (c, .60, z), (1, 1.25, 1), sub=2), 'brass'); put(g, ball(.020, (c, 1.03, z), sub=2), 'brass')
        for s in (-1, 1): put(g, tube([(c + s * (.098 + (.010 + .050 * i / 18) * math.cos(pi - (1 - i / 18) * 2.5 * pi)), .915 + (.010 + .050 * i / 18) * math.sin(pi - (1 - i / 18) * 2.5 * pi), z) for i in range(19)] + [(c + s * x, y, z) for x, y in ((.036, .85), (.031, .77), (.023, .69), (.014, .62))], .0065, 6), 'iron'); put(g, ball(.013, (c + s * .098, .915, z), sub=1), 'brass')
for x0, x1 in ((-40, -7), (-3, 34)): railing(x0, x1, 15.8)
if __name__ == 'hotel':
    for g, pieces in OUT.items():
        me = bpy.data.meshes.new('hotel|' + g); out = bmesh.new(); slots = []
        for bm, m in pieces:
            if m not in slots: slots.append(m)
            for f in bm.faces: f.material_index = slots.index(m); f.smooth = True
            t = bpy.data.meshes.new('t'); bm.to_mesh(t); bm.free(); out.from_mesh(t); bpy.data.meshes.remove(t)
        bmesh.ops.transform(out, matrix=TO_BLENDER, verts=out.verts); out.to_mesh(me); out.free(); me.set_sharp_from_angle(angle=math.radians(35)); [me.materials.append(mat(s)) for s in slots]; o = bpy.data.objects.new('hotel|' + g, me); bpy.context.collection.objects.link(o); me.calc_loop_triangles(); print('HOTEL', g, len(me.loop_triangles))
    json.dump(PANES, open(os.path.join(HERE, '..', 'src', 'world', 'panes.json'), 'w'))
