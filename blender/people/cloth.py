import numpy as np
from sdf import ss, F
from head import sample

def edges_of(T): e = np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]).astype(np.int64), 1); k, c = np.unique(e[:, 0] << 32 | e[:, 1], return_counts=True); return np.stack([k >> 32, k & 0xffffffff], 1), c
def adj(e, n):
    a, b = np.concatenate([e[:, 0], e[:, 1]]), np.concatenate([e[:, 1], e[:, 0]]); deg = np.maximum(np.bincount(a, minlength=n), 1)[:, None]; return lambda A: np.stack([np.bincount(a, A[b, i], n) for i in range(A.shape[1])], 1) / deg
def normals(P, T): a = P[T]; n = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]); N = np.stack([np.bincount(T.T.reshape(-1), np.tile(n[:, i], 3), len(P)) for i in range(3)], 1); return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12)
def grad3(f): return [g.astype(F) for g in np.gradient(f.d, f.h)]
class Probe:
    def __init__(s, f): s.f = f; s.g = grad3(f); s.n = np.array(f.d.shape)
    def __call__(s, P):
        q = np.clip((P - s.f.lo) / s.f.h, 0, s.n - 1.001); i = q.astype(int); t = q - i; o = np.zeros(len(P)); idx = np.rint(q).astype(int)
        for d in range(8): c = np.array((d & 1, d >> 1 & 1, d >> 2)); j = i + c; o += s.f.d[j[:, 0], j[:, 1], j[:, 2]] * np.prod(np.where(c, t, 1 - t), 1)
        n = np.stack([g[idx[:, 0], idx[:, 1], idx[:, 2]] for g in s.g], 1); return o, n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-9)

def drape(P, T, body, pin, grow=1.05, steps=90, iters=9, grav=.00045, gap=.004, bend=.06, rest=None, extra=None, squash=.75, fric=.35, tether=None, hang=None):
    P = P.astype(float); n = len(P); e, cnt = edges_of(T); a, b = e.T; L = np.linalg.norm((P[a] - P[b]) * grow, axis=1) if rest is None else rest(a, b); ab = np.concatenate([a, b]); deg = np.maximum(np.bincount(ab, minlength=n), 1); avg = adj(e, n); rim = np.zeros(n, bool); rim[e[cnt == 1].reshape(-1)] = True; free = (1 - pin)[:, None]; old = P.copy(); home = P.copy(); probe = Probe(body)
    for s in range(steps):
        v = (P - old) * .90; m = np.linalg.norm(v, axis=1, keepdims=True); v *= np.minimum(1, .006 / (m + 1e-9)); old = P.copy(); P = P + (v + (0, -grav, 0)) * free
        for it in range(iters):
            d = P[b] - P[a]; l = np.linalg.norm(d, axis=1) + 1e-9; k = (l - L) / l * np.where(l > L, 1., squash) * .5; c = d * k[:, None]; mv = np.stack([np.bincount(ab, np.concatenate([c[:, i], -c[:, i]]), n) for i in range(3)], 1) / deg[:, None] * 1.9; P = P + mv * free
            if it % 3 == 2: sd, g = probe(P); push = np.maximum(gap - sd, 0)[:, None]; P = P + g * push * free; hit = (push > 0) * fric; P = P - (P - old) * hit * .3 * free
            if extra and it % 3 == 0: P = extra(P)
            if hang is not None: A = P[hang[0]]; D = P - A; P = A + D * np.minimum(1, hang[1] / (np.linalg.norm(D, axis=1) + 1e-9))[:, None]
        Q = P
        for _ in range(3): Q = avg(Q)
        P = P + (Q - P) * bend * free * (~rim)[:, None]
        P = P * free + home * (1 - free)
        if tether is not None: D = P - home; l = np.linalg.norm(D, axis=1) + 1e-9; P = home + D * np.minimum(1, tether / l)[:, None]
    return P, avg, rim

def cavity(P, N, avg, r=.0035, it=3):
    Q = P
    for _ in range(it): Q = avg(Q)
    c = ((Q - P) * N).sum(1); return np.clip(1 - .55 * np.clip(c / r, 0, 1), 0, 1)

def rim_dist(P, T, keep):
    e, c = edges_of(T); r = np.unique(e[c == 1]); r = r[keep(P[r])]; out = np.full(len(P), 9.)
    for q in np.array_split(P[r], max(1, len(r) // 64)): out = np.minimum(out, np.sqrt(((P[:, None] - q[None]) ** 2).sum(2).min(1)))
    return out

def compact(P, T, *A): u, inv = np.unique(T, return_inverse=True); return (P[u], inv.reshape(-1, 3).astype(np.uint32)) + tuple(a[u] for a in A)
def smooth_rim(P, T, it=8):
    e, c = edges_of(T); r = e[c == 1]; n = len(P); av = adj(r, n); on = np.zeros(n, bool); on[r.reshape(-1)] = True
    for _ in range(it): P = np.where(on[:, None], P + (av(P) - P) * .5, P)
    return P

def sarong(body, w, hipw, seed, h=.0068, top=1.040, bottom=.150, turns=1.17, start=.55, hem=1.36, belly=0):
    R = np.random.default_rng(seed); nu, nv = int(hem * turns / h), int((top - bottom) / (h * 1.25)); th = start - np.linspace(0, 1, nu) * 2 * np.pi * turns; yv = np.linspace(top, bottom, nv); TH, Y = np.meshgrid(th, yv, indexing='ij'); lay = np.linspace(0, 1, nu)[:, None] * .010 + .003; probe = Probe(body)
    k = ss(top, .84, Y); rx = (.150 + .032 * k) * w * hipw + .02 * k; rz = (.118 + .02 * k + .05 * belly * (1 - k)) * w + .02 * k; f = 1 + .03 * np.sin(TH * 9 + 3 * R.random()) * ss(top, .9, Y) + .02 * np.sin(TH * 17 + 6 * R.random()) * ss(top, .8, Y); P = np.stack([np.sin(TH) * rx * f, Y, np.cos(TH) * rz * f], 2).reshape(-1, 3)
    for _ in range(6): sd, g = probe(P); g[:, 1] = 0; g /= np.linalg.norm(g, axis=1, keepdims=True) + 1e-9; m = (P[:, 1] > top - .012) | (sd < .004); P = P + g * np.where(m, np.clip(.004 - sd, -.01, .03), 0)[:, None]
    rad = P * (1, 0, 1); rad /= np.linalg.norm(rad, axis=1, keepdims=True) + 1e-9; P += rad * lay.repeat(nv, 1).reshape(-1)[:, None]
    i = np.arange(nu * nv).reshape(nu, nv); q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4); T = np.concatenate([q[:, [0, 2, 1]], q[:, [0, 3, 2]]]).astype(np.uint32); if_ = normals(P, T); T = T if (if_ * rad).sum() > 0 else T[:, ::-1].copy()
    du, dv = hem / (nu / turns), (top - bottom) / (nv - 1); col, row = i.reshape(-1) // nv, i.reshape(-1) % nv; rest = lambda a, b: np.hypot((col[a] - col[b]) * du, (row[a] - row[b]) * dv); per = int(round(nu / turns)); inner, outer = np.arange((nu - per) * nv), np.arange((nu - per) * nv) + per * nv
    def layers(P): d = P[outer] - P[inner]; r = P[inner] * (1, 0, 1); r /= np.linalg.norm(r, axis=1, keepdims=True) + 1e-9; s = (d * r).sum(1); c = np.maximum(.0045 - s, 0)[:, None] * r; P = P.copy(); P[outer] += c * .8; P[inner] -= c * .2; return P
    pin = (row < 2).astype(float); P, avg, rim = drape(P, T, body, pin, steps=110, rest=rest, extra=layers, bend=.05, grav=.0006, hang=(col * nv, row * dv * 1.004 + 1e-6)); P = layers(P); return P, T, np.stack([col * du, row * dv], 1), np.minimum(row * dv, np.minimum((nv - 1 - row) * dv, np.minimum(col * du, (nu - 1 - col) * du))), avg

def strip(line, across, width, seg=7, thick=0., wave=0., seed=0):
    n = len(line); s = np.linspace(-.5, .5, seg); w = np.broadcast_to(width, n); t = np.linspace(0, 1, n); up = np.gradient(line, axis=0); up /= np.linalg.norm(up, axis=1, keepdims=True); nor = np.cross(across, up); nor /= np.linalg.norm(nor, axis=1, keepdims=True); P = line[:, None] + across[:, None] * (s[None, :, None] * w[:, None, None]) + nor[:, None] * (wave * np.sin(s * 9 + seed)[None, :] * (.4 + t[:, None]))[..., None]; i = np.arange(n * seg).reshape(n, seg); q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4); T = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]).astype(np.uint32); return P.reshape(-1, 3), T
