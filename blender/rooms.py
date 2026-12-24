from kit import *
pi = math.pi; tau = 2 * pi

def sm(prof, k=4, lo=0):
    P = [Vector(p) for p in prof]; P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]; out = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]
        for j in range(k): t = j / k; q = .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3); out.append((max(q.x, lo), q.y))
    return out + [tuple(prof[-1])]
def turn(prof, at=(0, 0, 0), rot=(0, 0, 0), n=20, k=3, squash=(1, 1, 1), fn=None): return lathe(sm(prof, k), at, rot, n, squash, fn)
def ext(poly, t, at=(0, 0, 0), rot=(0, 0, 0), bevel=0):
    bm = bmesh.new(); a, b = ([bm.verts.new((x, y, z)) for x, y in poly] for z in (-t / 2, t / 2)); n = len(poly); bm.faces.new(a[::-1]); bm.faces.new(b); cap = {*a}, {*b}
    for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    if bevel: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if any(e.verts[0] in c and e.verts[1] in c for c in cap)], offset=bevel, segments=1, affect='EDGES', profile=.5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return xf(bm, at, rot)
def oval(prof, X, Z, at=(0, 0, 0), n=40, e=1., rot=(0, 0, 0), warp=None, cap=True):
    bm = bmesh.new(); rings = []; p = lambda v: math.copysign(abs(v) ** e, v)
    for o, y in prof: rings.append([bm.verts.new((p(math.sin(a)) * (X + o), y, p(math.cos(a)) * (Z + o))) for a in (tau * i / n for i in range(n))])
    if warp:
        for v in bm.verts: v.co = Vector(warp(*v.co))
    for a, b in zip(rings, rings[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    if cap: bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return xf(bm, at, rot)
def put(L, at=(0, 0, 0), rot=(0, 0, 0), s=(1, 1, 1)): [xf(bm, at, rot, s) for bm, _ in L]; return L
def fr(w, h, t, d, at, m, bevel=.006, seg=1): x, y, z = at; return [(box(w, t, d, (x, y + s * (h - t) / 2, z), bevel, seg=seg), m) for s in (-1, 1)] + [(box(t, h - 2 * t, d, (x + s * (w - t) / 2, y, z), bevel, seg=seg), m) for s in (-1, 1)]
def door(w, h, at, m='walnut', t=.05, knob=0, trim=None):
    x, y, z = at; L = [(box(w, h, .02, at, 0), m)] + fr(w, h, t, .036, (x, y, z + .006), m) + [(box(w - 2 * t - .03, h - 2 * t - .03, .03, (x, y, z + .008), .014, seg=1), m)]
    if trim: L += fr(w - 2 * t + .004, h - 2 * t + .004, .008, .03, (x, y, z + .012), trim, .002)
    if knob: L += [(lathe([(.006, 0), (.007, .012), (.018, .018), (.020, .025), (.014, .034), (0, .037)], (x + knob * (w / 2 - t / 2), y, z + .02), (pi / 2, 0, 0), 10), 'brass')]
    return L
def pad(w, h, t, nx, ny, at=(0, 0, 0), rot=(0, 0, 0), m='leather', res=4, edge=.10, stud='leather', warp=None):
    bm = bmesh.new(); N, M = nx * res, ny * res; g = []
    def co(u, v):
        a, b = abs(math.sin(pi * (u * nx + v * ny) / 2)), abs(math.sin(pi * (u * nx - v * ny) / 2)); k = min(1, min(u, 1 - u) * w / (edge * h), min(v, 1 - v) / edge); return Vector(((u - .5) * w, (v - .5) * h, t * math.sqrt(1 - (1 - k) ** 2) * (1 - (.55 - .30 * min(a, b) ** .6 - .25 * max(a, b) ** .5) * k * k)))
    W = warp or (lambda p: p)
    for i in range(N + 1): g.append([bm.verts.new(W(co(i / N, j / M))) for j in range(M + 1)])
    for i in range(N):
        for j in range(M): bm.faces.new((g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]))
    bm.faces.new([g[i][0] for i in range(N, -1, -1)] + [g[0][j] for j in range(1, M + 1)] + [g[i][M] for i in range(1, N + 1)] + [g[N][j] for j in range(M - 1, 0, -1)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); L = [(bm, m)]
    for i in range(1, nx):
        for j in range(1, ny):
            if (i + j) % 2 == 0: L.append((ball(min(w / nx, h / ny) * .13, W(co(i / nx, j / ny)), sub=1), stud))
    return put(L, at, rot)
def text(s, size, at, rot=(0, 0, 0), t=.001, res=1):
    c = bpy.data.curves.new('t', 'FONT'); c.body = s; c.size = size; c.extrude = t; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.resolution_u = res; o = bpy.data.objects.new('t', c); bm = bmesh.new(); bm.from_mesh(o.to_mesh()); o.to_mesh_clear(); bpy.data.objects.remove(o); bpy.data.curves.remove(c); return xf(bm, at, rot)
def brk(d, h, t, w, at, m, rot=0):
    poly = [(0, 0), (d, 0), (d, -t)] + [(t + (d - t) * (1 - math.sin(a)), -t - (h - t) * (1 - math.cos(a))) for a in (pi / 2 * i / 7 for i in range(1, 8))] + [(0, -h)]; return [(ext(poly, w, at, (0, rot - pi / 2, 0), .003), m)]
def esse(c, L, R, phi, r, flip=1, n=8, m=4):
    A = [(-L / 2 + math.sin(-a) * q, R - math.cos(a) * q) for a, q in ((1.25 * tau * (1 - i / n), R * (.16 + .84 * (i / n) ** .8)) for i in range(n + 1))]; P = A + [(-x, -y) for x, y in A[::-1]]; co, si = math.cos(phi), math.sin(phi); return tube([(c[0] + x * co - y * flip * si, c[1] + x * si + y * flip * co, 0) for x, y in P], r, m, smooth=False)
def pillow(w, h, t, at, rot, m='linen'):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1); c = lambda v, e: math.copysign(abs(v) ** e, v)
    for v in bm.verts: x, y, z = v.co; v.co = Vector((c(x, .55) * w / 2, c(y, .55) * h / 2, c(z, 1.15) * t / 2 * (1 - .35 * max(abs(x), abs(y)) ** 6)))
    return xf(bm, at, rot), m
def scroll(cx, cy, r0, r1, a0, turns, n=14, z=0): return [(cx + math.cos(a) * r, cy + math.sin(a) * r, z) for a, r in ((a0 + turns * tau * i / n, r0 + (r1 - r0) * i / n) for i in range(n + 1))]
def band(r, y0, y1, at=(0, 0, 0), n=10, rot=(0, 0, 0)): return lathe([(r, y0), (r, y1)], at, rot, n)
def screw(r, at, rot=(pi / 2, 0, 0), m='steel', washer=True): return ([(cyl(r * 1.5, r * .35, at, rot, n=14, bevel=.002), m)] if washer else []) + [(xf(cyl(r, r * 1.1, (0, r * .5, 0), n=6, bevel=.003), at, rot), m)]
def bead(r, pts, m, sub=1): return [(ball(r, p, sub=sub), m) for p in pts]

def strut(p, q, w, d, m, bevel=.006, taper=1):
    p, q = Vector(p), Vector(q); bm = box(w, (q - p).length, d, (0, 0, 0), bevel, seg=1, taper=taper); bmesh.ops.transform(bm, matrix=Matrix.Translation((p + q) / 2) @ Vector((0, 1, 0)).rotation_difference(q - p).to_matrix().to_4x4(), verts=bm.verts); return bm, m
def hoop(prof, at=(0, 0, 0), rot=(0, 0, 0), n=40):
    bm = bmesh.new(); g = [[bm.verts.new((math.sin(a) * r, y, math.cos(a) * r)) for r, y in prof] for a in (tau * i / n for i in range(n))]; k = len(prof)
    for i in range(n):
        for j in range(k): bm.faces.new((g[i][j], g[i][(j + 1) % k], g[(i + 1) % n][(j + 1) % k], g[(i + 1) % n][j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return xf(bm, at, rot)
def castor(at, r=.028, wheel='brass', turnd=0): x, y, z = at; return put([(cyl(r, r * .8, (0, r, 0), (0, 0, pi / 2), n=16, bevel=.004), wheel), (cyl(r * .35, r * 1.5, (0, r, 0), (0, 0, pi / 2), n=8, bevel=.002), 'brass')] + [(box(.005, r * 1.6, r * .8, (s * r * .6, r * 1.6, 0), .002, seg=1), 'brass') for s in (-1, 1)] + [(cyl(r * .8, r * .8, (0, r * 2.6, 0), r2=r * 1.0, n=14, bevel=.003), 'brass')], at, (0, turnd, 0))
def cabriole(top, H, sx, sz, m='walnut', k=1., mount='gold', shoe=1.):
    x, y, z = top; q = lambda o, t: (x + sx * o * k, y - H * t, z + sz * o * k); pts, rs = curve([q(0, 0), q(.022, .14), q(.020, .34), q(-.004, .64), q(-.004, .86), q(.024, .985)], [.042 * k, .050 * k, .036 * k, .021 * k, .017 * k, .024 * k], 3); L = [(tube(pts, rs, 11, smooth=False), m)]
    if mount: L += [(ball(.032 * k, q(.054, .12), (.9, 1.5, .9), sub=2), mount), (ball(.022 * k, q(.046, .22), (.8, 1.9, .8), sub=2), mount), (tube([q(-.003, .84), q(.002, .885), q(.010, .93), q(.022, .97), q(.034, .980), q(.042, .985)], [r * k * shoe for r in (.020, .021, .024, .029, .025, .010)], 11, smooth=False), mount)]
    return L
def bail(at, w=.09, m='brass'): x, y, z = at; return [(cyl(.013, .008, (x + s * w / 2, y, z + .002), (pi / 2, 0, 0), n=12, bevel=.002), m) for s in (-1, 1)] + [(tube([(x - w / 2, y, z + .012), (x - w * .46, y - .025, z + .018), (x, y - .034, z + .020), (x + w * .46, y - .025, z + .018), (x + w / 2, y, z + .012)], .0048, 6), m)]

BOTTLES = [[(.036, 0), (.038, .02), (.038, .19), (.015, .235), (.013, .30)], [(.040, 0), (.042, .02), (.042, .13), (.030, .20), (.014, .25), (.013, .30)], [(.044, 0), (.047, .02), (.046, .13), (.018, .24), (.016, .31)], [(.045, 0), (.052, .03), (.050, .12), (.028, .165), (.014, .18), (.015, .23)], [(.030, 0), (.032, .02), (.030, .16), (.013, .28), (.012, .35)], [(.030, 0), (.055, .03), (.060, .07), (.030, .13), (.013, .15), (.017, .21)], [(.040, 0), (.034, .05), (.044, .13), (.040, .17), (.013, .20), (.013, .26)], [(.026, 0), (.028, .02), (.036, .16), (.034, .18), (.012, .21), (.012, .25)]]
def bottle(i, at, glass, label='paper', cap='brass', s=1., square=False, n=10):
    p = [(r * s, y * s) for r, y in BOTTLES[i % len(BOTTLES)]]; top, (nr, _) = p[-1][1], p[-1]; q = dict(n=4, rot=(0, pi / 4, 0)) if square else dict(n=n); k = 1.25 if square else 1; L = [(lathe([(r * (k if y < .19 * s else 1), y) for r, y in p], at, **q), glass)]
    a, b = p[1], p[2]; lo, hi = a[1] + (b[1] - a[1]) * .18, a[1] + (b[1] - a[1]) * .75; r = max(a[0], b[0]) * k * 1.02
    if label: L.append((lathe([(r, lo), (r, hi)], at, **q), label))
    x, y, z = at; L.append((ball(.019 * s, (x, y + top + .012 * s, z), sub=1), cap) if i % len(BOTTLES) in (3, 5, 6) else (band(nr * 1.25, top - .035 * s, top + .008 * s, at, 8), cap)); return L

@model('back_bar')
def f(w, h, d):
    b = -h / 2; rnd = random.Random(7); W = [(box(w - .04, .80, d - .10, (0, b + .46, -.03)), 'walnut'), (box(w, .09, d - .04, (0, b + .045, -.01), .015), 'ebony'), (box(w, .05, d, (0, b + .885, 0), .015), 'black'), (box(w - .04, 1.36, .03, (0, b + 1.56, -d / 2 + .015), 0), 'walnut'), (box(w, .06, .36, (0, b + 2.24, -.07), .02), 'walnut'), (box(w - .08, .10, .28, (0, b + 2.17, -.11), .012, seg=1), 'walnut'), (box(w - .06, .012, .345, (0, b + 2.205, -.07), 0), 'brass')]
    W += [(ext([(-.62, 0), (.62, 0), (.60, .03)] + [(math.cos(a) * .42, .03 + math.sin(a) * .10) for a in (pi * i / 10 for i in range(11))] + [(-.60, .03)], .10, (0, b + 2.27, .03), (0, 0, 0), .01), 'walnut'), (cyl(.045, .02, (0, b + 2.335, .085), (pi / 2, 0, 0), n=18), 'brass')]
    for i in range(6): W += door(.55, .68, (-1.45 + i * .58, b + .47, d / 2 - .075), knob=1 if i % 2 == 0 else -1, trim='brass')
    for x in (-1.72, -.60, .60, 1.72): W += [(box(.12, 1.22, .13, (x, b + 1.51, -.165), .01, seg=1), 'walnut'), (box(.15, .06, .17, (x, b + .94, -.15), .012, seg=1), 'walnut'), (box(.15, .05, .17, (x, b + 2.09, -.15), .012, seg=1), 'brass'), (box(.05, 1.0, .02, (x, b + 1.5, -.10), .008, seg=1), 'ebony')]
    W += [(box(.06, .035, .05, (-1.70 + i * .17, b + 2.115, .025), 0), 'walnut') for i in range(21)]
    M, B = [], []; cols = [('leaf', 'paper'), ('leaf', 'cream'), ('leaf', 'gold'), ('needle', 'paper'), ('needle', 'red'), ('amber', 'paper'), ('amber', 'black'), ('wine', 'paper'), ('wine', 'gold'), ('crystal', 'red'), ('crystal', 'navy'), ('glass', 'black'), ('cobalt', 'paper'), ('lime', 'black'), ('choc', 'cheese'), ('choc', 'paper'), ('black', 'gold'), ('copper', 'black'), ('porcelain', 'cobalt'), ('leather', 'cream')]
    for c, bw in ((-1.16, 1.0), (0, 1.08), (1.16, 1.0)):
        r = bw / 2; M.append((box(bw, 1.24, .012, (c, b + 1.52, -d / 2 + .036), 0), 'mirror')); W.append((ext([(-r, .22), (-r, 0)] + [(-math.cos(a) * r, math.sin(a) * .16) for a in (pi * i / 12 for i in range(1, 12))] + [(r, 0), (r, .22)], .05, (c, b + 1.90, -.14)), 'walnut')); W.append((tube([(c - math.cos(a) * (r - .008), b + 1.90 + math.sin(a) * .155, -.112) for a in (pi * i / 14 for i in range(15))], .007, 5), 'brass'))
        for y in (1.25, 1.59):
            W += [(box(bw, .026, .22, (c, b + y, -.125), .006, seg=1), 'walnut'), (box(bw, .034, .008, (c, b + y, -.012), 0), 'brass')]
            for s in (-1, 1): W += brk(.215, .21, .028, .042, (c + s * (r - .06), b + y - .012, -d / 2 + .045), 'brass') + [(ball(.026, (c + s * (r - .06), b + y - .045, -.012), sub=1), 'brass')]
        for k, y in enumerate((.91, 1.263, 1.603)):
            x = c - r + (.13 if k < 2 else .06); end = c + r - (.12 if k < 2 else .05)
            while x < end: g, l = rnd.choice(cols); i = rnd.randrange(8); s = rnd.uniform(.88, 1.08) * (.80 if k == 2 else .92); B += bottle(i, (x, b + y, -.12 + rnd.uniform(-.015, .03)), g, l, rnd.choice(('brass', 'black', 'red', 'bread', 'gold')), s, i in (3, 6) and rnd.random() < .7); x += rnd.uniform(.120, .168)
    return {'shelf bracket': W, 'bottles': B, 'mirror': M}

@model('bar_counter')
def f(w, h, d):
    b = -h / 2; T = [(box(w, .07, d, (0, h / 2 - .035, 0), .022, seg=3), 'walnut'), (box(w - .02, .018, d - .016, (0, h / 2 - .079, 0), 0), 'brass'), (box(w - .10, .06, d - .16, (0, h / 2 - .115, 0), .02), 'walnut'), (box(3.14, .86, .44, (-.38, b + .52, -.12), 0), 'walnut'), (box(.05, .92, .44, (1.95, b + .5, -.12), .008, seg=1), 'walnut'), (box(.76, .9, .03, (1.57, b + .5, -.325), 0), 'ebony'), (box(.76, .03, .42, (1.57, b + .115, -.12), 0), 'walnut'), (box(w - .02, .10, .52, (0, b + .05, -.09), .012, seg=1), 'ebony')]
    for i in range(6): x = -1.95 + i * .78; T += [(box(.09, .84, .05, (x, b + .53, .115), .01, seg=1), 'walnut'), (box(.045, .62, .02, (x, b + .53, .143), .006, seg=1), 'ebony'), (box(.11, .05, .07, (x, b + .125, .12), .01, seg=1), 'brass'), (box(.11, .035, .07, (x, b + .925, .12), .01, seg=1), 'brass')]
    for i in range(4): x = -1.56 + i * .78; T += fr(.69, .78, .05, .04, (x, b + .53, .112), 'walnut', .008) + fr(.60, .69, .012, .045, (x, b + .53, .118), 'brass', .003) + pad(.58, .67, .045, 6, 6, (x, b + .53, .10), res=3, stud='brass')
    T += fr(.69, .78, .04, .04, (1.56, b + .53, .112), 'walnut', .008)
    z = .32; R = [(cyl(.026, w - .12, (0, b + .20, z), (0, 0, pi / 2), n=16), 'brass')] + [(ball(.04, (s * (w / 2 - .05), b + .20, z), sub=2), 'brass') for s in (-1, 1)]
    for i in range(6): x = -1.85 + i * .74; R += [(tube([(x, b + .12, .15), (x, b + .13, .24), (x, b + .18, z)], [.02, .016, .02], 8, smooth=False), 'brass'), (cyl(.042, .02, (x, b + .125, .165), (pi / 2, 0, 0), n=14), 'brass'), (cyl(.036, .025, (x, b + .20, z), (0, 0, pi / 2), n=14, bevel=.003), 'brass')]
    kx = 1.56; P = [(turn([(.13, b + .13), (.165, b + .15), (.165, b + .20), (.155, b + .22), (.165, b + .24), (.165, b + .44), (.155, b + .46), (.165, b + .48), (.165, b + .54), (.10, b + .60), (.05, b + .605)], (kx, 0, -.10), n=22, k=2), 'steel'), (ring(.135, .014, (kx, b + .60, -.10), n=20, m=6), 'steel'), (cyl(.05, .06, (kx, b + .63, -.10), n=16), 'brass'), (tube([(kx, b + .65, -.10), (kx, b + .76, -.08), (kx - .10, b + .80, .02), (kx - .20, b + .74, .05), (kx - .24, b + .60, .05)], .024, 10), 'steel'), (tube([(kx - .24, b + .62, .05), (kx - .24, b + .36, .05), (kx - .24, b + .13, .05)], .024, 10), 'steel'), (tube([(kx + .02, b + .66, -.08), (kx + .14, b + .72, .02), (kx + .22, b + .80, .04), (kx + .22, b + .98, .02)], .018, 8), 'copper'), (cyl(.036, .05, (kx - .24, b + .52, .05), n=12), 'brass'), (cyl(.012, .07, (kx - .24, b + .52, .10), (pi / 2, 0, 0), n=8), 'brass'), (ring(.05, .009, (kx - .24, b + .52, .13), (pi / 2, 0, 0), 18, 6), 'red'), (box(.09, .012, .008, (kx - .24, b + .52, .13), .002, seg=1), 'red'), (box(.012, .09, .008, (kx - .24, b + .52, .13), .002, seg=1), 'red')] + [(cyl(.032, .025, (kx - .24, b + y, .05), n=12), 'brass') for y in (.40, .18, .66)]
    return {'top': T, 'foot rail': R, 'beer pipe': P}

@model('bar_stool')
def f(w, h, d):
    b = -h / 2; r = w / 2; seat = turn([(.0, h / 2 - .012), (.06, h / 2 - .004), (.13, h / 2), (.185, h / 2 - .02), (.198, h / 2 - .055), (.19, h / 2 - .085), (.17, h / 2 - .095)], n=40, k=4); B = [(0, 0)] + [(math.sin(a) * .10, math.cos(a) * .10) for a in (tau * i / 7 for i in range(7))]
    for v in seat.verts:
        if v.co.y > h / 2 - .06: v.co.y -= .022 * max(math.exp(-((v.co.x - x) ** 2 + (v.co.z - z) ** 2) / .0011) for x, z in B)
    S = [(seat, 'leather'), (lathe([(.12, h / 2 - .125), (.18, h / 2 - .115), (.192, h / 2 - .095), (.192, h / 2 - .082), (.15, h / 2 - .08)], n=36), 'brass')] + [(ball(.009, (x, h / 2 - .02 - (0 if x or z else .006), z), (1, .6, 1), sub=1), 'brass') for x, z in B] + spin(30, lambda a, i: [(ball(.0055, (math.sin(a) * .195, h / 2 - .088, math.cos(a) * .195), sub=1), 'brass')])
    L = [(turn([(r - .01, b), (r, b + .012), (r - .02, b + .03), (.10, b + .045), (.045, b + .075), (.032, b + .12)], n=36), 'brass'), (turn([(.032, b + .11), (.036, b + .15), (.026, b + .18), (.024, b + .40), (.034, b + .43), (.034, b + .46), (.026, b + .48), (.026, b + .60), (.05, b + .65), (.11, b + .685)], n=20), 'brass'), (ring(.145, .011, (0, b + .27, 0), n=36, m=8), 'brass')] + spin(4, lambda a, i: [(tube([(math.sin(a) * .02, b + .30, math.cos(a) * .02), (math.sin(a) * .145, b + .27, math.cos(a) * .145)], .008, 6), 'brass')])
    return {'leg': L, 'seat': S}

@model('absinthe_drip')
def f(w, h, d):
    b = -h / 2; J = [(turn([(.075, b), (.08, b + .008), (.06, b + .02), (.022, b + .035), (.014, b + .06), (.020, b + .10), (.012, b + .14), (.012, b + .20), (.03, b + .235), (.05, b + .25)], n=24), 'steel'), (turn([(.045, b + .255), (.075, b + .275), (.098, b + .33), (.092, b + .39), (.075, b + .42), (.082, b + .435), (.078, b + .435), (.070, b + .42), (.086, b + .385), (.091, b + .33), (.070, b + .282), (0, b + .27)], n=28), 'crystal'), (turn([(.0, b + .272), (.066, b + .284), (.087, b + .33), (.084, b + .37), (0, b + .37)], n=20, k=2), 'ice'), (turn([(.084, b + .436), (.080, b + .446), (.045, b + .462), (.012, b + .468), (.010, b + .478), (.016, b + .488), (0, b + .50)], n=24), 'steel')]
    T = [(lathe([(.05, b + .235), (.058, b + .24), (.058, b + .258), (.05, b + .263)], n=20), 'brass')] + spin(4, lambda a, i: put([(cyl(.007, .076, (0, 0, .012), (pi / 2, 0, 0), n=8), 'brass'), (cyl(.011, .026, (0, 0, .045), n=10), 'brass'), (tube([(0, 0, .05), (0, -.002, .066), (0, -.024, .07)], [.006, .006, .005], 7), 'brass'), (cyl(.004, .022, (0, .02, .045), n=6), 'brass'), (box(.036, .008, .008, (0, .032, .045), .003, seg=1), 'brass'), (ball(.006, (-.018, .032, .045), sub=1), 'brass'), (ball(.006, (.018, .032, .045), sub=1), 'brass')], (math.sin(a) * .076, b + .245, math.cos(a) * .076), (0, a, 0)), pi / 4)
    F = []
    for i, a in enumerate((pi / 4, -pi / 4)):
        x, z = math.sin(a) * .147, math.cos(a) * .147; g = [(turn([(.028, 0), (.028, .004), (.006, .010), (.006, .035), (.016, .05), (.026, .08), (.031, .135), (.029, .135), (.024, .082), (.014, .055), (0, .05)], n=16, k=2), 'crystal'), (turn([(.008, .050), (.0168, .052), (.0268, .080), (.0300, .105), (0, .105)], n=16, k=2), 'lime'), (box(.022, .0025, .034, (0, .1375, 0), .001, seg=1), 'steel'), (tube([(0, .1375, -.015), (0, .138, -.05), (0, .143, -.075)], [.004, .003, .005], 5), 'steel'), (tube([(0, .1375, .015), (0, .1375, .036)], .004, 5), 'steel'), (box(.017, .014, .017, (0, .146, 0), .002, seg=1), 'snow'), (lathe([(0, 0), (.007, .006), (.009, .014), (.005, .03), (0, .045)], (0, .15, 0), n=8), 'ember')]; F += put(g, (x, b, z), (0, a, 0))
    return {'tap': T, 'jar': J, 'sugar flame': F}

@model('whisky_cask')
def f(w, h, d):
    b = -h / 2; cy = .025; R = .425; N = 26; stave = lambda a, y: 1 - (.010 if round(a / tau * N * 4) % 4 == 0 and abs(y) < half - .004 else 0); X = (pi / 2, 0, 0); half = d / 2 - .02; prof = [(.335, -half + .05), (.335, -half), (.36, -half)] + [(.36 + (R - .36) * (1 - (y / half) ** 2), y) for y in (half * (i / 6 - 1) for i in range(1, 12))] + [(.36, half), (.335, half), (.335, half - .05)]
    S = [(lathe(prof, (0, cy, 0), X, N * 4, fn=stave), 'oak')]; rad = lambda y: .36 + (R - .36) * (1 - (y / half) ** 2) + .004
    for y in (-.47, -.36, -.17, .17, .36, .47): S.append((lathe([(rad(y - .02), y - .024), (rad(y - .02) + .006, y - .022), (rad(y + .02) + .006, y + .022), (rad(y + .02), y + .024)], (0, cy, 0), X, 48), 'iron')); S.append((ball(.010, (0, cy + rad(y), y), (1, .5, 1), sub=1), 'steel'))
    for s in (-1, 1): S += [(cyl(.338, .02, (0, cy, s * (half - .045)), X, n=48, bevel=.001), 'oak')] + [(box(.007, 2 * math.sqrt(.335 ** 2 - (x * .118) ** 2), .004, (x * .118, cy, s * (half - .0345)), 0), 'choc') for x in (-2.5, -1.5, -.5, .5, 1.5, 2.5)] + [(box(.46, .05, .016, (0, cy - .10, s * (half - .030)), .006, seg=1), 'walnut')]
    S += [(cyl(.12, .012, (0, cy + .10, half - .032), X, n=28, bevel=.003), 'brass'), (text('1896', .085, (0, cy + .115, half - .024)), 'black'), (text('OLD REGRET', .029, (0, cy + .06, half - .024)), 'black'), (turn([(.035, 0), (.045, .012), (.03, .03), (0, .034)], (0, cy + R - .008, 0), n=14, k=2), 'bread')]
    y = cy - .235; T = [(cyl(.045, .02, (0, y, half - .025), X, n=16), 'brass'), (cyl(.022, .10, (0, y, half + .01), X, r2=.018, n=12), 'brass'), (cyl(.028, .07, (0, y, half + .04), n=12), 'brass'), (tube([(0, y - .02, half + .04), (0, y - .03, half + .065), (0, y - .075, half + .07)], [.018, .016, .014], 10), 'brass'), (cyl(.009, .05, (0, y + .05, half + .04), n=8), 'brass'), (box(.12, .02, .022, (0, y + .08, half + .04), .008), 'brass')]
    C = [(box(.84, .045, .10, (0, b + .0225, z), .008, seg=1), 'pine') for z in (-.34, .34)] + [(box(.09, .035, .74, (s * .36, b + .062, 0), .006, seg=1), 'pine') for s in (-1, 1)]
    for s in (-1, 1):
        for z in (-.34, .34): C.append((ext([(s * .44, 0), (s * .44, .20), (s * .395, .20)] + [(s * math.sin(a) * .437, cy - b - .045 - math.cos(a) * .437) for a in (1.02, .85, .65, .45)] + [(s * .17, 0)], .10, (0, b + .045, z), (0, 0, 0), .004), 'pine'))
    return {'chock': C, 'tap': T, 'staves': S}

@model('ice_bucket')
def f(w, h, d):
    b = -h / 2; rnd = random.Random(3); B = [(turn([(.055, b), (.075, b + .004), (.078, b + .015), (.055, b + .028), (.062, b + .05), (.088, b + .10), (.098, b + .20), (.100, b + .235), (.112, b + .245), (.112, b + .255), (.102, b + .258), (.094, b + .24), (.090, b + .18), (0, b + .17)], n=36), 'steel'), (ring(.0915, .004, (0, b + .115, 0), n=36, m=5), 'brass'), (ring(.099, .004, (0, b + .205, 0), n=36, m=5), 'brass')] + spin(36, lambda a, i: [(ball(.0055, (math.sin(a) * .111, b + .25, math.cos(a) * .111), sub=1), 'steel')])
    for s in (-1, 1): B += [(ball(.018, (s * .100, b + .185, 0), (.7, 1, 1), sub=2), 'brass'), (ring(.026, .0055, (s * .113, b + .158, 0), (0, 0, pi / 2 - s * .22), 20, 7), 'brass')]
    B += [(tube([(.02 + s * .010, b + .22, .035), (.045 + s * .014, b + .27, .045), (.065, b + .295, .05)], [.004, .005, .006], 6), 'brass') for s in (-1, 1)]; I = []
    for i in range(22): a = i * 2.4; r = .078 * math.sqrt(((i * .618) % 1)); I.append((box(.036, .034, .036, (math.sin(a) * r, b + .225 + .035 * (1 - r / .08) + rnd.uniform(-.008, .012), math.cos(a) * r), .006, tuple(rnd.uniform(0, 3) for _ in range(3)), 1), 'ice'))
    return {'bucket': B, 'ice': I}

@model('dartboard')
def f(w, h, d):
    cy = -.02; R = .225; zf = d / 2 - .012; H = [(cyl(R, d - .012, (0, cy, -.006), (pi / 2, 0, 0), n=40, bevel=.008), 'black'), (ring(R - .002, .008, (0, cy, zf - .004), (pi / 2, 0, 0), 40, 6), 'steel')]
    def sec(r0, r1, a0, a1, t): m = (a0 + a1) / 2; return ext([(math.sin(a) * r, math.cos(a) * r) for r, a in ((r0, a0), (r0, m), (r0, a1), (r1, a1), (r1, m), (r1, a0))], t, (0, cy, zf))
    for i, n in enumerate((20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5)):
        a = tau * i / 20; A = a - pi / 20, a + pi / 20; dark = i % 2 == 0; one, two = ('black', 'red') if dark else ('cream', 'leaf'); H += [(sec(.018, .098, *A, .004), one), (sec(.098, .108, *A, .005), two), (sec(.108, .160, *A, .004), one), (sec(.160, .171, *A, .005), two), (text(str(n), .034, (math.sin(a) * .196, cy + math.cos(a) * .196, zf + .003)), 'white'), (box(.0016, .153, .002, (math.sin(A[0]) * .0945, cy + math.cos(A[0]) * .0945, zf + .003), 0, (0, 0, -A[0])), 'steel')]
    H += [(ring(r, .0013, (0, cy, zf + .0045), (pi / 2, 0, 0), 40, 4), 'steel') for r in (.098, .108, .160, .171)] + [(cyl(.018, .006, (0, cy, zf), (pi / 2, 0, 0), n=16, bevel=.001), 'leaf'), (cyl(.008, .010, (0, cy, zf), (pi / 2, 0, 0), n=12, bevel=.001), 'red')]
    H += [(box(.07, .05, .010, (0, h / 2 - .02, -d / 2 + .005), .003, seg=1), 'brass'), (tube([(0, h / 2 - .005, -d / 2 + .01), (0, h / 2 - .005, .022), (0, h / 2 - .035, .030), (0, h / 2 - .045, .012)], .007, 8), 'brass'), (ring(.022, .005, (0, h / 2 - .045, .012), (pi / 2, 0, 0), 18, 6), 'brass')] + [(ball(.007, (x, h / 2 - .012, -d / 2 + .012), sub=1), 'steel') for x in (-.025, .025)]; D = []
    for x, y, c, r in ((.008, cy + .102, 'red', (.10, .06, 0)), (-.052, cy - .075, 'navy', (-.06, -.10, 0)), (.095, cy - .018, 'cheese', (.04, .16, 0))):
        g = [(cyl(.0014, .03, (0, 0, .012), (pi / 2, 0, 0), n=5), 'steel'), (turn([(.002, .02), (.0045, .026), (.005, .055), (.003, .062)], (0, 0, 0), (pi / 2, 0, 0), 8, 2), 'brass'), (cyl(.002, .04, (0, 0, .08), (pi / 2, 0, 0), n=6), 'black')] + [(box(.036 if k else .0014, .0014 if k else .036, .03, (0, 0, .098), 0), c) for k in (0, 1)]; D += put(g, (x, y, zf), r)
    return {'hook': H, 'darts': D}

@model('billiard_table')
def f(w, h, d):
    b = -h / 2; ft = h / 2 - .054; W, D = w - .30, d - .30; F = [(box(W + .02, .05, D + .02, (0, ft - .025, 0), 0), 'green'), (box(w - .22, .17, d - .22, (0, ft - .16, 0), .012), 'walnut'), (box(w - .16, .03, d - .16, (0, ft - .245, 0), .012), 'walnut')]; pk = [(x, z) for x in (-1, 0, 1) for z in (-1, 1)]
    for s in (-1, 1):
        F += [(box(w - .24, .075, .135, (0, h / 2 - .045, s * (d / 2 - .0675)), .02), 'walnut'), (box(.135, .075, d - .24, (s * (w / 2 - .0675), h / 2 - .045, 0), .02), 'walnut')] + [(ext([(-W / 4 + .055, 0), (W / 4 - .055, 0), (W / 4 - .10, .045), (-W / 4 + .10, .045)], .04, (x * W / 4, ft + .022, s * (D / 2 + .01)), (-s * pi / 2, 0, 0), .005), 'green') for x in (-1, 1)]
        F.append((ext([(-D / 2 + .06, 0), (D / 2 - .06, 0), (D / 2 - .105, .045), (-D / 2 + .105, .045)], .04, (s * (W / 2 + .01), ft + .022, 0), (pi / 2, -pi / 2, 0), .005), 'green'))
        F += [(box(.016, .003, .016, (x * w * .115, h / 2 - .0075, s * (d / 2 - .07)), 0, (0, pi / 4, 0)), 'cream') for x in (-3, -2, -1, 1, 2, 3)] + [(box(.016, .003, .016, (s * (w / 2 - .07), h / 2 - .0075, z * .28), 0, (0, pi / 4, 0)), 'cream') for z in (-1, 0, 1)] + [(box(.42, .10, .02, (x, ft - .16, s * (d / 2 - .105)), .008, seg=1), 'ebony') for x in (-.86, 0, .86)] + [(box(.02, .10, .5, (s * (w / 2 - .105), ft - .16, z), .008, seg=1), 'ebony') for z in (-.32, .32)]
    for x, z in pk:
        px, pz = x * (w / 2 - .135), z * (d / 2 - (.135 if x else .10)); F += [(cyl(.062, .012, (px, h / 2 - .012, pz), n=20, bevel=.003), 'black'), (ring(.066, .013, (px, h / 2 - .014, pz), n=22, m=7), 'brass'), (lathe([(.062, h / 2 - .03), (.06, h / 2 - .14), (.03, h / 2 - .19), (0, h / 2 - .20)], (px + x * .035, 0, pz + z * .055), n=12), 'leather')]
    L = []
    for x in (-1, 0, 1):
        for z in (-1, 1): c = (x * (w / 2 - .27), 0, z * (d / 2 - .24)); L += [(turn([(.045, b), (.065, b + .015), (.065, b + .045), (.04, b + .065), (.045, b + .09), (.05, b + .20), (.085, b + .36), (.09, b + .42), (.06, b + .455), (.08, b + .475), (.08, b + .50)], c, n=16, k=2, fn=lambda a, y: 1 + (.035 * math.cos(a * 8) if b + .10 < y < b + .40 else 0)), 'walnut'), (box(.18, .14, .18, (c[0], b + .565, c[2]), .012), 'walnut'), (ring(.066, .008, (c[0], b + .46, c[2]), n=20, m=6), 'brass')]
    B = []; r = .0262; cols = ['cheese', 'cobalt', 'red', 'wine', 'black', 'orange', 'leaf', 'choc', 'cheese', 'navy', 'pink', 'red', 'orange', 'lime', 'wine']; k = 0
    for i in range(5):
        for j in range(i + 1): B.append((ball(r, (.50 + i * r * 1.76, ft + r, (j - i / 2) * r * 2.04), sub=2), cols[k])); k += 1
    B += [(ball(r, (x, ft + r, z), sub=2), c) for x, z, c in ((-.72, .06, 'white'), (-.35, -.30, 'red'), (.02, .28, 'cobalt'))]
    return {'leg': L, 'balls': B, 'felt': F}

@model('ashtray')
def f(w, h, d):
    b = -h / 2; r = w / 2; dish = lathe([(.0, b), (.055, b), (.062, b + .004), (.078, b + .016), (.088, b + .034), (.088, b + .040), (.074, b + .042), (.062, b + .026), (.050, b + .016), (0, b + .014)], n=48, fn=lambda a, y: 1 + .016 * (round(a / tau * 48) % 2) * (y > b + .006))
    for v in dish.verts:
        a = math.atan2(v.co.x, v.co.z)
        if v.co.y > b + .03: v.co.y -= .009 * max(0, math.cos(a * 2 - 1.35)) ** 14
    D = [(dish, 'crystal'), (ring(.060, .003, (0, b + .003, 0), n=36, m=5), 'gold')] + [(ball(.012, (x, b + .018, z), (1.2, .4, 1), sub=2, lump=.3, seed=i), 'stone') for i, (x, z) in enumerate(((-.02, .02), (-.03, -.012), (.005, .03)))]
    a, c = Vector((-.048, b + .029, -.040)), Vector((.080, b + .050, .068)); m = lambda t: a.lerp(c, t); C = [(tube([m(.12), m(.2), m(.6), m(.93), m(1)], [.0095, .0100, .0105, .0098, .005], 12), 'choc'), (tube([m(.70), m(.80)], .0112, 12), 'red'), (tube([m(.69), m(.705)], .0116, 12), 'gold'), (tube([m(.795), m(.81)], .0116, 12), 'gold'), (tube([m(.075), m(.125)], .0100, 12), 'ember'), (tube([m(-.02), m(.03), m(.085)], [.007, .0090, .0095], 10), 'stone')]
    return {'dish': D, 'cigar': C}

@model('humidor')
def f(w, h, d):
    b = -h / 2; D = d - .04; top = b + .125; B = [(box(w, .02, D, (0, b + .022, 0), .006, seg=1), 'walnut')] + [(box(w, .11, .025, (0, b + .07, s * (D / 2 - .0125)), .005, seg=1), 'walnut') for s in (-1, 1)] + [(box(.025, .11, D - .04, (s * (w / 2 - .0125), b + .07, 0), .005, seg=1), 'walnut') for s in (-1, 1)] + [(box(.012, .08, D - .05, (.08, b + .085, 0), .002, seg=1), 'pine'), (box(w - .05, .034, D - .06, (0, b + .062, 0), 0), 'pine')]
    B += [(turn([(.012, b), (.018, b + .004), (.012, b + .014)], (x, 0, z), n=10, k=2), 'brass') for x in (-.21, .21) for z in (-.14, .14)] + [(box(.045, .112, .028, (x * (w / 2 - .02), b + .07, D / 2 - .0125), .004, seg=1), 'brass') for x in (-1, 1)]
    lid = [(box(w, .04, .02, (0, .02, z), .005, seg=1), 'walnut') for z in (.01, D - .01)] + [(box(.02, .04, D - .03, (s * (w / 2 - .01), .02, D / 2), .004, seg=1), 'walnut') for s in (-1, 1)] + [(box(w, .016, D, (0, .045, D / 2), .006, seg=1), 'walnut'), (box(w - .04, .006, D - .04, (0, .036, D / 2), 0), 'pine'), (cyl(.045, .014, (0, .028, D / 2), n=24, bevel=.003), 'brass'), (cyl(.037, .016, (0, .026, D / 2), n=24, bevel=.001), 'cream'), (box(.003, .002, .032, (.006, .0175, D / 2 + .010), 0, (0, .5, 0)), 'black')] + [(box(.05, .046, .05, (s * (w / 2 - .022), .0225, D - .022), .003, seg=1), 'brass') for s in (-1, 1)] + [(box(.045, .05, .008, (0, .012, D + .002), .003, seg=1), 'brass')]; put(lid, (0, top, -D / 2 + .012), (-.50, 0, 0)); B += lid
    B += [(cyl(.009, .06, (x, top + .002, -D / 2 - .004), (0, 0, pi / 2), n=8), 'brass') for x in (-.14, .14)] + [(tube([(s * (w / 2 - .03), top - .02, .02), (s * (w / 2 - .03), top + .100, .016)], .004, 6), 'brass') for s in (-1, 1)]; rnd = random.Random(5)
    for i in range(12): x = -.205 + i * .0232; z = rnd.uniform(-.006, .006); B += [(tube([(x, b + .090, z - .145), (x, b + .091, z - .13), (x, b + .091, z + .125), (x, b + .090, z + .142)], [.006, .0112, .0112, .005], 9, smooth=False), 'choc' if i % 5 else 'leather'), (tube([(x, b + .091, z + .045), (x, b + .091, z + .068)], .0118, 9), ('red', 'gold', 'red')[i % 3])]
    for i in range(5): x = .108 + i * .0238; B += [(tube([(x, b + .090, -.145), (x, b + .091, -.13), (x, b + .091, .125), (x, b + .090, .142)], [.006, .0112, .0112, .005], 9, smooth=False), 'leather'), (tube([(x, b + .091, .02), (x, b + .091, .045)], .0118, 9), 'gold')]
    zf = D / 2; L = [(ext([(-.032, -.028), (0, -.042), (.032, -.028), (.032, .030), (-.032, .030)], .012, (0, b + .080, zf + .004), (0, 0, 0), .003), 'brass'), (cyl(.008, .004, (0, b + .082, zf + .011), (pi / 2, 0, 0), n=10, bevel=.001), 'black'), (box(.006, .018, .004, (0, b + .070, zf + .011), 0), 'black'), (tube([(-.014, b + .105, zf + .006), (-.014, b + .134, zf + .006), (.014, b + .134, zf + .006), (.014, b + .105, zf + .006)], .005, 7), 'brass')]
    return {'lock': L, 'cigars': B}

@model('jukebox')
def f(w, h, d):
    b = -h / 2; r = .40; sy = h - r - .045; arch = lambda R, y0, n=20: [(R, y0)] + [(math.cos(a) * R, sy + math.sin(a) * R) for a in (pi * i / n for i in range(n + 1))] + [(-R, y0)]; zc = -.13
    B = [(ext(arch(r, .10), .42, (0, b, zc), (0, 0, 0), .02), 'walnut'), (box(.86, .11, .62, (0, b + .055, -.03), .02), 'ebony'), (box(.84, .03, .60, (0, b + .12, -.03), .008), 'chrome')]
    P = lambda R, z, y0=.16: [(-R, b + y0, z)] + [(-R, b + y0 + (sy - y0) * t, z) for t in (.33, .66)] + [(math.cos(a) * -R, b + sy + math.sin(a) * R, z) for a in (pi * i / 24 for i in range(25))] + [(R, b + y0 + (sy - y0) * t, z) for t in (.66, .33)] + [(R, b + y0, z)]
    B += [(tube(P(r - .05, .11), .046, 10), 'orange'), (tube(P(r - .05, .137), .028, 8), 'tube_red'), (tube(P(r - .002, .07), .013, 6), 'steel'), (tube(P(r - .104, .10), .012, 6), 'steel')] + [(cyl(.05, .05, (s * (r - .05), b + y, .11), n=16), 'steel') for y in (.16, .52, .88) for s in (-1, 1)]
    R = r - .115; B += [(ext([(R, .74)] + [(math.cos(a) * R, sy + math.sin(a) * R) for a in (pi * i / 16 for i in range(17))] + [(-R, .74)], .02, (0, b, .088)), 'red')]
    for i, y in enumerate((.985, 1.02)): B += [(cyl(.13, .010, (0, b + y + .03, .175), (.8, 0, 0), n=28, bevel=.002), 'black'), (cyl(.045, .013, (0, b + y + .03, .175), (.8, 0, 0), n=20, bevel=.002), 'gold')]
    B += [(tube([(.20, b + .93, .14), (.21, b + 1.10, .15), (.13, b + 1.12, .18), (.08, b + 1.05, .20)], .010, 7), 'steel'), (cyl(.03, .04, (.20, b + .93, .14), n=12), 'steel'), (box(.36, .02, .03, (0, b + 1.165, .13), .004, seg=1), 'steel')] + [(cyl(.085, .008, (-.15 + i * .030, b + 1.26, .155), (.35, 0, pi / 2 - .25), n=22, bevel=.001), ('black', 'cobalt', 'black', 'wine')[i % 4]) for i in range(11)]
    G = [(ext([(R + .005, .92)] + [(math.cos(a) * (R + .005), sy + math.sin(a) * (R + .005)) for a in (pi * i / 20 for i in range(21))] + [(-R - .005, .92)], .010, (0, b, .270)), 'glass'), (tube([(math.cos(a) * -(R + .002), b + sy + math.sin(a) * (R + .002), .270) for a in (pi * i / 24 for i in range(25))], .013, 6), 'steel'), (box(2 * R + .02, .02, .19, (0, b + .915, .19), .005, seg=1), 'steel')] + [(box(.022, sy - .92, .022, (s * (R + .002), b + (sy + .92) / 2, .270), .004, seg=1), 'steel') for s in (-1, 1)] + [(tube([(math.cos(a) * (R + .002), b + sy + math.sin(a) * (R + .002), .10), (math.cos(a) * (R + .002), b + sy + math.sin(a) * (R + .002), .27)], .007, 6), 'steel') for a in (0, pi / 4, pi / 2, 3 * pi / 4, pi)]
    B += [(box(2 * R, .15, .05, (0, b + .815, .20), .01, (-.42, 0, 0)), 'steel'), (box(2 * R - .05, .066, .01, (0, b + .846, .217), .002, (-.42, 0, 0), 1), 'cream')] + [(box(.058, .010, .006, (-.21 + i * .07, b + .834 + j * .022, .228 - j * .011), 0, (-.42, 0, 0)), ('red', 'navy')[(i + j) % 2]) for i in range(7) for j in range(2)] + [(box(.040, .036, .036, (-.225 + i * .05, b + .782, .247), .007, (-.42, 0, 0), 1), ('red', 'white')[i % 2]) for i in range(10)]
    B += [(box(2 * R, .56, .03, (0, b + .43, .10), .01), 'walnut'), (box(2 * R - .06, .44, .012, (0, b + .40, .119), 0), 'red')]
    for i in range(7): x = (i - 3) * .072; k = .20 - abs(i - 3) * .026; B.append((tube([(x, b + .19, .130), (x, b + .37 + k * .5, .140), (x * .55, b + .39 + k, .135)], .0085, 6), 'steel'))
    B += [(ring(rr, .008, (0, b + .37, .141), (pi / 2, 0, 0), 28, 6), 'steel') for rr in (.10, .06)] + [(cyl(.045, .02, (0, b + .37, .135), (pi / 2, 0, 0), n=18), 'gold'), (text('ALPENTON', .066, (0, b + .672, .121), t=.006), 'gold')] + [(turn([(.03, 0), (.055, .012), (.03, .03), (.012, .05), (0, .07)], (0, b + h - .066, .10), n=14, k=2), 'steel')]
    C = [(box(.03, .12, .10, (r + .008, b + .46, -.14), .006), 'steel'), (cyl(.022, .04, (r + .035, b + .46, -.14), (0, 0, pi / 2), n=12), 'black'), (tube([(r + .045, b + .46, -.14), (r + .068, b + .42, -.12), (r + .060, b + .25, -.06), (r + .052, b + .10, .04), (r + .050, b + .016, .14), (r + .044, b + .014, .24), (r + .03, b + .014, .32)], .015, 8), 'black'), (box(.055, .04, .055, (r + .02, b + .022, .345), .008), 'black')] + [(cyl(.005, .03, (r + .02 + s * .014, b + .022, .385), (pi / 2, 0, 0), n=6), 'brass') for s in (-1, 1)]
    return {'glass': G, 'buttons': B, 'cable': C}

BOOKS = ['leather', 'leather', 'wine', 'velvet', 'green', 'needle', 'navy', 'choc', 'wine', 'canvas', 'cream', 'black', 'cobalt', 'leaf', 'walnut', 'bread']
def book(x, y, z, t, H, D, m, rnd, lean=0, trim=True):
    e = min(.010, t * .3); L = [(ext([(-t / 2, D), (-t / 2, e * .5), (-t * .28, -e * .5), (t * .28, -e * .5), (t / 2, e * .5), (t / 2, D)], H, (0, H / 2, 0), (-pi / 2, 0, 0)), m)]
    if trim:
        k = rnd.randrange(4); g = 'gold' if m not in ('cream', 'bread') else 'choc'; ys = ((.12, .88), (.10, .30, .72, .90), (.16,), (.5,))[k]; L += [(box(t * .66, .007, .004, (0, H * q, e * .5), 0), g) for q in ys]
        if k in (0, 1) and t > .028: L.append((box(t * .60, H * .16, .004, (0, H * (.62 if k == 0 else .51), e * .5), 0), rnd.choice(('red', 'black', 'cream', 'gold'))))
    return put(L, (x, y, z), (0, 0, lean))
def flatbook(at, W, t, D, m, yaw=0): return put([(box(W, .006, D, (0, .003, 0), 0), m), (box(W, .006, D, (0, t - .003, 0), 0), m), (box(W - .012, t - .012, D - .016, (0, t / 2, -.002), 0), 'paper'), (box(W, t, .008, (0, t / 2, D / 2 - .002), .003, seg=1), m), (box(.006, t + .001, .01, (-W * .3, t / 2, D / 2 - .001), 0), 'gold'), (box(.006, t + .001, .01, (W * .3, t / 2, D / 2 - .001), 0), 'gold')], at, (0, yaw, 0))

@model('bookcase')
def f(w, h, d):
    b = -h / 2; rnd = random.Random(11); zb = -d / 2; S = [(box(w - .02, .10, d - .02, (0, b + .05, 0), .012, seg=1), 'walnut'), (box(w - .06, .60, d - .06, (0, b + .39, -.02), .006, seg=1), 'walnut'), (box(w, .04, d, (0, b + .71, 0), .012), 'walnut'), (box(w - .06, 1.86, .02, (0, b + 1.65, zb + .01), 0), 'ebony')] + [x for s in (-1, 1) for x in door(.62, .52, (s * .325, b + .40, d / 2 - .05), knob=-s, trim='brass')]
    S += [(box(.05, 1.86, .29, (s * (w / 2 - .055), b + 1.65, zb + .145), .006, seg=1), 'walnut') for s in (-1, 1)] + [(box(.085, 1.82, .03, (s * (w / 2 - .055), b + 1.64, zb + .30), .008, seg=1), 'walnut') for s in (-1, 1)] + [(cyl(.014, 1.56, (s * (w / 2 - .055 + k * .022), b + 1.64, zb + .315), n=8), 'walnut') for s in (-1, 1) for k in (-1, 1)] + [(box(.10, .07, .045, (s * (w / 2 - .055), b + y, zb + .305), .010, seg=1), 'walnut') for s in (-1, 1) for y in (.775, 2.51)]
    S += [(box(w - .04, .06, .32, (0, b + 2.585, zb + .16), .008, seg=1), 'walnut'), (box(w, .05, .37, (0, b + 2.64, zb + .185), .020), 'walnut'), (box(w - .01, .010, .345, (0, b + 2.612, zb + .175), 0), 'brass')] + [(box(.035, .028, .03, (-.62 + i * .0886, b + 2.60, zb + .325), 0), 'walnut') for i in range(15)]
    ys = [.735, 1.11, 1.475, 1.84, 2.20]; B = []; x1 = w / 2 - .085
    for y in ys[1:]: S += [(box(w - .10, .026, .27, (0, b + y - .013, zb + .145), .004, seg=1), 'walnut'), (box(w - .10, .008, .006, (0, b + y - .013, zb + .281), 0), 'brass')]
    for k, y in enumerate(ys):
        room = (ys + [2.555])[k + 1] - y - .035; x = -x1; stack = {0: .25, 2: -.35, 3: .42}.get(k); gap = {1: .12, 4: -.2}.get(k); done = False
        while x < x1 - .02:
            if stack is not None and not done and x > stack - .1:
                q = 0; done = True
                for j in range(4): t = rnd.uniform(.032, .055); B += flatbook((x + .115, b + y + q, zb + .16), .21 - j * .012, t, .17, rnd.choice(BOOKS), rnd.uniform(-.12, .12)); q += t
                if k == 3: S += [(ball(.045, (x + .115, b + y + q + .045, zb + .16), sub=2), 'brass'), (cyl(.025, .02, (x + .115, b + y + q + .004, zb + .16), n=12), 'brass')]
                x += .235; continue
            t = rnd.choice((.022, .028, .034, .040, .048, .058)) * rnd.uniform(.9, 1.1); H = min(room, rnd.uniform(.20, .335)); run = rnd.random(); m = rnd.choice(BOOKS); n = rnd.choice((3, 4, 5, 6)) if run < .28 else 1
            for j in range(n):
                if x + t > x1: x = 9; break
                B += book(x + t / 2, b + y, zb + .245 + (rnd.uniform(-.014, .012) if n == 1 else 0) + (.07 if (k, j) == (2, 0) and .1 < x < .2 else 0), t, H, .19, m, random.Random(k * 7 + int(run * 99)) if n > 1 else rnd); x += t + .0015
            if gap is not None and not done and x > gap: done = True; H = .27; a = .30; B += book(x + .092, b + y + .004, zb + .245, .036, H, .19, 'red', rnd, a); x += .135
    P = []
    for s in (-1, 1): x = s * .44; P += [(box(.13, .19, .014, (x, h / 2 - .095, zb + .007), .004, seg=1), 'brass'), (box(.13, .014, .24, (x, b + 2.672, zb + .12), .004, seg=1), 'brass')] + [(ext([(0, 0), (.16, 0), (.10, .03), (.05, .05), (.02, .11), (0, .11)], .014, (x, b + 2.678, zb + .012), (0, -pi / 2, 0), .002), 'brass')] + [q for k in (-1, 1) for q in screw(.013, (x + k * .042, h / 2 - .035, zb + .016))] + [q for k in (-1, 1) for q in screw(.012, (x + k * .042, b + 2.68, zb + .20), (0, 0, 0))]
    return {'wall bracket': P, 'shelf': S, 'books': B}

@model('library_ladder')
def f(w, h, d):
    b = -h / 2; p = lambda t, x=0, o=0: (x, b + .13 + t * (h - .26), .30 - t * .60 + o); xs = w / 2 - .045; R, W, H = [], [], []
    for s in (-1, 1):
        R += [strut(p(0, s * xs), p(1, s * xs), .036, .085, 'oak', .008), strut(p(.62, s * (xs + .004), .115), p(.93, s * (xs + .004), .115), .020, .020, 'brass')] + [(tube([p(t, s * (xs + .004), .115), p(t, s * (xs + .002), .03)], .008, 8), 'brass') for t in (.62, .93)]
        W += [(cyl(.062, .034, (s * xs, b + .062, .31), (pi / 2, 0, 0), n=26, bevel=.008), 'rubber'), (cyl(.036, .040, (s * xs, b + .062, .31), (pi / 2, 0, 0), n=18, bevel=.003), 'brass'), (cyl(.012, .068, (s * xs, b + .062, .31), (pi / 2, 0, 0), n=8, bevel=.003), 'steel'), (box(.055, .035, .085, (s * xs, b + .148, .30), .005, seg=1), 'brass')] + [(box(.034, .10, .008, (s * xs, b + .10, .31 + k * .029), .002, seg=1), 'brass') for k in (-1, 1)]
        top = Vector(p(1, s * xs)); H += [strut(p(.915, s * xs, .046), p(1.01, s * xs, .046), .044, .012, 'brass', .003), (tube([(s * xs, top.y - .06, top.z + .03), (s * xs, top.y + .05, top.z + .02), (s * xs, top.y + .115, top.z - .025), (s * xs, top.y + .105, top.z - .085), (s * xs, top.y + .04, top.z - .098), (s * xs, top.y + .005, top.z - .085)], [.016, .017, .017, .017, .016, .011], 10), 'brass'), (ball(.018, (s * xs, top.y, top.z - .083), sub=2), 'brass')] + [q for t in (.93, .985) for q in screw(.010, p(t, s * xs, .052), (pi / 2 - .22, 0, 0), washer=False)]
        H.append((ball(.032, (s * (w / 2 - .012), b + h - .068, -.345), (.7, 1, 1), sub=2), 'brass'))
    H.append((cyl(.022, w - .02, (0, b + h - .068, -.345), (0, 0, pi / 2), n=14), 'brass'))
    for i in range(9): q = p(.045 + i * .108); R += [(box(2 * xs - .03, .030, .105, (0, q[1], q[2]), .007, seg=1), 'oak'), (box(2 * xs - .06, .006, .016, (0, q[1] + .014, q[2] + .046), .002, seg=1), 'brass')] + [(ball(.009, (s * (xs + .019), q[1], q[2]), (.5, 1, 1), sub=1), 'brass') for s in (-1, 1)]
    return {'rail hook': H, 'wheel': W, 'rung': R}

@model('writing_desk')
def f(w, h, d):
    b = -h / 2; t = h / 2; T = [(box(w, .036, d, (0, t - .020, 0), .010), 'walnut'), (box(w - .20, .005, d - .20, (0, t - .0025, 0), 0), 'needle'), (box(w - .05, .02, d - .05, (0, t - .045, 0), .006, seg=1), 'walnut'), (box(w - .16, .13, d - .16, (0, t - .12, 0), .006, seg=1), 'walnut')]
    for q, m in ((.20, .008), (.235, .003)): T += [(box(w - q, .0056, m, (0, t - .0027, s * (d - q) / 2), 0), 'gold') for s in (-1, 1)] + [(box(m, .0056, d - q, (s * (w - q) / 2, t - .0027, 0), 0), 'gold') for s in (-1, 1)]
    zf = d / 2 - .08
    for x, W, H in ((-.49, .40, .15), (0, .50, .11), (.49, .40, .15)):
        T += [(box(W, H, .024, (x, t - .055 - H / 2, zf + .006), .005, seg=1), 'walnut')] + fr(W - .03, H - .03, .007, .008, (x, t - .055 - H / 2, zf + .019), 'gold', .002)
        if x: T += bail((x, t - .115, zf + .018), .11)
        else: T += bail((-.15, t - .098, zf + .018), .07) + bail((.15, t - .098, zf + .018), .07)
    T += [(box(.03, .14, .03, (s * .255, t - .125, zf + .002), .006, seg=1), 'walnut') for s in (-1, 1)] + [(ext([(-.24, 0), (.24, 0), (.20, -.018)] + [(math.cos(a) * .16, -.018 - .030 * math.sin(a)) for a in (pi * i / 8 for i in range(9))] + [(-.20, -.018)], .02, (0, t - .172, zf - .008), (0, 0, 0), .003), 'walnut')]
    L = [x for sx in (-1, 1) for sz in (-1, 1) for x in cabriole((sx * (w / 2 - .085), t - .055, sz * (d / 2 - .085)), h - .055, sx, sz, shoe=1.14)] + [(box(.085, .14, .080, (sx * (w / 2 - .09), t - .125, sz * (d / 2 - .09)), .012, seg=1), 'walnut') for sx in (-1, 1) for sz in (-1, 1)]
    y = t - .108; K = [(ext([(0, .050), (.018, .034), (.036, .036), (.030, .012), (.040, -.004), (.024, -.024), (.012, -.030), (0, -.050), (-.012, -.030), (-.024, -.024), (-.040, -.004), (-.030, .012), (-.036, .036), (-.018, .034)], .010, (0, y, zf + .022), (0, 0, 0), .003), 'brass'), (cyl(.009, .004, (0, y + .004, zf + .028), (pi / 2, 0, 0), n=12, bevel=.001), 'black'), (cyl(.0055, .055, (0, y + .004, zf + .048), (pi / 2, 0, 0), n=10), 'brass'), (cyl(.009, .006, (0, y + .004, zf + .052), (pi / 2, 0, 0), n=10, bevel=.001), 'brass'), (ring(.016, .0045, (0, y + .004, zf + .088), (0, 0, pi / 2), 18, 6), 'brass'), (tube([(0, y - .008, zf + .098), (.004, y - .035, zf + .092), (.002, y - .06, zf + .07)], .002, 5), 'red'), (lathe([(.003, 0), (.007, -.012), (.009, -.045)], (.002, y - .058, zf + .07), n=10), 'red')]
    return {'leg': L, 'drawer lock': K, 'top': T}

@model('secret_letter')
def f(w, h, d):
    b = -h / 2; rnd = random.Random(4); Y = lambda u, v: b + .0030 + .0050 * max(0, u - .72) ** 2 * 12 + .0016 * abs(math.sin(v * 3 * pi)) + .004 * max(0, .16 - v) * 6; W, D = .108, .142
    pg = [(sheet(lambda u, v: ((u - .5) * W, Y(u, v), (v - .5) * D), 12, 18, .0008), 'paper')]
    for i in range(10):
        v = .20 + i * .062; u = .12
        while u < (.86 if i < 9 else .4): l = rnd.uniform(.05, .13); pg.append((box(l * W, .0005, .0021, ((u + l / 2 - .5) * W, Y(u + l / 2, v) + .0010, (v - .5) * D + rnd.uniform(-.0006, .0006)), 0), 'navy')); u += l + .03
    pg += [(text('Tonight.', .017, (-.012, Y(.4, .10) + .0014, -.055), (-pi / 2, 0, 0), .0003, 2), 'navy'), (tube([(.012, Y(.6, .86) + .001, .054), (.022, Y(.7, .84) + .001, .048), (.028, Y(.7, .88) + .001, .056), (.036, Y(.8, .84) + .001, .049), (.046, Y(.85, .86) + .001, .053)], .0007, 4), 'navy')]; put(pg, (.040, 0, 0), (0, .10, 0))
    env = [(box(.118, .0016, .082, (0, b + .0009, 0), 0), 'cream'), (ext([(-.059, -.041), (.059, -.041), (0, .012)], .0008, (0, b + .0021, 0), (pi / 2, 0, 0)), 'bone')] + [(tube([(-.057, b + .0023, -.040), (0, b + .0026, .012), (.057, b + .0023, -.040)], .0006, 4, smooth=False), 'choc')] + [(lathe([(.0135, 0), (.0145, .0020), (.012, .0034), (.0095, .0034), (.0090, .0026), (0, .0026)], (0, b + .002, .010), n=20, fn=lambda a, y: 1 + .06 * math.sin(a * 3 + 1) + .04 * math.sin(a * 5)), 'red'), (text('H', .012, (0, b + .0050, .010), (-pi / 2, 0, 0), .0004), 'red')]
    return {'page': put(env, (-.042, 0, .012), (0, .30, 0)) + pg}

@model('desk_lamp')
def f(w, h, d):
    b = -h / 2; S = [(turn([(.092, b), (.099, b + .006), (.097, b + .014), (.066, b + .022), (.050, b + .034), (.022, b + .044), (.016, b + .060)], n=32), 'brass'), (turn([(.015, b + .055), (.022, b + .075), (.012, b + .095), (.010, b + .22), (.018, b + .24), (.018, b + .255), (.009, b + .27), (.009, b + .36), (.016, b + .385), (.010, b + .40)], n=16), 'brass')]; cy = b + .405; R = .068
    for s in (-1, 1): S += [(tube([(0, b + .385, 0), (s * .05, b + .355, 0), (s * .115, b + .37, 0), (s * .143, cy, 0)], .0065, 8), 'brass'), (cyl(.017, .012, (s * .143, cy, 0), (0, 0, pi / 2), n=14, bevel=.003), 'brass'), (ball(.009, (s * .151, cy, 0), sub=1), 'brass'), (cyl(.031, .006, (s * .1365, cy, .010), (0, 0, pi / 2), n=20, bevel=.002), 'brass')]
    def shade(r, th, k): return sheet(lambda u, v: (lambda a, q: ((u - .5) * .272 * (r / R), cy + math.cos(a) * r * q * 1.12, .012 + math.sin(a) * r * q * 1.25))((v - .5) * 3.5 + .10, (1 - abs(2 * u - 1) ** 7 * .55)), 20, 14, k)
    S += [(shade(R, 0, .003), 'needle'), (shade(R - .005, 0, .002), 'cream')] + [(tube([((i / 10 - .5) * .27, cy + math.cos(a) * R * 1.12 * q, .012 + math.sin(a) * R * 1.25 * q) for i in range(11) for q in ((1 - abs(2 * i / 10 - 1) ** 7 * .55),)], .0035, 6), 'gold') for a in (-1.65, 1.85)]
    B = [(tube([(-.075, cy - .030, .022), (-.06, cy - .030, .022), (.06, cy - .030, .022), (.075, cy - .030, .022)], [.010, .024, .024, .010], 12), 'bulb'), (cyl(.012, .05, (-.095, cy - .030, .022), (0, 0, pi / 2), n=12), 'brass'), (cyl(.010, .02, (.082, cy - .030, .022), (0, 0, pi / 2), n=12), 'brass')]
    S += [(tube([(.06, cy - .02, .055), (.06, cy - .13, .058)], .0012, 4), 'brass'), (ball(.007, (.06, cy - .135, .058), sub=1), 'brass')] + bead(.0026, [(.06, cy - .06 - i * .01, .057) for i in range(7)], 'brass')
    C = [(tube([(.05, b + .012, -.075), (.09, b + .007, -.118), (.142, b + .007, -.06), (.128, b + .007, .05), (.085, b + .007, .100), (.03, b + .007, .130), (-.04, b + .007, .131), (-.085, b + .007, .118)], .0062, 8), 'black'), (box(.034, .016, .018, (.128, b + .010, .045), .005, (0, .35, 0), 1), 'black'), (cyl(.0065, .008, (.128, b + .019, .045), n=10, bevel=.001), 'red'), (box(.026, .018, .030, (-.10, b + .011, .108), .005, (0, -.9, 0)), 'black')] + [(cyl(.0025, .018, (-.115 + s * .004, b + .011, .100 - s * .006), (pi / 2, -.9 - pi, 0), n=6), 'brass') for s in (-1, 1)]
    return {'bulb': B, 'stem': S, 'cable': C}

LANDS = [[(-166, 66), (-156, 71), (-128, 70), (-110, 68), (-95, 72), (-82, 68), (-94, 60), (-80, 52), (-78, 60), (-65, 60), (-56, 52), (-66, 45), (-70, 42), (-76, 35), (-81, 30), (-80, 25), (-84, 30), (-95, 29), (-97, 22), (-90, 21), (-87, 16), (-83, 10), (-78, 8), (-85, 12), (-95, 16), (-105, 20), (-112, 28), (-118, 34), (-124, 42), (-125, 49), (-135, 58), (-152, 59), (-162, 56), (-158, 61)], [(-78, 8), (-72, 12), (-60, 9), (-50, 1), (-35, -6), (-39, -15), (-42, -23), (-49, -27), (-55, -35), (-62, -40), (-66, -46), (-68, -54), (-74, -50), (-73, -38), (-70, -20), (-77, -13), (-81, -5)], [(-10, 32), (-5, 36), (10, 37), (20, 32), (32, 31), (36, 22), (43, 12), (51, 12), (42, -2), (40, -14), (35, -22), (31, -30), (20, -35), (17, -30), (12, -16), (13, -4), (8, 4), (-6, 5), (-15, 11), (-17, 20)],
    [(-9, 37), (-9, 43), (-1, 44), (-4, 48), (4, 52), (9, 55), (8, 58), (5, 60), (14, 67), (26, 71), (40, 66), (60, 69), (75, 73), (105, 77), (135, 72), (160, 70), (178, 67), (163, 60), (156, 52), (160, 60), (142, 58), (140, 50), (128, 42), (127, 35), (121, 39), (121, 30), (110, 21), (107, 12), (103, 2), (99, 12), (94, 18), (87, 21), (80, 14), (77, 8), (72, 20), (62, 25), (50, 29), (58, 22), (52, 17), (43, 13), (35, 28), (35, 36), (27, 37), (27, 41), (40, 42), (30, 46), (23, 39), (18, 42), (13, 45), (17, 40), (8, 44), (2, 41)],
    [(114, -22), (122, -18), (130, -12), (136, -12), (140, -17), (142, -11), (146, -19), (153, -26), (150, -37), (141, -38), (135, -34), (129, -32), (115, -34)], [(-55, 60), (-43, 60), (-22, 70), (-20, 81), (-50, 82), (-68, 77), (-53, 69)], [(-5, 50), (1, 52), (-2, 57), (-5, 58)], [(131, 32), (140, 36), (143, 43), (139, 40), (135, 35)], [(44, -16), (50, -15), (47, -25), (44, -23)], [(96, 5), (104, -2), (106, -6), (101, -2)], [(109, 1), (117, 6), (117, -3), (111, -3)], [(131, -1), (141, -3), (150, -9), (141, -8), (134, -4)], [(173, -35), (178, -38), (172, -44), (167, -46)], [(-85, 22), (-75, 20), (-78, 22)]]
def lands(R):
    bm = bmesh.new()
    for poly in LANDS: bm.faces.new([bm.verts.new((*p, 0)) for p in poly])
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    for _ in range(4):
        long = [e for e in bm.edges if e.calc_length() > 13]
        if not long: break
        bmesh.ops.subdivide_edges(bm, edges=long, cuts=1); bmesh.ops.triangulate(bm, faces=bm.faces[:])
    for v in bm.verts: lo, la = math.radians(v.co.x), math.radians(v.co.y); v.co = Vector((math.sin(lo) * math.cos(la), math.sin(la), math.cos(lo) * math.cos(la))) * R
    bm.normal_update()
    for f in bm.faces:
        if f.normal.dot(f.calc_center_median()) < 0: f.normal_flip()
    return bm

@model('globe')
def f(w, h, d):
    b = -h / 2; cy = .165; R = .295; g = [(lathe([(math.sin(pi * i / 20) * R, -math.cos(pi * i / 20) * R) for i in range(21)], n=40), 'paper'), (lands(R + .0035), 'canvas'), (ring(R, .0022, (0, 0, 0), n=48, m=4), 'red')] + [(ring(R * math.cos(q), .0014, (0, R * math.sin(q), 0), n=40, m=3), 'choc') for q in (-1.16, -.41, .41, 1.16)] + [(ring(R + .0002, .0012, (0, 0, 0), (pi / 2, k * pi / 4, 0), n=40, m=3), 'choc') for k in range(4)]
    put(g, (0, 0, 0), (0, -.35, 0)); put(g, (0, cy, 0), (0, 0, .41)); S = g + [(hoop([(.332, -.014), (.402, -.014), (.402, .008), (.396, .014), (.338, .014), (.332, .008)], (0, cy, 0), n=48), 'walnut'), (hoop([(.345, .0), (.388, .0), (.388, .0155), (.345, .0155)], (0, cy, 0), n=48), 'cream')] + spin(36, lambda a, i: [(box(.003, .003, .036 if i % 3 == 0 else .018, (math.sin(a) * .366, cy + .0155, math.cos(a) * .366), 0, (0, a, 0)), 'black')])
    A = [(hoop([(.306, -.010), (.326, -.010), (.326, .010), (.306, .010)], (0, cy, 0), (pi / 2, 0, 0), 56), 'brass')] + [q for s in (-1, 1) for q in put([(cyl(.012, .05, (0, R + .01, 0), n=12), 'brass'), (turn([(.030, R + .030), (.034, R + .038), (.018, R + .048), (.030, R + .066), (.018, R + .086), (0, R + .092)] if s > 0 else [(.030, R + .030), (.034, R + .038), (.022, R + .05), (0, R + .058)], n=18, k=2), 'gold')], (0, cy, 0), (0, 0, .41 + (0 if s > 0 else pi)))]
    A += [(turn([(.05, b + .17), (.055, b + .19), (.03, b + .22), (.022, b + .28), (.034, b + .33), (.026, b + .375), (.034, b + .395)], n=18, k=2), 'walnut')] + spin(4, lambda a, i: [(turn([(.018, b), (.030, b + .02), (.024, b + .05), (.018, b + .07), (.026, b + .12), (.034, b + .16), (.034, b + .20), (.020, b + .23), (.030, b + .34), (.034, b + .44), (.020, b + .52), (.018, b + .54), (.034, b + .57), (.034, b + .70)], (math.sin(a) * .345, 0, math.cos(a) * .345), n=12, k=2), 'walnut'), (tube([(math.sin(a) * .345, b + .18, math.cos(a) * .345), (math.sin(a) * .17, b + .15, math.cos(a) * .17), (0, b + .18, 0)], [.018, .024, .026], 8), 'walnut'), (ring(.033, .006, (math.sin(a) * .345, b + .555, math.cos(a) * .345), n=14, m=5), 'brass')], pi / 4)
    return {'axis pin': A, 'sphere': S}

@model('leather_armchair')
def f(w, h, d):
    b = -h / 2; H, C, L = [], [], []; x0 = .345; tilt = -.17
    H += [(box(.72, .16, .66, (0, b + .25, .02), .02), 'leather'), (box(.56, .15, .62, (0, b + .405, .075), .055, seg=4), 'leather')]
    H += put([(box(.62, .74, .12, (0, .37, -.065), .05, seg=3), 'leather')] + pad(.55, .68, .10, 6, 8, (0, .375, -.012), res=4, edge=.07, stud='brass') + [(tube([(-.30, .70, -.05), (-.17, .735, -.045), (0, .748, -.04), (.17, .735, -.045), (.30, .70, -.05)], [.045, .050, .052, .050, .045], 14), 'leather')], (0, b + .34, -.20), (tilt, 0, 0))
    wing = [(-.38, .56), (-.40, .80), (-.40, .99), (-.36, 1.035), (-.29, 1.05), (-.22, 1.035), (-.16, .995), (-.12, .935), (-.10, .86), (-.085, .78), (-.05, .70), (.0, .63)]
    for s in (-1, 1):
        H += [(ext([(z - .012, y - .01) for z, y in wing], .066, (s * (x0 - .010), b, 0), (0, -pi / 2, 0)), 'leather'), (tube([(s * (x0 - .010 + .02 * min(1, i / 3)), b + y, z) for i, (z, y) in enumerate(wing[2:])], [.036, .038, .040, .043, .046, .047, .047, .045, .042, .036], 12, smooth=False), 'leather'), (box(.12, .34, .70, (s * x0, b + .37, -.01), .025), 'leather'), (tube([(s * (x0 + .012), b + .565, -.33), (s * (x0 + .012), b + .57, -.10), (s * (x0 + .018), b + .575, .15), (s * (x0 + .018), b + .57, .335)], [.070, .072, .078, .080], 18), 'leather')]
        face = [(math.sin(a) * .086, .575 + math.cos(a) * .086) for a in (-2.35 + 4.7 * i / 14 for i in range(15))] + [(.050, .44), (.055, .18), (-.055, .18), (-.050, .44)]; H += [(ext(face, .045, (s * (x0 + .018), b, .335), (0, 0, 0), .012), 'leather'), (cyl(.022, .012, (s * (x0 + .018), b + .575, .362), (pi / 2, 0, 0), n=14, bevel=.004), 'brass')]
        out = [(math.sin(a) * .070, .575 + math.cos(a) * .070) for a in (-2.3 + 4.6 * i / 13 for i in range(14))] + [(k * .038, .47 - j * .04) for k in (-1, 1) for j in range(8)]; H += bead(.0075, [(s * (x0 + .018) + x, b + y, .360) for x, y in out], 'brass')
        L += [(turn([(.018, b + .082), (.024, b + .095), (.018, b + .11), (.030, b + .145), (.036, b + .175)], (s * (w / 2 - .115), 0, .30), n=14, k=2), 'walnut'), strut((s * (w / 2 - .12), b + .08, -.36), (s * (w / 2 - .14), b + .19, -.27), .036, .036, 'walnut', .006, 1.3)]; C += castor((s * (w / 2 - .115), b, .30), .031, turnd=.5 * s) + castor((s * (w / 2 - .12), b, -.365), .031, turnd=.3)
    H += bead(.0075, [(-.27 + i * .027, b + .185, .352) for i in range(21)], 'brass')
    return {'castor': C, 'hide': H, 'leg': L}

@model('chess_set')
def f(w, h, d):
    b = -h / 2; q = .052; top = b + .040; Bd = [(box(w, .030, d, (0, b + .021, 0), .006, seg=1), 'walnut'), (box(q * 8 + .012, .003, q * 8 + .012, (0, b + .0370, 0), 0), 'gold')] + [(box(q, .004, q, ((i - 3.5) * q, b + .038, (j - 3.5) * q), 0), 'bread' if (i + j) % 2 else 'choc') for i in range(8) for j in range(8)] + [(cyl(.016, .010, (x * .20, b + .005, z * .20), n=12, bevel=.003), 'brass') for x in (-1, 1) for z in (-1, 1)] + [(box(.05, .032, .05, (x * (w / 2 - .024), b + .021, z * (d / 2 - .024)), .004, seg=1), 'brass') for x in (-1, 1) for z in (-1, 1)]
    base = [(.0165, 0), (.0175, .003), (.0165, .007), (.012, .010)]; T = dict(P=(base + [(.006, .016), (.0055, .024), (.010, .027), (.006, .029)], [(.0095, .036)]), R=(base + [(.009, .016), (.0085, .034), (.013, .038), (.013, .048), (.009, .048), (.009, .044)], []), B=(base + [(.007, .018), (.006, .036), (.011, .039), (.006, .041), (.0105, .050), (.006, .060)], [(.004, .063)]), Q=(base + [(.008, .018), (.007, .052), (.013, .056), (.007, .058), (.012, .073), (.009, .074)], [(.0055, .077)]), K=(base + [(.0085, .018), (.0075, .058), (.0135, .062), (.008, .064), (.0125, .080), (.008, .084)], []), N=(base, []))
    head = [(-.010, .008), (.012, .008), (.012, .018), (.007, .026), (.010, .030), (.019, .030), (.021, .036), (.012, .046), (.006, .052), (.002, .059), (-.002, .052), (-.011, .044), (-.014, .030), (-.012, .018)]
    def piece(k, m): prof, balls = T[k]; return [(lathe(prof, n=10), m)] + [(ball(r, (0, y, 0), sub=1 if r < .008 else 2), m) for r, y in balls] + ([(box(.004, .014, .004, (0, .090, 0), 0), m), (box(.011, .004, .004, (0, .092, 0), 0), m)] if k == 'K' else [(ext(head, .013, (0, 0, 0), (0, .75 if m == 'bone' else pi + .75, 0), .003), m)] if k == 'N' else [(box(.006, .005, .006, (math.sin(a) * .011, .050, math.cos(a) * .011), 0, (0, a, 0)), m) for a in (tau * i / 5 for i in range(5))] if k == 'R' else [])
    W = 'K g1,R f1,R a1,Q d3,B c4,N f3,N c3,P a2,P b2,P f2,P g2,P h3,P d4,P e5'; K = 'R a8,R e8,B e7,B b7,N d5,N g6,Q c7,P a7,P b5,P c6,P f7,P g7,P h7'; out = []
    for S, m in ((W, 'bone'), (K, 'ebony')):
        for s in S.split(','): out += put(piece(s[0], m), ((ord(s[2]) - 100.5) * q, top, (4.5 - int(s[3])) * q))
    out += put(piece('K', 'ebony'), ((7 - 3.9) * q, top + .015, (4.5 - 7.6) * q), (0, .7, pi / 2)) + [x for i, k in enumerate('PPNB') for x in put(piece(k, 'ebony'), (.228, top - .003, .15 - i * .045))] + [x for i, k in enumerate('PB') for x in put(piece(k, 'bone'), (-.228, top - .003, -.15 + i * .045))]
    return {'pieces': out, 'board': Bd}

@model('safe')
def f(w, h, d):
    zf = d / 2 - .09; W = [(box(.60, h - .02, d - .10, (0, 0, -.05), .022, seg=3), 'ebony')] + fr(.56, h - .06, .006, .004, (0, 0, zf - .003), 'gold', 0) + [(box(.62, .05, d - .08, (0, s * (h / 2 - .025), -.045), .014), 'ebony') for s in (-1, 1)]
    for sx in (-1, 1):
        for y in (-.30, .30): W += [(ext([(0, -.085), (.075, -.05), (.075, .05), (0, .085)] if sx > 0 else [(0, -.085), (0, .085), (-.075, .05), (-.075, -.05)], .035, (sx * .285, y, -d / 2 + .0175), (0, 0, 0), .005), 'steel')] + screw(.021, (sx * .328, y, -d / 2 + .040))
    D = [(box(.50, .74, .05, (0, 0, zf + .012), .012), 'ebony'), (box(.44, .68, .03, (0, 0, zf + .032), .014), 'ebony')] + fr(.475, .715, .006, .004, (0, 0, zf + .037), 'gold', 0) + fr(.40, .64, .005, .004, (0, 0, zf + .047), 'gold', 0)
    for s in (-1, 1): D += [(cyl(.022, .13, (-.262, s * .24, zf + .022), n=16), 'brass'), (box(.10, .055, .012, (-.205, s * .24, zf + .042), .004, seg=1), 'brass'), (ball(.018, (-.262, s * .24 + .07, zf + .022), sub=2), 'brass'), (ball(.018, (-.262, s * .24 - .07, zf + .022), sub=2), 'brass')]
    for sx in (-1, 1):
        for sy in (-1, 1): D += [(tube(scroll(sx * .14, sy * .255, .006, .038, 0 if sx > 0 else pi, sx * sy * 1.4, 18, zf + .048), .0028, 5), 'gold')]
    z = zf + .048; y = .12; D += [(cyl(.080, .014, (0, y, z), (pi / 2, 0, 0), n=36, bevel=.004), 'brass'), (cyl(.068, .022, (0, y, z + .004), (pi / 2, 0, 0), n=36, bevel=.003), 'black'), (lathe([(.040, 0), (.040, .020), (.034, .030), (0, .032)], (0, y, z + .014), (pi / 2, 0, 0), 32, fn=lambda a, q: 1 + (.04 * (round(a / tau * 32) % 2) if q < .025 else 0)), 'brass'), (box(.006, .022, .004, (0, y + .023, z + .046), 0), 'red'), (ext([(-.010, .014), (.010, .014), (0, 0)], .008, (0, y + .078, z + .009)), 'red')] + spin(40, lambda a, i: [(box(.0022, .012 if i % 4 == 0 else .007, .003, (math.sin(a) * .058, y + math.cos(a) * .058, z + .0155), 0, (0, 0, -a)), 'white')])
    y = -.10; D += [(cyl(.034, .05, (0, y, z + .02), (pi / 2, 0, 0), n=20), 'brass'), (ball(.024, (0, y, z + .046), (1, 1, .6), sub=2), 'brass')] + spin(5, lambda a, i: [(tube([(0, y, z + .035), (math.sin(a) * .098, y + math.cos(a) * .098, z + .035)], [.010, .007], 8), 'brass'), (ball(.015, (math.sin(a) * .104, y + math.cos(a) * .104, z + .035), sub=2), 'brass')]) + [(ring(.078, .007, (0, y, z + .035), (pi / 2, 0, 0), 32, 8), 'brass')]
    D += [(box(.20, .045, .008, (0, .26, zf + .049), .003, seg=1), 'brass'), (text('HARTMANN', .030, (0, .258, zf + .0535), t=.0008), 'black'), (cyl(.012, .006, (.13, -.10, zf + .049), (pi / 2, 0, 0), n=12, bevel=.001), 'brass')]
    return {'wall bolts': W, 'dial': D}

@model('telescope')
def f(w, h, d):
    b = -h / 2; ap = b + 1.10; T = [(lathe([(.045, ap - .05), (.062, ap - .035), (.062, ap - .005), (.045, ap + .01)], n=20), 'brass')]; foot = [(0, b, .44), (-w / 2 + .012, b, -.30), (w / 2 - .012, b, -.30)]
    for x, y, z in foot:
        P, Q = Vector((x * .22, ap - .03, z * .12)), Vector((x, y, z)); n = Vector((z, 0, -x)).normalized() * .024; m = lambda t: P.lerp(Q, t); T += [strut(m(.0) + n * s, m(.60) + n * s * .8, .016, .026, 'oak', .004) for s in (-1, 1)] + [strut(m(.42), m(.955), .024, .024, 'oak', .005), strut(m(.40), m(.45), .072, .036, 'brass', .005), strut(m(.565), m(.615), .072, .036, 'brass', .005), (ball(.014, m(.59) + Vector((x, 0, z)).normalized() * .03, sub=2), 'brass'), (tube([m(.93), m(.965), m(1)], [.017, .015, .004], 10), 'brass'), (tube([m(.50), Vector((0, ap - .55, 0)).lerp(m(.50), .12)], .006, 6), 'brass')]
    T += [(cyl(.030, .014, (0, ap - .55, .005), n=16), 'brass')]; c = (0, b + 1.27, 0); th = -.38
    tb = [(cyl(.044, .52, (0, 0, .10), (pi / 2, 0, 0), n=26), 'leather'), (cyl(.034, .26, (0, 0, -.27), (pi / 2, 0, 0), n=22), 'brass'), (cyl(.024, .14, (0, 0, -.45), (pi / 2, 0, 0), n=18), 'brass'), (turn([(.024, 0), (.032, .010), (.032, .026), (.022, .036), (.018, .040)], (0, 0, -.515), (-pi / 2, 0, 0), 20, 2), 'black')] + [(hoop([(.043, -.016), (.050, -.012), (.050, .012), (.043, .016)], (0, 0, z), (pi / 2, 0, 0), 28), 'brass') for z in (-.15, .0, .20, .35)] + [(turn([(.030, -.02), (.040, -.012), (.040, .012), (.030, .02)], (0, 0, z), (pi / 2, 0, 0), 24, 2), 'brass') for z in (-.38,)]
    tb += [(cyl(.012, .22, (0, .068, -.20), (pi / 2, 0, 0), n=12), 'brass'), (cyl(.016, .03, (0, .068, -.08), (pi / 2, 0, 0), n=12), 'brass')] + [(box(.012, .034, .014, (0, .050, z), .003, seg=1), 'brass') for z in (-.27, -.13)] + [(cyl(.020, .10, (0, 0, -.32), (0, 0, pi / 2), n=16), 'brass')]
    ln = [(lathe([(.045, .355), (.052, .37), (.054, .50), (.060, .52), (.060, .565), (.052, .575), (.050, .560), (.046, .555), (0, .552)], (0, 0, 0), (pi / 2, 0, 0), 30), 'brass'), (lathe([(.049, .556), (.040, .566), (.020, .574), (0, .577)], (0, 0, 0), (pi / 2, 0, 0), 28), 'glass'), (cyl(.046, .004, (0, 0, .555), (pi / 2, 0, 0), n=28, bevel=.001), 'cobalt')]
    S = put(tb, c, (th, 0, 0), (1, 1, 1.09)) + [(turn([(.040, ap), (.034, ap + .02), (.022, ap + .05), (.030, ap + .07), (.030, ap + .085)], n=18, k=2), 'brass'), (tube([(-.062, c[1] + .012, 0), (-.062, c[1] - .05, 0), (-.03, ap + .085, 0), (.03, ap + .085, 0), (.062, c[1] - .05, 0), (.062, c[1] + .012, 0)], .012, 10), 'brass')] + [(cyl(.026, .018, (s * .074, c[1], 0), (0, 0, pi / 2), n=18), 'brass') for s in (-1, 1)] + [(cyl(.009, .10, (0, ap + .045, -.05), (pi / 2, 0, 0), n=10), 'brass'), (ball(.018, (0, ap + .045, -.105), sub=2), 'black')]
    return {'tripod': T, 'lens': put(ln, c, (th, 0, 0), (1, 1, 1.09)), 'swivel': S}

def pleat(w, h, folds, depth, at, rot=(0, 0, 0), tie=None, pinch=.4, seed=0, nv=7, thick=.008, res=5):
    def f(u, v):
        k = 1 if tie is None else 1 - (1 - pinch) * math.exp(-((v - tie) / .13) ** 2) - (1 - pinch) * .25 * (v > tie) * math.exp(-((v - tie) / .4) ** 2); a = u * folds * tau + seed
        return ((u - .5) * w * k, h / 2 - v * h, math.sin(a) * depth * (.6 + .4 * v) + math.sin(a * .5 + 1) * depth * .25)
    return xf(sheet(f, folds * res, nv, thick), at, rot)

@model('four_poster_bed')
def f(w, h, d):
    b = -h / 2; px, pz = w / 2 - .07, d / 2 - .07; ty = b + 2.08; P, C, M = [], [], []
    for sx in (-1, 1):
        for sz in (-1, 1): c = (sx * px, 0, sz * pz); P += [(lathe([(.030, b), (.044, b + .015), (.046, b + .04), (.042, b + .07), (.028, b + .10), (.040, b + .16)], c, n=12), 'walnut'), (box(.105, .34, .105, (c[0], b + .32, c[2]), .012, seg=1), 'walnut'), (turn([(.046, b + .48), (.030, b + .54), (.052, b + .66), (.056, b + .74), (.030, b + .84), (.036, b + .88), (.030, b + .92), (.036, b + 1.05), (.030, b + 1.85), (.044, b + 1.94), (.030, b + 1.98), (.040, b + 2.04)], c, n=10, k=2), 'walnut'), (turn([(.034, b + 2.10), (.040, b + 2.125), (.018, b + 2.15), (.036, b + 2.18), (.040, b + 2.205), (.032, b + 2.245), (.012, b + 2.28), (0, b + 2.30)], c, n=10, k=1), 'gold')] + [(ring(r, .008, (c[0], b + y, c[2]), n=12, m=4), 'gold') for r, y in ((.034, .52), (.034, .85), (.034, 1.95))]
    C += [(box(w - .10, .05, .07, (0, ty, s * pz), .010, seg=1), 'walnut') for s in (-1, 1)] + [(box(.07, .05, d - .16, (s * px, ty, 0), .010, seg=1), 'walnut') for s in (-1, 1)] + [(box(w - .06, .014, .09, (0, ty + .03, s * pz), .004, seg=1), 'gold') for s in (-1, 1)] + [(box(.09, .014, d - .06, (s * px, ty + .03, 0), .004, seg=1), 'gold') for s in (-1, 1)]
    C.append((sheet(lambda u, v: ((u - .5) * 2 * (px - .04), ty + .028 + .10 * math.sin(u * pi) ** .7 * math.sin(v * pi) ** .7, (v - .5) * 2 * (pz - .04)), 12, 10, .006), 'velvet'))
    def val(L, at, rot, n):
        z = lambda u: math.sin(u * n * 5 * tau) * .009; y = lambda u, v: -v * (.15 + .075 * abs(math.sin(u * n * pi)) ** .8); return [(xf(sheet(lambda u, v: ((u - .5) * L, y(u, v), z(u) * (.4 + v)), n * 6, 2, .006), at, rot), 'velvet'), (xf(tube([((u - .5) * L, y(u, 1), z(u) * 1.4) for u in (i / (n * 6) for i in range(n * 6 + 1))], .0095, 3, smooth=False), at, rot), 'gold')]
    C += val(w - .16, (0, ty - .01, pz + .045), (0, 0, 0), 6) + val(d - .16, (px + .045, ty - .01, 0), (0, pi / 2, 0), 6) + val(d - .16, (-px - .045, ty - .01, 0), (0, pi / 2, 0), 6)
    for sx in (-1, 1): C += [(pleat(.44, 1.70, 4, .024, (sx * (px + .005), ty - .88, -pz + .30), (0, pi / 2, 0), .56, .42, sx), 'velvet'), (ring(.075, .012, (sx * (px + .005), ty - .985, -pz + .30), n=14, m=4, squash=(.62, 1, 1.35)), 'gold'), (pleat(.30, 1.70, 3, .022, (sx * (px + .005), ty - .88, pz - .22), (0, pi / 2, 0), .56, .42, sx + 1), 'velvet'), (ring(.055, .012, (sx * (px + .005), ty - .985, pz - .22), n=14, m=4, squash=(.75, 1, 1.35)), 'gold')]
    C.append((pleat(1.78, 1.50, 12, .014, (0, ty - .76, -pz - .01), nv=1, res=4), 'velvet'))
    arch = lambda W, y0, y1, r: [(W / 2, y0)] + [(math.cos(a) * W / 2, y1 + math.sin(a) ** .8 * r) for a in (pi * i / 14 for i in range(15))] + [(-W / 2, y0)]
    M += [(ext(arch(1.74, .30, 1.02, .28), .055, (0, b, -pz + .06), (0, 0, 0), .012), 'walnut'), (tube([(x, b + y, -pz + .095) for x, y in arch(1.68, .55, 1.00, .26)[1:-1]], .014, 6), 'gold')] + pad(1.46, .46, .06, 14, 4, (0, b + .87, -pz + .088), res=2, m='wine', stud='gold') + [(turn([(0, 0), (.06, .008), (.085, .02), (.03, .035), (0, .04)], (0, b + 1.235, -pz + .085), (pi / 2, 0, 0), 14, 2, (1.5, 1, 1)), 'gold')]
    M += [(box(1.76, .20, .045, (0, b + .34, pz), .008, seg=1), 'walnut'), (box(1.50, .10, .012, (0, b + .34, pz + .026), .004, seg=1), 'gold'), (box(1.42, .07, .014, (0, b + .34, pz + .030), .003, seg=1), 'walnut')] + [(box(.045, .20, 1.84, (s * px, b + .34, 0), .008, seg=1), 'walnut') for s in (-1, 1)]
    Z0, Z1 = -pz + .10, pz - .03; mz = (Z0 + Z1) / 2; D = Z1 - Z0; M += [(box(1.72, .22, D, (0, b + .50, mz), .05), 'cream')]
    def cover(W, drop, top, z0, z1, m, nu=26, nv=10, wob=.010, th=.012, puff=.0):
        def g(u, v):
            s = (u - .5) * (W + 2 * drop); a = abs(s) - W / 2 + .05; z = z0 + (z1 - z0) * v; r = .05
            if a <= 0: x, y = s, top + puff * abs(math.sin(u * 5 * pi)) * abs(math.sin(v * 4 * pi))
            else: q = min(a / r, pi / 2); x = math.copysign(W / 2 - .05 + math.sin(q) * r + (wob * math.sin(z * 17 + s) if a > .10 else 0), s); y = top - r + math.cos(q) * r - max(0, a - r * pi / 2)
            return (x, y, z)
        return sheet(g, nu, nv, th), m
    M += [cover(1.74, .26, b + .625, Z0 + .62, Z1 + .012, 'linen', 26, 9, puff=.026), cover(1.77, .20, b + .660, Z0 + .52, Z0 + .74, 'white', 20, 2), cover(1.78, .30, b + .664, Z1 - .52, Z1 - .10, 'velvet', 24, 3), cover(1.785, .302, b + .667, Z1 - .53, Z1 - .49, 'gold', 24, 1, th=.014), cover(1.785, .302, b + .667, Z1 - .13, Z1 - .09, 'gold', 24, 1, th=.014)]
    M += [pillow(.74, .48, .20, (s * .43, b + .72, Z0 + .17), (-1.05, 0, s * .03), 'white') for s in (-1, 1)] + [pillow(.62, .42, .18, (s * .40, b + .74, Z0 + .34), (-.95, s * .06, 0), 'linen') for s in (-1, 1)] + [pillow(.36, .34, .15, (0, b + .76, Z0 + .47), (-.85, 0, .06), 'wine'), (cyl(.030, .012, (0, b + .802, Z0 + .52), (.72, 0, 0), n=12), 'gold')]
    return {'post': P, 'canopy': C, 'mattress': M}

@model('electric_blanket')
def f(w, h, d):
    b = -h / 2; W = w - .03; D = d - .05; z0 = -.015; n = 7; q = lambda u, v: abs(math.sin(u * n * pi) * math.sin(v * n * pi)) ** .40; Y = lambda x, z: .002 * math.sin(x * 5 + 1) * math.sin(z * 4)
    B = [(sheet(lambda u, v: ((u - .5) * W, b + .008 + .019 * q(u, v) + Y((u - .5) * W, (v - .5) * D), (v - .5) * D + z0), n * 5, n * 5, .004), 'pink')]
    P = [(-W / 2, -D / 2), (W / 2, -D / 2), (W / 2, D / 2), (-W / 2, D / 2)]; B += [(tube([(x0 + (x1 - x0) * t, b + .012 + Y(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t), y0 + (y1 - y0) * t + z0) for t in (i / 12 for i in range(13))], .012, 8, smooth=False), 'wine') for (x0, y0), (x1, y1) in zip(P, P[1:] + P[:1])]
    L0 = -D / 2 + z0; B += [(sheet(lambda u, v: ((u - .5) * (W + .012), b + .029 + .008 * math.sin(min(v * 1.02, 1) * pi) ** .5 - .010 * (v > .97) - .026 * (v < .03) + .002 * math.sin(u * 40), L0 - .014 + v * .27), 28, 10, .005), 'cream'), (tube([((u - .5) * (W + .012), b + .030 + .002 * math.sin(u * 40), L0 + .256) for u in (i / 14 for i in range(15))], .009, 8, smooth=False), 'wine')]
    B += [(ball(.010, ((i / n - .5) * W, b + .012, (k / n - .5) * D + z0), (1, .5, 1), sub=1), 'wine') for i in range(1, n) for k in range(2, n)]
    c = (.36, b + .012, .52); K = put([(box(.15, .030, .10, (0, .015, 0), .010), 'cream'), (cyl(.030, .010, (-.032, .032, .004), n=20, bevel=.004), 'black'), (box(.005, .003, .022, (-.032, .0375, -.008), 0), 'white'), (ball(.0110, (.040, .029, -.020), (1, .8, 1), sub=2), 'led'), (box(.034, .010, .020, (.040, .031, .018), .004, seg=1), 'red')] + [(box(.0025, .001, .007, (-.032 + math.sin(a) * .038, .0302, .004 - math.cos(a) * .038), 0, (0, -a, 0)), 'black') for a in (-2.1 + i * .6 for i in range(8))], c, (0, .22, 0), (1.3, 1, 1.3))
    L = [(tube([(.70, b + .042, -.60), (.70, b + .038, -.46), (.60, b + .030, -.28), (.66, b + .030, -.02), (.56, b + .030, .26), (.44, b + .030, .40), (.375, b + .028, .475)], .0085, 8), 'black'), (box(.10, .020, .060, (.70, b + .042, -.62), .006, seg=1), 'black')]
    L += [(tube([(.41, b + .028, .565), (.40, b + .030, .66), (.28, b + .030, .72), (.12, b + .022, .765)], .0085, 8), 'black'), (box(.05, .026, .034, (.095, b + .020, .770), .007), 'black')] + [(cyl(.004, .022, (.062, b + .020, .770 + s * .009), (0, 0, pi / 2), n=6), 'brass') for s in (-1, 1)]
    return {'controller': K, 'blanket': B, 'cable': L}

def gown(m, L, trim=None, n=36, folds=9, flare=.20):
    P = [(.030, 0), (.075, -.02), (.10, -.10), (.105, -.18), (.080, -.34), (.105, -.46), (.15, -.70), (flare * .82, -L * .82), (flare, -L)]; return [(lathe(P, n=n, squash=(1, 1, .42), fn=lambda a, y: 1 + (.13 * math.sin(a * folds) * min(1, max(0, -y - .34) * 1.6))), m)] + ([(ring(.083, .010, (0, -.34, 0), n=18, m=5, squash=(1, 1, .46)), trim), (tube([(-.075, -.02, .02), (0, -.13, .045), (.075, -.02, .02)], .007, 5, smooth=False), trim)] if trim else [])
def jacket(m, shirt=True, L=.78):
    J = [(turn([(.045, 0), (.13, -.018), (.185, -.05), (.18, -.20), (.155, -.40), (.175, -L)], n=20, k=2, squash=(1, 1, .40)), m)]
    for s in (-1, 1): J += [(tube([(s * .165, -.065, 0), (s * .205, -.30, .008), (s * .195, -.62, .025)], [.056, .048, .040], 9, smooth=False), m), (tube([(s * .195, -.605, .025), (s * .194, -.64, .026)], .034, 9), 'white'), (ext([(0, -.33), (s * .058, -.13), (s * .075, -.09), (s * .045, -.03), (s * .028, -.03)], .010, (0, 0, .071), (0, 0, 0)), 'ebony' if m == 'black' else m)]
    if shirt: J += [(ext([(0, -.33), (.045, -.03), (-.045, -.03)], .008, (0, 0, .066)), 'white'), (ext([(-.035, .015), (0, .004), (.035, .015), (.035, -.018), (0, -.004), (-.035, -.018)], .012, (0, -.045, .078)), 'red' if m != 'black' else 'black')] + [(ball(.006, (0, y, .078), sub=1), 'gold') for y in (-.36, -.44)]
    return J
def hanger(): return [(tube([(-.16, -.045, 0), (0, .012, 0), (.16, -.045, 0)], .008, 6, smooth=False), 'pine'), (tube([(0, .01, 0), (0, .05, 0), (.020, .075, 0), (0, .095, 0), (-.020, .078, 0)], .0035, 5, smooth=False), 'steel')]

@model('wardrobe')
def f(w, h, d):
    b = -h / 2; D = d - .10; zc = -.04; zf = zc + D / 2; K = [(box(w - .04, .07, D + .03, (0, b + .15, zc), .014, seg=1), 'walnut'), (box(w - .08, .26, D, (0, b + .30, zc), .006, seg=1), 'walnut'), (box(w - .04, .035, D + .03, (0, b + .435, zc), .010, seg=1), 'walnut'), (box(w - .10, 1.50, .02, (0, b + 1.20, zc - D / 2 + .01), 0), 'choc'), (box(w - .08, .04, D, (0, b + 1.96, zc), 0), 'walnut')] + [(box(.035, 1.50, D, (s * (w / 2 - .0575), b + 1.20, zc), .004, seg=1), 'walnut') for s in (-1, 1)]
    K += [(box(w - .02, .05, D + .05, (0, b + 2.005, zc), .014, seg=1), 'walnut'), (box(w, .035, D + .08, (0, b + 2.045, zc), .012, seg=1), 'walnut'), (box(w - .05, .010, D + .04, (0, b + 1.977, zc), 0), 'gold'), (ext([(-.60, 0), (.60, 0), (.58, .025), (.46, .030)] + [(math.cos(a) * .40, .035 + math.sin(a) * .10) for a in (pi * i / 12 for i in range(13))] + [(-.46, .030), (-.58, .025)], .05, (0, b + 2.06, zf), (0, 0, 0), .010), 'walnut'), (turn([(0, 0), (.035, .006), (.05, .018), (.02, .03), (0, .034)], (0, b + 2.115, zf + .024), (pi / 2, 0, 0), 14, 2, (1.7, 1, 1)), 'gold')] + [(tube(scroll(s * .13, b + 2.105, .006, .030, 0 if s > 0 else pi, s * 1.3, 14, zf + .028), .0045, 5), 'gold') for s in (-1, 1)]
    for s in (-1, 1):
        K += [(box(.62, .19, .022, (s * .325, b + .30, zf + .004), .005, seg=1), 'walnut')] + fr(.56, .13, .008, .008, (s * .325, b + .30, zf + .016), 'gold', .002) + bail((s * .325, b + .315, zf + .016), .11) + [(turn([(.030, b), (.045, b + .03), (.045, b + .07), (.030, b + .115)], (s * (w / 2 - .09), 0, zc - D / 2 + .06), n=14, k=2), 'walnut')]
        x = s * .328; K += fr(.638, 1.50, .065, .034, (x, b + 1.205, zf + .008), 'walnut', .008) + fr(.522, 1.384, .010, .038, (x, b + 1.205, zf + .010), 'gold', .003) + [(box(.51, .05, .024, (x, b + .80, zf + .006), .006, seg=1), 'walnut'), (box(.51, .26, .016, (x, b + .65, zf + .002), .008, seg=1), 'walnut')] + fr(.44, .20, .007, .006, (x, b + .65, zf + .011), 'gold', .002)
        X0, X1, Y0, Y1 = x - .25, x + .25, b + .83, b + 1.89; step = .168
        for sl in (-1, 1):
            for i in range(-9, 13):
                c0 = X0 + i * step; pts = [(c0 + sl * (t * (Y1 - Y0)) * .62, Y0 + t * (Y1 - Y0)) for t in (j / 60 for j in range(61))]; pts = [p for p in pts if X0 <= p[0] <= X1]
                if len(pts) > 3: K.append((tube([(*pts[0], zf + .008 + sl * .002), (*pts[-1], zf + .008 + sl * .002)], .0034, 5), 'brass'))
    G = [(gown('red', 1.16, 'gold'), -.46, .45), (jacket('black'), -.26, .55), (gown('gold', 1.05), -.06, .50), (jacket('fur', False, .92), .13, .66), (jacket('navy'), .30, .50), (gown('cream', 1.14, 'pink'), .46, .45)]
    for g, x, a in G: K += put(g + hanger(), (x, b + 1.735, zc - .02), (0, a, 0), (.86, 1, .86))
    K += [(cyl(.011, w - .12, (0, b + 1.80, zc), (0, 0, pi / 2), n=10), 'brass')] + [(xf(sheet(lambda u, v: ((u - .5) * (.03 + .13 * v ** .7), -.16 * v + .012 * math.sin(u * 9) * v, .006 + .020 * math.sin(v * 2.2) + .008 * math.sin(u * 4 * tau) * v), 16, 5, .004), (0, b + .600, zf + .024), (0, 0, .12)), 'red')]
    L = [(turn([(.035, b), (.058, b + .025), (.060, b + .065), (.034, b + .100), (.044, b + .118)], (s * (w / 2 - .09), 0, zf - .045), n=20), 'walnut') for s in (-1, 1)] + [(ring(.045, .008, (s * (w / 2 - .09), b + .105, zf - .045), n=20, m=6), 'gold') for s in (-1, 1)]
    z = zf + .028; y = b + 1.16; H = [(box(.030, 1.46, .014, (0, b + 1.205, zf + .026), .004, seg=1), 'brass'), (ext([(0, .12), (.022, .095), (.034, .06), (.034, -.06), (.022, -.095), (0, -.12), (-.022, -.095), (-.034, -.06), (-.034, .06), (-.022, .095)], .012, (0, y, z + .008), (0, 0, 0), .003), 'brass'), (cyl(.016, .040, (0, y + .035, z + .028), (pi / 2, 0, 0), n=14), 'brass'), (tube([(0, y + .035, z + .044), (.035, y + .036, z + .050), (.075, y + .028, z + .048), (.095, y + .034, z + .044)], [.011, .010, .009, .012], 9), 'brass'), (cyl(.009, .004, (0, y - .045, z + .015), (pi / 2, 0, 0), n=10, bevel=.001), 'black'), (box(.006, .020, .004, (0, y - .060, z + .015), 0), 'black')]
    return {'front foot': L, 'door catch': H, 'clothes': K}

@model('dressing_table')
def f(w, h, d):
    b = -h / 2; t = b + .76; F = [(box(w, .028, d, (0, t - .014, 0), .010), 'marble'), (box(w - .03, .014, d - .03, (0, t - .035, 0), .004, seg=1), 'gold'), (box(w - .10, .13, d - .08, (0, t - .105, 0), .008, seg=1), 'walnut')]; zf = d / 2 - .04
    for x, W in ((-.36, .32), (0, .36), (.36, .32)): F += [(box(W, .10, .02, (x, t - .105, zf), .005, seg=1), 'walnut')] + fr(W - .03, .07, .006, .008, (x, t - .105, zf + .011), 'gold', .002) + bail((x, t - .095, zf + .010), .08, 'gold')
    F += [(ext([(-.18, 0), (.18, 0), (.15, -.015)] + [(math.cos(a) * .12, -.015 - .028 * math.sin(a)) for a in (pi * i / 8 for i in range(9))] + [(-.15, -.015)], .02, (0, t - .168, zf - .008), (0, 0, 0), .003), 'walnut')] + [x for sx in (-1, 1) for sz in (-1, 1) for x in cabriole((sx * (w / 2 - .075), t - .045, sz * (d / 2 - .07)), .715, sx, sz, k=.82)]
    arch = lambda W, H, r, n=18: [(W / 2, 0), (W / 2, H - r)] + [(math.cos(a) * W / 2, H - r + math.sin(a) * r) for a in (pi * i / n for i in range(1, n))] + [(-W / 2, H - r), (-W / 2, 0)]
    def glass(W, H, r): return [(ext(arch(W, H, r), .018, (0, 0, -.004)), 'gold'), (ext(arch(W - .04, H - .04, r - .02), .006, (0, .02, .008)), 'mirror'), (tube([(x, y, .008) for x, y in arch(W - .012, H - .006, r)], .011, 8, True), 'gold'), (tube([(x, y + .02, .011) for x, y in arch(W - .045, H - .045, r - .02)], .004, 5, True), 'gold')]
    M = put(glass(.50, .62, .25), (0, t + .055, -.16)) + put(put(glass(.28, .50, .14), (.142, 0, 0)), (.262, t + .055, -.160), (0, -.55, 0)) + put(put(glass(.28, .50, .14), (-.142, 0, 0)), (-.262, t + .055, -.160), (0, .55, 0))
    M += [(box(.54, .05, .10, (0, t + .025, -.17), .010, seg=1), 'walnut')] + [(cyl(.008, .46, (s * .256, t + .29, -.158), n=8), 'gold') for s in (-1, 1)] + [(ball(.014, (s * .256, t + .53, -.158), sub=2), 'gold') for s in (-1, 1)] + [(ext([(0, 0), (.014, .035), (0, .075), (-.014, .035)], .012, (0, t + .668, -.150), (0, 0, a), .003), 'gold') for a in (-1.15, -.6, 0, .6, 1.15)] + [(ball(.018, (0, t + .670, -.142), sub=2), 'gold')]
    Q = [(oval([(-.02, 0), (0, .004), (.006, .014), (.002, .014), (-.006, .007), (-.02, .006)], .175, .085, (.225, t, .120), 32), 'gold')]; y = t + .007
    def flask(prof, m, at, cap, s=1, n=16, sq=(1, 1, 1)): top = prof[-1][1]; s = s * 1.32; return put([(turn(prof, n=n, k=2, squash=sq), m), (cyl(prof[-1][0] * 1.15, .012, (0, top + .005, 0), n=12, bevel=.002), 'gold')] + cap(top + .010), at, (0, 0, 0), (s, s, s))
    ballcap = lambda r, m: lambda y0: [(ball(r, (0, y0 + r * .8, 0), sub=2), m)]; drop = lambda m: lambda y0: [(turn([(.006, y0), (.016, y0 + .018), (.012, y0 + .036), (0, y0 + .055)], n=10, k=2), m)]; fan = lambda m: lambda y0: [(ext([(0, 0)] + [(math.sin(a) * .045, math.cos(a) * .045) for a in (-.9 + i * .3 for i in range(7))], .010, (0, y0, 0), (0, 0, 0), .002), m)]
    puffer = lambda y0: [(cyl(.007, .030, (0, y0 + .005, 0), n=8), 'gold'), (tube([(0, y0 + .012, 0), (.035, y0 + .014, .004), (.055, y0 - .01, .012), (.066, y0 - .035, .02)], .0035, 6), 'pink'), (ball(.021, (.070, y0 - .055, .024), (1, 1.25, 1), sub=2), 'pink'), (cyl(.004, .02, (-.012, y0 + .012, 0), (0, 0, pi / 2), n=6), 'gold')]
    Q += flask([(.026, 0), (.044, .012), (.046, .035), (.022, .066), (.010, .078)], 'pink', (.12, y, .115), puffer, 1.0) + flask([(.030, 0), (.034, .01), (.034, .058), (.012, .070), (.010, .080)], 'crystal', (.265, y, .135), drop('crystal'), 1.0, 8) + flask([(.022, 0), (.038, .025), (.026, .07), (.009, .10)], 'amber', (.215, y, .075), fan('gold'), 1.0) + flask([(.020, 0), (.030, .02), (.030, .05), (.009, .062)], 'cobalt', (.315, y, .085), ballcap(.018, 'gold'), .95) + flask([(.018, 0), (.024, .012), (.020, .045), (.008, .055)], 'wine', (.20, y, .155), ballcap(.013, 'crystal'), .85)
    Q += [(turn([(.045, 0), (.050, .008), (.050, .038), (.046, .042)], (-.30, t, .11), n=24, k=2), 'porcelain'), (ring(.049, .003, (-.30, t + .034, .11), n=24, m=5), 'gold'), (ball(.044, (-.30, t + .052, .11), (1, .6, 1), sub=3, lump=.06), 'pink'), (oval([(-.02, 0), (0, .004), (0, .012), (-.01, .016)], .055, .030, (-.13, t, .14), 20, 1, (0, .5, 0)), 'gold'), (strut((-.085, t + .008, .115), (.0, t + .008, .07), .016, .010, 'gold', .003)), (box(.085, .014, .036, (-.13, t + .020, .14), .004, (0, .5, 0), 1), 'cream')]
    return {'leg': F, 'mirror': M, 'perfume': Q}

@model('hair_dryer')
def f(w, h, d):
    X = (0, 0, -pi / 2); y = .062; S = [(turn([(0, .092), (.020, .091), (.038, .082), (.046, .062), (.047, .03), (.042, .0), (.030, -.028), (.0245, -.05), (.0245, -.094), (.028, -.098), (.028, -.104), (.022, -.104), (.021, -.09), (0, -.088)], (0, y, 0), X, 32), 'steel'), (ring(.0475, .003, (.030, y, 0), (0, 0, pi / 2), 32, 6), 'brass'), (ring(.0275, .003, (-.052, y, 0), (0, 0, pi / 2), 24, 6), 'brass'), (cyl(.030, .004, (.092, y, 0), X, n=24, bevel=.001), 'black')] + [(ring(r, .0015, (.0945, y, 0), (0, 0, pi / 2), 20, 5), 'steel') for r in (.012, .020, .028)] + [(box(.008, .0022, .0035, (.0885, y + i * .009, .034 + .003 * (2 - abs(i))), .001, (0, .9, 0), 1), 'black') for i in range(-2, 3)]
    S += [(tube([(.030, y - .030, 0), (.034, y - .060, 0), (.042, y - .110, 0), (.046, y - .160, 0)], [.021, .0165, .0175, .0185], 16), 'black'), (tube([(.0455, y - .150, 0), (.0470, y - .170, 0)], .0205, 16), 'brass')] + [(ring(.0178, .0022, (.0375 + i * .0022, y - .102 - i * .010, 0), (0, 0, .09), 16, 5), 'rubber') for i in range(4)]
    S += [(box(.020, .040, .006, (.0355, y - .068, .0165), .002, (0, 0, .13), 1), 'brass'), (box(.013, .016, .012, (.0350, y - .061, .021), .003, (0, 0, .13), 1), 'red'), (tube([(.012, y - .044, .0), (.004, y - .052, 0), (.010, y - .066, 0), (.020, y - .068, 0)], [.004, .005, .005, .004], 7), 'red')]
    C = [(tube([(.047, y - .168, 0), (.047, y - .178, 0), (.042, y - .186, .004)], [.0075, .006, .0045], 8), 'black')]; n = 74; C.append((tube([(.046 - .115 * (i / n) + math.cos(i * .95) * .009, y - .180 - .004 * math.sin(i / n * pi) + math.sin(i * .95) * .0065, .010 + .010 * math.sin(i / n * pi)) for i in range(n + 1)], .0036, 6), 'black')); C += [(tube([(-.066, y - .180, .010), (-.076, y - .181, .012), (-.084, y - .180, .012)], .0040, 6), 'black'), (box(.022, .018, .018, (-.090, y - .179, .012), .005), 'black')] + [(cyl(.0022, .014, (-.104, y - .179, .012 + s * .005), (0, 0, pi / 2), n=6), 'brass') for s in (-1, 1)]
    return {'switch': S, 'cord': C}

@model('bathtub')
def f(w, h, d):
    b = -h / 2; rim = b + .54; X, Z = .80, .365; lift = lambda x, y, z: (x, y + .10 * max(0, (-x - .15) / .65) ** 1.8 * max(0, (y - b - .12) / .42), z); prof = [(-.31, b + .125), (-.22, b + .140), (-.145, b + .19), (-.090, b + .29), (-.052, b + .41), (-.022, b + .49), (.012, b + .512), (.034, b + .525), (.036, b + .540), (.018, b + .552), (-.012, b + .548), (-.040, b + .520), (-.075, b + .42), (-.112, b + .30), (-.165, b + .215), (-.28, b + .175)]
    P3 = sm(prof, 2, -9); T = [(oval(P3, X, Z, n=48, e=.86, warp=lift), 'porcelain'), (oval([(-.066, b + .44), (-.066, b + .452)], X, Z, n=48, e=.86), 'ice'), (oval([(-.060, b + .424), (-.034, b + .430), (-.034, b + .440), (-.050, b + .446)], X, Z, n=48, e=.86, warp=lift, cap=False), 'gold')]; rnd = random.Random(8)
    for i in range(26): a = i * 2.4; r = math.sqrt((i + .5) / 26); T.append((ball(rnd.uniform(.045, .085), (-.12 + math.sin(a) * r * .50, b + .452, math.cos(a) * r * .22), (1, .55, 1), sub=2, lump=.12, seed=i), 'snow'))
    T += put([(ball(.040, (0, .030, 0), (1.25, .8, 1), sub=2), 'cheese'), (ball(.027, (.030, .075, 0), sub=2), 'cheese'), (ball(.012, (.058, .072, 0), (1.3, .5, 1), sub=1), 'orange'), (tube([(-.035, .035, 0), (-.065, .060, 0)], [.022, .004], 8), 'cheese')] + [(ball(.0045, (.046, .083, s * .015), sub=1), 'black') for s in (-1, 1)], (.40, b + .455, .06), (0, -.7, 0))
    T += [(xf(sheet(lambda u, v: ((u - .5) * .26, (.06 * math.cos((v - .5) * 5) if abs(v - .5) < .31 else .06 * math.cos(1.55) - (abs(v - .5) - .31) * .55), .055 * math.sin(max(-1.57, min(1.57, (v - .5) * 5))) + .004 * math.sin(u * 14)), 10, 22, .010), (-.28, rim, Z + .012), (0, 0, 0)), 'linen')]
    c = .735; ty = rim + .008; V = [(cyl(.020, .020, (c, ty + .005, s * .10), n=14), 'brass') for s in (-1, 1)] + [(cyl(.012, .10, (c, ty + .05, s * .10), n=12), 'brass') for s in (-1, 1)] + [(cyl(.018, .27, (c, ty + .095, 0), (pi / 2, 0, 0), n=14), 'brass'), (tube([(c, ty + .095, 0), (c - .06, ty + .10, 0), (c - .15, ty + .085, 0), (c - .17, ty + .030, 0)], [.019, .017, .016, .017], 12), 'brass'), (cyl(.014, .07, (c, ty + .135, 0), n=12), 'brass')]
    for s in (-1, 1): V += [(cyl(.014, .03, (c, ty + .095, s * .150), (pi / 2, 0, 0), n=12), 'brass'), (cyl(.010, .012, (c, ty + .095, s * .178), (pi / 2, 0, 0), n=12), 'porcelain')] + [(tube([(c - math.cos(a) * .040, ty + .095 - math.sin(a) * .040, s * .168), (c + math.cos(a) * .040, ty + .095 + math.sin(a) * .040, s * .168)], .0075, 7), 'brass') for a in (.4, .4 + pi / 2)] + [(ball(.011, (c + math.cos(a) * .042, ty + .095 + math.sin(a) * .042, s * .168), sub=1), 'brass') for a in (.4 + k * pi / 2 for k in range(4))]
    V += [(tube([(c, ty + .168, -.035), (c, ty + .158, 0), (c, ty + .168, .035)], .007, 7), 'brass'), (tube([(c, ty + .178, -.085), (c, ty + .176, .06)], .0125, 10), 'porcelain'), (turn([(.012, 0), (.014, .02), (.036, .045), (.036, .052), (0, .056)], (c, ty + .182, .055), (pi - .25, 0, 0), 16, 2), 'brass'), (ball(.016, (c, ty + .178, -.092), sub=2), 'brass'), (tube([(c, ty + .178, -.098), (c + .03, ty + .06, -.13), (c + .04, ty - .10, -.09), (c + .045, ty - .06, 0), (c + .018, ty + .04, 0), (c + .010, ty + .085, 0)], .006, 7), 'steel')]
    F = []
    for sx in (-1, 1):
        for sz in (-1, 1): q = Vector((sx * .66, 0, sz * .75)); o = Vector((sx * .545, b, sz * .185)); at = lambda k, y: tuple(o + q * k * 1.4 + Vector((0, y, 0))); yaw = math.atan2(q.x, q.z); F += [(tube([at(.020, .235), at(.058, .185), at(.040, .110), at(.032, .060), at(.050, .032)], [.026, .036, .024, .019, .026], 10), 'brass'), (ball(.030, at(.055, .030), sub=2), 'brass'), (xf(ball(.062, (0, 0, 0), (1.15, 1.35, .35), sub=2), at(.034, .215), (-.55, yaw, 0)), 'brass')] + [(tube([at(.050, .062), tuple(o + Vector((math.sin(yaw + k) * .092, .040, math.cos(yaw + k) * .092))), tuple(o + Vector((math.sin(yaw + k) * .098, .004, math.cos(yaw + k) * .098)))], [.012, .011, .003], 7, smooth=False), 'brass') for k in (-.55, 0, .55)]
    return {'tap': V, 'tub': T, 'claw foot': F}

@model('water_heater')
def f(w, h, d):
    b = -h / 2; r = .205; zc = .025; y0, y1 = b + .16, b + 1.0; T = [(turn([(0, y0 - .045), (.10, y0 - .035), (.17, y0 - .008), (r, y0 + .03)], (0, 0, zc), n=36), 'white'), (lathe([(r, y0 + .03), (r, y1 - .03)], (0, 0, zc), n=36), 'white'), (turn([(r, y1 - .03), (.17, y1 + .010), (.10, y1 + .038), (0, y1 + .048)], (0, 0, zc), n=36), 'white')] + [(hoop([(r - .002, -.010), (r + .004, -.008), (r + .004, .008), (r - .002, .010)], (0, y, zc), n=36), 'steel') for y in (y0 + .03, y1 - .03)]
    for s, m, hd in ((-1, 'copper', 'navy'), (1, 'copper', 'red')): x = s * .085; T += [(cyl(.013, .16, (x, b + .07, zc), n=10), m), (cyl(.022, .025, (x, b + .125, zc), n=6, bevel=.003), 'brass'), (cyl(.020, .035, (x, b + .055, zc), n=12), 'brass'), (cyl(.007, .035, (x, b + .055, zc + .03), (pi / 2, 0, 0), n=8), 'brass'), (box(.052, .014, .012, (x, b + .055, zc + .05), .004, seg=1), hd)]
    T += [(cyl(.044, .018, (0, b + .80, zc + r + .004), (pi / 2, 0, 0), n=26, bevel=.004), 'brass'), (cyl(.036, .004, (0, b + .80, zc + r + .014), (pi / 2, 0, 0), n=26, bevel=.001), 'white'), (box(.004, .030, .003, (.008, b + .808, zc + r + .017), 0, (0, 0, -.7)), 'red')] + [(box(.003, .009, .002, (math.sin(a) * .029, b + .80 + math.cos(a) * .029, zc + r + .016), 0, (0, 0, -a)), 'black' if a < 1.2 else 'red') for a in (-2.2 + i * .55 for i in range(9))] + [(box(.16, .055, .005, (0, b + .68, zc + r + .002), .002, seg=1), 'brass'), (text('VULKAN 80', .024, (0, b + .68, zc + r + .0055)), 'black')]
    V = [(cyl(.018, .05, (.075, y1 + .05, zc + .02), n=12), 'brass'), (cyl(.030, .030, (.075, y1 + .075, zc + .02), n=6, bevel=.004), 'brass'), (cyl(.025, .060, (.075, y1 + .115, zc + .02), n=16), 'brass'), (cyl(.032, .018, (.075, y1 + .145, zc + .02), n=16), 'brass'), (cyl(.010, .035, (.075, y1 + .165, zc + .02), n=8), 'steel'), (tube([(.045, y1 + .178, zc + .02), (.085, y1 + .186, zc + .02), (.135, y1 + .205, zc + .025)], [.008, .0085, .011], 8), 'red'), (cyl(.018, .05, (.110, y1 + .105, zc + .02), (0, 0, pi / 2), n=12), 'brass'), (tube([(.13, y1 + .105, zc + .02), (.20, y1 + .10, zc + .02), (.232, y1 + .05, zc + .02), (.234, y1 - .05, zc + .02), (.234, b + .55, zc + .02), (.234, b + .10, zc + .02)], .011, 10), 'copper'), (cyl(.016, .03, (.234, b + .58, zc + .02), n=10), 'brass')]
    H = [(box(.15, .19, .05, (0, b + .36, zc + r + .008), .014), 'cream'), (cyl(.046, .016, (0, b + .385, zc + r + .038), (pi / 2, 0, 0), n=26, bevel=.004), 'black'), (box(.007, .036, .006, (.010, b + .400, zc + r + .048), .002, (0, 0, -.5), 1), 'white'), (ball(.010, (-.040, b + .298, zc + r + .033), sub=2), 'led'), (box(.050, .020, .006, (.025, b + .298, zc + r + .033), .002, seg=1), 'steel')] + [(box(.003, .009, .002, (math.sin(a) * .055, b + .385 + math.cos(a) * .055, zc + r + .034), 0, (0, 0, -a)), 'red' if a > 1 else 'black') for a in (-2.1 + i * .6 for i in range(8))] + [(tube([(0, b + .27, zc + r + .01), (0, b + .19, zc + r + .012), (-.01, y0 - .040, zc + .16), (-.02, y0 - .030, zc + .09)], .008, 7), 'black')]
    R = []
    for y in (b + .30 - .06, b + .90): R += [(hoop([(r + .001, -.022), (r + .009, -.022), (r + .009, .022), (r + .001, .022)], (0, y, zc), n=36), 'iron'), (box(.50, .075, .022, (0, y, -d / 2 + .011), .004, seg=1), 'iron')] + [(box(.016, .044, .19, (s * (r + .004), y, -.13), .003, seg=1), 'iron') for s in (-1, 1)] + [q for s in (-1, 1) for q in screw(.015, (s * .228, y, -d / 2 + .024))]
    return {'relief valve': V, 'tank': T, 'thermostat': H, 'bracket': R}

@model('minibar')
def f(w, h, d):
    b = -h / 2; zf = d / 2 - .06; B = [(box(w, .03, d - .02, (0, h / 2 - .015, -.01), .008), 'walnut'), (box(w - .02, .05, d - .05, (0, b + .045, -.02), .006, seg=1), 'ebony'), (box(w - .024, h - .104, .016, (0, .02, -d / 2 + .020), 0), 'walnut'), (box(w - .024, .02, d - .084, (0, b + .08, -.03), 0), 'walnut'), (box(w - .09, h - .16, .006, (0, .015, -d / 2 + .035), 0), 'white'), (box(w - .10, .012, .02, (0, h / 2 - .075, .10), 0), 'bulb'), (box(w - .024, .055, d - .084, (0, h / 2 - .050, -.03), .004, seg=1), 'walnut')] + [(box(.025, h - .10, d - .08, (s * (w / 2 - .0225), .02, -.03), .005, seg=1), 'walnut') for s in (-1, 1)] + [(cyl(.018, .022, (x * .20, b + .011, z * .18), n=12), 'brass') for x in (-1, 1) for z in (-1, 1)]
    H = h - .115; cy = .010; B += fr(w - .03, H, .045, .035, (0, cy, zf + .018), 'steel', .008, 2) + [(box(w - .115, H - .085, .006, (0, cy, zf + .018), 0), 'glass')] + fr(w - .112, H - .082, .006, .040, (0, cy, zf + .018), 'brass', .002) + [(cyl(.011, .26, (w / 2 - .055, .06, zf + .070), n=12), 'brass')] + [(tube([(w / 2 - .055, .06 + s * .10, zf + .030), (w / 2 - .055, .06 + s * .10, zf + .070)], .008, 8), 'brass') for s in (-1, 1)] + [(ball(.015, (w / 2 - .055, .06 + s * .13, zf + .070), sub=2), 'brass') for s in (-1, 1)] + [(cyl(.012, .05, (-w / 2 + .012, s * .26, zf + .018), n=10), 'brass') for s in (-1, 1)] + [(box(.13, .028, .006, (0, h / 2 - .078, zf + .038), .002, seg=1), 'brass'), (text('MINIBAR', .020, (0, h / 2 - .078, zf + .0425), t=.0006), 'black')]
    ys = (b + .09, b + .28, b + .47); M = [(box(w - .08, .008, d - .13, (0, y - .004, -.045), 0), 'steel') for y in ys[1:]] + [(cyl(.004, w - .08, (0, y + .045, .115), (0, 0, pi / 2), n=6), 'steel') for y in ys]; rnd = random.Random(21); cols = ['leaf', 'amber', 'wine', 'cobalt', 'crystal', 'black', 'choc', 'lime', 'copper', 'needle', 'porcelain']
    for k, y in enumerate(ys):
        for row, z in enumerate((.075, -.03)):
            for i in range(6 - row): m = cols[(i * 3 + k * 5 + row) % 11]; M += bottle(rnd.randrange(8), (-.165 + (i + row * .5) * .066, y, z), m, rnd.choice(('paper', 'cream', 'gold')) if m != 'porcelain' else 'red', rnd.choice(('brass', 'red', 'black', 'gold')), rnd.uniform(.44, .50), False, 8)
    return {'door': B, 'miniatures': M}

@model('television')
def f(w, h, d):
    W, H, cy = w - .06, .69, .015; zf = d / 2 - .012; S = [(box(W, H, .040, (0, cy, zf - .020), .010), 'ebony'), (box(W - .30, H - .22, .035, (0, cy, zf - .050), .012, seg=1), 'black'), (box(W - .035, H - .050, .003, (0, cy + .008, zf + .001), 0), 'screen'), (box(W - .01, .006, .006, (0, cy - H / 2 + .008, zf), 0), 'steel'), (ball(.006, (W / 2 - .06, cy - H / 2 + .009, zf + .004), sub=1), 'led'), (box(.07, .010, .004, (0, cy - H / 2 + .009, zf + .001), 0), 'steel')] + fr(W + .030, H + .030, .026, .044, (0, cy, zf - .016), 'gold', .010, 2) + fr(W - .018, H - .018, .008, .012, (0, cy, zf + .004), 'gold', .003) + [(ball(.011, (x * (W / 2 + .003), cy + y * (H / 2 + .003), zf + .006), (1, 1, .6), sub=1), 'gold') for x in (-1, 1) for y in (-1, 1)] + [(ball(.0065, ((i - 12) * W / 24, cy + s * (H / 2 + .003), zf + .006), (1.6, 1, .6), sub=1), 'gold') for i in range(1, 24) for s in (-1, 1)] + [(ball(.0065, (s * (W / 2 + .003), cy + (i - 6) * H / 12, zf + .006), (1, 1.6, .6), sub=1), 'gold') for i in range(1, 12) for s in (-1, 1)]
    zb = -d / 2; B = [(box(.34, .10, .014, (0, h / 2 - .05, zb + .007), .004, seg=1), 'steel'), (box(.42, .34, .012, (0, .08, zb + .008), .004, seg=1), 'steel')] + [q for s in (-1, 1) for q in screw(.016, (s * .125, h / 2 - .032, zb + .016))] + [(box(.055, .012, .085, (s * .045, cy + H / 2 + .011, zb + .048), .003, seg=1), 'steel') for s in (-1, 1)] + [(box(.055, .040, .008, (s * .045, cy + H / 2 - .006, zf + .006), .003, seg=1), 'steel') for s in (-1, 1)]
    x = .42; y = -h / 2 + .030; K = [(box(.15, .066, .014, (x, y, zb + .007), .004, seg=1), 'white')] + [(cyl(.024, .006, (x + s * .036, y, zb + .015), (pi / 2, 0, 0), n=18, bevel=.002), 'cream') for s in (-1, 1)] + [(cyl(.004, .003, (x + .036 + s * .009, y, zb + .0185), (pi / 2, 0, 0), n=8, bevel=0), 'black') for s in (-1, 1)] + [(cyl(.021, .030, (x - .036, y, zb + .030), (pi / 2, 0, 0), n=14), 'black'), (tube([(x - .036, y, zb + .042), (x - .060, y + .004, zb + .055), (x - .100, y + .014, zb + .050), (x - .110, y + .050, zb + .035), (x - .105, y + .13, zb + .025)], .0065, 7), 'black')]
    return {'bracket': B, 'screen': S, 'socket': K}

@model('ceiling_fan')
def f(w, h, d):
    t = h / 2; y = -.015; M = [(turn([(.085, t), (.090, t - .010), (.070, t - .035), (.028, t - .058), (.020, t - .064)], n=28), 'brass'), (cyl(.015, .13, (0, t - .10, 0), n=12), 'brass'), (turn([(.018, .078), (.034, .070), (.050, .058), (.120, .050), (.138, .030), (.138, -.010), (.128, -.030), (.09, -.045), (.06, -.052)], n=36), 'brass'), (hoop([(.137, .002), (.1425, .004), (.1425, .018), (.137, .020)], n=36), 'gold')] + [(cyl(.007, .010, (s * .062, t - .022, 0), n=6), 'steel') for s in (-1, 1)] + spin(12, lambda a, i: [(box(.012, .003, .034, (math.sin(a) * .088, .0555, math.cos(a) * .088), 0, (0, a, 0)), 'black')])
    M += [(turn([(.062, -.050), (.066, -.058), (.062, -.066)], n=24, k=2), 'brass'), (turn([(.060, -.064), (.098, -.082), (.102, -.108), (.070, -.142), (.020, -.158), (0, -.160)], n=28), 'bulb'), (turn([(.012, -.158), (.014, -.164), (.006, -.170), (.009, -.178), (0, -.184)], n=12, k=2), 'brass')]; R = w / 2; blade = [(-.045, .20), (.045, .20), (.066, .34), (.072, R - .055), (.055, R - .015), (.025, R), (-.025, R), (-.055, R - .015), (-.072, R - .055), (-.066, .34)]
    B = spin(5, lambda a, i: put([(ext(blade, .010, (0, 0, 0), (pi / 2, 0, 0), .003), 'walnut'), (ext([(x * .66, .30 + (z - .20) * .74) for x, z in blade], .0125, (0, 0, 0), (pi / 2, 0, 0)), 'oak')], (0, y, 0), (0, a, .22)) + put([(tube([(s * .018, 0, .125), (s * .050, -.012, .165), (s * .034, -.006, .215), (s * .012, -.004, .250)], [.008, .009, .009, .006], 7), 'brass') for s in (-1, 1)] + [(ext([(-.034, .20), (.034, .20), (.030, .26), (0, .295), (-.030, .26)], .006, (0, 0, 0), (pi / 2, 0, 0), .002), 'brass')] + [(ball(.007, (sx * .018, -.004, z), (1, .6, 1), sub=1), 'steel') for sx in (-1, 1) for z in (.215, .245)], (0, y - .006, 0), (0, a, .22)))
    C = [(cyl(.006, .016, (.075, -.052, .055), n=8), 'brass'), (tube([(.078, -.050, .060), (.112, -.062, .082), (.116, -.10, .085), (.116, -.150, .085)], .0028, 5), 'brass')] + bead(.0048, [(.116, -.082 - i * .0125, .085) for i in range(6)], 'brass') + [(turn([(.006, 0), (.018, -.010), (.020, -.024), (.010, -.034), (.013, -.040)], (.116, -.142, .085), n=14, k=2), 'gold'), (lathe([(.012, 0), (.021, -.045), (.016, -.046)], (.116, -.180, .085), n=14, fn=lambda a, y: 1 + .10 * math.cos(a * 7)), 'red')]
    return {'mount': M, 'blades': B, 'pull cord': C}

@model('room_service_tray')
def f(w, h, d):
    b = -h / 2; t = b + .018; G = [(oval([(-.03, b), (-.012, b + .004), (.0, b + .020), (.010, b + .026), (.010, b + .031), (-.002, b + .030), (-.016, b + .014), (-.03, b + .012)], .262, .185, n=56, e=.8), 'steel'), (oval([(.007, b + .026), (.012, b + .0285), (.007, b + .032)], .262, .185, n=56, e=.8, cap=False), 'gold')] + [(tube([(s * .262, b + .026, -.065), (s * .296, b + .040, -.045), (s * .302, b + .044, 0), (s * .296, b + .040, .045), (s * .262, b + .026, .065)], [.008, .008, .010, .008, .008], 8), 'gold') for s in (-1, 1)]
    c = (.118, t, -.030); G += put([(turn([(.128, 0), (.132, .004), (.128, .010), (.122, .012), (.118, .050), (.098, .090), (.060, .114), (.020, .124), (0, .125)], n=32, k=2), 'steel'), (ring(.127, .004, (0, .008, 0), n=40, m=6), 'gold'), (turn([(.010, .122), (.008, .134), (.014, .142), (.018, .152), (.012, .164), (0, .168)], n=16, k=2), 'gold')], (c[0], c[1] + .030, c[2]), (0, 0, -.20))
    S = [(turn([(.060, 0), (.075, .003), (.118, .014), (.120, .017), (.074, .008), (0, .007)], (c[0], t, c[2]), n=36, k=2), 'porcelain'), (ball(.055, (c[0] - .030, t + .016, c[2] + .035), (1.1, .35, .8), sub=2, lump=.1), 'bread')]
    p = (-.128, t, .030); S += [(turn([(.060, 0), (.075, .003), (.118, .014), (.120, .017), (.074, .008), (0, .007)], p, n=36, k=2), 'porcelain'), (ring(.108, .0022, (p[0], t + .0135, p[2]), n=36, m=4), 'gold'), (ring(.119, .0022, (p[0], t + .0165, p[2]), n=36, m=4), 'gold')]
    S += [(ball(.052, (p[0] - .020, t + .020, p[2] + .012), (1.15, .34, .78), (0, .5, 0), sub=3, lump=.12, seed=4), 'meat'), (ball(.050, (p[0] - .020, t + .012, p[2] + .012), (1.25, .10, .92), (0, .5, 0), sub=2, lump=.12), 'choc'), (tube([(p[0] + .028, t + .024, p[2] - .012), (p[0] + .070, t + .034, p[2] - .035)], [.008, .007], 8), 'bone'), (ball(.011, (p[0] + .072, t + .035, p[2] - .036), sub=1), 'bone')] + [(box(.044, .003, .005, (p[0] - .020 + i * .012, t + .0375 - abs(i) * .001, p[2] + .012 - i * .007), 0, (0, .95, 0)), 'black') for i in (-1, 0, 1)]
    rnd = random.Random(2); S += [(ball(.015, (p[0] + math.sin(a) * .058, t + .018, p[2] + math.cos(a) * .058), (1, .85, 1.25), (0, a, 0), sub=2), 'cheese') for a in (-1.9, -2.35, -2.8, -3.2)] + [(ball(.0068, (p[0] + .032 + rnd.uniform(-.024, .024), t + .013 + rnd.uniform(0, .008), p[2] + .042 + rnd.uniform(-.018, .018)), sub=1), 'lime') for i in range(20)] + [(tube([(p[0] - .055 + i * .014, t + .015, p[2] + .058 + i * .004), (p[0] - .02 + i * .014, t + .018, p[2] + .070)], [.0065, .002], 6), 'orange') for i in range(3)] + [(leaf(.035, .014, (p[0] - .02, t + .040, p[2] + .012), a, .5, .8), 'leaf') for a in (0, 2.1, 4.2)]
    S += [(turn([(.030, 0), (.028, .003), (.005, .008), (.0042, .060), (.012, .070), (.030, .092), (.034, .118), (.029, .150), (.027, .150), (.031, .118), (.027, .094), (0, .076)], (-.045, t, -.115), n=18, k=2), 'crystal'), (turn([(.010, .0695), (.0305, .0915), (.0348, .114), (0, .114)], (-.045, t, -.115), n=18, k=2), 'wine'), (turn([(.018, 0), (.020, .006), (.012, .022), (.022, .045), (.010, .072), (.013, .082)], (-.175, t, -.125), n=16, k=2), 'porcelain'), (tube([(-.175, t + .05, -.125), (-.178, t + .13, -.122), (-.172, t + .222, -.118)], .0028, 5), 'leaf')] + [(leaf(.040, .020, (-.176, t + .125, -.121), a, .7, .6), 'leaf') for a in (.4, 3.2)] + [(ball(.014, (-.172, t + .232, -.118), (1, 1.2, 1), sub=2), 'red')] + [(leaf(.034, .030, (-.172, t + .222, -.118), a, 1.15 - (i % 2) * .35, -.5), 'red') for i, a in enumerate(i * 1.05 for i in range(6))]
    S += put([(box(.050, .008, .13, (0, .008, 0), .003, seg=1), 'linen')] + [(strut((x, .015, .058), (x, .015, -.03), .008, .003, 'gold', .001)) for x in (-.010, .010)] + [(box(.015, .002, .030, (.010, .015, -.040), .001, seg=1), 'gold'), (ball(.011, (-.010, .015, -.044), (.9, .25, 1.6), sub=1), 'gold')], (.135, t, .130), (0, pi / 2 + .06, 0)) + [(box(.095, .003, .052, (.005, t + .006, .148), 0, (0, -.08, 0)), 'cream'), (text('Compliments', .013, (.005, t + .008, .140), (-pi / 2, -.08, 0), .0003), 'navy'), (text('of the chef', .011, (.005, t + .008, .157), (-pi / 2, -.08, 0), .0003), 'navy')]
    return {'cloche': G, 'supper': S}

@model('medicine_bottle')
def f(w, h, d):
    b = -h / 2; X, Z, e = .0285, .0255, .62; B = [(oval(sm([(-.004, b), (0, b + .003), (0, b + .058), (-.006, b + .066), (-.0145, b + .071), (-.0155, b + .075), (-.0155, b + .081)], 3, -9), X, Z, n=40, e=e), 'amber'), (lathe([(.0145, b + .078), (.0155, b + .079), (.0155, b + .097), (.0145, b + .0985), (0, b + .0995)], n=40, fn=lambda a, y: 1 + (.045 * (round(a / tau * 40) % 2) if y < b + .0975 else 0)), 'white'), (ring(.0142, .0014, (0, b + .0765, 0), n=24, m=5), 'amber')]
    z = Z + .0009; L = [(oval([(.0006, b + .009), (.0009, b + .010), (.0009, b + .053), (.0006, b + .054)], X, Z, n=40, e=e), 'paper'), (box(.040, .0095, .0008, (0, b + .0475, z), 0), 'red'), (text('APOTHEKE', .0066, (0, b + .0476, z + .0006), t=.0002), 'white'), (text('one', .0125, (-.0085, b + .0355, z + .0004), t=.0002, res=2), 'navy'), (text('a day', .0095, (-.0040, b + .0255, z + .0004), t=.0002, res=2), 'navy'), (box(.0032, .0115, .0006, (.0125, b + .0345, z + .0003), 0), 'red'), (box(.0115, .0032, .0006, (.0125, b + .0345, z + .0003), 0), 'red')] + [(box(q, .0011, .0004, (-.017 + q / 2, b + y, z + .0002), 0), 'black') for q, y in ((.034, .0195), (.029, .0168), (.032, .0141))]
    return {'bottle': B, 'label': L}

@model('balcony_railing')
def f(w, h, d):
    b = -h / 2; t = h / 2; R = [(box(w - .02, .030, .070, (0, t - .015, 0), .010, seg=2), 'iron'), (box(w - .06, .016, .036, (0, t - .040, 0), .003, seg=1), 'iron'), (box(w - .06, .022, .030, (0, t - .150, 0), .004, seg=1), 'iron'), (box(w - .06, .026, .034, (0, b + .110, 0), .004, seg=1), 'iron')]; y0, y1 = b + .123, t - .161; cy = (y0 + y1) / 2; bw = .94
    R += [(ring(.0440, .0060, (c * bw + (i - 4) * .0965, t - .0935, 0), (pi / 2, 0, 0), 14, 4), 'iron') for c in (-1, 0, 1) for i in range(9)]
    for x in (-1.41, -.47, .47, 1.41): R += [(box(.042, h - .05, .042, (x, -.012, 0), .005, seg=1), 'iron'), (box(.060, .030, .060, (x, b + .015, 0), .006, seg=1), 'iron'), (box(.056, .022, .056, (x, y0 - .02, 0), .005, seg=1), 'brass'), (box(.056, .022, .056, (x, y1 + .02, 0), .005, seg=1), 'brass')]
    for k in (-1, 0, 1):
        c = k * bw; R += [(ring(.175, .0105, (c, cy, 0), (pi / 2, 0, 0), 28, 6), 'iron'), (ring(.150, .005, (c, cy, 0), (pi / 2, 0, 0), 28, 4), 'brass')] + [(tube([(c + s * q, y0, 0), (c + s * q, y1, 0)], .0095, 6), 'iron') for s in (-1, 1) for q in (.235, .385)] + [(tube([(c, cy + s * .175, 0), (c, cy + s * (y1 - y0) / 2, 0)], .0095, 6), 'iron') for s in (-1, 1)] + [(ball(.020, (c + s * q, y, 0), (1, 1.3, 1), sub=1 if q > .3 else 2), 'brass') for s in (-1, 1) for q, y in ((.235, cy), (.385, cy + .20), (.385, cy - .20))]
        if k: R += spin(8, lambda a, i: [(tube([(c + math.sin(a) * .040, cy + math.cos(a) * .040, 0), (c + math.sin(a - .30) * .095, cy + math.cos(a - .30) * .095, 0), (c + math.sin(a) * .146, cy + math.cos(a) * .146, 0), (c + math.sin(a + .30) * .095, cy + math.cos(a + .30) * .095, 0)], .0055, 4, True, False), 'iron')]) + [(ball(.036, (c, cy, 0), (1, 1, .5), sub=2), 'brass')]
        else: R += [(ext([(-.062, -.085), (-.036, -.085), (-.036, -.013), (.036, -.013), (.036, -.085), (.062, -.085), (.062, .085), (.036, .085), (.036, .013), (-.036, .013), (-.036, .085), (-.062, .085)], .014, (c, cy, 0), (0, 0, 0), .003), 'gold')] + [(tube(scroll(c + sx * .100, cy + sy * .055, .005, .032, pi if sx > 0 else 0, -sx * sy * 1.2, 10), .0045, 4), 'iron') for sx in (-1, 1) for sy in (-1, 1)]
        for sx in (-1, 1):
            R += [(esse((c + sx * .310, cy), .40, .052, pi / 2, .0085, sx), 'iron'), (ball(.016, (c + sx * .310, cy, 0), sub=2), 'brass')] + [(tube(scroll(c + sx * .310, cy + sy * .335, .008, .050, 0, sx * sy * 1.3, 11), .0065, 4), 'iron') for sy in (-1, 1)]
            R += [(esse((c + sx * .122, cy + sy * .285), .085, .046, sx * sy * .95, .0085, -sx * sy), 'iron') for sy in (-1, 1)]
    def bolt(s): x = s * (w / 2 - .055); return [(box(.120, .300, .016, (x, b + .30, .034), .004, seg=1), 'steel'), (box(.120, .160, .016, (x, t - .14, .034), .004, seg=1), 'steel')] + [q for y in (b + .39, b + .21, t - .14) for q in screw(.024, (x, y, .044), m='steel')] + [(box(.052, .06, .05, (s * (w / 2 - .026), y, 0), .004, seg=1), 'steel') for y in (b + .30, t - .14)]
    return {'left bolt': bolt(-1), 'right bolt': bolt(1), 'bars': R}

@model('window_box')
def f(w, h, d):
    b = -h / 2; y0, H = b + .080, .120; zc = -.045; prof = lambda D0, D1: [(-D0 / 2, 0), (D0 / 2, 0), (D1 / 2, H), (-D1 / 2, H)]
    P = [(ext(prof(.18, .23), w - .06, (0, y0, zc), (0, pi / 2, 0), .010), 'bread')] + [(box(w, .030, .030, (0, y0 + H, zc + s * .110), .010), 'bread') for s in (-1, 1)] + [(box(.030, .030, .25, (s * (w / 2 - .015), y0 + H, zc), .010), 'bread') for s in (-1, 1)] + [(box(w - .05, .02, .19, (0, y0 + .005, zc), .006, seg=1), 'bread'), (box(w - .08, .02, .20, (0, y0 + H - .004, zc), 0), 'choc')]
    fz = lambda y: zc + .090 + .025 * y / H + .002; tl = math.atan2(.025, H)
    for x in (-.36, 0, .36): P += [(tube([(x - .145, y0 + .100, fz(.10)), (x - .08, y0 + .062, fz(.06) + .006), (x, y0 + .045, fz(.045) + .010), (x + .08, y0 + .062, fz(.06) + .006), (x + .145, y0 + .100, fz(.10))], [.007, .012, .016, .012, .007], 8), 'bread'), (turn([(0, 0), (.020, .004), (.022, .012), (.010, .018), (0, .020)], (x - .18, y0 + .095, fz(.095) - .002), (pi / 2 - tl, 0, 0), 14, 2), 'bread')]
    P.append((turn([(0, 0), (.020, .004), (.022, .012), (.010, .018), (0, .020)], (.54, y0 + .095, fz(.095) - .002), (pi / 2 - tl, 0, 0), 14, 2), 'bread'))
    B = []
    for s in (-1, 1): x = s * .38; B += [(box(.034, .19, .012, (x, b + .095, -d / 2 + .006), .003, seg=1), 'iron'), (box(.034, .012, .29, (x, b + .060, -d / 2 + .145), .003, seg=1), 'iron'), (box(.034, .060, .012, (x, b + .084, -d / 2 + .286), .003, seg=1), 'iron'), (tube([(x, b + .008, -d / 2 + .012), (x, b + .020, -d / 2 + .08), (x, b + .050, -d / 2 + .16), (x, b + .056, -d / 2 + .24)], .010, 8), 'iron'), (tube([(x, b + .034 + math.sin(a) * r, -d / 2 + .052 + math.cos(a) * r) for a, r in ((i * .6, .004 + i * .0017) for i in range(12))], .006, 6), 'iron')] + screw(.010, (x, b + .165, -d / 2 + .014))
    G = []; rnd = random.Random(12); top = y0 + H
    def gleaf(p, r, yaw, tilt, m): return put([(lathe([(0, 0), (r, r * .28)], n=10, fn=lambda a, y: 1 - .25 * max(0, math.cos(a + .3)) ** 12), m)], p, (tilt, yaw, 0))
    for i in range(150): x = -.56 + 1.12 * ((i * .618) % 1); q = rnd.random(); z = max(zc + (q - .5) * .31, -.132); y = top + .010 + (1 - abs(q - .45) * 1.6) * rnd.uniform(.015, .095); a = math.atan2(x * .3, z - zc); G += gleaf((x, y, z), rnd.uniform(.028, .044), a + rnd.uniform(-.7, .7), rnd.uniform(.15, .95), rnd.choice(('leaf', 'leaf', 'needle')))
    for i in range(9): x = -.52 + i * .13 + rnd.uniform(-.02, .02); p = (x, top - rnd.uniform(.02, .075), zc + .165 + rnd.uniform(0, .012)); G += [(tube([(x, top + .02, zc + .08), (x, top + .02, zc + .15), p], .003, 4, smooth=False), 'leaf')] + gleaf(p, .030, 0, 1.2, 'leaf') + gleaf((x + .03, p[1] + .025, p[2] - .004), .026, .4, 1.0, 'needle')
    for i in range(20):
        x = -.53 + i * .056 + rnd.uniform(-.012, .012); z = zc + (.02, .135, -.05, .09)[i % 4] + rnd.uniform(-.015, .015); y = b + h - .028 - rnd.uniform(0, .030) - max(0, z - zc) * .45; r = rnd.uniform(.027, .036); m = 'red' if i % 5 != 2 else 'pink'; G.append((tube([(x * .97, top, zc), (x, (top + y) / 2, (z + zc) / 2), (x, y, z)], .003, 4, smooth=False), 'leaf'))
        for j in range(10): a = j * 2.4; c = 1 - 1.40 * (j + .5) / 10; q = math.sqrt(1 - c * c); G.append((ball(.0168, (x + math.sin(a) * q * r, y + c * r * .8, z + math.cos(a) * q * r), (1, .8, 1), sub=1), m))
    return {'bracket': B, 'geraniums': G, 'pot': P}

@model('laundry_chute')
def f(w, h, d):
    zb = -d / 2; zf = zb + .075; F = fr(w, h, .085, .060, (0, 0, zb + .040), 'brass', .010, 2) + fr(w - .155, h - .155, .014, .075, (0, 0, zb + .045), 'steel', .004) + [(box(w - .17, h - .17, .010, (0, 0, zb + .005), 0), 'black')] + [q for x in (-1, 1) for y in (-1, 1) for q in screw(.014, (x * (w / 2 - .042), y * (h / 2 - .042), zb + .072))]
    W, H = w - .20, h - .20; hy = -H / 2; tilt = .30; P = [(box(W, H, .022, (0, H / 2, 0), .006, seg=1), 'steel')] + fr(W - .06, H - .06, .016, .012, (0, H / 2, .014), 'brass', .004) + [(box(.24, .030, .040, (0, H - .105, .050), .012), 'brass')] + [(cyl(.014, .042, (s * .095, H - .105, .028), (pi / 2, 0, 0), n=12), 'brass') for s in (-1, 1)] + [(box(.28, .075, .006, (0, H * .40, .014), .003, seg=1), 'brass'), (text('WÄSCHE', .052, (0, H * .40, .018), t=.001), 'black'), (text('LINEN ONLY', .030, (0, H * .24, .0125), t=.001), 'black')] + [(box(W, .024, .040, (0, H, -.006), .008, seg=1), 'steel')]
    F += put(P, (0, hy, zf), (tilt, 0, 0)) + [(cyl(.016, W - .02, (0, hy - .004, zf), (0, 0, pi / 2), n=14), 'brass')]
    tipz, tipy = math.sin(tilt) * (H - .02), math.cos(tilt) * (H - .02); F += [(ext([(0, 0), (tipz, tipy), (-.05, tipy), (-.05, 0)], .008, (s * (W / 2 - .008), hy, zf), (0, -pi / 2, 0)), 'steel') for s in (-1, 1)]
    F += [(xf(sheet(lambda u, v: ((u - .5) * .15 * (1 - .15 * v) + .010 * math.sin(v * 5), (.030 * math.sin(min(v * 3, 1) * pi) if v < .333 else -(v - .333) * .30), -.05 + min(v * 3, 1) * .075 + .010 * (1.6 + math.sin(u * 13 + v * 2))), 14, 12, .005), (-.180, hy + tipy + .030, zf + tipz + .002), (tilt * .6, 0, 0)), 'linen'), (ball(.075, (.09, hy + tipy - .045, zf + tipz * .38), (1.5, .7, .62), sub=3, lump=.22, seed=6), 'linen'), (ball(.055, (-.03, hy + tipy - .035, zf + tipz * .36), (1.3, .7, .7), sub=2, lump=.22, seed=9), 'pink')]
    return {'flap': F}
