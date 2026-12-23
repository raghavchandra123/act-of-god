import numpy as np
F = np.float32

class Field:
    def __init__(s, lo, hi, h):
        s.lo = np.array(lo, F); s.h = h; n = np.ceil((np.array(hi) - s.lo) / h).astype(int) + 1
        ax = [s.lo[i] + np.arange(n[i], dtype=F) * h for i in range(3)]
        s.X, s.Y, s.Z = np.meshgrid(*ax, indexing='ij', sparse=True); s.d = np.full(tuple(n), 1.0, F)
    def cone(s, a, b, r1, r2, flat=None):
        a = np.array(a, F); ba = np.array(b, F) - a; L = float(ba @ ba) + 1e-12
        x, y, z = s.X - a[0], s.Y - a[1], s.Z - a[2]; t = np.clip((x * ba[0] + y * ba[1] + z * ba[2]) / L, 0, 1)
        dx, dy, dz = x - t * ba[0], y - t * ba[1], z - t * ba[2]
        if flat: dx, dy, dz = dx / flat[0], dy / flat[1], dz / flat[2]
        return np.sqrt(dx * dx + dy * dy + dz * dz) - (r1 + (r2 - r1) * t)
    def ell(s, c, r, rot=None):
        x, y, z = s.X - c[0], s.Y - c[1], s.Z - c[2]
        if rot is not None:
            m = np.array(rot, F); x, y, z = (m[0, 0] * x + m[1, 0] * y + m[2, 0] * z, m[0, 1] * x + m[1, 1] * y + m[2, 1] * z, m[0, 2] * x + m[1, 2] * y + m[2, 2] * z)
        k0 = np.sqrt((x / r[0]) ** 2 + (y / r[1]) ** 2 + (z / r[2]) ** 2); k1 = np.sqrt((x / r[0] ** 2) ** 2 + (y / r[1] ** 2) ** 2 + (z / r[2] ** 2) ** 2)
        return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
    def add(s, d, k=.01):
        h = np.maximum(k - np.abs(s.d - d), 0) / k; s.d = (np.minimum(s.d, d) - h * h * k * .25).astype(F)
    def cut(s, d, k=.006):
        h = np.maximum(k - np.abs(s.d + d), 0) / k; s.d = (np.maximum(s.d, -d) + h * h * k * .25).astype(F)
    def mesh(s):
        v = s.d; ins = v < 0; n = np.array(v.shape) - 1
        sl = lambda o: tuple(slice(o[i], o[i] + n[i]) for i in range(3))
        C = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
        cnt = sum(ins[sl(c)].astype(np.int8) for c in C); cells = np.argwhere((cnt > 0) & (cnt < 8))
        idx = np.full(tuple(n), -1, np.int32); idx[tuple(cells.T)] = np.arange(len(cells))
        acc = np.zeros((len(cells), 3)); w = np.zeros(len(cells))
        for c in C:
            for ax in range(3):
                if c[ax]: continue
                e = list(c); e[ax] = 1; va = v[tuple((cells + c).T)]; vb = v[tuple((cells + e).T)]; m = (va < 0) != (vb < 0)
                t = np.where(m, va / np.where(m, va - vb, 1), 0); p = np.array(c, float) + 0; q = np.tile(p, (len(cells), 1)); q[:, ax] += t; acc[m] += q[m]; w[m] += 1
        P = (cells + acc / w[:, None]) * s.h + s.lo; faces = []
        for ax in range(3):
            a, b = (ax + 1) % 3, (ax + 2) % 3; up = [slice(None)] * 3; dn = [slice(None)] * 3; up[ax] = slice(1, None); dn[ax] = slice(None, -1)
            A, B = ins[tuple(dn)], ins[tuple(up)]; E = np.argwhere(A != B); E = E[(E[:, a] > 0) & (E[:, b] > 0) & (E[:, a] < n[a]) & (E[:, b] < n[b])]
            q = []
            for da, db in ((-1, -1), (0, -1), (0, 0), (-1, 0)): o = E.copy(); o[:, a] += da; o[:, b] += db; q.append(idx[tuple(o.T)])
            q = np.stack(q, 1); flip = B[tuple(E.T)]; q[flip] = q[flip][:, ::-1]; faces.append(q)
        Q = np.concatenate(faces); Q = Q[(Q >= 0).all(1)]; g = np.gradient(v, s.h); u = np.clip(((P - s.lo) / s.h).round().astype(int), 0, n)
        N = np.stack([k[tuple(u.T)] for k in g], 1); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
        return P.astype(F), N.astype(F), np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]).astype(np.uint32)

def smooth(P, N, T, it=1, k=.5):
    e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]]); deg = np.bincount(e[:, 0], minlength=len(P))[:, None]
    def avg(A): return np.stack([np.bincount(e[:, 0], A[e[:, 1], i], len(P)) for i in range(A.shape[1])], 1) / np.maximum(deg, 1)
    for _ in range(it): P = P + (avg(P) - P) * k
    for _ in range(it + 1): N = N + (avg(N) - N) * .5
    return P.astype(F), (N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-9)).astype(F), avg

def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
