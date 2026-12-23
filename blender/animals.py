import os, sys, math, bpy
import numpy as np
from mathutils.kdtree import KDTree
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, 'people')]
from sdf import Field, smooth, ss, F
from head import sample, occl
from pack import write
COAT, SKIN, EYE, HORN, HAIR, LEATHER, BRASS, FELT, FEATHER = range(9)
V = lambda *p: np.array(p, float)
unit = lambda a: a / (np.linalg.norm(a, axis=-1, keepdims=True) + 1e-9)
grad = lambda f, P, e: unit(np.stack([sample(f, P + d) - sample(f, P - d) for d in np.eye(3) * e], 1))
rx = lambda a: [[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]]
rz = lambda a: [[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]]

def field(lo, hi, h):
    n = math.ceil(hi[0] / h); f = Field((-n * h, *lo), (n * h, *hi[1:]), h); f.X = np.abs(f.X); return f

def seg(P, a, b): a, b = V(*a), V(*b); d = b - a; t = np.clip((P - a) @ d / (d @ d + 1e-12), 0, 1); return np.linalg.norm(P - a - t[:, None] * d, axis=1), t

def both(bones):
    out = []
    for n, parent, at, segs, flow in bones:
        if n[-1] != '*': out.append((n, parent, at, segs, flow, 0)); continue
        for s, k in (('L', 1), ('R', -1)):
            m = lambda p: (p[0] * k, p[1], p[2]); base = n[:-1]; name = base[0] + s + base[1:] if base[0] in 'HF' and base[1:].isdigit() else base + s; up = parent if parent[-1] != '*' else (parent[0] + s + parent[1:-1] if parent[0] in 'HF' and parent[1:-1].isdigit() else parent[:-1] + s)
            out.append((name, up, m(at), [(m(a), m(b), r) for a, b, r in segs], m(flow), k))
    return out

def skin(P, T, bones, soft, power=3, rounds=10):
    W = np.zeros((len(P), len(bones)))
    for i, (n, up, at, segs, flow, side) in enumerate(bones):
        if not segs: continue
        d = np.min([np.maximum(seg(P, a, b)[0] - r, 0) for a, b, r in segs], 0); W[:, i] = (1 / (d + soft)) ** power * (ss(-.02, .05, P[:, 0] * side) if side else 1)
    W /= W.sum(1, keepdims=True); e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]]); deg = np.maximum(np.bincount(e[:, 0], minlength=len(P)), 1)[:, None]
    for _ in range(rounds): W = W * .4 + .6 * np.stack([np.bincount(e[:, 0], W[e[:, 1], i], len(P)) for i in range(W.shape[1])], 1) / deg
    return W / W.sum(1, keepdims=True)

def swell(P, at, near, far, k, back=False):
    d = P - V(*at); r = np.linalg.norm(d, axis=1); grow = lambda q: q * (1 + k * ss(far, near, q))
    if not back: return V(*at) + d * (grow(r) / (r + 1e-9))[:, None]
    lo, hi = np.zeros_like(r), r.copy()
    for _ in range(40): m = (lo + hi) / 2; over = grow(m) > r; hi = np.where(over, m, hi); lo = np.where(over, lo, m)
    return V(*at) + d * (lo / (r + 1e-9))[:, None]

def thin(P, T, goal):
    me = bpy.data.meshes.new('thin'); me.from_pydata(P.tolist(), [], T.tolist()); o = bpy.data.objects.new('thin', me); bpy.context.scene.collection.objects.link(o); m = o.modifiers.new('thin', 'DECIMATE'); m.ratio = goal / len(T); m.use_symmetry = True; m.symmetry_axis = 'X'; m.use_collapse_triangulate = True
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); Q = np.array([v.co[:] for v in e.vertices]); t = np.array([q.vertices[:] for q in e.loop_triangles], np.uint32); bpy.data.objects.remove(o); return Q, t

class Beast:
    def __init__(s, f, bones, mark, goal, heads=(), soft=.012, ao=(.012, .03, .07, .13), rounds=10):
        s.f, s.bones, s.mark, s.parts = f, bones, mark, []; s.names = [b[0] for b in bones]; s.e = f.h * .8; P, N, T = f.mesh(); P, N, _ = smooth(P, N, T, 2, .4); P = P.astype(float); s.P, s.W = P, skin(P, T, bones, soft, rounds=rounds); s.flow = np.array([b[4] for b in bones], float)
        s.near = KDTree(len(P)); [s.near.insert(p, i) for i, p in enumerate(P)]; s.near.balance(); s.dist = ao; Q = P
        for h in heads: Q = swell(Q, *h)
        Q, t = thin(Q, T, goal)
        for h in heads[::-1]: Q = swell(Q, *h, back=True)
        for _ in range(3): Q = Q - grad(f, Q, s.e) * np.clip(sample(f, Q), -f.h, f.h)[:, None]
        N = grad(f, Q, s.e); w = s.weigh(Q); s.add(Q, N, t, comb=s.comb(Q, N, w), W=w, region=COAT, ao=occl(f, Q, N, ao))
    def weigh(s, P): return s.W[[s.near.find(p)[1] for p in P]]
    def comb(s, P, N, w=None): D = (s.weigh(P) if w is None else w) @ s.flow; D = D - N * (D * N).sum(1, keepdims=True); return unit(D)
    def only(s, name, n): W = np.zeros((n, len(s.names))); W[:, s.names.index(name)] = 1; return W
    def add(s, P, N, T, W, region, comb=None, ao=1., hair=0., mark=None):
        P = np.asarray(P, float); n = len(P); W = s.only(W, n) if isinstance(W, str) else W; marks = s.mark(P if mark is None else mark); s.parts.append((np.asarray(P, float), unit(np.asarray(N, float)), np.asarray(T, np.int64), W, np.full(n, region), np.zeros((n, 3)) + (V(0, 0, -1) if comb is None else comb), np.broadcast_to(ao, n), np.broadcast_to(hair, n), marks))
    def lay(s, P, off, rounds=14):
        P = np.array(P, float)
        for _ in range(rounds): P = P - grad(s.f, P, s.e) * np.clip(sample(s.f, P) - off, -.05, .05)[:, None]
        return P
    def pick(s, mask, n, rng): c = np.flatnonzero(mask(s.P)); i = rng.choice(c, n, replace=len(c) < n); return s.P[i]
    def strands(s, P0, comb, L, n, width, rng, lay=.01, lift=.35, drop=.0, region=COAT, W=None, spread=.12, mark=None, taper=(.75, 1., .8)):
        K = len(P0); N0 = grad(s.f, P0, s.e); L = L * rng.uniform(.72, 1.25, K); wid = width * rng.uniform(.75, 1.3, K); D = unit(np.broadcast_to(comb, (K, 3)) + N0 * lift + rng.normal(0, spread, (K, 3))); at = P0 - N0 * .004; line, nor, lays = [at], [N0], lay * rng.uniform(.4, 1.6, K)
        for i in range(n):
            D = unit(D + V(0, -drop, 0)); at = at + D * (L / n)[:, None]; sd = sample(s.f, at); far = sd > .9; g = np.where(far[:, None], nor[-1], grad(s.f, at, s.e)); at = at + g * np.where(far, 0, np.maximum(lays - sd, 0))[:, None]; line.append(at); nor.append(unit(nor[-1] * .5 + g * .5))
        line, nor = np.stack(line, 1), np.stack(nor, 1); tan = unit(np.gradient(line, axis=1)); side = unit(np.cross(tan, nor)); t = np.linspace(0, 1, n + 1); prof = np.interp(t, np.linspace(0, .8, len(taper)), taper) * np.where(t > .85, .5, 1); w = prof[None, :, None] * wid[:, None, None] * .5
        A, B = line - side * w, line + side * w; body = np.stack([A[:, :n], B[:, :n]], 2).reshape(K, -1, 3); P = np.concatenate([body, line[:, n:]], 1); nn = np.stack([nor[:, :n] - side[:, :n] * .5, nor[:, :n] + side[:, :n] * .5], 2).reshape(K, -1, 3); N = np.concatenate([nn, nor[:, n:]], 1); tt = np.concatenate([np.repeat(t[:n], 2), [1.]]); m = 2 * n + 1
        C = np.concatenate([np.repeat(tan[:, :n], 2, 1), tan[:, n:]], 1); tri = [q for i in range(n - 1) for q in ((2 * i, 2 * i + 1, 2 * i + 2), (2 * i + 1, 2 * i + 3, 2 * i + 2))] + [(2 * n - 2, 2 * n - 1, 2 * n)]; T = (np.array(tri)[None] + (np.arange(K) * m)[:, None, None]).reshape(-1, 3)
        base = occl(s.f, P0 + N0 * .004, N0, s.dist); w4 = s.weigh(P0) if W is None else None; P = P.reshape(-1, 3); shade = (base[:, None] * (.55 + .45 * tt[None])).reshape(-1); s.add(P, N.reshape(-1, 3), T, np.repeat(w4, m, 0) if W is None else W(P), region, C.reshape(-1, 3), shade, np.tile(tt, K), mark=np.repeat(P0 if mark is None else mark, m, 0))
    def strap(s, pts, width, region=LEATHER, off=.006, thick=.006, closed=False, step=.05, free=False, W=None):
        P = [V(*p) for p in pts] + ([V(*pts[0])] if closed else []); d = np.cumsum([0] + [np.linalg.norm(b - a) for a, b in zip(P, P[1:])]); n = max(2, round(d[-1] / step)); q = np.linspace(0, d[-1], n + 1); Q = np.stack([np.interp(q, d, [p[i] for p in P]) for i in range(3)], 1); Q = Q if free else s.lay(Q, off)
        tan = unit(np.roll(Q[:-1], -1, 0) - np.roll(Q[:-1], 1, 0)) if closed else unit(np.gradient(Q, axis=0)); tan = np.concatenate([tan, tan[:1]]) if closed else tan; N = grad(s.f, Q, s.e) if not free else unit(np.cross(tan, V(0, 1, 0)) + V(1e-4, 0, 0)); side = unit(np.cross(tan, N)); k = len(Q); th = np.ones(k)[:, None] * thick
        rows = [Q - side * width / 2 - N * off, Q - side * width * .42 + N * th, Q + side * width * .42 + N * th, Q + side * width / 2 - N * off]; norm = [unit(N * .3 - side), unit(N - side * .25), unit(N + side * .25), unit(N * .3 + side)]; T = [t for i in range(k - 1) for j in range(3) for t in ((j * k + i, (j + 1) * k + i, j * k + i + 1), ((j + 1) * k + i, (j + 1) * k + i + 1, j * k + i + 1))]
        s.add(np.concatenate(rows), np.concatenate(norm), T, W if W is not None else np.tile(s.weigh(Q), (4, 1)), region, np.tile(tan, (4, 1)), .92); return Q
    def tube(s, pts, radii, sides, region, W=None, tip=True, squash=1.):
        P, R = np.array(pts, float), np.broadcast_to(radii, len(pts)).astype(float); tan = unit(np.gradient(P, axis=0)); a = unit(np.cross(tan, np.eye(3)[np.argmin(np.abs(tan).max(0))])); b = np.cross(a, tan); ang = np.arange(sides) / sides * 2 * np.pi; dirs = a[:, None] * np.cos(ang)[None, :, None] + b[:, None] * np.sin(ang)[None, :, None] * squash; Q = (P[:, None] + dirs * R[:, None, None]).reshape(-1, 3); N = dirs.reshape(-1, 3); k = len(P)
        T = [t for i in range(k - 1) for j in range(sides) for t in ((i * sides + j, (i + 1) * sides + j, i * sides + (j + 1) % sides), ((i + 1) * sides + j, (i + 1) * sides + (j + 1) % sides, i * sides + (j + 1) % sides))]
        if tip:
            for i, sign in ((0, -1), (k - 1, 1)): c = len(Q); Q = np.concatenate([Q, [P[i] + tan[i] * R[i] * .4 * sign]]); N = np.concatenate([N, [tan[i] * sign]]); o = i * sides; T += [(c, o + (j + 1) % sides, o + j) if sign > 0 else (c, o + j, o + (j + 1) % sides) for j in range(sides)]
        s.add(Q, N, T, W if isinstance(W, (str, np.ndarray)) else s.weigh(Q), region, np.concatenate([np.repeat(tan, sides, 0), tan[[0, -1]]])[:len(Q)] if tip else np.repeat(tan, sides, 0))
    def flap(s, line, width, out, thick, curl, bone, mark, across=5):
        L, W = np.array(line, float), np.array(width, float); n = len(L); v = np.linspace(-1, 1, across); o = unit(np.tile(V(*out), (n, 1)) - unit(np.gradient(L, axis=0)) * (unit(np.gradient(L, axis=0)) @ V(*out))[:, None]); side = unit(np.cross(unit(np.gradient(L, axis=0)), o)); G = L[:, None] + side[:, None] * (W[:, None] / 2 * v)[..., None] - o[:, None] * (curl * v ** 2)[None, :, None]; fan = o[:, None] + side[:, None] * (.55 * v)[None, :, None]; P, N = [], []
        for d in (1, -1): P.append((G + o[:, None] * (thick * d * (1 - v ** 2))[None, :, None]).reshape(-1, 3)); N.append((fan * d if d > 0 else -o[:, None] + side[:, None] * (.3 * v)[None, :, None]).reshape(-1, 3))
        T = [t for k in (0, n * across) for i in range(n - 1) for j in range(across - 1) for a in (k + i * across + j,) for t in ((a, a + across, a + 1), (a + 1, a + across, a + across + 1))]; t = np.repeat(np.linspace(0, 1, n), across); s.add(np.concatenate(P), np.concatenate(N), T, bone, COAT, np.tile(np.repeat(unit(np.gradient(L, axis=0)), across, 0), (2, 1)), np.concatenate([.70 + .25 * t, .35 + .2 * t]), np.tile(.45 * t, 2), np.tile(V(*mark), (2 * n * across, 1)))
    def ball(s, at, r, region, bone, sub=1, squash=(1, 1, 1)):
        t = (1 + 5 ** .5) / 2; P = unit(np.array([(-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0), (0, -1, t), (0, 1, t), (0, -1, -t), (0, 1, -t), (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1)])); T = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]; P = list(P)
        for _ in range(sub):
            mid, out = {}, []
            def m(a, b):
                k = (min(a, b), max(a, b))
                if k not in mid: mid[k] = len(P); P.append(unit(P[a] + P[b]))
                return mid[k]
            for a, b, c in T: x, y, z = m(a, b), m(b, c), m(c, a); out += [(a, x, z), (x, b, y), (z, y, c), (x, y, z)]
            T = out
        P = np.array(P); s.add(P * V(*squash) * r + V(*at), P / V(*squash), T, bone, region)
    def hoof(s, at, toe, top, base, h, bone, sides=12, cleft=0., region=HORN):
        for k in ((-1, 1) if cleft else (0,)):
            a = np.arange(sides) / sides * 2 * np.pi; ring = lambda r, y, z: np.stack([at[0] + k * cleft + np.sin(a) * r * (.55 if cleft else 1), np.full(sides, y), z + np.cos(a) * r * 1.08], 1); A, B = ring(top, h, at[2]), ring(base, 0, at[2] + toe); n = unit(np.stack([np.sin(a), np.full(sides, .25), np.cos(a)], 1)); c = np.array([[at[0] + k * cleft, 0, at[2] + toe]])
            T = [t for j in range(sides) for t in ((j, sides + j, (j + 1) % sides), (sides + j, sides + (j + 1) % sides, (j + 1) % sides), (2 * sides, sides + (j + 1) % sides, sides + j))]; s.add(np.concatenate([A, B, c]), np.concatenate([n, n, [V(0, -1, 0)]]), T, bone, region, V(0, -1, 0), np.concatenate([np.full(sides, .75), np.full(sides + 1, .9)]))
    def out(s, big=None):
        P, N, T, W, R, C, A, H, M, base = [], [], [], [], [], [], [], [], [], 0
        for p, n, t, w, r, c, a, h, m in s.parts: P.append(p); N.append(n); T.append(t + base); W.append(w); R.append(r); C.append(c); A.append(a); H.append(h); M.append(m); base += len(p)
        P, N, T, W, C, M = (np.concatenate(q) for q in (P, N, T, W, C, M)); R, A, H = (np.concatenate(q) for q in (R, A, H)); P = P if big is None else P + W[:, [s.names.index(n) for n in big[0]]].sum(1, keepdims=True) * (big[1] - 1) * (P - V(*big[2])); J = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, J, 1); w = w / w.sum(1, keepdims=True) * 255; k = np.floor(w).astype(int); k[:, 0] += 255 - k.sum(1); J[k == 0] = 0; i8 = lambda a: np.clip(np.round(a * 127), -127, 127).astype(np.int8); sd = lambda a: np.clip(np.round((a / .12 + .5) * 255), 0, 255)
        a, b, c = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]; T = T[np.linalg.norm(np.cross(b - a, c - a), axis=1) > 1e-10]
        return dict(P=P.astype(F), N=i8(np.concatenate([N, np.zeros((len(P), 1))], 1)), F=i8(np.concatenate([C, H[:, None]], 1)), J=J.astype(np.uint8), W=k.astype(np.uint8), M=np.stack([R, sd(M[:, 0]), sd(M[:, 1]), np.clip(A, 0, 1) * 255], 1).astype(np.uint8), T=T.astype(np.uint32))

def loop(at, axis, r, n=14, squash=1.): axis = unit(V(*axis)); u = unit(np.cross(axis, V(1, 0, 0))); return [tuple(V(*at) + (V(1, 0, 0) * math.sin(a) * squash + u * math.cos(a)) * r) for a in (2 * math.pi * i / n for i in range(n))]
def legs(front, hind):
    out = []
    for k, up, J, r, flow in (('F', 'chest', *front), ('H', 'hips', *hind)):
        for i in range(4): out.append((f'{k}{i}*', up if i == 0 else f'{k}{i - 1}*', J[i], [(J[i], J[i + 1], r[i])], flow[i]))
    return out

def dog():
    f = field((-.02, -.68), (.24, 1.06, .90), .0085); a, c, e, k = f.add, f.cone, f.ell, f.cut
    a(e((0, .535, .13), (.142, .180, .265)), .03); a(e((0, .500, .265), (.112, .150, .125)), .06); a(c((0, .585, .02), (0, .600, -.26), .130, .120), .06); a(c((0, .500, .05), (0, .535, -.20), .118, .098), .05); a(e((0, .600, -.325), (.118, .128, .125)), .05); a(c((0, .685, .20), (0, .668, -.05), .058, .055), .07)
    a(e((.085, .570, .205), (.062, .155, .098), rx(-.25)), .05); a(e((.083, .515, -.285), (.068, .165, .120), rx(.18)), .05); a(c((0, .655, .255), (0, .835, .455), .128, .106), .08); a(c((0, .560, .330), (0, .770, .495), .104, .090), .07)
    a(c((.095, .540, .235), (.100, .420, .185), .064, .052), .05); a(c((.100, .420, .190), (.100, .180, .215), .049, .036), .03); a(c((.100, .180, .215), (.100, .065, .228), .036, .037), .02); a(e((.100, .038, .262), (.047, .038, .058)), .025)
    a(c((.090, .580, -.280), (.105, .420, -.190), .088, .063), .05); a(c((.105, .420, -.190), (.100, .215, -.360), .056, .034), .04); a(e((.100, .232, -.378), (.021, .034, .024)), .02); a(c((.100, .205, -.360), (.100, .062, -.335), .032, .033), .02); a(e((.100, .037, -.300), (.045, .037, .056)), .025)
    for z in (.312, -.252):
        for x, dz, y in ((.066, -.010, .024), (.088, .004, .027), (.112, .004, .027), (.134, -.010, .024)): a(e((x, y, z + dz), (.0145, .023, .025)), .010)
    a(e((0, .928, .565), (.101, .088, .108)), .04); a(e((.056, .888, .605), (.050, .056, .070)), .035); a(e((0, .873, .695), (.062, .057, .082)), .03); a(c((0, .908, .640), (0, .902, .762), .032, .027), .025); a(e((.036, .842, .712), (.026, .044, .062), rz(.12)), .025); a(c((0, .826, .640), (0, .828, .735), .035, .026), .02); a(e((.043, .950, .640), (.034, .020, .026)), .025); a(e((0, .985, .545), (.040, .022, .070)), .03)
    f.d += (.0045 * np.exp(-(f.X / .010) ** 2) * ss(.93, .96, f.Y) * ss(.55, .62, f.Z)).astype(F); f.d += (.0045 * np.exp(-((f.Y - .846 + .10 * f.X) / .006) ** 2) * ss(.62, .67, f.Z) * ss(.015, .03, f.X)).astype(F); k(e((.046, .921, .668), (.017, .0105, .013)), .010)
    T = [(0, .660, -.420), (0, .560, -.500), (0, .420, -.535), (0, .285, -.500)]
    for p, q, r0, r1 in zip(T, T[1:], (.040, .040, .034), (.040, .034, .016)): a(c(p, q, r0, r1), .035)
    down, back = (0, -1, -.05), (0, -.35, -1)
    B = both([('hips', None, (0, .620, -.240), [((0, .60, -.20), (0, .60, -.40), .115)], back), ('spine', 'hips', (0, .620, -.060), [((0, .57, -.13), (0, .56, 0), .125)], back), ('chest', 'spine', (0, .600, .100), [((0, .54, .07), (0, .56, .27), .135)], back), ('neck1', 'chest', (0, .680, .300), [((0, .69, .33), (0, .76, .40), .110)], (0, -.85, -.5)), ('neck2', 'neck1', (0, .790, .430), [((0, .79, .43), (0, .85, .485), .098)], (0, -.8, -.6)), ('head', 'neck2', (0, .880, .500), [((0, .925, .56), (0, .89, .75), .080)], (0, .15, -1)),
        ('ear*', 'head', (.088, .960, .550), [((.100, .935, .555), (.112, .860, .570), .012)], (0, -1, .1)), ('tail1', 'hips', T[0], [(T[0], T[1], .035)], (0, -.8, -.6)), ('tail2', 'tail1', T[1], [(T[1], T[2], .035)], (0, -1, -.2)), ('tail3', 'tail2', T[2], [(T[2], T[3], .030)], (0, -1, .2))]
        + legs((((.085, .630, .215), (.102, .420, .190), (.100, .180, .215), (.100, .070, .228), (.100, .020, .320)), (.055, .045, .034, .036), ((0, -1, -.3), (0, -1, -.25), down, (0, -.4, 1))), (((.080, .600, -.280), (.105, .420, -.190), (.100, .215, -.360), (.100, .068, -.335), (.100, .020, -.245)), (.080, .052, .032, .035), ((0, -.8, -.7), (0, -.9, -.45), down, (0, -.4, 1)))))
    def mark(P):
        x, y, z = P.T; ax = np.abs(x); wob = .010 * np.sin(x * 31 + z * 17) + .008 * np.sin(z * 43 - y * 29 + 1); s = (y - .70) * .74 + (z - .36) * .67; white = np.max([np.where(z > .02, .355 - y, .235 - y + .25 * np.maximum(-z - .33, 0)), .055 - np.abs(s) - .10 * np.maximum(ax - .05, 0) + np.where(z < .28, -.4, 0), np.min([.80 * (z - .325) + .45 * (.62 - y), .125 - ax, .80 - y], 0), np.where((y < .945) & (y > .78), z - .668, -.1), np.where((z > .5) & (y > .88), .020 + .16 * np.maximum(y - .93, 0) - ax, -.1), np.where(np.abs(z) < .32, .425 - y, -.1), np.where(z < -.44, .375 - y, -.1)], 0) + wob
        dark = np.max([.019 - np.hypot(np.hypot((ax - .058) * .9, y - .925), (z - .640) * .8), .035 - np.hypot(np.hypot(ax, y - .745), z + .02) * .30 + .01], 0); return np.stack([np.where(dark > 0, np.minimum(white, .004), white), dark], 1)
    b = Beast(f, B, mark, 4300, [((0, .90, .64), .14, .42, .9)]); R = np.random.default_rng(4); g = lambda P0: b.comb(P0, grad(f, P0, b.e))
    for mask, n, L, w, lay, lift, seg_ in ((lambda P: (P[:, 2] > .20) & (P[:, 2] < .50) & (P[:, 1] > .50) & (P[:, 1] < .86) & (np.linalg.norm(P - V(0, .90, .60), axis=1) > .15), 130, .085, .036, .014, .22, 3), (lambda P: (P[:, 2] < -.355) & (P[:, 1] > .34) & (P[:, 1] < .66) & (np.abs(P[:, 0]) > .03), 56, .085, .032, .016, .45, 3), (lambda P: (P[:, 1] < .43) & (P[:, 1] > .32) & (np.abs(P[:, 2]) < .30), 46, .070, .030, .012, .30, 3), (lambda P: (P[:, 2] < -.44) & (P[:, 1] < .64), 90, .110, .036, .020, .45, 3), (lambda P: (P[:, 2] < .22) & (P[:, 2] > -.42) & (P[:, 1] > .50), 120, .060, .034, .008, .10, 2), (lambda P: (P[:, 2] < .19) & (P[:, 2] > .10) & (P[:, 1] < .42) & (P[:, 1] > .20), 24, .060, .024, .012, .5, 3), (lambda P: (P[:, 2] < -.14) & (P[:, 2] > -.40) & (P[:, 1] < .56) & (P[:, 1] > .40) & (np.abs(P[:, 0]) > .085), 60, .095, .044, .020, .22, 3)): P0 = b.pick(mask, n, R); b.strands(P0, g(P0), L, seg_, w, R, lay=lay, lift=lift, drop=.10)
    b.strap(loop((0, .755, .385), (0, .70, .71), .135, 20), .030, LEATHER, .016, .008, True, .045); b.ball((0, .655, .492), .015, BRASS, 'neck1'); b.ball((0, .8990, .7840), .0245, SKIN, 'head', 1, (1.12, .82, .72))
    for s in (1, -1): b.ball((s * .0455, .9205, .6530), .0135, EYE, 'head'); b.flap([(s * x, y, z) for x, y, z in ((.076, .972, .538), (.101, .984, .543), (.121, .958, .552), (.129, .915, .562), (.126, .872, .572), (.117, .842, .580))], (.052, .074, .086, .084, .066, .026), (s, .15, .10), .0065, .014, 'earL' if s > 0 else 'earR', (.11, .60, 0))
    at, k = (0, .880, .500), 1.15; big = ('head', 'earL', 'earR'); B = [(n, up, tuple(V(*at) + (V(*q) - V(*at)) * k) if n in big[1:] else q, *rest) for n, up, q, *rest in B]
    return b.out((big, k, at)), B, {'HL': (.100, 0, -.245), 'HR': (-.100, 0, -.245), 'FL': (.100, 0, .320), 'FR': (-.100, 0, .320)}

def horse():
    f = field((-.02, -1.06), (.42, 1.90, 1.46), .0135); a, c, e, k = f.add, f.cone, f.ell, f.cut
    a(e((0, 1.030, .000), (.268, .300, .52)), .05); a(e((0, 1.015, .120), (.262, .300, .36)), .08); a(e((0, 1.045, .420), (.205, .265, .225)), .10); a(e((.080, 1.015, .535), (.088, .120, .075)), .07); a(c((0, 1.225, .10), (0, 1.250, -.36), .125, .135), .12); a(c((0, 1.350, .33), (0, 1.285, .02), .058, .070), .14); a(e((.088, 1.185, -.47), (.175, .215, .265)), .10); a(e((0, 1.235, -.63), (.085, .110, .110)), .08); a(e((0, .985, -.30), (.205, .215, .25)), .10)
    a(c((.145, 1.040, -.480), (.168, .840, -.370), .148, .108), .10); a(e((.115, 1.010, -.665), (.095, .205, .095)), .08); a(c((.168, .830, -.385), (.152, .580, -.590), .096, .054), .07); a(e((.150, .555, -.600), (.046, .066, .054)), .04); a(e((.150, .605, -.642), (.024, .048, .025)), .035); a(c((.150, .530, -.602), (.150, .200, -.578), .037, .033), .03); a(e((.150, .168, -.574), (.041, .045, .046)), .03); a(c((.150, .160, -.565), (.150, .062, -.518), .034, .043), .025)
    a(c((.105, 1.220, .360), (.135, .985, .555), .115, .108), .10); a(c((.135, .975, .545), (.156, .865, .365), .105, .086), .08); a(c((.156, .865, .372), (.150, .500, .376), .080, .046), .05); a(e((.150, .468, .384), (.045, .060, .046)), .035); a(c((.150, .440, .372), (.150, .190, .366), .034, .031), .03); a(e((.150, .165, .366), (.040, .044, .044)), .03); a(c((.150, .155, .374), (.150, .062, .420), .033, .043), .025)
    a(c((0, 1.150, .465), (0, 1.420, .765), .200, .146, (.72, 1, 1)), .12); a(c((0, 1.330, .400), (0, 1.655, .830), .075, .056), .10); a(c((0, 1.420, .765), (0, 1.590, .895), .148, .110, (.68, 1, 1)), .08)
    a(e((0, 1.660, .960), (.083, .088, .098)), .05); a(e((.045, 1.570, .985), (.047, .118, .092), rx(-.55)), .05); a(c((0, 1.655, 1.025), (0, 1.400, 1.285), .066, .040), .05); a(c((0, 1.575, 1.025), (0, 1.385, 1.245), .076, .050), .05); a(e((0, 1.345, 1.283), (.055, .058, .062)), .04); a(e((.034, 1.354, 1.318), (.024, .030, .024)), .025); a(e((0, 1.297, 1.250), (.034, .029, .036)), .02); a(c((.020, 1.500, 1.020), (0, 1.312, 1.215), .036, .026), .04); a(e((.068, 1.612, 1.050), (.024, .022, .034)), .03)
    k(e((.047, 1.356, 1.336), (.011, .017, .012)), .010); k(e((.090, 1.590, 1.058), (.014, .015, .021)), .014); f.d += (.006 * np.exp(-((f.Y - 1.318 - .35 * (f.Z - 1.28)) / .008) ** 2) * ss(1.20, 1.24, f.Z)).astype(F)
    a(c((.045, 1.720, .925), (.058, 1.832, .955), .029, .008, (1, 1, .75)), .020); k(c((.056, 1.745, .955), (.062, 1.810, .972), .014, .005), .008); a(c((0, 1.250, -.700), (0, 1.120, -.795), .040, .030), .04)
    down, back = (0, -1, 0), (0, -.3, -1); T = [(0, 1.250, -.700), (0, 1.100, -.800), (0, .860, -.835), (0, .620, -.840), (0, .40, -.83)]
    B = both([('hips', None, (0, 1.200, -.420), [((0, 1.15, -.35), (0, 1.17, -.60), .200)], back), ('spine', 'hips', (0, 1.180, -.140), [((0, 1.04, -.22), (0, 1.03, .02), .260)], back), ('chest', 'spine', (0, 1.150, .150), [((0, 1.05, .16), (0, 1.06, .44), .240)], back), ('neck1', 'chest', (0, 1.200, .480), [((0, 1.22, .55), (0, 1.38, .70), .150)], (0, -.8, -.6)), ('neck2', 'neck1', (0, 1.440, .730), [((0, 1.45, .77), (0, 1.60, .87), .105)], (0, -.75, -.65)), ('head', 'neck2', (0, 1.680, .930), [((0, 1.64, .98), (0, 1.36, 1.27), .070)], (0, .7, -.7)),
        ('ear*', 'head', (.045, 1.728, .930), [((.047, 1.745, .935), (.058, 1.83, .955), .018)], (0, 1, 0)), *[(f'tail{i + 1}', 'hips' if i == 0 else f'tail{i}', T[i], [(T[i], T[i + 1], .03)] if i == 0 else [], down) for i in range(4)]]
        + legs((((.130, 1.120, .420), (.156, .865, .365), (.150, .468, .378), (.150, .165, .366), (.150, .020, .470)), (.095, .070, .036, .040), ((0, -1, -.4), down, down, down)), (((.130, 1.110, -.460), (.168, .835, -.360), (.150, .555, -.605), (.150, .168, -.574), (.150, .020, -.455)), (.130, .085, .038, .042), ((0, -.8, -.6), (0, -1, -.3), down, down))))
    def mark(P):
        x, y, z = P.T; ax = np.abs(x); wob = .006 * np.sin(y * 60 + z * 23); front = z - (1.045 + (1.60 - y) * .80); white = np.max([np.where((y > 1.33) & (y < 1.70) & (front > -.05), .021 + .012 * np.sin((y - 1.33) * 9) - ax, -.1), np.where(z < 0, .285 - y, .175 - y)], 0) + wob; dark = np.max([.066 - np.hypot(np.hypot(ax * .5, y - 1.325), z - 1.325), .026 - np.hypot(np.hypot((ax - .084), y - 1.590), (z - 1.052) * .75), np.where((ax > .050) & (y > 1.76), .8 * (z - .958), -.1)], 0); return np.stack([white, dark], 1)
    b = Beast(f, B, mark, 4120, [((0, 1.54, 1.10), .30, .75, .8)], soft=.02, ao=(.02, .05, .12, .22), rounds=9); R = np.random.default_rng(9)
    n = 78; t = np.sort(R.uniform(0, 1, n)); t[::9] = np.linspace(0, 1, len(t[::9])); crest = np.stack([R.uniform(-.004, .012, n), np.interp(t, [0, .5, 1], [1.725, 1.60, 1.435]), np.interp(t, [0, .5, 1], [.885, .70, .37])], 1); crest = b.lay(crest, .0); b.strands(crest, V(-1, .10, .05), .30 - .06 * t, 5, .046, R, lay=.020, lift=.25, drop=.62, region=HAIR, spread=.10, taper=(.7, 1., 1., .8))
    fl = b.lay(np.stack([R.uniform(-.026, .026, 13), np.full(13, 1.760), R.uniform(.945, .975, 13)], 1), .0); b.strands(fl, V(0, .1, 1), .21, 5, .030, R, lay=.012, lift=.1, drop=.55, region=HAIR, spread=.10)
    n = 36; q = R.uniform(0, 1, n); dock = b.lay(np.stack([R.uniform(-.034, .034, n), 1.245 - .12 * q, -.715 - .08 * q], 1), .0); y4 = np.array([1.12, .97, .74, .50])
    def hang(P): W = np.zeros((len(P), len(b.names))); i = np.clip(np.interp(-P[:, 1], -y4, np.arange(4)), 0, 3); j = np.minimum(i.astype(int), 2); o = b.names.index('tail1'); r = np.arange(len(P)); W[r, o + j] += 1 - (i - j); W[r, o + j + 1] += i - j; return W
    b.strands(dock, V(0, -.35, -.75), np.linspace(.62, .84, n), 6, .066, R, lay=.012, lift=.0, drop=.55, region=HAIR, W=hang, spread=.09, taper=(.7, 1., 1.1, 1.))
    for z, y0 in ((.340, .150), (-.598, .155)):
        for s in (1, -1): P0 = np.stack([s * .150 + R.uniform(-.030, .030, 8), R.uniform(y0 - .02, y0 + .05, 8), np.full(8, z)], 1); b.strands(b.lay(P0, .0), V(0, -1, -.12), .070, 2, .038, R, lay=.006, lift=.12, drop=.3)
    for s in (1, -1):
        for at, toe, bone in (((s * .150, 0, .420), .014, 'F{}3'), ((s * .150, 0, -.518), .014, 'H{}3')): b.hoof(at, toe, .050, .063, .072, bone.format('L' if s > 0 else 'R'))
        b.ball((s * .0775, 1.5900, 1.0500), .0230, EYE, 'head'); m = lambda *p: (p[0] * s, *p[1:])
        b.strap([m(.075, 1.735, .930), m(.092, 1.60, .985), m(.076, 1.45, 1.10), m(.060, 1.385, 1.205)], .024, step=.075); b.ball(m(.063, 1.378, 1.215), .019, BRASS, 'head', 1, (.5, 1, 1)); b.ball(m(.088, 1.690, .975), .016, BRASS, 'head', 1, (.5, 1, 1))
        bl = [V(*m(.112, 1.590, .995)) + V(s * .012 * u, 0, 0) + V(0, .045, .045) * u + V(0, .046, -.046) * v for u, v in ((-1, -1), (1, -1), (1.1, .9), (-1, 1))]; nn = np.tile(V(s, 0, 0), (4, 1)); b.add(bl, nn, [(0, 1, 2), (0, 2, 3)], 'head', LEATHER, V(0, 1, 0))
        b.strap([m(.215, 1.060, .470), m(.27, 1.030, .25), m(.29, 1.010, 0), m(.25, .990, -.35), m(.235, .985, -.60)], .036, off=.010, step=.13); b.strap([m(.245, .985, -.60), m(.26, .955, -.78), m(.27, .900, -1.02)], .034, off=.004, step=.2, free=True, W=np.tile(b.only('hips', 1), (12, 1)))
        b.strap([m(.050, 1.400, -.30), m(.200, 1.230, -.46), m(.245, 1.080, -.58), m(.235, .990, -.62)], .028, step=.11); b.tube([m(.150, .900, .575), m(.205, 1.050, .545), m(.185, 1.240, .505), m(.105, 1.410, .480), m(.075, 1.500, .490)], [.014, .017, .017, .015, .010], 6, BRASS); b.ball(m(.068, 1.515, .492), .018, BRASS, 'chest')
        b.strap([m(.066, 1.375, 1.215), m(.100, 1.400, .95), m(.115, 1.400, .66), m(.105, 1.420, .36), m(.075, 1.350, .13)], .020, off=.022, step=.16)
    b.strap(loop((0, 1.425, 1.175), (0, -.62, .78), .080, 12), .026, closed=True, step=.055); b.strap([(.088, 1.690, .975), (.050, 1.725, 1.005), (0, 1.735, 1.010), (-.050, 1.725, 1.005), (-.088, 1.690, .975)], .026, off=.010, step=.045)
    ringpts = b.lay([(math.sin(q) * .20, 1.165 - math.cos(q) * .275, .515 - .03 * math.cos(q)) for q in (2 * math.pi * i / 22 for i in range(22))], .026); P = np.concatenate([ringpts, ringpts[:1]]); b.tube(P, .042, 7, LEATHER, tip=False)
    b.strap(loop((0, 1.045, .130), (0, 0, 1), .30, 24), .070, off=.007, closed=True, step=.085); b.strap([(.150, 1.285, .130), (.075, 1.340, .130), (0, 1.350, .130), (-.075, 1.340, .130), (-.150, 1.285, .130)], .150, FELT, .012, .016, step=.075); b.strap([(0, 1.36, .05), (0, 1.33, -.20), (0, 1.36, -.45), (0, 1.33, -.62)], .028, off=.008, step=.13)
    b.strap([(.240, .985, -.60), (.200, .965, -.72), (.090, .955, -.770), (0, .950, -.765), (-.090, .955, -.770), (-.200, .965, -.72), (-.240, .985, -.60)], .044, off=.012, step=.09)
    for q in (-.62, -.31, 0, .31, .62): p = b.lay([(math.sin(q) * .24, 1.045 - math.cos(q) * .28, .645 - .10 * abs(q))], .022)[0]; b.ball(p, .026, BRASS, 'chest', 1)
    for s in (1, -1): b.ball((s * .068, 1.385, .130), .017, BRASS, 'chest')
    return b.out(), B, {'HL': (.150, 0, -.445), 'HR': (-.150, 0, -.445), 'FL': (.150, 0, .495), 'FR': (-.150, 0, .495)}

def goat():
    f = field((-.02, -.60), (.22, 1.06, .74), .0085); a, c, e, k = f.add, f.cone, f.ell, f.cut
    a(e((0, .565, .100), (.142, .185, .270)), .03); a(e((0, .540, -.080), (.150, .172, .260)), .07); a(e((0, .560, .280), (.108, .160, .110)), .06); a(e((.045, .635, -.290), (.095, .125, .140)), .06); a(c((0, .705, .180), (0, .700, -.260), .064, .070), .07); a(e((0, .505, .345), (.045, .075, .045)), .05)
    a(c((.080, .600, -.300), (.096, .455, -.220), .086, .056), .05); a(c((.096, .450, -.225), (.090, .285, -.368), .047, .028), .04); a(e((.090, .292, -.384), (.016, .026, .018)), .015); a(c((.090, .275, -.368), (.090, .100, -.352), .024, .022), .02); a(c((.090, .095, -.350), (.090, .048, -.335), .025, .029), .015)
    a(c((.075, .670, .190), (.094, .520, .275), .070, .066), .06); a(c((.094, .510, .270), (.100, .435, .205), .060, .048), .05); a(c((.100, .430, .208), (.090, .275, .218), .040, .028), .03); a(e((.090, .262, .222), (.027, .032, .027)), .02); a(c((.090, .250, .218), (.090, .100, .214), .022, .021), .02); a(c((.090, .095, .216), (.090, .048, .230), .024, .028), .015)
    a(c((0, .660, .290), (0, .880, .440), .108, .072, (.85, 1, 1)), .08); a(e((0, .925, .488), (.055, .056, .070)), .03); a(c((0, .915, .520), (0, .830, .640), .050, .035), .03); a(e((0, .818, .652), (.034, .034, .036)), .02); a(c((.012, .860, .500), (0, .795, .625), .030, .022), .025); a(e((.044, .915, .528), (.016, .016, .022)), .02)
    k(e((.057, .902, .540), (.009, .009, .013)), .008); k(e((.022, .832, .682), (.006, .009, .008)), .005); a(c((.050, .930, .450), (.145, .905, .435), .017, .007, (1, 1, 1.5)), .014); a(c((0, .680, -.420), (0, .755, -.480), .032, .020), .03)
    down, back = (0, -1, 0), (0, -.55, -1)
    B = both([('hips', None, (0, .660, -.240), [((0, .62, -.22), (0, .63, -.38), .110)], back), ('spine', 'hips', (0, .650, -.080), [((0, .55, -.14), (0, .55, .01), .150)], back), ('chest', 'spine', (0, .630, .100), [((0, .56, .08), (0, .58, .26), .125)], back), ('neck1', 'chest', (0, .690, .300), [((0, .70, .33), (0, .79, .385), .085)], (0, -1, -.4)), ('neck2', 'neck1', (0, .800, .390), [((0, .81, .40), (0, .88, .44), .070)], (0, -1, -.4)), ('head', 'neck2', (0, .905, .455), [((0, .925, .49), (0, .825, .64), .045)], (0, .5, -.8)), ('ear*', 'head', (.048, .930, .452), [((.060, .926, .449), (.145, .905, .435), .010)], (1, -.2, 0)), ('tail1', 'hips', (0, .680, -.420), [((0, .69, -.43), (0, .75, -.48), .022)], (0, .5, -1))]
        + legs((((.085, .640, .215), (.100, .430, .205), (.090, .262, .218), (.090, .095, .214), (.090, .010, .262)), (.050, .038, .024, .026), ((0, -1, -.3), down, down, down)), (((.075, .610, -.290), (.096, .450, -.222), (.090, .282, -.368), (.090, .096, -.352), (.090, .010, -.302)), (.075, .045, .024, .026), ((0, -.8, -.6), (0, -1, -.3), down, down))))
    def mark(P):
        x, y, z = P.T; ax = np.abs(x); wob = .006 * np.sin(z * 50 + x * 40); dark = np.max([np.where((z < .32) & (y > .60), .024 - ax, -.1), np.where(z > 0, .285 - y, .265 - y), np.where(np.abs(z) < .22, .405 - y, -.1), np.where((z > .45) & (y > .78), .011 - np.abs(ax - .036 - .10 * (y - .84)), -.1), np.where(z < -.43, .02, -.1), np.where((z > .30) & (z < .42) & (y < .62), .03 - ax, -.1)], 0) + wob; white = np.max([.034 - np.hypot(np.hypot(ax, y - .810), (z - .668)), np.where((z > .45) & (y > .8), .010 - np.abs(ax - .022), -.1), .1 * 0 - .03 + 0 * x], 0); return np.stack([white, dark], 1)
    b = Beast(f, B, mark, 3400, [((0, .88, .56), .12, .34, .8)]); R = np.random.default_rng(14); g = lambda P0: b.comb(P0, grad(f, P0, b.e))
    for mask, n, L, w, lay, lift in ((lambda P: (P[:, 2] > .16) & (P[:, 2] < .42) & (P[:, 1] > .45) & (P[:, 1] < .84), 80, .085, .030, .010, .15), (lambda P: (P[:, 1] < .50) & (P[:, 1] > .36) & (np.abs(P[:, 2]) < .30), 80, .085, .028, .010, .20), (lambda P: (P[:, 2] < -.28) & (P[:, 1] > .36) & (P[:, 1] < .72), 60, .080, .030, .012, .25), (lambda P: (np.abs(P[:, 2]) < .35) & (P[:, 1] > .60), 80, .075, .032, .008, .08), (lambda P: P[:, 2] < -.44, 12, .070, .024, .012, .3)): P0 = b.pick(mask, n, R); b.strands(P0, g(P0), L, 3, w, R, lay=lay, lift=lift, drop=.16)
    chin = b.lay(np.stack([R.uniform(-.016, .016, 14), np.full(14, .790), R.uniform(.585, .640, 14)], 1), .0); b.strands(chin, V(0, -1, -.15), .15, 4, .022, R, lay=.004, lift=.1, drop=.4, region=COAT, mark=np.tile(V(0, .75, 0), (14, 1)))
    for s in (1, -1):
        b.ball((s * .0480, .9040, .5320), .0135, EYE, 'head'); H = [(.026, .955, .492), (.030, 1.030, .480), (.038, 1.095, .440), (.048, 1.140, .375), (.058, 1.160, .300), (.068, 1.150, .225), (.076, 1.112, .165)]; q = np.linspace(0, 6, 19); pts = [(np.interp(t, range(7), [h[0] for h in H]) * s, np.interp(t, range(7), [h[1] for h in H]), np.interp(t, range(7), [h[2] for h in H])) for t in q]; b.tube(pts, [(.029 - .0230 * (i / 18) ** 1.2) * (1.13 if i % 2 else .94) for i in range(19)], 8, HORN, 'head', squash=.72)
        for at, toe, bone in (((s * .090, 0, .228), .010, 'F{}3'), ((s * .090, 0, -.337), .010, 'H{}3')): b.hoof(at, toe, .029, .034, .055, bone.format('L' if s > 0 else 'R'), 8, .015)
    b.strap(loop((0, .760, .355), (0, .82, .57), .10, 16), .030, LEATHER, .012, .007, True, .05); b.ball((0, .652, .432), .034, BRASS, 'neck1', 1, (1, 1.1, 1))
    return b.out(), B, {'HL': (.090, 0, -.292), 'HR': (-.090, 0, -.292), 'FL': (.090, 0, .272), 'FR': (-.090, 0, .272)}

def bird(k):
    S, h = k['S'], .0042 * k['S']; f = field((-.085 * S, -.20 * S), (.075 * S, .085 * S, .25 * S), h); a, c, e = f.add, f.cone, f.ell; q = lambda *p: tuple(v * S for v in p); hd = k['head']
    a(e((0, 0, -.005 * S), q(.050, .052, .112)), .01 * S); a(e(q(0, -.012, .050), q(.047, .048, .062)), .03 * S); a(c(q(0, .012, .085), q(0, .032, .135), .038 * S, .030 * S * hd), .03 * S); a(e(q(0, .038, .150), q(.0265 * hd, .0265 * hd, .034 * hd)), .02 * S); a(c(q(0, .004, -.080), q(0, .006, -.165), .036 * S, .012 * S, (1.15, .8, 1)), .03 * S); a(e(q(.030, -.040, -.030), q(.018, .026, .024)), .02 * S)
    sh, el, wr, tip = k['wing']; T0, T1 = (0, .006 * S, -.130 * S), k['tail']; down = (0, 0, -1)
    B = both([('body', None, (0, 0, 0), [(q(0, 0, -.09), q(0, 0, .06), .045 * S)], down), ('neck', 'body', q(0, .010, .080), [(q(0, .016, .095), q(0, .024, .118), .034 * S)], down), ('head', 'neck', q(0, .034, .135), [(q(0, .038, .145), q(0, .036, .170), .026 * S)], down), ('tail', 'body', T0, [], down), ('wingA*', 'body', sh, [], (1, 0, 0)), ('wingB*', 'wingA*', el, [], (1, 0, 0)), ('wingC*', 'wingB*', wr, [], (1, 0, 0)), ('fold*', 'body', sh, [], down), ('leg*', 'body', q(.026, -.040, -.022), [], (0, -1, 0)), ('foot*', 'leg*', q(.026, -.040 - k['leg'] * .55, -.022 + .012), [], (0, -1, 0))])
    def mark(P): x, y, z = P.T; n = np.linalg.norm(P - V(*q(0, .040, .105)), axis=1); return np.stack([np.full(len(P), -.1) if not k['nape'] else np.maximum(.056 * S - n, np.where((np.abs(x) > .15) & (y > .02), .45 * (z - .030), -.1)), np.full(len(P), -.1)], 1)
    b = Beast(f, B, mark, k['goal'], soft=.004 * S, ao=(.006 * S, .015 * S, .03 * S, .05 * S), rounds=5); b.parts[0] = (*b.parts[0][:4], np.full(len(b.parts[0][0]), FEATHER), *b.parts[0][5:]); nm = b.names.index
    def feather(root, end, w, up, bones, n=3, droop=0., tone=1.):
        r, d = V(*root), V(*end) - V(*root); L = np.linalg.norm(d); d = d / L; up = unit(V(*up)); side = np.cross(d, up); t = np.linspace(0, 1, n + 1); prof = np.interp(t, (0, .25, .8, 1), (.45, .9, 1, .30)) * w / 2; mid = r + d * (t * L)[:, None] - up * (droop * L * t ** 2)[:, None]; P = np.concatenate([mid - side * prof[:, None], mid + side * prof[:, None]]); m = n + 1; T = [x for i in range(n) for x in ((i, i + m, i + 1), (i + m, i + m + 1, i + 1))]; b.add(P, np.tile(up, (2 * m, 1)) + np.concatenate([np.tile(-side * .3, (m, 1)), np.tile(side * .3, (m, 1))]), T, bones if isinstance(bones, str) else np.tile(bones, (2 * m, 1)), FEATHER, d, np.tile(.62 + .38 * t, 2) * tone, .2)
    for s in (1, -1):
        side, m = 'L' if s > 0 else 'R', lambda p: V(p[0] * s, p[1], p[2]); up = (0, 1, 0); A, E, H, Z = m(sh), m(el), m(wr), m(tip); ch = k['chord']; J = [nm(f'wing{n}{side}') for n in 'ABC']
        def bones(u): w = np.zeros(len(b.names)); w[J[0]] = max(0, 1 - max(u, 0)); w[J[1]] = max(0, 1 - abs(u - 1)) if u < 1 else max(0, 2 - u); w[J[2]] = max(0, min(1, u - 1)); return w / w.sum()
        spine = lambda u: A + (E - A) * u if u <= 1 else E + (H - E) * (u - 1) if u <= 2 else H + (Z - H) * (u - 2); us = [-.05, .5, 1, 1.5, 2, 2.35]; cols = 5; P, N, W = [], [], []
        for top in (1, -1):
            for u in us:
                o = spine(u); deep = ch * (.60 if u < 2 else .34)
                for j in range(cols): v = j / (cols - 1); th = .055 * ch * math.sin(math.pi * min(1, (v + .06) ** .55)) * (1 if top > 0 else .35) * (1 - .25 * max(0, u - 1)); P.append(o + V(0, th * top, .10 * ch - v * deep)); N.append(V(0, top, .55 * (1 - 2.2 * v))); W.append(bones(max(u, 0)))
        n = len(us); T = []
        for lay in (0, 1):
            for i in range(n - 1):
                for j in range(cols - 1): o = lay * n * cols + i * cols + j; T += [(o, o + 1, o + cols), (o + 1, o + cols + 1, o + cols)]
        b.add(P, N, T, np.array(W), FEATHER, V(0, 0, -1), .95, .6)
        for i in range(k['secondaries']): u = .02 + 1.93 * i / (k['secondaries'] - 1); o = spine(u) - V(0, .004 * S, .28 * ch); feather(o, o + V(s * .02 * ch * u, 0, -ch * (.72 + .06 * math.sin(u * 2.2))), ch * .36, up, bones(u), 2, .05, .86)
        np_ = k['primaries']
        for i in range(np_): t = i / (np_ - 1); o = H + (Z - H) * (.02 + .36 * t) - V(0, .003 * S, .10 * ch * (1 - t)); ang = math.radians(-82 + 74 * t ** .9 + k['splay'] * (t - .5)); L = k['hand'] * (.66 + .42 * math.sin(min(1, t * 1.12 + .08) * math.pi * .62)); w = np.zeros(len(b.names)); w[J[2]] = 1; feather(o, o + V(s * math.cos(ang), .02, math.sin(ang)) * L, ch * (.20 if k['splay'] else .235), up, w, 3, .07, .92 - .10 * (i % 2))
        fold = f'fold{side}'; O = m(sh); L = k['foldL']
        for i, (dy, dz, ln, wd, out) in enumerate(((.020, .012, .60, .46, .010), (.006, -.004, .74, .44, .014), (-.010, -.02, .80, .38, .012), (.014, -.09, .98, .24, .004), (.004, -.10, .92, .22, .006))): o = O + V(s * out * S, dy * S * .8 - .012 * S, dz * S); feather(o, o + V(-s * .024 * S, -.022 * S, -L * ln), ch * wd * k['foldW'], (s * .82, .57, 0), fold, 3, -.03, 1 - .07 * i)
        leg, foot, g = f'leg{side}', f'foot{side}', V(s * .026 * S, -.040 * S, -.022 * S); knee, ank = g + V(0, -k['leg'] * .55 * S, .012 * S), g + V(0, -k['leg'] * S, .004 * S); th = k['thigh']; b.tube([g + V(0, .012 * S, 0), g + (knee - g) * .5, knee], [.016 * S * th, .013 * S * th, .0055 * S * th], 6, FEATHER, leg); b.tube([knee, ank], [.0042 * S * th, .0036 * S * th], 5, HORN, foot, tip=False)
        for a_ in (-.5, 0, .5, math.pi): d = V(math.sin(a_), 0, math.cos(a_)); r = .034 * S * (.8 if a_ > 3 else 1); b.tube([ank, ank + d * r * .6 + V(0, -.003 * S, 0), ank + d * r + V(0, -.008 * S, 0)], [.0038 * S * th, .0032 * S * th, .0008 * S], 4, HORN, foot, tip=False)
        b.ball(tuple(m(V(*q(.0215 * hd, .042, .161)))), .0056 * S * hd, HORN if k['nape'] else EYE, 'head', 1)
        if k['nape']: b.ball(tuple(m(V(*q(.0248 * hd, .0424, .1630)))), .0040 * S * hd, EYE, 'head', 1); b.tube([m(V(*q(*p))) for p in ((.0165, .0520, .1790), (.0265, .0530, .1660), (.0290, .0490, .1490))], [.0022 * S, .0040 * S, .0018 * S], 5, FEATHER, 'head')
    for i in range(k['rectrices']): t = i / (k['rectrices'] - 1) * 2 - 1; ang = t * k['fan']; o = V(*T0) + V(t * .012 * S, .002 * S * (1 - abs(t)), 0); feather(o, o + V(math.sin(ang), 0, -math.cos(ang)) * T1 * (1 - .10 * abs(t)), T1 * .23, (0, 1, 0), 'tail', 2, .02, .95 - .06 * (i % 2))
    bk = [V(*p) * S for p in k['beak']]; b.tube(bk, [r * S for r in k['beakR']], 7, HORN, 'head', squash=1.25); return b.out(), B, {'L': tuple(V(.026, -.048 - k['leg'], -.018) * S), 'R': tuple(V(-.026, -.048 - k['leg'], -.018) * S)}

crow = lambda: bird(dict(S=1., head=1., goal=430, wing=((.036, .024, .052), (.150, .030, .036), (.262, .032, .062), (.400, .030, .020)), chord=.150, hand=.235, primaries=9, secondaries=9, splay=16, tail=.185, fan=.34, rectrices=9, leg=.075, thigh=1., foldL=.300, foldW=.55, nape=0, beak=((0, .037, .172), (0, .036, .190), (0, .032, .208), (0, .025, .222)), beakR=(.0125, .0105, .0070, .0016)))
eagle = lambda: bird(dict(S=1.75, head=1.08, goal=620, wing=((.060, .045, .090), (.330, .058, .055), (.590, .062, .110), (.840, .060, .060)), chord=.400, hand=.430, primaries=10, secondaries=12, splay=34, tail=.330, fan=.42, rectrices=10, leg=.080, thigh=1.75, foldL=.500, foldW=.62, nape=1, beak=((0, .036, .174), (0, .038, .190), (0, .033, .204), (0, .018, .210)), beakR=(.0135, .0125, .0085, .0016)))

if __name__ == '__main__':
    want = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; kinds = dict(dog=dog, horse=horse, goat=goat, crow=crow, eagle=eagle); items, all_, v, t = {}, {}, 0, 0
    for name, make in kinds.items():
        if want and name not in want: continue
        A, B, toes = make(); nv, nt = len(A['P']), len(A['T']); items[name] = dict(v=[v, nv], t=[t, nt], bones=[dict(name=n, parent=up, pos=[round(float(x), 5) for x in at]) for n, up, at, *_ in B], toes={k: [round(float(x), 5) for x in p] for k, p in toes.items()}, lo=[float(x) for x in A['P'].min(0)], hi=[float(x) for x in A['P'].max(0)]); v += nv; t += nt; [all_.setdefault(k, []).append(a) for k, a in A.items()]; print(name, nv, 'verts', nt, 'tris', flush=True)
    out = os.path.join(HERE, '..', 'public', 'animals') if not want else os.path.join(HERE, '..', 'tools', 'done', 'animals'); size = write(out, dict(items=items), {k: np.concatenate(a) for k, a in all_.items()}); print('packed', size, 'bytes')
