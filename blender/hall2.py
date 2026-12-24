from kit import *
import numpy as np
pi, sin, cos = math.pi, math.sin, math.cos; UP = (pi / 2, 0, 0); SIDE = (0, 0, pi / 2)

def S(prof, k=4): return [(max(v.x, 0), v.y) for v in curve([(r, y, 0) for r, y in prof], [1] * len(prof), k)[0]]
def put(P, at=(0, 0, 0), rot=(0, 0, 0), s=(1, 1, 1)): return [(xf(bm, at, rot, s), m) for bm, m in P]
def ccw(P): return P if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(P, P[1:] + P[:1])) > 0 else P[::-1]
def poly(pts, t=.01, at=(0, 0, 0), rot=(0, 0, 0), bevel=0):
    bm = bmesh.new(); P = ccw([tuple(p) for p in pts]); F = [bm.verts.new((*p, t / 2)) for p in P]; bm.faces.new(F)
    if t:
        B = [bm.verts.new((*p, -t / 2)) for p in P]; bm.faces.new(B[::-1]); [bm.faces.new((F[i - 1], B[i - 1], B[i], F[i])) for i in range(len(P))]
        if bevel: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if e.verts[0].co.z == e.verts[1].co.z], offset=bevel, segments=1, affect='EDGES', profile=.5)
    return xf(bm, at, rot)
def inset(P, k):
    P = [Vector(p) for p in ccw([tuple(p) for p in P])]; out = []
    for i, p in enumerate(P):
        a = (p - P[i - 1]).normalized(); b = (P[(i + 1) % len(P)] - p).normalized(); n = Vector((-a.y, a.x)); m = (n + Vector((-b.y, b.x))).normalized(); out.append(p + m * k / max(m.dot(n), .35))
    return [tuple(p) for p in out]
def mould(out, prof, at=(0, 0, 0), rot=(0, 0, 0), shut=True):
    bm = bmesh.new(); L = [[bm.verts.new((*p, z)) for p in inset(out, k)] for k, z in prof]; n = len(out)
    for j in range(0 if shut else 1, len(L)):
        for i in range(n): bm.faces.new((L[j - 1][i - 1], L[j - 1][i], L[j][i], L[j][i - 1]))
    if shut: bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return xf(bm, at, rot)
def rect(w, h, x=0, y=0): return [(x - w / 2, y - h / 2), (x + w / 2, y - h / 2), (x + w / 2, y + h / 2), (x - w / 2, y + h / 2)]
def oval(rx, ry, n=16, x=0, y=0): return [(x + cos(2 * pi * i / n) * rx, y + sin(2 * pi * i / n) * ry) for i in range(n)]
def star(R, r, n=5, x=0, y=0): return [(x + sin(pi * i / n) * (r if i % 2 else R), y + cos(pi * i / n) * (r if i % 2 else R)) for i in range(2 * n)]
def line(P, k): P = [Vector(p) for p in P]; N = [Vector((-(b - a).y, (b - a).x)).normalized() for a, b in zip(P, P[1:])]; N = N[:1] + [(a + b).normalized() for a, b in zip(N, N[1:])] + N[-1:]; return [tuple(p + n * k / 2) for p, n in zip(P, N)] + [tuple(p - n * k / 2) for p, n in list(zip(P, N))[::-1]]
def path(pts, n):
    P = curve(pts, [1] * len(pts), 8)[0] if len(pts) > 2 else [Vector(p) for p in pts]; L = [0]
    for a, b in zip(P, P[1:]): L.append(L[-1] + (b - a).length)
    out, j = [], 0
    for i in range(n + 1):
        s = L[-1] * i / n
        while j < len(P) - 2 and L[j + 1] < s: j += 1
        out.append(P[j].lerp(P[j + 1], (s - L[j]) / max(L[j + 1] - L[j], 1e-9)))
    return out
def wind(P, R, turns, off=0):
    out, up = [], Vector((.13, .2, .97)).normalized()
    for i, p in enumerate(P): t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); s = t.cross(up).normalized(); up = s.cross(t).normalized(); a = off + 2 * pi * turns * i / (len(P) - 1); out.append(p + (s * cos(a) + up * sin(a)) * R)
    return out
def rope(pts, r, pitch=6, per=7, n=5):
    P = path(pts, 60); L = sum((b - a).length for a, b in zip(P, P[1:])); turns = max(L / (r * pitch), 1); P = path(pts, max(int(turns * per), 6)); return [tube(wind(P, r * .5, turns, k * 2 * pi / 3), r * .56, n, smooth=False) for k in range(3)]
def slim(pts, r, n=5, k=3): P, Q = curve([tuple(p) for p in pts], list(r) if isinstance(r, (list, tuple)) else [r] * len(pts), k); return tube(P, Q, n, smooth=False)
def band(pts, w, side=(1, 0, 0), t=.004, smooth=True):
    P = curve(pts, [1] * len(pts), 5)[0] if smooth and len(pts) > 2 else [Vector(p) for p in pts]; e = Vector(side).normalized(); return sheet(lambda u, v: P[round(u * (len(P) - 1))] + e * (v - .5) * w, len(P) - 1, 1, t)
def volute(R, turns, r, at, sx=1, rot=(0, 0, 0), n=6, r2=.4):
    k = int(turns * 12); return xf(tube([(sx * (R * (1 - i / k * .85) * cos(2 * pi * turns * i / k) - R), R * (1 - i / k * .85) * sin(2 * pi * turns * i / k), 0) for i in range(k + 1)], [r * (1 - i / k * r2) for i in range(k + 1)], n, smooth=False), at, rot)
def text(s, size, at=(0, 0, 0), rot=(0, 0, 0), t=0, res=1):
    c = bpy.data.curves.new('t', 'FONT'); c.body = s; c.size = size; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.resolution_u = res; c.extrude = t / 2; o = bpy.data.objects.new('t', c); bm = bmesh.new(); bm.from_mesh(bpy.data.meshes.new_from_object(o)); return xf(bm, at, rot)
def onto(bm, fn):
    for v in bm.verts: v.co = Vector(fn(v.co.x, v.co.y)) + Vector((0, 0, v.co.z))
    return bm
def grid(lo, hi, c, fine=None):
    out = [lo]
    while out[-1] < hi: out.append(out[-1] + (fine[2] if fine and fine[0] <= out[-1] < fine[1] else c))
    return np.array(out)
def smin(a, b, k): t = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - t) + a * t - k * t * (1 - t)
def ell(p, c, r): q = [(p[i] - c[i]) / r[i] for i in range(3)]; a = np.sqrt(sum(v * v for v in q)); return a * (a - 1) / (np.sqrt(sum((v / r[i]) ** 2 for i, v in enumerate(q))) + 1e-9)
def cap(p, a, b, r, s): d = [b[i] - a[i] for i in range(3)]; t = np.clip(sum((p[i] - a[i]) * d[i] for i in range(3)) / sum(v * v for v in d), 0, 1); return np.sqrt(sum((p[i] - a[i] - d[i] * t) ** 2 for i in range(3))) - r - (s - r) * t
def sculpt(f, *ax, soft=1):
    n = [len(a) for a in ax]; G = np.stack(np.meshgrid(*ax, indexing='ij')); D = f(G); A = np.zeros((3, *[m - 1 for m in n])); N = np.zeros([m - 1 for m in n]); cut = lambda M, o: M[tuple(slice(o[i], n[i] - 1 + o[i]) for i in range(3))]
    for a in [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]:
        for x in range(3):
            if a[x]: continue
            e = tuple(v + (i == x) for i, v in enumerate(a)); da, db = cut(D, a), cut(D, e); m = (da < 0) != (db < 0); t = np.where(m, da / np.where(m, da - db, 1), 0); N += m
            for i in range(3): pa, pb = cut(G[i], a), cut(G[i], e); A[i] += m * (pa + (pb - pa) * t)
    on = N > 0; bm = bmesh.new(); idx = np.full(N.shape, -1); idx[on] = range(int(on.sum())); V = [bm.verts.new(p) for p in (A[:, on] / N[on]).T]
    for x in range(3):
        u, v = (x + 1) % 3, (x + 2) % 3; hi = np.roll(D, -1, x); m = (D < 0) != (hi < 0); w = np.indices(D.shape); m &= (w[x] < n[x] - 1) & (w[u] > 0) & (w[v] > 0) & (w[u] < n[u] - 1) & (w[v] < n[v] - 1); eu, ev = np.eye(3, dtype=int)[u], np.eye(3, dtype=int)[v]
        for g in np.argwhere(m): q = [V[idx[tuple(c)]] for c in (g - eu - ev, g - ev, g, g - eu)]; bm.faces.new(q if D[tuple(g)] < 0 else q[::-1])
    for _ in range(soft): bmesh.ops.smooth_vert(bm, verts=bm.verts[:], factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    return bm

@model('double_chandelier')
def f(w, h, d):
    rx, rz, y = w / 2 - .06, d / 2 - .06, -.10; F, D, chains = [], [], {-1: [], 1: []}; E = lambda a, k=1, yy=y: Vector((sin(a) * rx * k, yy, cos(a) * rz * k)); N = 16; H = .95
    for yy in (y - .015, y + .045): F.append((tube([E(2 * pi * i / 44, 1, yy) for i in range(38)], .011, 4, True), 'gold'))
    F += [(tube([(-H, .20, 0), (-H * .6, .12, 0), (0, .26, 0), (H * .6, .12, 0), (H, .20, 0)], [.022, .016, .024, .016, .022]), 'gold'), (lathe(S([(0, .40), (.02, .37), (.05, .30), (.035, .22), (.07, .12), (.09, .02), (.05, -.10), (.02, -.17), (.035, -.21), (0, -.25)], 2), n=12), 'gold')]
    for s in (-1, 1):
        F += [(lathe(S([(0, .46), (.03, .44), (.03, .39), (.085, .32), (.045, .25), (.035, .15), (.06, .09), (.12, .0), (.13, -.08), (.06, -.18), (.035, -.28), (.055, -.38), (.03, -.48), (.03, -.62), (0, -.66)], 2), (s * H, 0, 0), n=14), 'gold'), (ring(.33, .010, (s * H, -.36, 0), n=28, m=5), 'gold'), (ring(.20, .008, (s * H, -.54, 0), n=20, m=5), 'gold')] + [(slim([(s * H, -.40, 0), (s * H + sin(a) * .2, -.42, cos(a) * .2), (s * H + sin(a) * .33, -.36, cos(a) * .33)], .0075, 4), 'gold') for a in (.4, .4 + pi / 2, .4 + pi, .4 + 1.5 * pi)]
        chains[s] = [(ring(.036, .0105, (s * H, .475 + i * .058, 0), (pi / 2, (i % 2) * pi / 2, 0), 12, 6, (1, 1, 1.35)), 'iron') for i in range(5)] + [(lathe([(0, .80), (.13, .795), (.14, .77), (.10, .75), (.04, .735), (.03, .715), (0, .715)], (s * H, 0, 0), n=18), 'gold')]
        for R, yy, n, k in ((.33, -.36, 16, 1.9), (.20, -.54, 10, 2.1), (.09, -.65, 5, 1.8)): D += spin(n, lambda a, i: [(ball(.020, (s * H + sin(a) * R, yy - .048, cos(a) * R), (.8, k, .8), sub=1), 'crystal')])
        for i in range(10): a = 2 * pi * i / 10; D += [(ball(.010, (s * H + sin(a) * (.33 + (.20 - .33) * t), -.37 - .17 * t - .06 * sin(t * pi), cos(a) * (.33 + (.20 - .33) * t)), sub=1), 'crystal') for t in (.25, .5, .75)]
        D += [(ball(.055, (s * H, -.735, 0), sub=2), 'crystal')]
    for i in range(N):
        a = 2 * pi * (i + .5) / N; p = E(a); hx = -H if p.x < -.5 else H if p.x > .5 else 0; o = Vector((hx, 0, 0)); v = Vector((p.x - hx, 0, p.z)); q = E(a + 2 * pi / N)
        F += [(slim([o + v * .10, o + v * .45 + Vector((0, -.22, 0)), o + v * .85 + Vector((0, -.20, 0)), p], .0125, 4), 'gold'), (lathe([(0, 0), (.05, .014), (.056, .034), (.02, .038), (.018, .06)], p + Vector((0, .04, 0)), n=9), 'gold'), (lathe([(.014, .09), (.014, .205), (0, .21)], p, n=7), 'wax'), (lathe([(.006, .208), (.021, .225), (.017, .25), (0, .28)], p, n=8), 'bulb')]
        D += [(ball(.0165, p.lerp(q, t) + Vector((0, -.03 - .13 * sin(t * pi), 0)), sub=1), 'crystal') for t in (.12, .31, .5, .69, .88)] + [(ball(.034, p + Vector((0, -.11, 0)), (.7, 2.1, .7), sub=1), 'crystal'), (ball(.030, p.lerp(q, .5) + Vector((0, -.225, 0)), (.7, 2.0, .7), sub=1), 'crystal')]
        top = Vector((hx, .36 if hx else .30, 0)); D += [(ball(.0145, top.lerp(p + Vector((0, .05, 0)), t) - Vector((0, .13 * sin(t * pi), 0)), sub=1), 'crystal') for t in (.2, .4, .6, .8)]
    return {'left chain': chains[-1], 'right chain': chains[1], 'frame': F, 'drops': D}

@model('crossed_swords')
def f(w, h, d):
    B = []
    for s, z in ((-1, -.008), (1, .012)):
        P = [(lathe([(0, .70), (.016, .62), (.026, .50), (.030, -.29)], n=4, squash=(1, 1, .22)), 'steel'), (box(.007, .60, .0155, (0, .05, 0), .001), 'iron'), (tube([(-.15, -.255, 0), (-.08, -.30, 0), (0, -.295, 0), (.08, -.30, 0), (.15, -.255, 0)], [.010, .011, .015, .011, .010], 8), 'gold'), (box(.075, .035, .034, (0, -.295, 0), .010), 'gold'), (tube([(.075, -.30, .0), (.095, -.38, .0), (.07, -.46, .0), (.01, -.51, 0)], [.009, .008, .007, .008], 6), 'gold'), (lathe(S([(.014, -.31), (.018, -.36), (.0195, -.41), (.016, -.47), (.013, -.50)], 3), n=12), 'leather'), (tube(wind(path([(0, -.315, 0), (0, -.495, 0)], 56), .0195, 7), .0028, 4, smooth=False), 'gold'), (ball(.032, (0, -.528, 0), (1, .95, .62)), 'gold'), (ball(.014, (0, -.528, .016), (1, 1, .6), sub=2), 'red')] + [(ball(.017, (x * .152, -.252, 0), sub=2), 'gold') for x in (-1, 1)]
        B += put(P, (0, -.05, z), (0, 0, s * pi / 4), (-s, 1, 1))
    shield = [(0, -.15), (.055, -.115), (.085, -.06), (.092, .0), (.090, .08), (.045, .075), (0, .10), (-.045, .075), (-.090, .08), (-.092, 0), (-.085, -.06), (-.055, -.115)]; yc = -.05
    return {'hook': [(poly(shield, .012, (0, yc, -.042), bevel=.003), 'iron'), (mould(shield, [(-.004, -.046), (-.004, -.030), (.003, -.026), (.012, -.030), (.012, -.046)], (0, yc, 0)), 'brass'), (tube([(0, yc - .085, -.04), (0, yc - .095, .012), (0, yc - .085, .038), (0, yc - .045, .047), (0, yc - .025, .040)], [.013, .013, .013, .012, .008], 10), 'brass'), (ball(.012, (0, yc - .024, .040), sub=2), 'brass'), (cyl(.022, .012, (0, yc - .085, -.032), UP), 'brass'), (cyl(.013, .012, (0, yc + .062, -.033), UP, n=6), 'brass')], 'blades': B}

@model('oil_painting')
def f(w, h, d):
    y0 = -.08; H = h - .16; z = [-.034]; C = []; X, Y = w / 2 - .112, H / 2 - .112
    def lay(P, m, up=1): z[0] += .0009 * up; C.append((poly(P, 0, (0, y0, z[0])), m))
    def sky(y, m, amp, s): lay([(-X, -Y), (X, -Y)] + [(X - 2 * X * i / 24, y + amp * (sin(i * .5 + s) + .5 * sin(i * 1.3 + s * 2))) for i in range(25)], m)
    r = random.Random(4)
    def strokes(x0, x1, yb, yt, cw, ch, pick):
        z[0] += .0009
        for j in range(int((yt - yb) / ch)):
            for i in range(int((x1 - x0) / cw)):
                x, y = x0 + (i + .5 + .5 * (j % 2)) * cw, yb + (j + .5) * ch; m = pick(x, y); k, q = cw * r.uniform(.34, .5), ch * r.uniform(.28, .48); e = r.uniform(-.2, .2) * ch
                if m and x + k < x1: C.append((poly([(x - k, y - e), (x - k * .4, y + q - e * .4), (x + k * .5, y + q * .8 + e * .5), (x + k, y + e), (x + k * .3, y - q * .9 + e * .3), (x - k * .6, y - q * .7 - e * .6)], 0, (0, y0, z[0])), m))
    lay(rect(2 * X, 2 * Y), 'navy'); hue = ['cheese', 'orange', 'pink', 'plaster', 'stone', 'navy', 'navy']
    for y, m, a, s in ((.225, 'stone', .012, 0), (.165, 'plaster', .012, 2), (.120, 'pink', .010, 4), (.075, 'orange', .008, 1), (.035, 'cheese', .005, 3)): sky(y, m, a, s)
    strokes(-X, X, .01, Y, .085, .015, lambda x, y: hue[min(max(int(y / .046 + r.gauss(0, .55)), 0), 6)] if r.random() < .75 else None)
    lay(oval(.034, .034, 20, -.17, .035), 'cream')
    for n, (x, y, k, m) in enumerate(((-.36, .195, .15, 'stone'), (-.32, .182, .12, 'cream'), (.42, .235, .13, 'stone'), (.40, .224, .10, 'pink'), (-.02, .145, .12, 'cream'), (-.40, .125, .10, 'linen'))): lay([(x - k, y), (x - k * .5, y + .008), (x - k * .1, y + .016), (x + k * .4, y + .010), (x + k, y - .001), (x + k * .3, y - .006), (x - k * .4, y - .005)], m, n < 2)
    lay([(-X, -.02), (-X, .07), (-.50, .11), (-.45, .085), (-.40, .13), (-.34, .08), (-.27, .05), (-.20, .02), (-.08, .045), (.0, .02), (.1, .06), (X, -.02)], 'ice')
    lay([(-X, .07), (-.50, .11), (-.45, .085), (-.40, .13), (-.38, .10), (-.42, .08), (-.47, .055), (-.51, .075), (-X, .05)], 'snow')
    lay([(-.06, -.02), (.02, .06), (.07, .085), (.13, .17), (.17, .20), (.205, .262), (.235, .255), (.27, .19), (.33, .14), (.37, .15), (.44, .08), (.50, .09), (X, .04), (X, -.02)], 'stone')
    lay([(.02, .06), (.07, .085), (.13, .17), (.17, .20), (.205, .262), (.212, .20), (.185, .165), (.19, .12), (.14, .10), (.13, .05), (.08, .06), (.05, .03)], 'snow'); lay([(.235, .255), (.27, .19), (.262, .16), (.245, .185), (.232, .215)], 'snow', 0); lay([(.33, .14), (.37, .15), (.40, .115), (.375, .10), (.36, .12)], 'snow', 0); lay([(.205, .262), (.212, .20), (.185, .165), (.19, .12), (.21, .13), (.225, .19), (.235, .255)], 'cream')
    T = [(-X, -.06)]; x = -X
    while x < X - .03: k = r.uniform(.022, .036); q = .018 + .030 * abs(sin(x * 6 + .8)) + r.uniform(0, .018); T += [(x + k * .1, -.01), (x + k / 2, q), (x + k * .9, -.01)]; x += k
    lay(T + [(X, 0), (X, -.06)], 'needle')
    lay(rect(.115, .05, -.385, .028), 'cream'); lay([(-.45, .05), (-.435, .072), (-.335, .072), (-.32, .05)], 'red')
    for q in (-.44, -.33): lay(rect(.022, .085, q, .04), 'cream'); lay([(q - .015, .08), (q, .118), (q + .015, .08)], 'red', 0)
    for i in range(5): lay(rect(.009, .013, -.42 + i * .018, .034), 'orange', i == 0)
    lay([(-X, -.03), (X, -.03), (X, -Y), (-X, -Y)], 'navy'); lay([(.04, -.03), (.36, -.03), (.29, -.08), (.22, -.145), (.17, -.10), (.10, -.07)], 'stone'); lay([(.09, -.035), (.20, -.035), (.215, -.12), (.17, -.085)], 'plaster'); strokes(-X, X, -.20, -.03, .075, .011, lambda x, y: 'needle' if y > -.055 else r.choice(('cobalt', 'navy', None, None)) if abs(x + .17) > .11 else r.choice(('orange', 'pink', None)))
    for i in range(9): k = r.uniform(.03, .075) * (1 - i * .05); lay([(-.17 - k, -.045 - i * .020), (-.17, -.041 - i * .020), (-.17 + k, -.045 - i * .020), (-.17, -.050 - i * .020)], ('cheese', 'orange', 'cream')[i % 3], i == 0)
    lay([(-X, -Y), (X, -Y), (X, -.075), (.47, -.09), (.40, -.105), (.30, -.150), (.20, -.175), (.05, -.20), (-.10, -.25), (-.25, -.262), (-.40, -.235), (-X, -.20)], 'leaf'); lay([(-X, -Y), (X, -Y), (X, -.15), (.42, -.175), (.28, -.225), (.10, -.262), (-.15, -.285), (-X, -.262)], 'green'); strokes(-X, X, -Y, -.205, .030, .016, lambda x, y: r.choice(('leaf', 'needle', 'green', 'lime', None, None)) if y < -.262 + .1 * max(x, 0) else None)
    k, sx, sy = .30, .34, -.095; G = lambda P: [(sx + x * k, sy + y * k) for x, y in P]
    lay(G([(.30, .15), (.27, -.05), (.25, -.22), (.21, -.22), (.21, -.02), (.18, .2)]), 'black'); lay(G([(-.05, .2), (-.04, .0), (-.03, -.23), (-.07, -.23), (-.09, .0), (-.14, .2)]), 'black')
    for P in ([(-.30, .77), (-.22, .92), (-.24, 1.08), (-.34, 1.18)], [(-.23, .93), (-.12, 1.02)], [(-.24, 1.04), (-.14, 1.14)], [(-.29, .80), (-.40, .88)], [(-.33, .77), (-.42, .94), (-.50, 1.0), (-.50, 1.14)], [(-.42, .94), (-.40, 1.08)], [(-.36, .84), (-.48, .84)]): lay(G(line(P, .028)), 'bone', .3)
    lay(G([(-.52, .62), (-.42, .71), (-.33, .79), (-.24, .82), (-.26, .73), (-.17, .55), (-.05, .47), (.15, .44), (.34, .46), (.41, .38), (.38, .22), (.41, .08), (.36, -.08), (.38, -.26), (.32, -.26), (.31, -.06), (.31, .08), (.22, .18), (.05, .20), (-.09, .17), (-.10, .0), (-.11, -.26), (-.16, -.26), (-.165, .02), (-.21, .20), (-.29, .32), (-.33, .50), (-.43, .57), (-.51, .57)]), 'fur'); lay(G([(-.30, .74), (-.24, .60), (-.18, .50), (-.05, .455), (.15, .425), (.34, .445), (.36, .40), (.15, .37), (-.08, .39), (-.22, .45), (-.29, .56)]), 'orange')
    R = [(x, y + y0) for x, y in rect(w, H)]; fr = [(mould(R, [(0, -.04), (0, -.005), (.012, .010), (.024, .006), (.036, .026), (.054, .036), (.074, .030), (.084, .012), (.100, .006), (.116, .004), (.120, -.006), (.120, -.04)]), 'gold')]
    for i in range(38): fr += [(ball(.0085, (-w / 2 + .095 + i * (w - .19) / 37, y0 + s * (H / 2 - .093), .010), sub=1), 'gold') for s in (-1, 1)]
    for i in range(1, 19): fr += [(ball(.0085, (s * (w / 2 - .093), y0 - H / 2 + .095 + i * (H - .19) / 19, .010), sub=1), 'gold') for s in (-1, 1)]
    acan = [(0, -.012), (.030, -.026), (.055, -.018), (.075, -.024), (.105, -.012), (.150, 0), (.105, .012), (.075, .024), (.055, .018), (.030, .026), (0, .012)]
    for sx in (-1, 1):
        for sy in (-1, 1): c = (sx * (w / 2 - .055), y0 + sy * (H / 2 - .055), .030); fr += [(poly(acan, .012, c, (0, 0, q), .004), 'gold') for q in (pi if sx > 0 else 0, -sy * pi / 2)] + [(ball(.034, c, (1, 1, .5), sub=2), 'gold')]
    fr += [(poly([(x * .8, y * .9) for x, y in acan], .012, (0, y0 + s * (H / 2 - .055), .030), (0, 0, q), .004), 'gold') for s in (1,) for q in (0, pi)] + [(ball(.024, (0, y0 + H / 2 - .055, .032), (1, 1, .5), sub=2), 'gold')]
    fr += [(box(.24, .040, .010, (0, y0 - H / 2 + .055, .036), .003), 'brass'), (text('THE LAST STAG', .024, (0, y0 - H / 2 + .055, .0415)), 'black')]; t = y0 + H / 2 - .01
    return {'wire': [(tube([(-.44, t, -.01), (-.03, h / 2 - .03, .0)], .0055, 6), 'steel'), (tube([(.44, t, -.01), (.03, h / 2 - .03, .0)], .0055, 6), 'steel'), (tube([(-.03, h / 2 - .03, 0), (0, h / 2 - .018, 0), (.03, h / 2 - .03, 0)], .0055, 6), 'steel'), (box(.034, .055, .010, (0, h / 2 - .025, -.022), .004), 'brass'), (tube([(0, h / 2 - .045, -.02), (0, h / 2 - .043, .008), (0, h / 2 - .015, .012)], .007, 7), 'brass')] + [(ring(.018, .005, (x, t + .012, -.005), UP, 14, 6), 'brass') for x in (-.44, .44)], 'frame': fr, 'canvas': C}

@model('mirror')
def f(w, h, d):
    b, top, sh = -h / 2, h / 2 - .235, .28; A = [(w / 2, b), (w / 2, sh)] + [(cos(pi * i / 18) * w / 2, sh + sin(pi * i / 18) * (top - sh)) for i in range(1, 18)] + [(-w / 2, sh), (-w / 2, b)]
    F = [(mould(A, [(0, -.03), (0, .0), (.012, .012), (.022, .008), (.034, .024), (.052, .030), (.070, .020), (.078, .004), (.090, .008), (.096, .0), (.096, -.03)]), 'gold')]
    I = inset(A, .022); F += [(ball(.008, (*p, .014), sub=1), 'gold') for p in [Vector(I[i]).lerp(Vector(I[(i + 1) % len(I)]), t / k) for i in range(len(I)) for k in [max(1, round((Vector(I[(i + 1) % len(I)]) - Vector(I[i])).length / .035))] for t in range(k)]]
    cy = top - .02; F += [(poly([(0, -.014), (.05, -.026), (.10, -.018), (.15, 0), (.10, .018), (.05, .026), (0, .014)], .016, (0, cy, .022 + .002 * (i % 2)), (0, 0, pi / 2 + (i - 3) * .42), .005), 'gold') for i in range(7)] + [(ball(.036, (0, cy, .028), (1, 1, .5), sub=2), 'gold')]
    for s in (-1, 1): F += [(volute(.05, 1.4, .013, (s * .30, cy - .055, .024), s), 'gold'), (tube([(s * .04, cy - .01, .024), (s * .14, cy + .03, .024), (s * .23, cy - .005, .024), (s * .30, cy - .055, .024)], [.009, .012, .013, .013], 6), 'gold')] + [(poly([(0, -.012), (.05, -.026), (.13, 0), (.05, .026), (0, .012)], .014, (s * (w / 2 - .055), b + .055, .026), (0, 0, (pi / 2 if s > 0 else pi / 2) + s * a), .004), 'gold') for a in (0, pi / 4, pi / 2)] + [(ball(.028, (s * (w / 2 - .055), b + .055, .030), (1, 1, .5), sub=2), 'gold')]
    return {'hook': [(cyl(.055, .012, (0, h / 2 - .052, -.022), UP, n=28), 'steel'), (ring(.046, .005, (0, h / 2 - .052, -.014), UP, 24, 6), 'chrome'), (tube([(0, h / 2 - .050, -.02), (0, h / 2 - .074, .018), (0, h / 2 - .062, .040), (0, h / 2 - .026, .042)], [.013, .013, .012, .007], 8), 'steel'), (ring(.036, .0075, (0, h / 2 - .104, .014), UP, 20, 6, (1, 1, 1.15)), 'steel')], 'glass': [(poly(inset(A, .13), 0, (0, 0, .002)), 'mirror'), (mould(A, [(.092, -.01), (.092, -.007), (.13, .002), (.13, -.01)]), 'mirror')], 'frame': F}

@model('marble_bust')
def f(w, h, d):
    def head(p):
        q = [np.abs(p[0]), p[1], p[2]]; f = smin(ell(p, (0, .045, -.015), (.080, .088, .099)), ell(p, (0, -.030, .018), (.062, .088, .076)), .035); f = smin(f, ell(p, (0, -.106, .062), (.027, .021, .024)), .022); f = smin(f, ell(q, (.044, -.022, .060), (.022, .020, .022)), .028); f = smin(f, cap(q, (.050, .032, .070), (.010, .029, .089), .010, .010), .014)
        f = -smin(-f, ell(q, (.031, .008, .100), (.019, .013, .018)), .012); f = smin(f, ell(q, (.031, .008, .073), (.0165, .0125, .0145)), .003); f = smin(f, cap(p, (0, .026, .086), (0, -.026, .115), .0085, .0140), .009); f = smin(f, ell(q, (.0135, -.031, .100), (.0095, .0085, .011)), .006)
        f = smin(f, ell(p, (0, -.075, .086), (.022, .0085, .013)), .006); f = smin(f, ell(q, (.082, -.002, -.008), (.010, .031, .020)), .007); return smin(f, cap(p, (0, -.06, -.022), (0, -.24, -.012), .052, .062), .025)
    def chest(p):
        f = smin(cap(p, (-.155, -.075, -.015), (.155, -.075, -.015), .072, .072), ell(p, (0, -.13, .02), (.175, .13, .105)), .05); return np.maximum(smin(f, cap(p, (0, -.005, -.016), (0, -.10, -.012), .052, .10), .05), -(p[1] + .185 - .55 * p[0] * p[0]))
    T = [(sculpt(head, grid(-.105, .105, .0150, (-.052, .052, .0084)), grid(-.215, .16, .0165, (-.118, .045, .0082)), grid(-.14, .14, .0160, (.05, .14, .0088))), 'marble')]
    for s in (-1, 1): T += [(slim([(s * x, y, z) for x, y, z in P], r, 6, 4), 'marble') for P, r in (([(.001, -.048, .112), (.020, -.053, .110), (.044, -.064, .092), (.064, -.054, .072), (.068, -.036, .066)], [.007, .0125, .010, .0055, .002]), ([(.010, .032, .096), (.030, .041, .090), (.054, .030, .068)], [.0045, .0065, .003]), ([(.013, .008, .088), (.031, .020, .0895), (.049, .007, .074)], [.002, .0035, .002]))]
    C = Vector((0, .045, -.015)); crown = Vector((.01, .13, -.045))
    for k, (n, e0, r0) in enumerate(((18, .10, .0145), (11, .62, .0165))):
        for i in range(n):
            a = 2 * pi * (i + .5 * k) / n; e = e0 + .42 * max(cos(a), -.2) * (1 - k * .5) - .16 * abs(sin(a)); tip = C + Vector((sin(a + .10) * cos(e) * .087, sin(e) * .094, cos(a + .10) * cos(e) * .106)); em = (e + 1.35) / 2; m = C + Vector((sin(a - .12) * cos(em) * .090, sin(em) * .097, cos(a - .12) * cos(em) * .109)); T.append((slim([crown, m, tip], [r0 * .8, r0 * 1.25, .004]), 'marble'))
    bay = [(0, -.002), (.016, -.0085), (.032, -.008), (.056, 0), (.032, .008), (.016, .0085), (0, .002)]
    for s in (-1, 1):
        for i in range(9): a = s * (2.95 - i * .33); T += [(poly([(-s * x, y) for x, y in bay], .003, (sin(a) * .103, .084 + .016 * cos(a) + q * .004, -.017 + cos(a) * .118), (0, a - s * .32, -s * (q * .66 + .10))), 'gold') for q in (-1, 1)]
    T.append((ring(1, .004, (0, .084, -.017), (-.15, 0, 0), 32, 5, (.101, 1, .116)), 'gold')); o = Vector((0, -.10, -.01))
    def toga(u, v):
        az, el = math.radians(120 - 185 * u), math.radians(44 - 62 * u - (v - .5) * 50); q = Vector((sin(az) * cos(el), sin(el), cos(az) * cos(el))); lo, hi = 0, .4
        for _ in range(16): m = (lo + hi) / 2; lo, hi = (m, hi) if chest(np.array(o + q * m).reshape(3, 1))[0] < 0 else (lo, m)
        return o + q * (lo - .005 + .013 * min(1, 5 * sin(v * pi)) + .013 * abs(sin(v * 5 * pi)) ** .8 * min(1, 3 * sin(v * pi)))
    B = [(sculpt(chest, grid(-.26, .26, .026), grid(-.215, .085, .024), grid(-.17, .18, .026)), 'marble'), (sheet(toga, 16, 25, .004), 'marble')]; b = -h / 2
    return {'head': put(T, (0, h / 2 - .142, .02), (.04, .32, 0)) + put(B, (0, h / 2 - .315, 0)), 'base': [(box(.34, .045, .34, (0, b + .0225, 0), .008), 'ebony'), (lathe(S([(.135, b + .045), (.138, b + .062), (.118, b + .072), (.070, b + .088), (.054, b + .115), (.052, b + .145), (.072, b + .165), (.088, b + .178), (.088, b + .20)], 2), n=28), 'marble'), (box(.18, .030, .006, (0, b + .0225, .171), .002), 'brass'), (text('OUR FOUNDER', .020, (0, b + .0225, .1745)), 'black')]}

@model('plinth')
def f(w, h, d):
    b, t = -h / 2, h / 2; fl = lambda a, y: 1 - .055 * max(0, cos(a * 18)) ** .6
    return {'column': [(box(w, .08, d, (0, b + .04, 0), .010), 'marble'), (box(w - .06, .045, d - .06, (0, b + .10, 0), .010), 'marble'), (lathe(S([(.205, b + .12), (.215, b + .14), (.205, b + .16), (.180, b + .168), (.178, b + .180), (.192, b + .192), (.188, b + .208), (.170, b + .215)], 2), n=40), 'marble'), (lathe([(.165, b + .21), (.163, b + .24), (.150, b + .60), (.140, t - .24), (.140, t - .225)], n=108, fn=fl), 'marble'), (ring(.149, .009, (0, t - .222, 0), n=40, m=7), 'gold')],
        'top': [(lathe(S([(.140, t - .225), (.142, t - .18), (.152, t - .15), (.195, t - .115), (.212, t - .10), (.205, t - .09)], 3), n=40), 'marble')] + spin(12, lambda a, i: [(leaf(.115, .075, (sin(a) * .136, t - .215, cos(a) * .136), a, 1.42, .75), 'marble')]) + [(box(w - .05, .03, d - .05, (0, t - .080, 0), .008), 'marble'), (box(w, .065, d, (0, t - .0325, 0), .012), 'marble')] + [(ball(.0135, ((i - 7.5) * .0275 if k % 2 else s * (w / 2 - .022), t - .080, s * (d / 2 - .022) if k % 2 else (i - 7.5) * .0275), sub=1), 'marble') for k in (0, 1) for s in (-1, 1) for i in range(16)]}

@model('cello')
def f(w, h, d):
    y0 = -h / 2 + .125; lo = curve([(0, 0, 0), (.10, .004, 0), (.178, .040, 0), (.215, .11, 0), (.212, .19, 0), (.182, .255, 0), (.170, .288, 0)], [1] * 7, 3)[0]; mid = curve([(.176, .294, 0), (.142, .315, 0), (.122, .365, 0), (.122, .415, 0), (.138, .455, 0), (.164, .472, 0)], [1] * 6, 3)[0]; up = curve([(.156, .480, 0), (.166, .530, 0), (.170, .590, 0), (.148, .660, 0), (.095, .705, 0), (.045, .722, 0), (0, .728, 0)], [1] * 7, 3)[0]
    half = [(v.x, v.y) for v in lo + mid + up]; O = half + [(-x, y) for x, y in half[-2:0:-1]]; cy = .37; Z = .058
    So = [Vector(p) for p in O]
    for _ in range(14): So = [(So[i - 1] + So[i] * 2 + So[(i + 1) % len(So)]) / 4 for i in range(len(So))]
    arch = ((1, -.006), (1.0, .0), (.975, .004), (.93, .002), (.80, .012), (.55, .021), (.28, .026))
    def lift(x, y): a = math.atan2(x, y - cy); q = min(So, key=lambda p: abs((math.atan2(p.x, p.y - cy) - a + pi) % (2 * pi) - pi)); return float(np.interp(math.hypot(x, y - cy) / math.hypot(q.x, q.y - cy), [k for k, _ in arch[:0:-1]], [z for _, z in arch[:0:-1]]))
    def dome(z, s):
        bm = bmesh.new(); R = [[bm.verts.new((p[0] * k, cy + (p[1] - cy) * k, z + s * q)) for a, c in zip(O, So) for p in (Vector(a).lerp(c, min(1, (1 - k) * 4)),)] for k, q in arch]; n = len(O)
        for a, c in zip(R, R[1:]): [bm.faces.new((a[i - 1], a[i], c[i], c[i - 1])) for i in range(n)]
        bm.faces.new(R[-1]); bm.faces.new(R[0][::-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return xf(bm, (0, y0, 0), (0, 0, 0))
    B = [(dome(Z, 1), 'oak'), (dome(-Z, -1), 'oak'), (poly(inset(O, .007), 2 * Z - .006, (0, y0, 0)), 'walnut')] + [(tube([(x * .955, y0 + cy + (y - cy) * .955, Z + .0035) for x, y in O], .0016, 4, True), 'ebony')]
    ff = lambda x, y, r=0: (x, y0 + y, Z + lift(abs(x), y) + r)
    for s in (-1, 1): B += [(tube([ff(s * x, y) for x, y in ((.046, .428), (.052, .440), (.060, .428), (.064, .400), (.070, .365), (.076, .330), (.080, .302), (.088, .290), (.094, .302))], [.0030, .0042, .0048, .0055, .0062, .0055, .0048, .0042, .0030], 6, smooth=False), 'black'), (cyl(.0090, .005, ff(s * .047, .427, .001), UP, n=12), 'black'), (cyl(.0105, .005, ff(s * .092, .304, .001), UP, n=12), 'black')]
    B += [(poly([(-.046, 0), (-.030, 0), (-.022, .022), (-.008, .030), (0, .022), (.008, .030), (.022, .022), (.030, 0), (.046, 0), (.040, .040), (.045, .066), (.022, .084), (0, .089), (-.022, .084), (-.045, .066), (-.040, .040)], .009, (0, y0 + .355, Z + .022), UP, .002), 'pine'), (poly([(-.014, .055), (.014, .055), (.034, .235), (.024, .245), (-.024, .245), (-.034, .235)], .016, (0, y0, Z + .045), (-.22, 0, 0), .005), 'ebony'), (tube([(0, y0 + .060, Z + .034), (0, y0 + .010, Z + .010), (0, y0 - .012, .03)], .004, 6), 'black')]
    fb = lambda y: Z + .028 + (.70 - y) * .125 + .018; ya, yb = .455, 1.01; bm = box(.050, yb - ya, .016, bevel=.005)
    for v in bm.verts: t = v.co.y / (yb - ya) + .5; v.co.x *= 1.22 - .58 * t; v.co.z += fb(ya + (yb - ya) * t) - .006 * (v.co.x / .03) ** 2 * (v.co.z > 0); v.co.y += y0 + (ya + yb) / 2
    B += [(bm, 'ebony'), (tube([(0, y0 + .700, .000), (0, y0 + .728, .032), (0, y0 + .79, fb(.79) - .022), (0, y0 + .92, fb(.92) - .020), (0, y0 + 1.03, fb(1.02) - .018)], [.030, .026, .019, .0165, .019], 12), 'oak'), (box(.034, .010, .012, (0, y0 + 1.012, fb(1.01) + .003), .002), 'bone')]
    ye = y0 + 1.02; zb = fb(1.02) - .018; B += [(box(.042, .125, .034, (0, ye + .055, zb - .012), .007, (-.20, 0, 0), taper=.78), 'oak'), (box(.018, .095, .010, (0, ye + .055, zb + .006), .002, (-.20, 0, 0)), 'black')]
    sc = [(0, ye + .112 + .030 * (1 - i / 34 * .84) * sin(-.9 + i * .36), zb - .034 + .030 * (1 - i / 34 * .84) * cos(-.9 + i * .36)) for i in range(35)]
    B += [(tube([(s * (.010 + .013 * (i / 34)), p[1], p[2]) for i, p in enumerate(sc)], [.0085 * (1 - i / 34 * .45) for i in range(35)], 7, smooth=False), 'oak') for s in (-1, 1)] + [(cyl(.024, .020, (0, ye + .112, zb - .034), SIDE, n=18), 'oak'), (cyl(.008, .054, (0, ye + .112, zb - .034), SIDE, n=12), 'walnut')]
    for i, s in enumerate((1, -1, 1, -1)): yy, zz = ye + .018 + i * .022, zb - .003 - i * .0045; B += [(cyl(.0055, .075, (s * .022, yy, zz), SIDE, n=8), 'ebony'), (ball(.014, (s * .070, yy, zz), (1.1, .9, .45), sub=2), 'ebony')]
    st = [(tube([(x * .55, y0 + .243, Z + .066), (x, y0 + .355, Z + .022 + .088 - abs(x) * .16), (x * .52, y0 + 1.012, fb(1.01) + .011), (x * .30, ye + .03 + abs(x) * 2, zb + .006)], .0019, 5, smooth=False), 'steel') for x in (-.024, -.008, .008, .024)]
    return {'strings': st, 'spike': [(lathe([(.017, 0), (.022, .012), (.020, .03), (.012, .034)], (0, y0 + .010, 0), (pi, 0, 0), n=16), 'ebony'), (cyl(.012, .022, (0, y0 - .032, 0), n=14), 'brass'), (cyl(.0075, .10, (0, y0 - .075, 0), n=10, r2=.0075), 'steel'), (lathe([(0, -.125), (.012, -.118), (.013, -.105), (.008, -.098)], (0, y0, 0), n=12), 'rubber')], 'body': B}

@model('music_stand')
def f(w, h, d):
    b = -h / 2; P = spin(3, lambda a, i: [(tube([(sin(a) * .015, b + .20, cos(a) * .015), (sin(a) * .07, b + .16, cos(a) * .07), (sin(a) * .15, b + .05, cos(a) * .15), (sin(a) * .20, b + .015, cos(a) * .20), (sin(a) * .225, b + .03, cos(a) * .225)], [.010, .011, .010, .009, .007], 8), 'brass'), (ball(.013, (sin(a) * .20, b + .012, cos(a) * .20), (1, .9, 1), sub=2), 'rubber')], .0)
    P += [(lathe(S([(0, b + .11), (.012, b + .125), (.026, b + .15), (.018, b + .18), (.028, b + .21), (.030, b + .24), (.016, b + .27), (.013, b + .30), (.012, b + .54), (.022, b + .56), (.024, b + .60), (.016, b + .62)], 3), n=16), 'brass'), (cyl(.0085, .36, (0, b + .76, 0), n=12), 'steel'), (cyl(.007, .05, (.034, b + .585, 0), SIDE, n=8), 'brass'), (ball(.017, (.062, b + .585, 0), (.6, 1, 1), sub=2), 'brass')]; T = (0, h / 2 - .185, .010); Q = (-.42, 0, 0); W, H = w, .36
    desk = [(mould(rect(W, H), [(0, -.008), (0, .008), (.018, .008), (.018, -.008)]), 'brass'), (box(W, .014, .055, (0, -H / 2 + .006, .024), .004), 'brass'), (box(W, .022, .008, (0, -H / 2 + .014, .050), .003), 'brass'), (box(.014, H - .02, .012, (0, 0, -.002), .002), 'brass'), (cyl(.020, .07, (0, -.09, -.022), SIDE, n=14), 'brass')] + [(tube([(s * .02, -.15, 0), (s * .11, -.12, 0), (s * .15, -.02, 0), (s * .085, .07, 0), (s * .12, .145, 0), (s * .17, .15, 0)], [.007, .008, .008, .007, .006, .006], 6), 'brass') for s in (-1, 1)] + [(volute(.028, 1.3, .006, (s * .17, .15, 0), -s, n=5), 'brass') for s in (-1, 1)] + [(cyl(.0025, .25, (x, -.01, 0), n=5), 'brass') for x in (-.06, -.03, .03, .06)] + [(box(.19, .012, .012, (0, .115, 0), .003), 'brass')]
    M = []; r = random.Random(3); pw, ph = .205, .285
    for s in (-1, 1):
        pg = lambda x, y, s=s: (s * .004 + x, -H / 2 + .014 + ph / 2 + y, .014 + .030 * (abs(x) / pw) ** 3 * (.4 + max(y / ph + .5, 0)) + (.012 if s < 0 else .006) * sin(abs(x) / pw * pi)); mk = lambda P2: onto(poly(P2, 0, (0, 0, .0022)), pg)
        M += [(sheet(lambda u, v: pg(s * u * pw, (v - .5) * ph), 8, 5, .0015), 'paper')]
        if s > 0: M += [(sheet(lambda u, v: tuple(np.array(pg(u * pw * .985, (v - .5) * ph * .985)) + (.006 * u, .010, -.004)), 6, 3, .0015), 'cream')]
        if s < 0: M += [(onto(text('Danse Macabre', .024, (-pw / 2, ph / 2 - .022, .0022)), pg), 'black')]
        for k in range(5):
            y1 = ph / 2 - (.062 if s < 0 else .034) - k * .050
            if y1 < -ph / 2 + .03: continue
            for l in range(5): M += [(mk(rect(pw * .215, .0010, s * pw * (.14 + .24 * q), y1 - l * .0055)), 'black') for q in range(4)]
            for n in range(8): x = s * pw / 2 + (n - 3.5) * pw * .108 + r.uniform(-.003, .003); y2 = y1 - r.randint(0, 8) * .00275; e = 1 if y2 < y1 - .011 else -1; M += [(mk(oval(.0044, .0030, 8, x, y2)), 'black'), (mk(rect(.0012, .018, x + e * .0037, y2 + e * .009)), 'black')] + ([(mk([(x + e * .0037, y2 + e * .018), (x + e * .0037, y2 + e * .0145), (x + e * .0037 + .020, y2 + e * .0165), (x + e * .0037 + .020, y2 + e * .020)]), 'black')] if n % 3 == 0 else [])
    return {'pole': P + put(desk, T, Q), 'sheet music': put(M, T, Q)}

def tassel(at, k=1, m='gold'): return [(ball(.030 * k, at, sub=2), m), (lathe([(.018 * k, 0), (.026 * k, -.012 * k), (.022 * k, -.03 * k), (.038 * k, -.10 * k), (.044 * k, -.15 * k), (0, -.145 * k)], (at[0], at[1] - .02 * k, at[2]), n=18, fn=lambda a, y: 1 + .10 * sin(a * 9) * (y < -.05 * k)), m)]
def holed(W, H, r, t, at=(0, 0, 0), n=32):
    bm = bmesh.new(); A = [2 * pi * i / n for i in range(n)]; O = [Vector((cos(a), sin(a))) * min(W / 2 / max(abs(cos(a)), 1e-6), H / 2 / max(abs(sin(a)), 1e-6)) for a in A]
    for c in rect(W, H): c = Vector(c); q = math.atan2(c.y, c.x) % (2 * pi); O[min(range(n), key=lambda i: abs(A[i] - q))] = c
    R = [[bm.verts.new((*p, 0)) for p in O], [bm.verts.new((cos(a) * r, sin(a) * r, 0)) for a in A], [bm.verts.new((cos(a) * r, sin(a) * r, -t)) for a in A]]
    for a, b in zip(R, R[1:]): [bm.faces.new((a[i - 1], a[i], b[i], b[i - 1])) for i in range(n)]
    return xf(bm, at, (0, 0, 0))

@model('gramophone')
def f(w, h, d):
    b = -h / 2; W = .42; B = [(box(W + .05, .035, W + .05, (0, b + .0175, 0), .008), 'walnut'), (box(W, .13, W, (0, b + .10, 0), .006), 'walnut'), (box(W + .045, .022, W + .045, (0, b + .172, 0), .008), 'walnut'), (box(W + .01, .012, W + .01, (0, b + .189, 0), .005), 'oak')] + [(ball(.022, (x * .20, b + .006, z * .20), (1, .6, 1), sub=2), 'brass') for x in (-1, 1) for z in (-1, 1)] + [(cyl(.014, .125, (x * W / 2, b + .10, z * W / 2), n=12), 'brass') for x in (-1, 1) for z in (-1, 1)]
    B += [(box(.32, .085, .008, (0, b + .10, W / 2 + .002), .003), 'oak'), (mould(rect(.32, .085), [(0, 0), (0, .006), (.007, .006), (.007, 0)], (0, b + .10, W / 2 + .003)), 'brass'), (poly(star(.030, .013, 8), .004, (0, b + .10, W / 2 + .008), bevel=.001), 'brass')] + [(volute(.022, 1.3, .0035, (s * .10, b + .10, W / 2 + .008), -s, n=5), 'brass') for s in (-1, 1)] + [(tube([(s * .03, b + .10, W / 2 + .008), (s * .065, b + .115, W / 2 + .008), (s * .10, b + .10, W / 2 + .008)], .0035, 5), 'brass') for s in (-1, 1)]
    B += [(cyl(.165, .012, (0, b + .203, .02), n=40), 'brass'), (cyl(.158, .007, (0, b + .2125, .02), n=40, bevel=.002), 'black'), (cyl(.052, .002, (0, b + .217, .02), n=24, bevel=.0005), 'red'), (cyl(.005, .018, (0, b + .222, .02), n=8), 'chrome')] + [(ring(r, .0012, (0, b + .2162, .02), n=36, m=4), 'rubber') for r in (.075, .10, .125, .148)]
    B += [(cyl(.018, .010, (W / 2 + .004, b + .095, .05), SIDE, n=14), 'brass'), (tube([(W / 2, b + .095, .05), (W / 2 + .045, b + .095, .05), (W / 2 + .056, b + .087, .05), (W / 2 + .058, b + .03, .10)], .007, 8, smooth=False), 'steel'), (cyl(.013, .045, (W / 2 + .072, b + .03, .10), SIDE, n=12), 'ebony')]
    t = .40; ax = Vector((0, sin(t), cos(t))); m = Vector((0, h / 2 - .245, .155)); th = m - ax * .33; pet = lambda a, y: 1 + .075 * max(0, y / .33) ** 4 * (abs(cos(a * 4)) - .55); pr = S([(.024, 0), (.032, .08), (.050, .16), (.085, .23), (.150, .288), (.225, .322), (.258, .326)], 2)
    horn = [(lathe([(0, .01)] + pr + [(.262, .332), (.255, .333), (.222, .330), (.145, .296), (.079, .238), (.045, .168), (.027, .088), (.018, .03), (0, .03)], th, (pi / 2 - t, 0, 0), 48, fn=pet), 'brass')]
    for i in range(8):
        a = pi / 8 + i * pi / 4; q = Matrix.Rotation(pi / 2 - t, 3, 'X'); horn += [(tube([th + q @ Vector((sin(a) * r * pet(a, y), y + .002, cos(a) * r * pet(a, y))) for r, y in ((.047, .169), (.081, .239), (.147, .297), (.224, .331), (.256, .334))], [.001, .002, .003, .003, .002], 5), 'gold')]
    horn += [(tube([(.060, b + .262, .050), (.055, b + .278, -.02), (.02, b + .285, -.13), (0, b + .30, -.185), (0, b + .36, -.205), th - ax * .03, th + ax * .02], [.010, .012, .015, .018, .021, .024, .025], 12), 'brass'), (ring(.027, .006, th, (pi / 2 - t, 0, 0), 18, 6), 'gold'), (box(.035, .13, .030, (0, b + .24, -.205), .006), 'iron'), (ring(.026, .007, (0, b + .30, -.19), (.3, 0, 0), 16, 6), 'iron')]
    return {'horn': horn, 'needle': [(cyl(.032, .020, (.074, b + .262, .056), SIDE, n=22), 'chrome'), (ring(.030, .004, (.085, b + .262, .056), SIDE, 20, 5), 'steel'), (cyl(.016, .006, (.087, b + .262, .056), SIDE, n=12), 'gold'), (tube([(.080, b + .240, .060), (.080, b + .217, .070)], [.0055, .0018], 7), 'steel'), (cyl(.004, .024, (.090, b + .240, .061), SIDE, n=8), 'steel'), (ball(.007, (.104, b + .240, .061), sub=1), 'steel')], 'box': B}

@model('speaker_stack')
def f(w, h, d):
    b = -h / 2; W, D, zf = .72, .58, .23; cab, cone = [], []
    def drum(x, y, r, m='copper'):
        cone.extend([(lathe([(0, -.074), (r * .5, -.074), (r * 1.12, -.006), (r * 1.13, .006), (r * 1.08, .013), (r * 1.0, .012), (r * .99, .004), (r * .95, .013), (r * .90, .013), (r * .86, .002), (r * .60, -.030), (r * .36, -.052), (r * .33, -.052), (r * .30, -.038), (r * .30, -.030), (0, -.030)], (x, y, zf + .002), UP, 28), m), (ring(r * .925, r * .048, (x, y, zf + .006), UP, 28, 5), 'rubber'), (ball(r * .34, (x, y, zf - .046), (1, 1, .6), sub=3 if r > .2 else 2), 'black'), (ring(r * 1.10, .005, (x, y, zf + .010), UP, 28, 4), 'steel')] + [(box(.012, .012, .008, (x + sin(a) * r * 1.07, y + cos(a) * r * 1.07, zf + .014), 0, (0, 0, .78 - a)), 'steel') for a in (i * pi / 4 + .39 for i in range(8))])
    y = b + .05
    for H, cells in ((.78, [(0, 0, W - .03, .78 - .03, .255)]), (.58, [(-.1725, 0, .345, .55, .138), (.1725, 0, .345, .55, .138)]), (.44, [])):
        c = y + H / 2; cab += [(box(W, H - .008, D - .08, (0, c, zf - .08 - (D - .08) / 2), .012), 'black'), (mould(rect(W, H - .008), [(0, -.09), (0, 0), (.006, .008), (.016, .008), (.016, -.09)], (0, c, zf)), 'black')] + [(box(.05, .05, .05, (sx * (W / 2 - .018), c + sy * (H / 2 - .024), zf - .012), .012, seg=1), 'steel') for sx in (-1, 1) for sy in (-1, 1)] + [(box(.05, .05, .05, (sx * (W / 2 - .018), c + sy * (H / 2 - .024), zf - D + .022), .012, seg=1), 'steel') for sx in (-1, 1) for sy in (-1, 1)]
        for s in (-1, 1): cab += [(mould(rect(.17, .09), [(-.008, 0), (-.008, .005), (.006, .005), (.006, 0)], (s * W / 2, c + H * .12, zf - .36), (0, s * pi / 2, 0)), 'steel'), (tube([(s * (W / 2 + .003), c + H * .12, zf - .43), (s * (W / 2 + .025), c + H * .12, zf - .415), (s * (W / 2 + .025), c + H * .12, zf - .305), (s * (W / 2 + .003), c + H * .12, zf - .29)], .009, 6, smooth=False), 'rubber')]
        for x, yy, cw, ch, r in cells: cab += [(holed(cw, ch, r * 1.02, .08, (x, c + yy, zf)), 'rubber')]; drum(x, c + yy, r)
        if H == .78: cab += [(cyl(.036, .02, (s * .28, y + .085, zf + .002), UP, n=16), 'black') for s in (-1, 1)]
        if H == .58: cab += [(box(.20, .045, .006, (0, y + .065, zf + .004), .002), 'steel'), (text('ALPENDONNER', .025, (0, y + .065, zf + .0075)), 'black')]
        if H == .44:
            hw, hh = .27, .135; bm = bmesh.new(); L = [[bm.verts.new((px * hw * k, c + py * hh * q, zf + zz)) for px, py in rect(2, 2)] for k, q, zz in ((1.1, 1.18, .0), (1.1, 1.18, .012), (1, 1, .012), (.62, .62, -.015), (.34, .40, -.05), (.24, .28, -.073))]
            for a, e in zip(L, L[1:]): [bm.faces.new((a[i - 1], a[i], e[i], e[i - 1])) for i in range(4)]
            bm.faces.new(L[-1]); cone += [(bm, 'black')] + [(box(.012, .15, .05, (x * .13, c, zf - .03), .003, (0, x * .35, 0)), 'black') for x in (-1, 0, 1)] + [(ring(.045, .010, (0, c, zf - .066), UP, 20, 6), 'copper'), (ball(.036, (0, c, zf - .074), (1, 1, .6), sub=2), 'copper')]
            cab += [(mould(rect(W - .03, H - .036), [(0, -.002), (0, 0), (.055, 0), (.055, -.002)], (0, c, zf)), 'rubber'), (poly(rect(W - .05, H - .05), 0, (0, c, zf - .078)), 'rubber')]
        y += H
    cab += [(cyl(.05, .035, (sx * .29, b + .05, zf + zz), SIDE, n=18), 'rubber') for sx in (-1, 1) for zz in (-.07, -D + .07)] + [(box(.05, .03, .09, (sx * .29, b + .066, zf + zz), .004), 'steel') for sx in (-1, 1) for zz in (-.07, -D + .07)]; top = y
    strap = []
    for s in (-1, 1): strap += [(band([(s * .325, b + .06, zf + .018), (s * .325, top - .02, zf + .018), (s * .325, top + .006, zf - .005), (s * .325, top + .006, zf - D + .005), (s * .325, top - .02, zf - D - .008), (s * .325, b + .06, zf - D - .008)], .044, t=.005, smooth=False), 'orange')]
    yb = b + .86; strap += [(box(.075, .13, .022, (.325, yb, zf + .032), .004), 'steel'), (box(.060, .16, .012, (.325, yb + .03, zf + .056), .003, (-.16, 0, 0)), 'steel'), (cyl(.017, .085, (.325, yb - .03, zf + .050), SIDE, n=12), 'iron'), (box(.052, .05, .016, (.325, yb + .10, zf + .072), .005, (-.16, 0, 0)), 'red'), (box(.060, .035, .014, (-.325, yb, zf + .026), .003), 'steel')]
    x = W / 2; cable = [(tube([(x - .02, b + 1.62, .02), (x + .025, b + 1.60, .03), (x + .050, b + 1.30, .06), (x + .035, b + 1.12, .06), (x - .01, b + 1.10, .05)], .011, 8), 'orange'), (tube([(x - .02, b + 1.00, .05), (x + .03, b + .98, .06), (x + .055, b + .60, .10), (x + .040, b + .20, .14), (x + .035, b + .035, .19), (x - .01, b + .014, .30), (x - .16, b + .014, .325)], .011, 8), 'orange')] + [(cyl(.021, .035, (x + .010, y2, z2), SIDE, n=14), 'steel') for y2, z2 in ((b + 1.615, .02), (b + 1.10, .05), (b + 1.00, .05))] + [(ring(.075 + .006 * i, .011, (.12 - i * .006, b + .014 + i * .016, .265), n=24, m=5), 'orange') for i in range(3)] + [(cyl(.024, .055, (x - .20, b + .026, .325), SIDE, n=12), 'black')] + [(cyl(.004, .02, (x - .236, b + .026 + s * .009, .325), SIDE, n=6), 'brass') for s in (-1, 1)]
    return {'strap': strap, 'cone': cone, 'cabinet': cab, 'cable': cable}

@model('spotlight')
def f(w, h, d):
    t = -.38; piv = (0, -.075, -.01); K = []
    K += [(lathe([(0, -.20), (.05, -.20), (.075, -.185), (.098, -.165), (.100, -.05), (.105, -.045), (.105, .06), (.122, .065), (.122, .085), (.104, .085), (.104, .06), (0, .058)], (0, 0, 0), UP, 28), 'black')] + [(ring(.101, .005, (0, 0, -.15 + i * .020), UP, 26, 5), 'iron') for i in range(5)] + [(tube([(0, .02, -.195), (0, .06, -.225), (0, .11, -.20), (0, .115, -.12)], .007, 6), 'rubber'), (box(.05, .022, .06, (0, -.108, -.06), .004), 'steel')]
    for i in range(4): W, L = (.19, .10) if i % 2 else (.15, .085); bm = poly([(-W / 2, 0), (W / 2, 0), (W * .68, L), (-W * .68, L)], .004); xf(bm, (0, .125, .086), (pi / 2 - .62, 0, 0)); xf(bm, (0, 0, 0), (0, 0, i * pi / 2)); K += [(bm, 'black'), (xf(cyl(.005, W * .8, (0, .123, .086), SIDE, n=8), (0, 0, 0), (0, 0, i * pi / 2)), 'steel')]
    K += [(mould(rect(.262, .262), [(0, .070), (0, .088), (.024, .088), (.024, .070)]), 'black')]
    lens = [(lathe([(0, .098), (.028, .096), (.040, .089), (.041, .094), (.058, .087), (.059, .092), (.074, .084), (.075, .088), (.092, .080), (.092, .062), (0, .062)], (0, 0, 0), UP, 30), 'bulb'), (ring(.099, .008, (0, 0, .087), UP, 32, 7), 'chrome')]
    Y = [(box(.012, .235, .034, (s * .150, piv[1] + .100, piv[2]), .003), 'steel') for s in (-1, 1)] + [(box(.312, .012, .034, (0, piv[1] + .215, piv[2]), .003), 'steel')] + [(cyl(.030, .022, (s * .168, *piv[1:]), SIDE, n=10), 'red') for s in (-1, 1)] + [(cyl(.011, .06, (s * .135, *piv[1:]), SIDE, n=10), 'chrome') for s in (-1, 1)] + [(cyl(.018, .014, (0, piv[1] + .226, piv[2]), n=6), 'chrome')]
    cy = h / 2 - .052; C = [(tube([(0, cy + sin(a) * .046, piv[2] + cos(a) * .046) for a in [-.9 - i * .35 for i in range(12)]], .0135, 8, smooth=False), 'iron'), (box(.036, .040, .05, (0, cy - .050, piv[2] + .002), .006), 'iron'), (cyl(.009, .060, (0, cy - .030, piv[2] + .058), (.9, 0, 0), n=8), 'chrome'), (box(.050, .012, .014, (0, cy - .052, piv[2] + .080), .004, (.9, 0, 0)), 'chrome'), (cyl(.032, .20, (0, cy, piv[2]), SIDE, n=20), 'iron')]
    return {'clamp': C, 'lens': put(lens, piv, (-t, 0, 0)), 'swivel': put(K, piv, (-t, 0, 0)) + Y}

@model('disco_ball')
def f(w, h, d):
    R, c = .345, -.055; bm = bmesh.new(); r = random.Random(7); alt = bmesh.new(); n = 22
    for i in range(n):
        a0, a1 = pi * i / n + .012, pi * (i + 1) / n - .012; m = max(4, round(2 * pi * R * sin((a0 + a1) / 2) / .050))
        for j in range(m):
            q0, q1 = 2 * pi * j / m, 2 * pi * (j + 1) / m; g = .0045 / (R * max(sin((a0 + a1) / 2), .1)); B = alt if r.random() < .16 else bm; mid = Vector((sin((a0 + a1) / 2) * sin((q0 + q1) / 2), cos((a0 + a1) / 2), sin((a0 + a1) / 2) * cos((q0 + q1) / 2))); tilt = Vector([r.uniform(-.05, .05) for _ in range(3)])
            P = [Vector((sin(a) * sin(q), cos(a), sin(a) * cos(q))) for a, q in ((a0, q0 + g), (a1, q0 + g), (a1, q1 - g), (a0, q1 - g))]; B.faces.new([B.verts.new(p * (R + .003) + mid * (p - mid).dot(tilt) * R + Vector((0, c, 0))) for p in P])
    return {'cable': [(lathe([(0, h / 2), (.075, h / 2 - .002), (.080, h / 2 - .012), (.070, h / 2 - .036), (.030, h / 2 - .044), (.014, h / 2 - .052), (0, h / 2 - .052)], n=22), 'chrome')] + [(t, 'steel') for t in rope([(0, h / 2 - .045, 0), (0, c + R + .035, 0)], .010, 5, 6, 5)] + [(ring(.020, .006, (0, c + R + .028, 0), UP, 16, 6), 'steel')], 'mirrors': [(ball(R - .002, (0, c, 0), sub=3), 'black'), (bm, 'mirror'), (alt, 'chrome'), (lathe([(.070, c + R - .010), (.066, c + R + .004), (.022, c + R + .012), (0, c + R + .012)], n=20), 'chrome')]}

@model('stage_curtain')
def f(w, h, d):
    t = h / 2; C = []; H = h - .32
    for s in (-1, 1):
        def fall(u, v, s=s, lift=0): x = u * (w / 2 + .01); a = (u * 10 + .25 * sin(u * 9 + s) + .12 * sin(u * 23)) * 2 * pi; k = .55 + .45 * v; return (s * (x - .02 + .022 * sin(a * 2)), t - .22 - v * (H + .04), -.055 + s * .010 + (sin(a) * (.062 + .016 * sin(u * 17)) + sin(a * .37 + 1) * .018) * k + lift)
        C += [(sheet(lambda u, v: fall(u, v * .955), 80, 4, .008), 'velvet')] + [(sheet(lambda u, v: fall(u, .955 + v * .045), 80, 1, .008), 'gold')]
    n = 5; sw = w / n
    for i in range(n):
        x0 = -w / 2 + sw * i
        def swag(u, v): e = 4 * u * (1 - u); y = t - .20 - v * (.20 + .46 * e) - .06 * e; return (x0 + sw * (.02 + .96 * u) , y, .045 + .045 * e * sin(v * pi) + .024 * sin(v * 3.75 * 2 * pi) * (.35 + .65 * e))
        C += [(sheet(swag, 10, 13, .006), 'red'), (sheet(lambda u, v: Vector(swag(u, 1)) + Vector((0, -.075 * v, .006)), 10, 1, .008), 'gold')]
    for i in range(n + 1): x = -w / 2 + sw * i + (.05 if i == 0 else -.05 if i == n else 0); C += [(lathe([(.02, 0), (.055, -.03), (.075, -.30), (.10, -.52), (0, -.50)], (x, t - .19, .055), n=18, squash=(1, 1, .55), fn=lambda a, y: 1 + .16 * sin(a * 6) * min(1, -y * 3)), 'red')] + tassel((x, t - .72, .055), 1.0)
    C += [(box(w, .20, .16, (0, t - .10, -.01), .02), 'walnut'), (box(w + .03, .035, .20, (0, t - .018, 0), .012), 'gold'), (box(w + .01, .025, .18, (0, t - .195, 0), .010), 'gold')] + [(poly(star(.045, .019, 8), .012, (-w / 2 + .25 + i * .5, t - .105, .072)), 'gold') for i in range(10)]
    x = w / 2 - .22; L = [(-w / 2 + .10, t - .20, .125)] + [q for i in range(4) for q in ((-w / 2 + .10 + (i + .5) * (w - .34) / 4, t - .32, .135), (-w / 2 + .10 + (i + 1) * (w - .34) / 4, t - .20, .125))]
    return {'rope': [(q, 'gold') for q in rope(L, .024, 15, 5, 3) + rope([(x, t - .20, .125), (x + .01, t - 1.4, .130), (x, -.55, .125)], .028, 12, 5, 4)] + [(ring(.030, .008, (-w / 2 + .10 + i * (w - .34) / 4, t - .185, .118), UP, 14, 6), 'brass') for i in range(5)] + [(cyl(.055, .030, (x, t - .165, .115), SIDE, n=20), 'brass'), (box(.050, .10, .012, (x, t - .13, .105), .003), 'brass')] + tassel((x, -.57, .125), 2.2), 'cloth': C}

@model('sandbag')
def f(w, h, d):
    b = -h / 2; gather = lambda a, y: 1 + .030 * sin(a * 3 + 1) + .022 * sin(a * 5 + y * 9) + .13 * sin(a * 10 + .6 * sin(a * 3)) * math.exp(-((y - b - .50) / .055) ** 2) + .05 * sin(a * 10) * (y > b + .54) + .02 * sin(a * 8) * (y < b + .06)
    pr = S([(0, b), (.10, b + .004), (.162, b + .035), (.186, b + .11), (.188, b + .19), (.168, b + .30), (.128, b + .39), (.075, b + .455), (.043, b + .49), (.040, b + .505), (.058, b + .535), (.092, b + .565), (.080, b + .572), (.030, b + .535), (0, b + .53)], 2); R = lambda y: np.interp(y, [p[1] for p in pr[:22]], [p[0] for p in pr[:22]])
    def on(x, y): a = x / .185; yy = b + .17 + y; k = R(yy) * gather(a, yy) + .003; return (sin(a) * k, yy, cos(a) * k)
    P = [(onto(text('25 KG', .098, (0, .012, 0)), on), 'black'), *[(sheet(lambda u, v: on((u - .5) * .30, y + v * .010), 12, 1, .001), 'black') for y in (.080, -.068)]]
    seam = [(tube([(sin(a) * R(b + .345) * 1.012 * gather(a, b + .345), b + .345, cos(a) * R(b + .345) * 1.012 * gather(a, b + .345)) for a in (2 * pi * i / 36 for i in range(36))], .0035, 4, True), 'pine')]
    patch = [(sheet(lambda u, v: Vector(on(.30 + (u - .5) * .11, -.10 + (v - .5) * .10)) * 1.004, 5, 4, .003), 'linen')] + [(tube([Vector(on(.30 + sx * .055 + e, -.10 + (i - 2) * .021)) * 1.012 for e in (-.009, .009)], .0018, 4), 'black') for sx in (-1, 1) for i in range(5)]
    k = .0155; line_ = [(0, b + .50, .045), (.012, b + .545, .050), (.020, b + .60, .018), (.004, b + .66, .0), (0, h / 2 - .035, 0)]
    return {'rope': [(q, 'bone') for i in range(3) for q in rope([(sin(a) * .052, b + .478 + i * .023 + .006 * sin(a), cos(a) * .052) for a in (2 * pi * j / 12 for j in range(13))], .0125, 6, 5, 5)] + [(q, 'bone') for q in rope([(-.03, b + .50, .04), (-.045, b + .60, .015), (0, h / 2 - .035, 0), (.045, b + .60, .015), (.03, b + .50, .04)], k, 6, 6, 5)] + [(q, 'bone') for q in rope([(.02, b + .495, .058), (.055, b + .43, .125), (.060, b + .36, .163)], .011, 6, 6, 5)] + [(ring(.026, .0065, (0, h / 2 - .028, 0), UP, 18, 7), 'steel'), (ball(.017, (.060, b + .352, .166), sub=2), 'bone')], 'sack': [(lathe(pr, n=48, fn=gather), 'canvas')] + P + seam + patch}

@model('red_carpet')
def f(w, h, d):
    y = [.0135]; L = d - .16; P = [(box(w, .024, L, (0, -.004, 0), .006), 'red')]; flat = lambda pts, x, z, m, r=0: P.append((poly(pts, 0, (x, y[0], z), (-pi / 2, r, 0)), m))
    for x in (-1, 1): y[0] = .0095; flat(rect(.20, L - .30), x * (w / 2 - .17), 0, 'velvet'); y[0] = .0112; flat(rect(.018, L - .29), x * (w / 2 - .065), 0, 'gold'); flat(rect(.018, L - .46), x * (w / 2 - .275), 0, 'gold')
    for z in (-1, 1): y[0] = .0095; flat(rect(w - .54, .16), 0, z * (L / 2 - .23), 'velvet'); y[0] = .0112; flat(rect(w - .12, .018), 0, z * (L / 2 - .15), 'gold'); flat(rect(w - .54, .018), 0, z * (L / 2 - .32), 'gold')
    fleur = [(0, .20), (.035, .12), (.030, .05), (.075, .09), (.115, .075), (.110, .02), (.07, -.005), (.03, .0), (.035, -.06), (.06, -.11), (0, -.09), (-.06, -.11), (-.035, -.06), (-.03, .0), (-.07, -.005), (-.110, .02), (-.115, .075), (-.075, .09), (-.030, .05), (-.035, .12)]
    for i in range(6):
        z = (i - 2.5) * 1.36; y[0] = .0095; flat([(0, .56), (.36, 0), (0, -.56), (-.36, 0)], 0, z, 'velvet'); y[0] = .0104; P += [(mould([(0, .56), (.36, 0), (0, -.56), (-.36, 0)], [(0, 0), (0, .0008), (.015, .0008), (.015, 0)], (0, y[0], z), (-pi / 2, 0, 0)), 'gold')]; y[0] = .0112; flat(fleur, 0, z + (.045 if i > 2 else -.045), 'gold', 0 if i > 2 else pi)
    for i in range(5):
        for s in (-1, 1): y[0] = .0104; flat(star(.075, .030, 8), s * .42, (i - 2) * 1.36, 'gold')
    for i in range(23):
        for s in (-1, 1): y[0] = .0112; flat([(0, .075), (.045, 0), (0, -.075), (-.045, 0)], s * (w / 2 - .17), (i - 11) * .375, 'gold')
    for z in (-1, 1): P += [(box(.012, .008, .055, (-w / 2 + .03 + i * (w - .06) / 47, -.008, z * (L / 2 + .024)), .002, seg=1), 'cream') for i in range(48)]
    rail = [(cyl(.020, w - .02, (0, .008, z * (L / 2 - .03)), SIDE, n=12), 'brass') for z in (-1, 1)] + [(ball(.027, (x * (w / 2 + .005), .010, z * (L / 2 - .03)), sub=2), 'brass') for x in (-1, 1) for z in (-1, 1)] + [(box(.05, .010, .085, (x, .012, z * (L / 2 - .03)), .004), 'brass') for x in (-.6, 0, .6) for z in (-1, 1)] + [(box(.034, .034, .034, (x, .012, z * (L / 2 - .03)), .008), 'brass') for x in (-.6, 0, .6) for z in (-1, 1)]
    return {'pile': P, 'rail': rail}

@model('rope_barrier')
def f(w, h, d):
    b = -h / 2; X = w / 2 - .18; P = []
    for s in (-1, 1): P += [(lathe(S([(.172, b), (.176, b + .014), (.165, b + .026), (.120, b + .040), (.060, b + .058), (.034, b + .085), (.026, b + .12)], 3) + [(.0225, b + .16), (.0225, b + .78), (.030, b + .79), (.033, b + .805), (.026, b + .82), (.026, b + .875), (.036, b + .885), (.036, b + .90), (.018, b + .912), (0, b + .912)], (s * X, 0, 0), n=28), 'brass'), (ball(.046, (s * X, h / 2 - .046, 0), sub=3), 'brass'), (ring(.150, .006, (s * X, b + .034, 0), n=28, m=5), 'brass')] + [(tube([(s * X, b + .85, .02), (s * X, b + .85, .045), (s * X, b + .875, .056)], .007, 6), 'brass')] + [(ring(.030, .006, (s * (X - sx * .036), b + .85, 0), UP, 16, 6), 'brass') for sx in (-1, 1)]
    R = [(X - .075, b + .815, 0), (X * .72, b + .69, 0), (X * .35, b + .585, .0), (0, b + .555, 0)]; R = [(-x, y, z) for x, y, z in R] + R[::-1][1:]
    return {'post': P, 'rope': [(q, 'red') for q in rope(R, .031, 6, 7, 6)] + [(xf(lathe([(.016, -.04), (.036, -.036), (.038, .02), (.028, .034), (.012, .040), (0, .04)], n=16), (s * (X - .068), b + .828, 0), (0, 0, s * -.62)), 'brass') for s in (-1, 1)] + [(ring(.016, .0055, (s * (X - .040), b + .855, .004), (0, 0, 0), 12, 5), 'brass') for s in (-1, 1)]}

def aim(bm, way, at=(0, 0, 0)): bmesh.ops.transform(bm, matrix=Matrix.Translation(at) @ Vector((0, 1, 0)).rotation_difference(Vector(way).normalized()).to_matrix().to_4x4(), verts=bm.verts); return bm
def loop(R, H, w, at, a, t=.003, tail=0):
    P = curve([(0, 0, 0), (R * .45, H * .85, 0), (R * .95, H * .75, 0), (R * .85, H * .10, 0), (0, H * .05, 0)] if not tail else [(0, 0, 0), (R * .5, H * .25, 0), (R, -H * .15, 0), (R * 1.35, H * .10, 0)], [1] * (4 if tail else 5), 2)[0]
    return xf(sheet(lambda u, v: (lambda p: (p.x, p.y, (v - .5) * w * (1 if tail else .35 + .65 * sin(u * pi))))(P[round(u * (len(P) - 1))]), len(P) - 1, 1, t), at, (0, a, 0))
def rosette(R, H, w, at, m, n=5): return [(loop(R, H, w, at, 2 * pi * i / n + .3), m) for i in range(n)] + [(loop(R * .6, H * 1.25, w * .9, at, 2 * pi * i / 3), m) for i in range(3)] + [(loop(R, H, w * .9, at, a, tail=1), m) for a in (1.1, 4.0)]
def bow(k, at, m):
    out = []
    for s in (-1, 1):
        P = curve([(0, 0, 0), (s * .45, .10, .26), (s * .95, .14, .10), (s * .90, .12, -.10), (s * .40, .04, -.06), (0, 0, -.02)], [1] * 6, 3)[0]; T = curve([(0, 0, .02), (s * .20, -.35, .10), (s * .30, -.75, .02), (s * .52, -1.15, .08)], [1] * 4, 3)[0]
        out += [(xf(sheet(lambda u, v, P=P: P[round(u * (len(P) - 1))] + Vector((0, (v - .5) * (.20 + .42 * sin(u * pi)), 0)), len(P) - 1, 2, .02), at, (0, 0, 0), (k, k, k)), m), (xf(sheet(lambda u, v, T=T, s=s: T[round(u * (len(T) - 1))] + Vector(((v - .5) * .26, -s * (v - .5) * .10 - (.12 * abs(v - .5) if u == 1 else 0), 0)), len(T) - 1, 2, .02), at, (0, 0, 0), (k, k, k)), m)]
    return out + [(ball(.13 * k, at, (1, 1.05, .8), sub=2), m)]

@model('balloon_arch')
def f(w, h, d):
    X, cy, bot = w / 2 - .27, -.17, -h / 2 + .20; leg = cy - bot; L = 2 * leg + pi * X; r = random.Random(12); C = []; mats = ['cream', 'gold', 'white', 'wine', 'pink', 'gold', 'cream', 'wine']; blow = [(0, 1), (.53, .85), (.90, .44), (.995, -.10), (.80, -.62), (.36, -1.05), (.06, -1.26), (.13, -1.36)]
    def at(s):
        if s < leg: return Vector((-X, bot + s, 0)), Vector((0, 1, 0))
        if s > L - leg: return Vector((X, bot + L - s, 0)), Vector((0, -1, 0))
        a = (s - leg) / X; return Vector((-cos(a) * X, cy + sin(a) * X, 0)), Vector((sin(a), cos(a), 0))
    n = 20; k = 0
    for i in range(n):
        p, t = at(L * i / (n - 1)); u = t.cross(Vector((0, 0, 1)))
        for j in range(3): a = 2 * pi * j / 3 + (i % 2) * pi / 3 + pi / 2; R = r.choice((.112, .130, .148, .160)) * r.uniform(.96, 1.04); q = u * cos(a) + Vector((0, 0, 1)) * sin(a); k = (k + r.randint(1, 3)) % 8; C.append((aim(lathe([(x * R, y * R) for x, y in blow], n=12), q * Vector((1, 1, .6)).length * .6 + t * r.uniform(-.9, .9) + u * r.uniform(-.2, .2), p + Vector((q.x, q.y, q.z * .72)) * .125), mats[k]))
    for i in range(20): p, t = at(L * (i + .5) / 20); u = t.cross(Vector((0, 0, 1))); a = r.uniform(.5, pi - .5) if i % 3 else r.uniform(0, 2 * pi); q = u * cos(a) + Vector((0, 0, 1)) * sin(a); R = r.uniform(.056, .082); C.append((ball(R, p + Vector((q.x, q.y, q.z * .85)) * .200, sub=2), ('gold', 'wine', 'white')[i % 3]))
    K = 96; H = []
    for i in range(K + 1): p, t = at(L * i / K); u = t.cross(Vector((0, 0, 1))); a = 2 * pi * 7 * i / K; H.append((p + (u * cos(a) + Vector((0, 0, 1)) * sin(a) * .88) * .262, t))
    B = [(sheet(lambda u, v: H[round(u * K)][0] + H[round(u * K)][1] * (v - .5) * .055, K, 1, .005), 'red')] + bow(.25, (0, cy + X - .02, .215), 'red')
    for s in (-1, 1): B += bow(.17, (s * X, -h / 2 + .21, .200), 'red') + [(box(.26, .14, .26, (s * X, -h / 2 + .07, 0), .012), 'gold'), (box(.268, .146, .05, (s * X, -h / 2 + .07, 0), .003), 'red'), (box(.05, .146, .268, (s * X, -h / 2 + .07, 0), .003), 'red')]
    return {'balloons': C, 'ribbon': B}

@model('confetti_cannon')
def f(w, h, d):
    b = -h / 2; p = (0, b + .27, -.02); tilt = (.13, 0, 0); r = random.Random(5); W = [(lathe([(0, b), (.140, b), (.146, b + .008), (.146, b + .022), (.128, b + .034), (.095, b + .040), (.095, b + .046), (.102, b + .050), (.102, b + .066), (.090, b + .072), (0, b + .072)], n=36), 'black'), (ring(.104, .005, (0, b + .058, 0), n=32, m=5), 'chrome')] + spin(6, lambda a, i: [(cyl(.008, .008, (sin(a) * .118, b + .040, cos(a) * .118), n=6), 'steel')])
    for s in (-1, 1): W += [(poly([(-.05, 0), (.05, 0), (.032, .18), (.020, .222), (-.020, .222), (-.032, .18)], .012, (s * .097, b + .068, p[2]), (0, pi / 2, 0), .003), 'steel'), (cyl(.026, .022, (s * .118, *p[1:]), SIDE, n=8), 'red'), (cyl(.013, .012, (s * .133, *p[1:]), SIDE, n=10), 'chrome')]
    T = [(lathe(S([(0, -.165), (.04, -.160), (.072, -.130), (.078, -.09)], 3) + S([(.078, .085), (.070, .125), (.040, .150), (.030, .160)], 3) + [(.030, .185), (0, .185)], n=28), 'red'), (ring(.0785, .006, (0, -.075, 0), n=28, m=6), 'chrome'), (ring(.0785, .006, (0, .07, 0), n=28, m=6), 'chrome'), (cyl(.036, .024, (0, .186, 0), n=6), 'brass')]
    T += [(cyl(.032, .022, (0, .020, .085), UP, n=22), 'brass'), (cyl(.027, .004, (0, .020, .097), UP, n=22), 'white'), (ring(.030, .004, (0, .020, .097), UP, 22, 5), 'brass'), (box(.003, .022, .002, (.006, .027, .100), 0, (0, 0, -.6)), 'red'), (cyl(.010, .03, (0, -.03, .080), UP, n=8), 'brass'), (text('DANGER', .022, (0, -.045, .0800)), 'white')]
    T += [(lathe([(.034, .19), (.060, .215), (.060, .60), (.066, .612), (.072, .640), (.072, .648), (.062, .648), (.054, .61), (.054, .50), (0, .50)], n=28), 'steel')] + [(lathe([(.0615, y), (.0625, y + .003), (.0625, y + .027), (.0615, y + .03)], n=28), m) for y, m in ((.27, 'gold'), (.33, 'red'), (.54, 'gold'))] + [(cyl(.054, .02, (0, .615, 0), n=20), 'cream')]
    for i in range(26): a, q = r.uniform(0, 6.28), .044 * math.sqrt(r.random()); T.append((box(.018, .002, .012, (sin(a) * q, .630 + r.uniform(0, .024), cos(a) * q), 0, (r.uniform(-1, 1), a, r.uniform(-1, 1))), ('gold', 'red', 'lime', 'pink', 'cobalt', 'cheese')[i % 6]))
    for s, m in ((1, 'red'), (-1, 'gold')): c = [(s * (.040 + .010 * i / 24), .640 + .035 * sin(i / 24 * pi) - .07 * (i / 24) ** 2, .02 + .012 * sin(i * .9)) for i in range(25)]; T.append((band([(x + s * i * .0012, y, z) for i, (x, y, z) in enumerate(c)], .010, (0, 0, 1), .0015, False), m))
    G = [(lathe([(.062, .222), (.070, .226), (.070, .254), (.062, .258)], n=24), 'steel'), (box(.034, .042, .040, (0, .240, .078), .005), 'steel'), (tube([(0, .226, .090), (0, .196, .116), (0, .145, .130), (0, .095, .122)], [.011, .013, .013, .011], 8), 'cheese'), (ball(.021, (0, .088, .120), sub=2), 'cheese'), (tube([(0, .250, .095), (0, .246, .160), (0, .160, .172), (0, .070, .160), (0, .055, .085)], .0055, 6), 'steel'), (ring(.013, .003, (.026, .246, .082), SIDE, 12, 5), 'chrome'), (tube([(.012, .246, .082), (.034, .246, .082)], .003, 6), 'chrome')]
    return {'trigger': put(G, p, tilt), 'tank': put(T, p, tilt), 'swivel': W}

@model('ice_sculpture')
def f(w, h, d):
    b = -h / 2; y0 = -.12
    def body(p):
        q = [np.abs(p[0]), p[1], p[2]]; f = smin(ell(p, (0, -.02, -.005), (.105, .185, .105)), cap(p, (0, .08, .015), (0, .215, .052), .078, .052), .05); f = smin(f, ell(p, (0, .240, .072), (.050, .046, .060)), .015); f = smin(f, cap(p, (0, .238, .122), (0, .222, .158), .021, .012), .010); f = smin(f, cap(p, (0, .222, .158), (0, .196, .160), .011, .004), .006); f = smin(f, cap(q, (.012, .262, .118), (.040, .262, .085), .009, .009), .008)
        f = smin(f, cap(q, (.052, -.10, .010), (.068, -.225, .045), .062, .030), .03); return f - .0045 * np.sin(p[1] * 115 + np.cos(p[0] * 95) * 1.6) * np.clip((.17 - p[1]) * 12, 0, 1)
    r = random.Random(3); E = [(sculpt(body, grid(-.15, .15, .0135), grid(-.28, .30, .0135, (.17, .30, .0095)), grid(-.13, .19, .0135)), 'ice')]
    quill = lambda L, k: [(-.35 * k, 0), (.35 * k, 0), (.5 * k, L * .30), (.5 * k, L * .72), (.32 * k, L * .92), (0, L), (-.32 * k, L * .92), (-.5 * k, L * .72), (-.5 * k, L * .30)]
    for i in range(5): E.append((poly(quill(.30, .075), .014, (0, -.10, -.075 - .006 * abs(i - 2)), (-.30, 0, pi + (i - 2) * .20), .004), 'ice'))
    for s in (-1, 1): E += [(tube([(s * .068, -.225, .05), (s * (.068 + x), -.250, .05 + z * .6), (s * (.068 + x * 1.5), -.285, .05 + z)], [.018, .015, .003], 7), 'ice') for x, z in ((-.028, .065), (.005, .080), (.036, .060), (.0, -.05))] + [(ball(.007, (s * .040, .247, .105), sub=1), 'cobalt')]
    crag = lambda a, y: 1 + .10 * sin(a * 3 + y * 7) + .07 * sin(a * 7 - y * 11) + .05 * sin(a * 13 + y * 23); top = y0 - .27
    B = put(E, (0, y0, .02)) + [(lathe([(0, b + .28), (.25, b + .28), (.235, b + .33), (.20, b + .36), (.195, b + .40), (.150, top - .02), (.11, top), (0, top + .004)], n=20, fn=crag, squash=(1.15, 1, .92)), 'ice'), (box(.78, .16, .56, (0, b + .125, 0), .022), 'ice'), (box(.62, .09, .45, (0, b + .245, 0), .018), 'ice'), (box(w, .030, d, (0, b + .020, 0), .010), 'chrome'), (mould(rect(w, d), [(0, -.012), (0, .022), (.014, .022), (.014, -.012)], (0, b + .030, 0), (-pi / 2, 0, 0)), 'chrome'), (text('GRAND GALA', .085, (0, b + .125, .2805), t=.006), 'snow')]
    for i in range(7): x = (i - 3) * .115 + r.uniform(-.02, .02); B.append((lathe([(.012, 0), (.009, -.03), (0, -.05 - .03 * r.random())], (x, b + .205, .285), n=6), 'ice'))
    G = []
    for s in (-1, 1):
        S0, El, Wr = Vector((s * .065, .06, -.02)), Vector((s * .215, .20, -.055)), Vector((s * .245, .47, -.05)); bone = curve([S0, El, Vector((s * .255, .34, -.06)), Wr, Vector((s * .205, .62, -.045))], [.042, .038, .032, .030, .016], 5); G.append((tube(bone[0], bone[1], 8, smooth=False), 'ice')); at = lambda t: bone[0][round(t * (len(bone[0]) - 1))]
        def quills(n, t0, t1, a0, a1, L0, L1, k, z): return [(poly(quill(L0 + (L1 - L0) * i / (n - 1), k), .013, at(t0 + (t1 - t0) * i / (n - 1)) + Vector((0, 0, z + (i % 2) * .007)), (0, 0, -s * math.radians(a0 + (a1 - a0) * i / (n - 1))), .004), 'ice') for i in range(n)]
        G += quills(9, .98, .62, 3, 74, .40, .235, .062, -.012) + quills(9, .62, .08, 82, 158, .235, .24, .064, -.012) + quills(8, .95, .55, 10, 88, .20, .13, .052, .012) + quills(8, .55, .10, 94, 158, .13, .14, .054, .012) + quills(7, .85, .14, 40, 150, .085, .085, .048, .030)
    return {'wing': put(G, (0, y0 + .10, .0)), 'base': B}

def log(x, y, z, r, L, seed, bark, a0=0, rings=3):
    q = random.Random(seed); o = [q.uniform(0, 6) for _ in range(4)]; sh = lambda a, yy=0: 1 + .045 * sin(a * 2 + o[0]) + .035 * sin(a * 3 + o[1]) + .025 * sin(a * 7 + o[2] + yy * 9); P = [(lathe([(r * .93, -L / 2), (r * .985, -L / 2 + .012), (r * .97, -L * .15), (r, L * .2), (r * .985, L / 2 - .012), (r * .93, L / 2)], n=18, fn=sh), bark)]
    for s in (1, -1): P.append((lathe([(0, s * L / 2), (r * .925, s * L / 2), (r * .925, s * (L / 2 + .003)), (0, s * (L / 2 + .003))], n=18, fn=sh), 'pine'))
    for i in range(rings): k = (i + 1) / (rings + .7) * r * .92; P.append((xf(mould([(cos(a) * k * sh(pi / 2 - a), sin(a) * k * sh(pi / 2 - a)) for a in (2 * pi * j / 16 for j in range(16))], [(0, .001), (.0045, .001)], shut=False), (0, L / 2 + .003, 0), (-pi / 2, 0, 0)), 'oak'))
    P += [(xf(poly([(-.0025, r * .08), (.0025, r * .08), (0, r * q.uniform(.6, .85))], 0, (0, 0, L / 2 + .0045), (0, 0, q.uniform(0, 6))), (0, 0, 0), (-pi / 2, 0, 0)), 'fur') for _ in range(2)]
    return put(put(P, rot=(0, a0, 0)), (x, y, z), UP)

@model('firewood_stack')
def f(w, h, d):
    r0 = .098; b = -h / 2 + r0; r = random.Random(8); A, B = [], []
    for k, n in enumerate((6, 5, 4, 3, 2)):
        for i in range(n):
            x, y = (i - (n - 1) / 2) * r0 * 2.02, b + k * r0 * 1.72; L = .47 + r.uniform(-.03, .02); z = r.uniform(-.012, .012)
            if k == 0 and i == 0:
                A = log(x, y, .02, r0 * 1.03, .50, 77, 'linen'); q = random.Random(2)
                for j in range(30): a = q.uniform(0, 6.28); A.append((xf(xf(poly([(-.024, 0), (-.006, .006), (.022, .001), (.004, -.006)], .012), (0, r0 * 1.018, q.uniform(-.21, .24)), (-pi / 2, 0, 0)), (x, y, 0), (0, 0, a)), 'black'))
            elif (k, i) in ((2, 1), (3, 2), (4, 0), (1, 3)):
                R = r0 * 1.12; W = [(cos(a) * R, sin(a) * R) for a in (pi * .12 + pi * .76 * j / 7 for j in range(8))] + [(0, -R * .62)]; g = r.uniform(-.25, .25); sp = lambda q_: put(q_, (x, y - .012, z), (0, 0, g)); B += sp([(poly(W, L, bevel=.004), 'fur'), (poly(inset(W, .008), L + .004), 'pine')] + [(poly([(cos(a) * q, sin(a) * q - R * .1) for a in (pi * .22 + pi * .56 * j / 6 for j in range(7))] + [(cos(a) * (q - .004), sin(a) * (q - .004) - R * .1) for a in (pi * .78 - pi * .56 * j / 6 for j in range(7))], 0, (0, 0, L / 2 + .0032)), 'oak') for q in (R * .88, R * .66, R * .42)])
            else: B += log(x, y, z, r0 * r.uniform(.94, 1.02), L, k * 10 + i, ('fur', 'canvas', 'fur')[(i * 2 + k) % 3], r.uniform(0, 6), 3 if (i + k) % 2 else 2)
    return {'bottom log': A, 'logs': B}

@model('floor_candle')
def f(w, h, d):
    b = -h / 2; y1 = b + .78; T = spin(3, lambda a, i: [(tube([(sin(a) * .014, b + .20, cos(a) * .014), (sin(a) * .060, b + .15, cos(a) * .060), (sin(a) * .095, b + .055, cos(a) * .095), (sin(a) * .135, b + .012, cos(a) * .135), (sin(a) * .152, b + .035, cos(a) * .152), (sin(a) * .134, b + .052, cos(a) * .134)], [.010, .0115, .011, .010, .008, .005], 8), 'iron'), (tube([(sin(a) * .020, b + .13, cos(a) * .020), (sin(a) * .052, b + .095, cos(a) * .052), (sin(a) * .030, b + .065, cos(a) * .030), (sin(a) * .012, b + .085, cos(a) * .012)], [.005, .006, .005, .003], 6), 'iron')])
    T += [(lathe(S([(0, b + .10), (.012, b + .115), (.022, b + .14), (.016, b + .17), (.022, b + .20), (.024, b + .225), (.012, b + .24)], 2), n=14), 'iron')] + [(tube(wind(path([(0, b + .23, 0), (0, y1 - .10, 0)], 40), .008, 5, k * pi / 2), .0068, 5, smooth=False), 'iron') for k in range(4)] + [(lathe([(.010, y), (.021, y + .006), (.024, y + .015), (.021, y + .024), (.010, y + .030)], n=16), 'brass') for y in (b + .225, b + .47, y1 - .115)]
    T += spin(4, lambda a, i: [(tube([(sin(a) * .010, y1 - .085, cos(a) * .010), (sin(a) * .052, y1 - .070, cos(a) * .052), (sin(a) * .062, y1 - .025, cos(a) * .062), (sin(a) * .040, y1 - .004, cos(a) * .040)], [.006, .006, .006, .005], 6), 'iron')]) + [(lathe([(0, y1 - .010), (.055, y1 - .010), (.098, y1 + .008), (.112, y1 + .024), (.108, y1 + .026), (.094, y1 + .014), (.054, y1 - .002), (0, y1 - .002)], n=40, fn=lambda a, y: 1 + .045 * cos(a * 10) * (y > y1)), 'iron'), (ring(.110, .0035, (0, y1 + .025, 0), n=40, m=5), 'brass'), (lathe([(.052, y1 - .002), (.056, y1 + .004), (.056, y1 + .030), (.051, y1 + .032)], n=24), 'brass')]
    y2 = y1 + .275; r = random.Random(4); C = [(lathe([(0, y1), (.046, y1), (.0465, y1 + .01), (.045, y2 - .02), (.043, y2 - .004), (.038, y2), (.030, y2 - .012), (0, y2 - .020)], n=26, fn=lambda a, y: 1 + .018 * sin(a * 3 + 1) + .012 * sin(a * 5)), 'wax'), (cyl(.0025, .034, (0, y2 - .006, 0), n=6), 'black'), (lathe(S([(0, y2 + .002), (.012, y2 + .012), (.0165, y2 + .030), (.010, y2 + .060), (0, y2 + .100)], 3), n=12), 'ember')]
    for i in range(9): a = 2 * pi * i / 9 + r.uniform(-.2, .2); L = r.uniform(.05, .20); C += [(tube([(sin(a) * .040, y2 - .003, cos(a) * .040), (sin(a) * .0465, y2 - .02, cos(a) * .0465), (sin(a) * .0475, y2 - L, cos(a) * .0475)], [.005, .0065, .0048], 6), 'wax'), (ball(.0075, (sin(a) * .0475, y2 - L, cos(a) * .0475), (1, 1.4, .8), sub=1), 'wax')]
    return {'stand': T, 'candle': C}

@model('bay_window')
def f(w, h, d):
    b, sh = -h / 2, .62; ry = h / 2 - sh; arch = lambda k=0, n=24: [(w / 2 - k, b + k), (w / 2 - k, sh)] + [(cos(pi * i / n) * (w / 2 - k), sh + sin(pi * i / n) * (ry - k)) for i in range(1, n)] + [(-w / 2 + k, sh), (-w / 2 + k, b + k)]
    F = [(mould(arch(), [(0, -.04), (0, .030), (.018, .044), (.040, .040), (.052, .026), (.085, .024), (.095, .010), (.095, -.04)]), 'white'), (box(w + .10, .055, .13, (0, b + .028, .02), .012), 'white'), (box(w - .15, .085, .068, (0, sh - .02, 0), .010), 'white'), (box(w - .10, .022, .090, (0, sh + .030, 0), .008), 'white')]; P = []; gy0, gy1 = b + .085, sh - .062
    for s in (-1, 1):
        cw, ch = w / 2 - .098, gy1 - gy0; cx, cy = s * (cw / 2 + .003), (gy0 + gy1) / 2; F += [(mould(rect(cw - .006, ch - .006, cx, cy), [(0, -.022), (0, .020), (.010, .026), (.055, .026), (.066, .012), (.066, -.022)]), 'white')] + [(box(.030, ch - .12, .030, (cx + s_ * (cw - .13) / 6, cy, 0), .008), 'white') for s_ in (-1, 1)] + [(box(cw - .12, .030, .030, (cx, cy + (i - 1.5) * (ch - .13) / 5, 0), .008), 'white') for i in (0, 1, 2, 3)]
        P += [(box(cw - .12, ch - .12, .008, (cx, cy, 0), 0), 'glass')]; F += [(cyl(.011, .10, (s * (w / 2 - .096), gy0 + ch * k, .030), n=10), 'brass') for k in (.12, .5, .88)]
    P += [(poly([(x, max(y, sh + .035)) for x, y in inset(arch(), .085) if y > 0], .008), 'glass')]; fan = lambda a, k: (cos(a) * (w / 2 - .09) * k, sh + .03 + sin(a) * (ry - .12) * k)
    for i in range(1, 8): a = pi * i / 8; F.append((tube([(*fan(a, .30), 0), (*fan(a, 1.0), 0)], .015, 6), 'white'))
    F += [(tube([(*fan(pi * i / 16, .30), 0) for i in range(17)], .020, 6), 'white'), (tube([(*fan(pi * i / 24, .72), 0) for i in range(25)], .014, 6), 'white')]
    F += [(poly(star(.10, .045, 8, 0, sh + .13), .016, (0, 0, .004), bevel=.004), 'gold')]; z = .046; hy = cy - .10
    K = [(cyl(.013, ch - .10, (0, cy, z), n=10), 'brass'), (box(.062, .20, .014, (0, hy, z - .010), .006), 'brass'), (cyl(.030, .030, (0, hy, z + .008), UP, n=18), 'brass'), (tube([(0, hy, z + .026), (.03, hy + .004, z + .036), (.085, hy - .010, z + .038), (.150, hy - .006, z + .036)], [.013, .013, .015, .012], 10), 'brass'), (ball(.019, (.155, hy - .006, z + .036), sub=2), 'brass')] + [(box(.056, .040, .034, (0, y, z - .004), .008), 'brass') for y in (gy0 + .10, cy + .42, gy1 - .10)] + [(lathe([(.013, 0), (.021, .010), (.013, .03), (0, .034)], (0, y, z), (0 if s > 0 else pi, 0, 0), n=10), 'brass') for y, s in ((gy1 - .055, 1), (gy0 + .055, -1))]
    return {'pane': P, 'latch': F + K}

@model('christmas_tree')
def f(w, h, d):
    b = -h / 2; y0, y1 = b + .78, h / 2 - .62; r = random.Random(21); R = lambda y: 1.24 * max((y1 + .30 - y) / (y1 + .30 - y0), 0) ** .92; G = {'needle': bmesh.new(), 'leaf': bmesh.new()}; tips = []
    def spike(bm, p, q, k):
        t = (q - p).normalized(); s = t.cross(Vector((0, 1, 0))).normalized(); u = s.cross(t); M = [bm.verts.new(p + e) for e in (s * k, u * k * .7, -s * k)]; e = bm.verts.new(q); [bm.faces.new((M[(i + 1) % 3], M[i], e)) for i in range(3)]
    tiers = 17
    for k in range(tiers):
        t = k / (tiers - 1); y = y0 + (y1 + .06 - y0) * t ** .93; Rk = R(y); n = round(12 * (1 - t) + 5)
        for i in range(n):
            a = 2 * pi * (i + .5 * (k % 2)) / n + r.uniform(-.12, .12); L = Rk * r.uniform(.86, 1.05); o = Vector((sin(a), 0, cos(a))); side = Vector((cos(a), 0, -sin(a))); root = o * L * .10 + Vector((0, y + .24 * L + .06, 0)); mid = o * L * .60 + Vector((0, y + .06 * L, 0)); tip = o * L + Vector((0, y + .02 * L + r.uniform(-.04, .04), 0)); tips.append((tip, a, L)); K = .034 + .040 * Rk
            spike(G['needle'], root, mid + (tip - mid) * .3, K * 1.7); spike(G['leaf'], mid - (mid - root) * .25, tip, K * 1.1)
            for j, (u, g) in enumerate(((.30, .42), (.46, .38), (.61, .32), (.75, .25), (.88, .17))):
                p = root.lerp(mid, u / .6) if u < .6 else mid.lerp(tip, (u - .6) / .4)
                for s in (-1, 1): spike(G['leaf' if r.random() < .22 + .08 * j else 'needle'], p, p + (o * .66 + side * s * .74 + Vector((0, r.uniform(-.26, -.04), 0))) * g * (L + .10), K * (1.05 - .08 * j))
    for j in range(7): a = j * 2 * pi / 7; spike(G['leaf'], Vector((0, y1 + .04, 0)), Vector((sin(a) * .13, y1 + .30, cos(a) * .13)), .035)
    core = lathe([(0, y0 + .12), (R(y0) * .52, y0 + .16)] + [(R(y0 + (y1 - y0) * i / 9) * (.50 - .032 * i + (.06 if i % 2 else 0)), y0 + .1 + (y1 - y0) * i / 9) for i in range(1, 9)] + [(.03, y1 + .10), (0, y1 + .30)], n=14, fn=lambda a, y: 1 + .12 * sin(a * 7 + y * 5)); O = []
    for i, (p, a, L) in enumerate(tips):
        if i % 5 != 1: continue
        k = r.uniform(.072, .100) * (.62 + .38 * min(L, 1)); c = p + Vector((-sin(a) * (.02 + .13 * L), -k - .02, -cos(a) * (.02 + .13 * L))); m = ('gold', 'red', 'chrome', 'wine', 'gold', 'cobalt')[(i // 5) % 6]; O += [(ball(k, c, sub=2), m), (lathe([(.020, 0), (.018, .024)], c + Vector((0, k - .004, 0)), n=6), 'gold')]
    st = bmesh.new(); c1, c2 = st.verts.new((0, 0, .055)), st.verts.new((0, 0, -.055)); V = [st.verts.new((x, y, 0)) for x, y in star(.23, .092, 5)]
    for i in range(10): st.faces.new((c1, V[i], V[i - 1])); st.faces.new((c2, V[i - 1], V[i]))
    bmesh.ops.recalc_face_normals(st, faces=st.faces[:]); Top = [(xf(st, (0, h / 2 - .23, 0), (0, 0, 0)), 'gold'), (cyl(.022, .20, (0, y1 + .33, 0), n=8, r2=.014), 'gold')]
    N = 144; hel = [Vector((sin(a) * q, y, cos(a) * q)) for i in range(N + 1) for a, y in ((i / N * 2 * pi * 8.5, y0 + .02 + (y1 - y0 + .10) * (i / N) ** .92),) for q in (R(y) * .93 + .03 + .02 * sin(i * 1.7),)]; Li = [(tube(hel, .0055, 3, smooth=False), 'green')] + [(ball(.026, hel[i] + Vector((hel[i].x, 0, hel[i].z)).normalized() * .022, (1, 1.3, 1), sub=1), ('bulb', 'tube_red', 'tube_amber', 'tube_green', 'tube_blue')[i // 2 % 5]) for i in range(1, N, 2)]
    St = [(cyl(.085, .75, (0, b + .47, 0), n=14), 'fur'), (lathe([(.10, b + .16), (.125, b + .17), (.150, b + .42), (.158, b + .43), (.158, b + .45), (.135, b + .45), (.128, b + .40), (0, b + .39)], n=20), 'steel'), (ring(.142, .010, (0, b + .32, 0), n=20, m=5), 'steel')] + spin(4, lambda a, i: [(tube([(sin(a) * .12, b + .24, cos(a) * .12), (sin(a) * .30, b + .20, cos(a) * .30), (sin(a) * .50, b + .03, cos(a) * .50), (sin(a) * .60, b + .022, cos(a) * .60)], .024, 5), 'steel'), (cyl(.045, .022, (sin(a) * .60, b + .012, cos(a) * .60), n=10), 'rubber')], pi / 4) + spin(3, lambda a, i: [(cyl(.012, .12, (sin(a) * .15, b + .415, cos(a) * .15), (pi / 2, a, 0), n=8), 'chrome'), (box(.055, .016, .010, (sin(a) * .21, b + .415, cos(a) * .21), .004, (0, a, .5)), 'chrome')], .3)
    return {'trunk stand': St, 'branches': [(G['needle'], 'needle'), (G['leaf'], 'leaf'), (core, 'needle')], 'baubles': O, 'lights': Li, 'star': Top}

@model('gift_pile')
def f(w, h, d):
    b = -h / 2; Bx, Rb = [], []
    def gift(bw, bh, bd, x, y, z, yaw, m, lid, rib, pat=None, pm='gold', k=1.):
        P = [(box(bw, bh, bd, (0, bh / 2, 0), .004), m), (box(bw + .012, bh * .26, bd + .012, (0, bh * .87 + .003, 0), .004), lid)]; Q = [(box(bw + .016, bh + .010, .036 * k, (0, bh / 2 + .004, 0), 0), rib), (box(.036 * k, bh + .010, bd + .016, (0, bh / 2 + .004, 0), 0), rib)] + rosette(.085 * k, .062 * k, .030 * k, (0, bh + .007, 0), rib)
        lo = bh * .72; faces = [(bw, lambda u, v: (u, v, bd / 2 + .0012), (0, 0, 0)), (bd, lambda u, v: (bw / 2 + .0012, v, -u), (0, pi / 2, 0)), (bd, lambda u, v: (-bw / 2 - .0012, v, u), (0, -pi / 2, 0))]
        if pat == 'stripe': n = int(bw / .045); P += [(box(.016, lo, bd + .003, ((i - (n - 1) / 2) * bw / n, lo / 2, 0), 0), pm) for i in range(n)]
        elif pat == 'check': P += [(box(bw + .003, .010, bd + .003, (0, lo * (i + .5) / 4, 0), 0), pm) for i in range(4)] + [(box(.010, lo, bd + .003, ((i - 2.5) * bw / 6, lo / 2, 0), 0), pm) for i in range(6)]
        elif pat:
            for fw, fn, rot in faces:
                n = max(2, int(fw / .07)); mrows = max(2, int(lo / .07))
                P += [(poly(oval(.013, .013, 10) if pat == 'dot' else star(.021, .009, 5), 0, fn(((i + .5 + .25 * (1 if j % 2 else -1)) / n - .5) * fw, (j + .5) * lo / mrows), rot), pm) for i in range(n) for j in range(mrows)]
        Bx.extend(put(P, (x, b + y, z), (0, yaw, 0))); Rb.extend(put(Q, (x, b + y, z), (0, yaw, 0)))
    gift(.48, .37, .42, -.42, 0, -.24, .12, 'red', 'red', 'gold', 'star', 'cheese', 1.3); gift(.44, .29, .40, .43, 0, -.24, -.16, 'green', 'green', 'red', 'check', 'gold', 1.2); gift(.32, .42, .32, .015, 0, -.28, .05, 'cream', 'gold', 'wine', 'stripe', 'red', 1.1)
    gift(.40, .13, .27, -.44, 0, .30, -.16, 'navy', 'navy', 'chrome', 'star', 'white', 1.0); gift(.22, .20, .22, .52, 0, .22, .38, 'gold', 'wine', 'cream', None, 'gold', .9); gift(.33, .19, .28, -.43, .372, -.25, -.22, 'white', 'cobalt', 'cobalt', 'dot', 'cobalt', 1.0); gift(.17, .15, .17, -.41, .565, -.24, .35, 'lime', 'green', 'red', None, 'gold', .8); gift(.29, .20, .27, .42, .292, -.25, .25, 'wine', 'wine', 'gold', 'stripe', 'pink', 1.0)
    H = [(cyl(.155, .19, (0, .095, 0), n=32, bevel=.004), 'pink'), (cyl(.163, .050, (0, .185, 0), n=32, bevel=.005), 'white')] + [(box(.012, .150, .003, (sin(a) * .1555, .078, cos(a) * .1555), 0, (0, a, 0)), 'white') for a in (2 * pi * i / 20 for i in range(20))]; Bx.extend(put(H, (.10, b, .27))); Rb.extend(put([(lathe([(.1565, .13), (.1585, .131), (.1585, .152), (.1565, .153)], n=32), 'black'), (box(.332, .054, .030, (0, .186, 0), 0), 'black'), (box(.030, .054, .332, (0, .186, 0), 0), 'black')] + rosette(.095, .070, .032, (0, .213, 0), 'black'), (.10, b, .27)))
    gift(.15, .11, .13, -.16, 0, .43, .5, 'cobalt', 'white', 'cheese', None, 'gold', .7); Bx += put([(box(.060, .038, .002, bevel=0), 'cream')], (-.30, b + .20, .012), (0, .12, -.25)); return {'ribbon': Rb, 'boxes': Bx}

@model('revolving_door')
def f(w, h, d):
    b, t, Ro = -h / 2, h / 2, w / 2 - .03; arc = lambda a, r, y: (sin(a) * r, y, cos(a) * r); lo, hi = b + .045, t - .30; F = []; G = []; V = []; L = []
    F += [(lathe([(0, hi), (Ro - .10, hi), (Ro - .02, hi + .010), (Ro, hi + .025), (Ro - .012, hi + .040), (Ro - .012, t - .055), (Ro + .01, t - .040), (Ro + .03, t - .018), (Ro + .02, t), (0, t)], n=56), 'walnut'), (ring(Ro - .010, .010, (0, hi + .058, 0), n=56, m=6), 'brass'), (ring(Ro - .010, .010, (0, t - .072, 0), n=56, m=6), 'brass'), (lathe([(0, b), (Ro + .02, b), (Ro + .02, b + .018), (Ro - .02, b + .030), (0, b + .030)], n=56), 'steel'), (cyl(Ro - .09, .008, (0, b + .032, 0), n=48, bevel=.002), 'rubber'), (ring(Ro * .55, .006, (0, b + .035, 0), n=40, m=4), 'brass')]
    wrap = lambda x, y: (sin(x / Ro) * (Ro - .008), (t + hi) / 2 - .008 + y, cos(x / Ro) * (Ro - .008)); F += [(onto(text('GRAND HOTEL', .135), wrap), 'cream')] + [(xf(poly(star(.045, .019, 5), .010), wrap(x, 0), (0, x / Ro, 0)), 'cream') for x in (-.68, .68)]
    for s in (-1, 1):
        a0, a1 = pi / 2 - .80, pi / 2 + .80
        for k in range(4): a = s * (a0 + (a1 - a0) * k / 3); F.append((box(.050, hi - lo + .01, .060 if k in (0, 3) else .040, arc(a, Ro - .045, (lo + hi) / 2), .008, (0, a, 0)), 'brass'))
        def wall(r, y0, y1): return lambda u, v: arc(s * (a0 + (a1 - a0) * u), r, y0 + (y1 - y0) * v)
        F += [(sheet(wall(Ro - .045, lo, lo + .28), 15, 1, .030), 'walnut'), (sheet(wall(Ro - .040, lo + .28, lo + .32), 15, 1, .045), 'brass'), (sheet(wall(Ro - .040, hi - .06, hi), 15, 1, .045), 'brass'), (sheet(wall(Ro - .040, lo + 1.02, lo + 1.05), 15, 1, .036), 'brass')]; G.append((sheet(wall(Ro - .046, lo + .32, hi - .06), 15, 1, .010), 'glass'))
    W = Ro - .13; hh = hi - lo - .05; cy = (lo + hi) / 2 - .005
    for i in range(4):
        def leaf4(): return [(mould(rect(W - .055, hh, (W + .055) / 2, cy), [(0, -.022), (0, .022), (.010, .026), (.055, .026), (.066, .010), (.066, -.010), (.055, -.026), (.010, -.026)]), 'brass'), (box(W - .17, .24, .024, ((W + .055) / 2, cy - hh / 2 + .18, 0), .006), 'walnut'), (box(W - .17, .035, .040, ((W + .055) / 2, cy - hh / 2 + .315, 0), .006), 'brass'), (box(.014, hh, .012, (W + .008, cy, 0), .003), 'rubber'), (cyl(.016, W - .20, ((W + .055) / 2, cy - .02, .060), SIDE, n=10), 'brass')] + [(cyl(.011, .05, (x, cy - .02, .040), UP, n=8), 'brass') for x in (.17, W - .14)]
        q = (0, .42 + i * pi / 2, 0); V += put(leaf4(), rot=q); L += put([(box(W - .175, hh - .46, .010, ((W + .055) / 2, cy + .165, 0), 0), 'glass')], rot=q)
    F += [(cyl(.042, hi - lo, (0, (lo + hi) / 2, 0), n=16), 'steel')]
    for y, s in ((hi, -1), (lo - .01, 1)): F += [(lathe([(0, 0), (.175, 0), (.175, .030), (.150, .045), (.118, .055), (.110, .120), (.085, .140), (.070, .165), (.046, .172), (0, .172)], (0, y, 0), (pi if s < 0 else 0, 0, 0), 28), 'chrome')] + [(cyl(.013, .022, (sin(a) * .148, y + s * .045, cos(a) * .148), n=6), 'iron') for a in (i * pi / 4 for i in range(8))] + [(ring(.113, .009, (0, y + s * .088, 0), n=28, m=6), 'red')]
    return {'bearing': F, 'panes': G, 'wings': V, 'wing glass': L}

@model('lift')
def f(w, h, d):
    b, t = -h / 2, h / 2; W, D = 1.62, 1.40; y0, y1 = b + .09, .62; zf = D / 2; C = [(box(W + .04, .085, D + .04, (0, b + .045, 0), .010), 'walnut'), (box(W + .06, .020, D + .06, (0, b + .080, 0), .006), 'brass'), (box(W - .10, .008, D - .10, (0, b + .094, 0), .002), 'red'), (box(W + .06, .16, D + .06, (0, y1 + .02, 0), .015), 'walnut'), (box(W + .10, .030, D + .10, (0, y1 + .105, 0), .010), 'brass'), (box(W + .08, .020, D + .08, (0, y1 - .055, 0), .006), 'brass'), (box(W - .20, .05, D - .20, (0, y1 + .14, 0), .015), 'walnut')]
    for x in (-1, 1):
        for z in (-1, 1): C += [(cyl(.032, y1 - y0, (x * (W / 2 - .02), (y0 + y1) / 2, z * (D / 2 - .02)), n=14), 'brass'), (lathe([(.032, 0), (.046, .010), (.046, .05), (.032, .06)], (x * (W / 2 - .02), y0, z * (D / 2 - .02)), n=14), 'gold'), (lathe([(0, 0), (.022, .01), (.032, .035), (.020, .06), (0, .085)], (x * (W / 2 + .01), y1 + .118, z * (D / 2 + .01)), n=12), 'gold')]
    pan = y0 + .62
    for x in (-1, 1): C += [(box(.022, pan - y0, D - .07, (x * (W / 2 - .02), (pan + y0) / 2, 0), .004), 'walnut'), (box(.036, .035, D - .05, (x * (W / 2 - .02), pan, 0), .008), 'brass')] + [(mould(rect(D / 2 - .14, pan - y0 - .16), [(0, 0), (0, .006), (.010, .008), (.018, 0)], (x * (W / 2 - .008), (pan + y0) / 2, z * (D / 4 - .015)), (0, x * pi / 2, 0)), 'brass') for z in (-1, 1)] + [(cyl(.0095, y1 - pan - .05, (x * (W / 2 - .02), (y1 + pan) / 2 - .02, (i - 4.5) * .128), n=6), 'brass') for i in range(10)] + [(ring(.050, .007, (x * (W / 2 - .02), y1 - .14, (i - 4) * .128), SIDE, 10, 4), 'gold') for i in range(9)]
    C += [(box(W - .07, y1 - y0, .02, (0, (y0 + y1) / 2, -D / 2 + .02), .004), 'walnut'), (box(W - .40, y1 - pan - .16, .008, (0, (y1 + pan) / 2, -D / 2 + .036), 0), 'mirror'), (mould(rect(W - .36, y1 - pan - .12, 0, (y1 + pan) / 2), [(0, 0), (0, .020), (.022, .020), (.022, 0)], (0, 0, -D / 2 + .028)), 'gold'), (cyl(.012, W - .3, (0, pan - .04, -D / 2 + .075), SIDE, n=8), 'brass'), (lathe([(0, 0), (.13, 0), (.12, -.03), (.06, -.05), (0, -.055)], (0, y1 - .06, 0), n=20), 'bulb')]
    gw = (W - .10) / 2; gh = y1 - y0 - .09; gy = (y0 + y1) / 2 - .02
    for s in (-1, 1):
        n, m = 5, 6; X = [s * (.022 + (gw - .04) * i / n) for i in range(n + 1)]; dy = (gh - .10) / m
        C += [(box(.018 if 0 < i < n else .034, gh, .012 if 0 < i < n else .030, (x, gy, zf - .03), .003, seg=1), 'brass') for i, x in enumerate(X)]
        for i in range(n):
            for j in range(m): cx, cyy = (X[i] + X[i + 1]) / 2, gy + (j - (m - 1) / 2) * dy; L = math.hypot(X[1] - X[0], dy); a = math.atan2(abs(X[1] - X[0]), dy); C += [(box(.012, L, .005, (cx, cyy, zf - .030 + q * .009), 0, (0, 0, q * a)), 'brass') for q in (-1, 1)]
        for i in range(1, n): C += [(box(.020, .020, .034, (X[i], gy + (j - m / 2) * dy, zf - .03), 0, (0, 0, pi / 4)), 'gold') for j in range(1, m)]
        C += [(tube([(s * .055, gy + .10, zf - .015), (s * .055, gy + .09, zf + .030), (s * .055, gy - .09, zf + .030), (s * .055, gy - .10, zf - .015)], .011, 7, smooth=False), 'gold')]
    C += [(box(W - .05, .024, .05, (0, y, zf - .03), .005), 'brass') for y in (y0 + .02, y1 - .065)]
    dial = [(sin(a) * .19, cos(a) * .19) for a in (-pi / 2 + pi * i / 14 for i in range(15))]; C += [(poly(dial, .020, (0, y1 - .040, zf + .042), bevel=.004), 'cream'), (mould(dial, [(-.014, -.012), (-.014, .018), (.004, .018), (.004, -.012)], (0, y1 - .040, zf + .042)), 'gold'), (box(.012, .145, .006, (.050, y1 + .025, zf + .058), .002, (0, 0, -.66)), 'paint_red'), (ball(.018, (0, y1 - .032, zf + .056), (1, 1, .6), sub=2), 'gold')] + [(text('G1234'[i], .040, (sin(a) * .150, y1 - .040 + cos(a) * .150, zf + .0535), (0, 0, 0)), 'black') for i, a in enumerate((-1.25, -.62, 0, .62, 1.25))]
    ty = y1 + .165; cab = [(q, 'steel') for x in (-.065, 0, .065) for q in rope([(x, ty + .06, 0), (x, t, 0)], .0155, 5, 5, 4)] + [(box(.62, .055, .09, (0, ty + .025, z), .006), 'iron') for z in (-.075, .075)] + [(cyl(.10, .055, (0, ty + .075, 0), UP, n=26), 'iron'), (ring(.098, .012, (0, ty + .075, .022), UP, 26, 6), 'steel'), (cyl(.030, .20, (0, ty + .075, 0), UP, n=12), 'chrome'), (box(.24, .035, .06, (0, ty + .135, 0), .006), 'iron')] + [(lathe([(.017, 0), (.028, .01), (.028, .05), (.017, .07)], (x, ty + .13, 0), n=12), 'brass') for x in (-.065, 0, .065)]
    rx = W / 2 + .062; brake = []
    for s in (-1, 1): brake += [(box(.016, h - .02, .075, (s * (rx + .012), 0, 0), .003), 'steel'), (box(.045, h - .02, .014, (s * (rx - .008), 0, 0), .003), 'steel')] + [(box(.110, .150, .040, (s * (rx - .030), y1 + .215, z * .048), .008), 'paint_red') for z in (-1, 1)] + [(cyl(.020, .17, (s * (rx - .065), y1 + .215, 0), UP, n=10), 'chrome'), (tube(wind(path([(s * (rx - .10), y1 + .175, 0), (s * (rx - .30), y1 + .175, 0)], 42), .026, 6), .0055, 4, smooth=False), 'steel'), (cyl(.009, .28, (s * (rx - .20), y1 + .175, 0), SIDE, n=8), 'iron'), (box(.035, .07, .08, (s * (rx - .32), y1 + .18, 0), .006), 'iron')]
    cx, cy = W / 2 + .015, gy + .05; K = [(box(.150, .34, .055, (cx - .055, cy, zf + .035), .012), 'black'), (mould(rect(.150, .34, cx - .055, cy), [(.006, 0), (.006, .008), (.014, .008), (.014, 0)], (0, 0, zf + .060)), 'brass'), (cyl(.030, .022, (cx - .055, cy - .105, zf + .072), UP, n=18), 'paint_red'), (ring(.034, .005, (cx - .055, cy - .105, zf + .064), UP, 20, 5), 'cheese'), (box(.090, .040, .004, (cx - .055, cy + .128, zf + .064), .001), 'readout'), (text('3', .034, (cx - .055, cy + .128, zf + .0665)), 'led'), (tube([(cx - .055, cy + .17, zf + .03), (cx - .055, cy + .40, zf + .03), (cx - .02, y1 - .04, zf + .02)], .010, 6), 'iron')] + [(cyl(.015, .014, (cx - .055 + (i % 2 - .5) * .058, cy + .070 - (i // 2) * .046, zf + .066), UP, n=12), 'led' if i == 3 else 'brass') for i in range(6)]
    return {'cable': cab, 'brake': brake, 'control box': K, 'doors': C}

@model('reception_bell')
def f(w, h, d):
    b = -h / 2; return {'dome': [(lathe(S([(0, b), (.056, b), (.0595, b + .003), (.0590, b + .008), (.050, b + .0125), (.036, b + .015)], 2) + [(0, b + .015)], n=40), 'ebony'), (ring(.0585, .0016, (0, b + .0085, 0), n=40, m=5), 'brass'), (cyl(.007, .012, (0, b + .019, 0), n=14), 'steel'), (lathe(S([(.0515, b + .0195), (.0525, b + .0205), (.0510, b + .028), (.0455, b + .041), (.034, b + .052), (.018, b + .0585), (.008, b + .0600)], 3) + [(0, b + .060)], n=40), 'brass'), (ring(.0520, .0013, (0, b + .0215, 0), n=40, m=5), 'gold'), (ring(.0438, .0007, (0, b + .0438, 0), n=44, m=4), 'gold'), (lathe([(0, b + .059), (.0105, b + .059), (.0105, b + .0615), (.0045, b + .063), (.0042, b + .069), (0, b + .069)], n=20), 'chrome'), (lathe(S([(.004, b + .068), (.0095, b + .0695), (.0110, b + .0735), (.0085, b + .078), (0, b + .080)], 3), n=24), 'chrome')]}

@model('telephone')
def f(w, h, d):
    b = -h / 2; B = [(box(.235, .016, .225, (0, b + .014, 0), .005), 'walnut'), (box(.220, .008, .210, (0, b + .025, 0), .003), 'walnut')] + [(ball(.011, (x * .10, b + .006, z * .095), (1, .6, 1), sub=2), 'brass') for x in (-1, 1) for z in (-1, 1)]; bm = box(.126, .092, .150, bevel=.012, seg=3)
    for v in bm.verts: k = v.co.y / .092 + .5; v.co.x *= 1 - .20 * k; v.co.z = v.co.z * (1 - .42 * k) - .030 * k - .018; v.co.y += b + .073
    B += [(bm, 'ebony')]; tl = -.60; at, rt = (0, b + .073, .0385), (tl, 0, 0); hole = [(sin(a) * .0305, cos(a) * .0305) for a in (.9 + i * .50 for i in range(10))]
    B += put([(cyl(.046, .006, (0, 0, .002), UP, n=36, bevel=.002), 'black'), (cyl(.041, .002, (0, 0, .006), UP, n=32, bevel=.0005), 'cream'), (ring(.0445, .0025, (0, 0, .006), UP, 36, 6), 'brass'), (cyl(.0175, .004, (0, 0, .0095), UP, n=24, bevel=.001), 'brass'), (cyl(.0135, .002, (0, 0, .0118), UP, n=20, bevel=.0005), 'cream'), (tube([(.040, -.022, .006), (.030, -.017, .013), (.024, -.014, .012)], .0022, 6), 'chrome')] + [(ring(.0072, .0014, (x, y, .0105), UP, 12, 4), 'brass') for x, y in hole] + [(text(str((i + 1) % 10), .0105, (x, y, .0075)), 'black') for i, (x, y) in enumerate(hole)] + [(ring(.0215, .0012, (0, 0, .0105), UP, 24, 4), 'brass'), (ring(.0390, .0012, (0, 0, .0105), UP, 32, 4), 'brass')], at, rt)
    zc = -.050; yc = b + .120; B += [(box(.095, .010, .030, (0, yc + .002, zc), .003), 'brass')] + [(tube([(s * .036, yc, zc), (s * .040, yc + .016, zc), (s * .043, yc + .022, zc + q * .012), (s * .044, yc + .040, zc + q * .017)], [.0042, .0042, .0038, .0034], 7), 'brass') for s in (-1, 1) for q in (-1, 1)]
    for s in (-1, 1): B += [(cyl(.0045, .030, (s * .088, b + .042, .070), n=8), 'steel'), (lathe(S([(.0275, b + .046), (.0280, b + .0475), (.0265, b + .056), (.019, b + .0665), (.007, b + .0715)], 2) + [(0, b + .0718)], (s * .088, 0, .070), n=24), 'brass'), (ring(.0277, .0012, (s * .088, b + .0475, .070), n=28, m=5), 'gold'), (ball(.0045, (s * .088, b + .0735, .070), sub=2), 'chrome')]
    B += [(tube([(0, b + .030, .078), (0, b + .050, .084), (.030, b + .052, .080)], .0016, 5), 'steel'), (ball(.0058, (.034, b + .052, .079), sub=2), 'brass'), (box(.020, .010, .014, (0, b + .033, .078), .002), 'iron')]; hy = yc + .046
    H = [(tube([(-.088, hy - .006, zc), (-.055, hy + .010, zc), (0, hy + .015, zc), (.055, hy + .010, zc), (.088, hy - .006, zc)], [.0105, .0115, .0125, .0115, .0105], 14), 'ebony')] + [(lathe(S([(0, .006), (.012, .004), (.018, -.008), (.0215, -.022), (.0265, -.030), (.0265, -.034), (.020, -.036)], 2) + [(.016, -.031), (0, -.030)], (s * .095, hy - .002, zc), (0, 0, s * -.12), 20), 'ebony') for s in (-1, 1)] + [(ring(.0258, .0018, (s * .0912, hy - .0335, zc), (0, 0, s * -.12), 24, 5), 'brass') for s in (-1, 1)] + [(ring(.0115, .0022, (s * .032, hy + .0130, zc), (0, 0, pi / 2 - s * .10), 18, 5), 'brass') for s in (-1, 1)]
    P = path([(-.101, hy - .030, zc), (-.108, hy - .060, zc + .006), (-.114, b + .062, zc + .018), (-.104, b + .036, zc + .022), (-.080, b + .036, zc + .012), (-.058, b + .044, zc + .006)], 140)
    return {'handset': H, 'bell': B, 'cord': [(tube(wind(P, .0062, 19), .0025, 5, smooth=False), 'black'), (cyl(.0065, .012, (-.060, b + .044, zc + .006), SIDE, n=10), 'brass'), (tube([(.040, b + .036, -.090), (.050, b + .020, -.112), (.070, b + .006, -.120)], .0032, 6), 'black')]}

@model('luggage_trolley')
def f(w, h, d):
    b, t = -h / 2, h / 2; dy = b + .27; X, Z = .50, .245; R = [(box(1.10, .055, .60, (0, dy, 0), .012), 'walnut'), (box(1.04, .012, .54, (0, dy + .032, 0), .004), 'red'), (mould(rect(1.16, .66), [(0, -.018), (0, .018), (.008, .026), (.034, .026), (.034, -.026), (.008, -.026)], (0, dy, 0), (-pi / 2, 0, 0)), 'rubber'), (mould(rect(1.06, .56), [(0, 0), (0, .010), (.012, .010), (.012, 0)], (0, dy + .030, 0), (-pi / 2, 0, 0)), 'brass')]
    for x in (-1, 1):
        for z in (-1, 1): R += [(tube([(x * X, dy + .02, z * Z), (x * X, dy + .55, z * Z), (x * X, dy + 1.02, z * Z), (x * .44, dy + 1.30, z * .20), (x * .24, dy + 1.47, z * .10), (x * .02, dy + 1.52, z * .01)], .0175, 8), 'brass'), (lathe([(.018, 0), (.034, .006), (.036, .022), (.024, .034), (.018, .050)], (x * X, dy + .030, z * Z), n=14), 'gold'), (ball(.026, (x * X, dy + .60, z * Z), (1, .7, 1), sub=2), 'gold')]
        R += [(tube([(x * X, dy + .86, -Z), (x * X, dy + .86, Z)], .012, 8), 'brass')]
        for z in (-1, 1): cx, cz = x * .44, z * .21; R += [(ring(.082, .024, (cx, b + .106, cz), SIDE, 20, 7), 'rubber'), (cyl(.066, .030, (cx, b + .106, cz), SIDE, n=20), 'brass'), (cyl(.022, .066, (cx, b + .106, cz), SIDE, n=12), 'gold'), (box(.075, .014, .060, (cx, b + .228, cz), .004), 'steel')] + [(box(.007, .135, .040, (cx + q * .036, b + .165, cz), .002), 'steel') for q in (-1, 1)]
    R += [(tube([(-.36, dy + 1.385, 0), (.36, dy + 1.385, 0)], .013, 8), 'brass'), (lathe([(0, 0), (.034, 0), (.036, .012), (.018, .022), (.016, .032)], (0, dy + 1.525, 0), n=16), 'gold'), (ball(.032, (0, t - .050, 0), sub=3), 'gold'), (cyl(.007, .03, (0, t - .012, 0), n=8, r2=.002), 'gold')] + [(tube([(x * .36, dy + 1.385, 0), (x * .37, dy + 1.395, z * .155)], .009, 6), 'brass') for x in (-1, 1) for z in (-1, 1)]
    y = dy + .038
    def case(bw, bh, bd, x, y, z, m, trim, yaw=0): return put([(box(bw, bh, bd, (0, bh / 2, 0), .018), m), (mould(rect(bw + .004, bh + .004, 0, bh / 2), [(0, -.006), (0, .006), (.012, .006), (.012, -.006)], (0, 0, bd * .12)), trim)] + [(box(.055, .055, .055, (sx * (bw / 2 - .022), bh / 2 + sy * (bh / 2 - .022), sz * (bd / 2 - .022)), .014, seg=1), trim) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)] + [(tube([(-.05, bh * .62, bd / 2), (-.045, bh * .62, bd / 2 + .024), (.045, bh * .62, bd / 2 + .024), (.05, bh * .62, bd / 2)], .008, 6, smooth=False), trim)] + [(box(.034, .040, .010, (sx * bw * .30, bh * .66, bd / 2 + .003), .003), 'brass') for sx in (-1, 1)], (x, y, z), (0, yaw, 0))
    R += case(.82, .30, .42, -.02, y, 0, 'navy', 'brass') + case(.62, .20, .36, -.08, y + .302, 0, 'cream', 'leather', .06) + case(.40, .15, .28, -.10, y + .504, 0, 'green', 'brass', -.10); R += put([(cyl(.125, .15, (0, .075, 0), n=28), 'pink'), (cyl(.132, .045, (0, .15, 0), n=28), 'white'), (ring(.127, .004, (0, .110, 0), n=28, m=4), 'black')], (.335, y + .302, .02))
    bag = [(0, -.62), (.105, -.61), (.115, -.55), (.110, -.18), (.095, -.08), (.045, -.02), (.012, 0), (0, 0)]; R += [(lathe(bag, (.24, dy + 1.335, 0), n=18, squash=(.42, 1, 1.35), fn=lambda a, yy: 1 + .05 * sin(a * 5 + yy * 6)), 'black'), (tube([(.24, dy + 1.33, 0), (.24, dy + 1.365, 0), (.24, dy + 1.40, .018), (.24, dy + 1.408, 0), (.24, dy + 1.395, -.016)], .0045, 5), 'chrome'), (box(.008, .50, .012, (.24, dy + 1.03, .150), .002), 'brass')]
    y2 = y + .66; Tz = .222; st = []
    for x in (-.24, .07): st += [(band([(x, y - .035, Tz + .092), (x, y + .02, Tz + .010), (x, y + .30, Tz + .008), (x, y + .36, .200), (x, y + .49, .194), (x, y + .545, .152), (x, y2 - .02, .150), (x, y2, .130), (x, y2, -.130), (x, y2 - .02, -.150), (x, y + .49, -.194), (x, y + .30, -Tz - .008), (x, y - .035, -Tz - .060)], .048, t=.006, smooth=False), 'leather'), (mould(rect(.075, .060), [(0, -.004), (0, .008), (.013, .008), (.013, -.004)], (x, y + .17, Tz + .012)), 'brass'), (box(.010, .050, .008, (x, y + .17, Tz + .020), .002), 'brass'), (box(.052, .016, .010, (x, y + .11, Tz + .013), .003), 'leather')]
    bx, bz = .44, .21; br = [(box(.080, .050, .030, (bx, b + .165, bz + .096), .006, (-.75, 0, 0)), 'steel'), (tube([(bx + .050, b + .150, bz + .015), (bx + .052, b + .165, bz + .080), (bx + .050, b + .120, bz + .125)], .009, 7), 'steel'), (box(.110, .014, .070, (bx + .005, b + .105, bz + .128), .005, (.35, 0, 0)), 'red'), (cyl(.016, .115, (bx, b + .168, bz + .062), SIDE, n=10), 'chrome')]
    return {'brake': br, 'rail': R, 'strap': st}

@model('suitcase')
def f(w, h, d):
    b = -h / 2; H = .435; W, D = w - .01, .222; c = b + H / 2; P = [(box(W, H, D, (0, c, 0), .032, seg=3), 'leather')] + [(mould(rect(W + .006, H + .006, 0, c), [(0, -.005), (0, .005), (.010, .008), (.030, .005), (.030, -.005)], (0, 0, z)), m) for z, m in ((.028, 'walnut'), (-.028, 'walnut'), (0, 'brass'))]
    P += [(box(.090, .090, .070, (sx * (W / 2 - .038), c + sy * (H / 2 - .038), sz * (D / 2 - .028)), .026, seg=2), 'choc') for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)] + [(ball(.0055, (sx * (W / 2 - .038 + q * .022), c + sy * (H / 2 - .038), D / 2 + .008), (1, 1, .5), sub=1), 'brass') for sx in (-1, 1) for sy in (-1, 1) for q in (-1, 1)]
    P += [(box(W - .10, .0025, .003, (0, c + s * (H / 2 - .040), D / 2 + .0005), 0), 'cream') for s in (-1, 1)] + [(box(.0025, H - .10, .003, (s * (W / 2 - .040), c, D / 2 + .0005), 0), 'cream') for s in (-1, 1)]
    for s in (-1, 1): x = s * .215; P += [(mould(rect(D + .012, H + .012), [(0, -.021), (0, .021), (.007, .021), (.007, -.021)], (x, c, 0), (0, pi / 2, 0)), 'black'), (mould(rect(.062, .050), [(0, -.002), (0, .006), (.010, .006), (.010, -.002)], (x, c + .075, D / 2 + .007)), 'brass'), (box(.007, .042, .006, (x, c + .075, D / 2 + .013), .002), 'brass'), (box(.045, .014, .008, (x, c + .030, D / 2 + .008), .003), 'black'), (poly([(-.021, .05), (.021, .05), (.021, -.045), (0, -.065), (-.021, -.045)], .006, (x, c - .005, D / 2 + .009)), 'black')] + [(ball(.0032, (x, c - .010 - i * .016, D / 2 + .013), sub=1), 'brass') for i in range(3)]
    top = b + H; P += [(tube([(-.085, top + .002, 0), (-.080, top + .032, 0), (-.045, top + .052, 0), (0, top + .055, 0), (.045, top + .052, 0), (.080, top + .032, 0), (.085, top + .002, 0)], [.008, .010, .0125, .0135, .0125, .010, .008], 10), 'leather')] + [(box(.034, .012, .040, (s * .085, top + .005, 0), .004), 'brass') for s in (-1, 1)]
    zf = D / 2 + .0015; lab = lambda q, x, y, r: P.extend(put(q, (x, c + y, zf), (0, 0, r)))
    lab([(poly(oval(.062, .062, 28), 0), 'navy'), (poly(oval(.056, .056, 28), 0, (0, 0, .0004)), 'ice'), (poly([(-.050, -.020), (-.022, .022), (-.010, .008), (.012, .036), (.050, -.020), (.030, -.045), (-.030, -.045)], 0, (0, 0, .0008)), 'stone'), (poly([(-.022, .022), (-.010, .008), (-.018, .004), (-.030, .010)], 0, (0, 0, .0012)), 'snow'), (poly([(.012, .036), (.026, .015), (.014, .012), (.004, .018), (-.002, .018)], 0, (0, 0, .0012)), 'snow'), (poly(rect(.11, .024, 0, -.024), 0, (0, 0, .0016)), 'red'), (text('ALPEN', .024, (0, -.024, .0020)), 'white')], -.075, -.060, .16)
    lab([(poly(rect(.120, .078), 0), 'cream'), (poly(rect(.110, .068), 0, (0, 0, .0004)), 'orange'), (poly(rect(.110, .026, 0, -.021), 0, (0, 0, .0008)), 'cobalt'), (poly(oval(.015, .015, 14, -.025, .010), 0, (0, 0, .0008)), 'cheese'), (poly([(.010, -.010), (.034, -.010), (.026, -.018), (.014, -.018)], 0, (0, 0, .0012)), 'white'), (poly([(.021, -.008), (.021, .024), (.036, -.006)], 0, (0, 0, .0012)), 'white'), (text('CAPRI', .022, (0, -.024, .0014)), 'white')], .075, .045, -.12)
    lab([(poly(rect(.088, .050), 0), 'green'), (poly(rect(.080, .042), 0, (0, 0, .0004)), 'linen'), (text('WIEN', .026, (0, .002, .0008)), 'green')], .085, -.105, .30); lab([(poly([(-.030, -.020), (.034, -.022), (.030, .004), (.036, .018), (-.010, .022), (-.030, .016)], 0), 'linen'), (poly(rect(.046, .006, 0, 0), 0, (0, 0, .0004)), 'red')], -.095, .085, -.25)
    L = [(box(.074, .058, .010, (0, top - .040, D / 2 + .005), .004), 'brass'), (box(.050, .010, D / 2 + .012, (0, top + .004, D / 4), .003), 'brass'), (box(.050, .046, .010, (0, top - .018, D / 2 + .010), .004), 'brass'), (cyl(.012, .008, (0, top - .042, D / 2 + .013), UP, n=16), 'gold'), (cyl(.0036, .003, (0, top - .040, D / 2 + .0175), UP, n=10), 'black'), (box(.0036, .011, .003, (0, top - .046, D / 2 + .0170), 0), 'black')]
    for s in (-1, 1): x = s * .135; L += [(box(.044, .050, .008, (x, top - .036, D / 2 + .004), .003), 'brass'), (box(.028, .010, D / 2 + .010, (x, top + .004, D / 4), .003), 'brass'), (box(.028, .034, .009, (x, top - .013, D / 2 + .008), .003), 'gold'), (cyl(.006, .034, (x, top - .034, D / 2 + .011), SIDE, n=8), 'gold')]
    return {'lock': L, 'shell': P}

@model('skis')
def f(w, h, d):
    b, t = -h / 2, h / 2; L = h - .02; prof = lambda v: -.018 + .012 * sin(min(v / .82, 1) * pi) + .085 * max(0, (v - .82) / .18) ** 1.7; wid = lambda v: .083 * (1 - .13 * sin(min(v / .84, 1) * pi)) * (1 if .012 < v < .88 else .86 if v <= .012 else max(.02, math.sqrt(max(0, 1 - ((v - .88) / .12) ** 2.4)))); P = []
    for s in (-1, 1):
        x0 = s * .052; on = lambda x, v, lift=0: (x0 + x * wid(v), b + .01 + v * L, prof(v) + lift); strip = lambda x, k, v0, v1, m, lift=.0085, n=14: P.append((sheet(lambda u, v: on(x + (v - .5) * k, v0 + (v1 - v0) * u, lift), n, 1, .002), m))
        P += [(sheet(lambda u, v: on(u - .5, v), 4, 40, .014), 'oak')]; strip(0, .13, .02, .80, 'walnut'); strip(-.40, .07, .02, .93, 'red'); strip(.40, .07, .02, .93, 'red')
        P += [(xf(poly(star(.020, .008, 6), .003), on(0, .905, .012), (.42, 0, 0)), 'red'), (box(.090, .020, .020, (x0, b + .012, prof(0)), .003), 'steel')]; yb = b + .80; z = prof(.44) + .008
        P += [(box(.070, .16, .010, (x0, yb, z + .003), .003), 'iron'), (box(.060, .062, .006, (x0, yb - .055, z + .010), .002), 'rubber')] + [(poly([(0, 0), (.034, 0), (.030, .034), (.006, .040)], .005, (x0 + q * .038, yb + .010, z + .006), (0, -pi / 2, 0)), 'steel') for q in (-1, 1)] + [(tube([(x0 - .036, yb + .028, z + .022), (x0 - .020, yb + .030, z + .042), (x0 + .020, yb + .030, z + .042), (x0 + .036, yb + .028, z + .022)], .006, 6), 'leather'), (tube([(x0 - .038, yb + .02, z + .014), (x0 - .034, yb - .08, z + .022), (x0, yb - .115, z + .026), (x0 + .034, yb - .08, z + .022), (x0 + .038, yb + .02, z + .014)], .0035, 5), 'steel')]
        px = s * .124; P += [(cyl(.0085, 1.42, (px, b + .78, .004), n=10), 'pine'), (cyl(.0135, .13, (px, b + 1.52, .004), n=12), 'leather'), (ball(.016, (px, b + 1.592, .004), (1, .8, 1), sub=2), 'black'), (lathe([(0, b + .012), (.003, b + .030), (.0085, b + .075)], (px, 0, .004), n=8), 'steel'), (ring(.040, .0045, (px, b + .130, .004), (.15, 0, 0), 20, 5), 'black'), (tube([(px, b + 1.575, .012), (px + s * .012, b + 1.52, .030), (px + s * .006, b + 1.40, .030), (px - s * .002, b + 1.45, .016), (px, b + 1.565, .010)], .003, 5), 'leather')] + [(tube([(px, b + .142, .004), (px + sin(a) * .040, b + .130, .004 + cos(a) * .040)], .0028, 4), 'leather') for a in (.4, .4 + pi / 2, .4 + pi, .4 + 1.5 * pi)]
    st = []
    for y, zz in ((b + .44, .0), (b + 1.24, .0)):
        z1, z0 = .034, -.038; st += [(sheet(lambda u, v: (lambda a: ((abs(cos(a)) ** .45 * (1 if cos(a) > 0 else -1)) * .143, y + (v - .5) * .046, (z0 + z1) / 2 + (abs(sin(a)) ** .45 * (1 if sin(a) > 0 else -1)) * (z1 - z0) / 2))(2 * pi * u), 36, 1, .006), 'leather'), (mould(rect(.062, .066), [(0, -.004), (0, .007), (.012, .007), (.012, -.004)], (0, y, z1 + .006)), 'brass'), (box(.036, .008, .008, (.006, y, z1 + .012), .002), 'brass'), (box(.012, .052, .012, (.055, y, z1 + .004), .003), 'leather'), (poly([(0, -.021), (.090, -.021), (.108, 0), (.090, .021), (0, .021)], .005, (.012, y, z1 + .007)), 'leather')]
    st += [(band([(-.030, b + 1.262, z0 - .001), (-.012, b + 1.40, z0), (0, b + 1.50, z0 - .004), (.012, b + 1.40, z0), (.030, b + 1.262, z0 - .001)], .022, t=.004), 'leather')]
    return {'strap': st, 'planks': P}
