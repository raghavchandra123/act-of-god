import numpy as np
from sdf import Field, smooth, ss, F
EX, EY, EZ, ER = .0312, 1.6550, .0695, .0125
G = lambda d, s: np.exp(-(d / s) ** 2)
FACE = dict(fem=0, jaw=1., chin=1., nosew=1., nosel=1., hook=0., lip=1., brow=1., cheek=1., tilt=.06, open=1., age=0., fat=0., wide=1., stubble=0., hood=0.)

def curves(X, Y, p):
    u = (np.abs(X) - EX); uu = np.clip(np.abs(u) / .0142, 0, 1); v = Y - EY - p['tilt'] * u
    up = (.0041 + .0010 * p['fem']) * p['open'] * (1 - np.clip(np.abs(u + .0012) / .0148, 0, 1) ** 2.3) - .0002; lo = -.0046 * p['open'] ** .5 * (1 - np.clip(np.abs(u - .0014) / .0150, 0, 1) ** 2.2) + .0002
    return u, v, up, lo, uu

def seg2(X, Y, a, b):
    ax, ay = a; bx, by = b[0] - ax, b[1] - ay; t = np.clip(((X - ax) * bx + (Y - ay) * by) / (bx * bx + by * by), 0, 1); return np.hypot(X - ax - t * bx, Y - ay - t * by), t

MOUTH = lambda X: 1.5908 + .0009 * np.cos(np.clip(np.abs(X) / .012, 0, 1) * np.pi) - .0008 * ss(.016, .024, np.abs(X))
def head(p, S=1.):
    p = {**FACE, **p}; fem, age, fat, W = p['fem'], p['age'], p['fat'], p['wide']; f = Field((-.090, 1.405, -.116), (.090, 1.776, .120), .0021 * S); c, e, a, k = f.cone, f.ell, f.add, f.cut; j, b, ch = p['jaw'], p['brow'], p['cheek']
    a(e((0, 1.681, -.014), (.0705 * W, .0795, .0870)), .01); a(e((0, 1.703, .026), (.0565 * W, .0440, .0530)), .02); a(e((0, 1.626, .026), (.0530 * W, .0700, .0500)), .025)
    neck = .0465 - .0065 * fem + .006 * fat; a(c((0, 1.400, -.030), (0, 1.590, -.022), neck * 1.04, neck * .98, (1, 1, 1.02)), .014); a(e((0, 1.573, .026), (.036 * W, .015 + .008 * fat, .042)), .022)
    for x in (1, -1):
        a(c((x * (.0465 - .0085 * fem) * W, 1.590 + .005 * fem, .004), (x * (.020 - .004 * fem) * j, 1.5605, .064), .0125 * j + .004 * fat, .0120 * j + .003 * fat), .024); a(c((x * .0575 * W, 1.640, -.004), (x * (.0475 - .0075 * fem) * W, 1.592 + .005 * fem, .004), .0100, .0095 * j + .003 * fat), .026); a(e((x * (.0405 - .0060 * fem) * W, 1.6130 + .004 * fem, .0330), (.0205 - .0030 * fem, .0330 - .004 * fem, .0330)), .030); a(e((x * .0350, 1.6360, .0600), (.0200, .0130, .0130)), .020)
        a(e((x * .0425 * W, 1.6345, .0500), (.0185, .0125, .0185 * ch)), .020); a(c((x * .0500 * W, 1.6400, .0400), (x * .0655 * W, 1.6460, -.002), .0056, .0050), .026)
        a(e((x * .034 * W, 1.606, .050), (.016 + .008 * fat, .020, .018 + .006 * fat + .003 * fem)), .024)
        a(c((x * .0460, 1.606, -.022), (x * .0125, 1.440, .021), .0085, .0070), .016)
        a(c((x * .0110, 1.6735, .0785), (x * .0460, 1.6765, .0590), .0072 * b, .0058 * b), .014)
    a(e((0, 1.5605, .0715 + .002 * p['chin']), (.0175 * j, .0135 * p['chin'], .0140)), .018); a(e((0, 1.5960, .0590), (.0270, .0270, .0280)), .016)
    if not fem: a(e((0, 1.5000, .0225), (.0080, .0130, .0075)), .012)
    for x in (1, -1):
        k(e((x * .0320, 1.6565, .0900), (.0185, .0120, .0165)), .011); a(e((x * EX, EY, EZ), (ER + .0021,) * 3), .0050); a(e((x * .0325, 1.6435, .0715), (.0145, .0060, .0070)), .014)
    u, v, up, lo, uu = curves(f.X, f.Y, p); near = ss(.040, .055, f.Z)
    f.d += ((.0016 * G(v - up - .0044, .0011) * ss(.017, .010, np.abs(u)) - (.0016 * p['hood'] + .0008) * G(v - up - .0085, .0030) * ss(.020, .010, np.abs(u)) + .0008 * (.15 + .8 * age) * G(v - lo + .0062 + .0015 * uu, .0014) * ss(.018, .008, np.abs(u))) * near).astype(F)
    f.cut(np.maximum(np.maximum(np.maximum(v - up, lo - v), (np.abs(u) - .0142)), EZ + .0015 - f.Z).astype(F), .0011)
    nw, nl = p['nosew'], p['nosel']; tip = .0985 + .0035 * (nl - 1) * 4; dz = (tip - .0985) * .8
    a(c((0, 1.6655, .0772), (0, 1.6450, .0865 + .0022 * p['hook']), .0054 * nw ** .5, .0056 * nw ** .5), .013); a(c((0, 1.6450, .0865 + .0022 * p['hook']), (0, 1.6250, tip - .0035), .0056 * nw ** .5, .0068 * nw ** .5), .008); a(e((0, 1.6212, tip - .0008), (.0088 * nw ** .6, .0078, .0090)), .006)
    for x in (1, -1): a(c((x * .0060, 1.6500, .0755), (x * .0120 * nw, 1.6235, .0800), .0052, .0066), .012); a(e((x * .0118 * nw, 1.6176, .0872 + dz), (.0062 * nw ** .5, .0062, .0084)), .0045)
    a(c((0, 1.6160, tip - .004), (0, 1.6115, .0880), .0030, .0036), .004)
    for x in (1, -1): k(c((x * .0062 * nw, 1.6110, .0945 + dz), (x * .0066 * nw, 1.6195, .0890 + dz), .0033 * nw ** .5, .0024, (1, 1, 1.35)), .0020)
    L = p['lip']; m = MOUTH(f.X)
    for x in (1, -1):
        a(c((x * .0045, 1.5958, .0888), (x * .0220, 1.5922, .0760), .0040 * L, .0016), .0060); a(c((x * .0030, 1.5856, .0868), (x * .0200, 1.5898, .0760), .0054 * L, .0022), .0060)
    a(e((0, 1.5944, .0893), (.0058, .0032 * L, .0040)), .0035)
    ax = np.abs(f.X); front = ss(.055, .070, f.Z)
    f.d += ((.0015 * G(ax, .0027) * ss(1.5975, 1.6010, f.Y) * ss(1.6135, 1.6090, f.Y) - .0006 * G(ax - .0050, .0018) * ss(1.5970, 1.6000, f.Y) * ss(1.6120, 1.6080, f.Y) + .0022 * G(f.Y - 1.5770, .0042) * ss(.021, .008, ax) + .0012 * G(np.hypot(ax - .0238, f.Y - 1.5908), .0032)) * front).astype(F)
    dn, tn = seg2(ax, f.Y, (.0165 * nw, 1.6200), (.0292, 1.5870)); f.d += ((.0004 + .0020 * age + .0008 * fat) * G(dn, .0020) * front).astype(F)
    if age: 
        wr = sum(G(f.Y - y - .0025 * np.cos(f.X * 60 + q) - .0010 * np.sin(f.X * 170 + q), .0010) for y, q in ((1.692, 0), (1.700, 1), (1.708, 2.2))); f.d += (.0008 * age * wr * ss(.045, .030, ax) * front).astype(F)
        cf = sum(G(seg2(ax, f.Y, (.0480, 1.655), (.0600, 1.655 + q))[0], .0008) for q in (-.008, 0, .007)); f.d += (.0008 * age * cf * near).astype(F); f.d += (.0010 * age * G(ax - .0060, .0010) * G(f.Y - 1.6735, .0050) * front).astype(F)
        f.d += (.0016 * age * sum(G(f.Y - y - .10 * (f.Z - .03), .0016) for y in (1.532, 1.512, 1.488)) * ss(-.02, .02, f.Z) * ss(1.55, 1.54, f.Y)).astype(F)
    f.cut(np.maximum(np.maximum(np.abs(f.Y - m) - .00115, ax - .0232), .058 - f.Z).astype(F), .0004); f.cut(e((0, 1.5905, .0560), (.0215, .0125, .0215)), .002)
    for x in (1, -1):
        q = lambda t, r: (x * (.0690 * W + .0055 * r + .0035 * np.cos(t) * -1), 1.6425 + .0235 * r * np.sin(t) * (1.02 if np.sin(t) > 0 else .92), -.0130 - .0150 * r * np.cos(t) + .0045 * np.sin(t) * -1)
        a(e((x * .0690 * W, 1.6420, -.0125), (.0045, .0215, .0130), [[1, 0, x * .28], [0, 1, 0], [-x * .28, 0, 1]]), .005); T = np.linspace(2.95, -1.75, 12)
        for t0, t1 in zip(T, T[1:]): a(c(q(t0, 1.), q(t1, 1.), .0028, .0027), .0022)
        T = np.linspace(1.9, -1.1, 7)
        for t0, t1 in zip(T, T[1:]): a(c(q(t0, .56), q(t1, .56), .0021, .0021), .0024)
        k(e((x * .0765 * W, 1.6385, -.0085), (.0062, .0085, .0055)), .0025); a(e((x * .0690 * W, 1.6375, .0010), (.0040, .0050, .0032)), .003); a(e((x * .0690 * W, 1.6175, -.0065), (.0036, .0068, .0056)), .004)
    P, N, T = f.mesh(); P, N, avg = smooth(P, N, T, 1, .35); P, N, T = part_lips(P, N, T); return p, f, P, N, T, avg

def sample(f, P):
    q = (P - f.lo) / f.h; n = np.array(f.d.shape); inside = ((q >= 0) & (q < n - 1.001)).all(1); q = np.clip(q, 0, n - 1.001); i = q.astype(int); t = q - i; out = np.zeros(len(P))
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1): out += f.d[i[:, 0] + dx, i[:, 1] + dy, i[:, 2] + dz] * np.abs(1 - dx - t[:, 0]) * np.abs(1 - dy - t[:, 1]) * np.abs(1 - dz - t[:, 2])
    return np.where(inside, out, 1.)
def grad(f, P, e=.003): g = np.stack([sample(f, P + d) - sample(f, P - d) for d in np.eye(3) * e], 1); return g / (np.linalg.norm(g, axis=1, keepdims=True) + 1e-9)
def occl(f, P, N, dist=(.004, .010, .022, .040)): return np.clip(1 - sum(np.clip(d - sample(f, P + N * d), 0, d) / d * w for d, w in zip(dist, (.22, .30, .28, .20))), 0, 1)

def paint(p, f, P, N):
    x, y, z = P.T; ax = np.abs(x); u, v, up, lo, uu = curves(x, y, p); L = p['lip']; m = MOUTH(x); front = ss(.068, .074, z); t = np.clip(ax / .0230, 0, 1)
    top = m + (.0066 * L * (1 - t ** 1.7) + .0010 * G(ax - .0050, .0030) - .0012 * G(ax, .0022)); bot = m - .0092 * L * (1 - t ** 2.1); lip = ss(top + .0006, top - .0006, y) * ss(bot - .0008, bot + .0008, y) * ss(.0236, .0222, ax) * front
    blush = np.clip(.8 * G(np.hypot(ax - .043, (y - 1.628) * 1.2), .018) * ss(.02, .05, z) + .9 * G(np.hypot(x, y - 1.6205), .0125) * ss(.088, .096, z) + .9 * ss(.064, .069, ax) * ss(1.61, 1.62, y) * ss(1.675, 1.665, y) * ss(.02, .0, z), 0, 1)
    line = 1.7265 + .012 * p['fem'] * 0 - .30 * np.maximum(ax - .038, 0) - np.where(z < .045, (.045 - z) * 1.15, 0); line = np.where(z < -.020, np.maximum(1.6515 - (-.020 - z) * 1.05, 1.575), line); scalp = ss(line - .004, line + .006, y + .003 * np.sin(x * 330) * np.sin(z * 290))
    lid = ss(.0012, .0, np.minimum(np.abs(v - up), np.abs(v - lo))) * ss(.0150, .0135, np.abs(u)) * ss(.072, .076, z); return np.stack([lip, blush, scalp, occl(f, P, N) * (1 - .55 * lid) * (1 - throat(P))], 1), scalp

def part_lips(P, N, T):
    m = MOUTH(P[:, 0]); low = P[:, 1] < m; near = (np.abs(P[:, 0]) < .0232) & (P[:, 2] > .060); hit = near[T].all(1) & (low[T].any(1) != low[T].all(1)); P, N, out, made = list(P), list(N), [], {}
    def mid(i, j):
        k = (min(i, j), max(i, j))
        if k not in made:
            a, b = i, j; t = (m[a] - P[a][1]) / ((P[b][1] - P[a][1]) - (m[b] - m[a]) + 1e-12); q = P[a] + (P[b] - P[a]) * np.clip(t, 0, 1); n = N[a] + (N[b] - N[a]) * np.clip(t, 0, 1); y = MOUTH(q[0]); made[k] = (len(P), len(P) + 1); P.extend((np.array((q[0], y + 1e-5, q[2])), np.array((q[0], y - 1e-5, q[2])))); N.extend((n, n))
        return made[k]
    for tri in T[hit]:
        s = low[tri]; o = int(np.argmax(s if s.sum() == 1 else ~s)); a, b, c = np.roll(tri, -o); u, v = mid(a, b), mid(a, c); i = int(low[a]); out += [(a, u[i], v[i]), (u[1 - i], b, c), (u[1 - i], c, v[1 - i])]
    return np.array(P), np.array(N), np.concatenate([T[~hit], np.array(out, T.dtype).reshape(-1, 3)])

def throat(P): x, y, z = P.T; ax = np.abs(x); return ss(.0232, .0215, ax) * ss(.0145, .0125, np.abs(y - 1.5905)) * ss(.028, .032, z) * ss(.0855 - .013 * (ax / .022) ** 1.5, .0815 - .013 * (ax / .022) ** 1.5, z)

def weights(p, P, names):
    x, y, z = P.T; ax = np.abs(x); W = np.zeros((len(P), len(names))); n = names.index; W[:, n('neck')] = ss(1.572, 1.500, y); m = MOUTH(x); W[:, n('chest')] = ss(1.475, 1.415, y) * W[:, n('neck')]; W[:, n('neck')] -= W[:, n('chest')]
    soft = ss(1.6060, 1.5800, y); lens = ss(.0228, .0040, ax) * ss(.052, .058, z); below = soft + ((y < m) - soft) * lens; jw = below * ss(-.012, .045, z) * (1 - ss(1.556, 1.520, y)); W[:, n('jaw')] = jw * (1 - W[:, n('neck')] - W[:, n('chest')])
    u, v, up, lo, uu = curves(x, y, p); d = np.linalg.norm(P - np.stack([np.sign(x) * EX, 0 * x + EY, 0 * x + EZ], 1), axis=1); lid = ss(.0098, .0012, v - up) * ss(lo * .2, up * .5 + 1e-5, v) * ss(.0205, .0160, d) * ss(EZ - .002, EZ + .004, z) * ss(.0158, .0120, np.abs(u))
    for s, sg in (('L', 1), ('R', -1)): W[:, n('lid' + s)] = lid * (x * sg > 0)
    W[:, n('head')] = 1 - W.sum(1); return W

def close(p, P):
    x, y, z = P.T; ax = np.abs(x); m = MOUTH(x); d = y - m; r = .0060; g = .00095; s = np.sign(d); w = ss(.0245, .0225, ax) * ss(.060, .066, z); a = np.abs(d); y2 = np.where(a < r, m + s * np.maximum(a - g * (1 - a / r) / (1 - g / r), 0), y); P[:, 1] = y + (y2 - y) * w; return P

def teeth():
    f = Field((-.024, 1.570, .030), (.024, 1.612, .086), .0014)
    for y0, y1, r in ((1.5900, 1.5990, .0205), (1.5808, 1.5886, .0192)):
        ang = np.arctan2(f.X, f.Z - .052); rad = np.hypot(f.X, (f.Z - .052) * .78); d = np.maximum(np.abs(rad - r + .0014 * G(((ang / .27) % 1) - .5, .10) * 0) - .0022 + .0010 * G(((ang / .29) % 1) - .5, .09), np.maximum(y0 - f.Y, f.Y - y1)); f.add(np.maximum(d, .050 - f.Z).astype(F), .0008)
    return f.mesh()

def body_sd(P):
    a = np.abs(P[:, 0]); q = np.stack([a, P[:, 1], P[:, 2]], 1); A, B = np.array((.03, 1.445, -.028)), np.array((.165, 1.400, -.022)); ba = B - A; t = np.clip(((q - A) @ ba) / (ba @ ba), 0, 1); d = np.linalg.norm(q - A - t[:, None] * ba, axis=1) - .060; e = np.linalg.norm((P - (0, 1.30, -.012)) / (1.15, 1.6, .88), axis=1) * .88 - .118; return np.minimum(d, e)

def strands(p, f, P0, N0, comb, L, n=6, stiff=.45, grav=.0, width=.0026, lift=.35, off=.0018, seed=0, curl=0., kind=1.):
    R = np.random.default_rng(seed); K = len(P0); L = np.broadcast_to(L, K) * R.uniform(.75, 1.15, K); w = width * R.uniform(.7, 1.3, K); pos = P0 + N0 * .0004; D = comb(pos, N0) + N0 * lift * R.uniform(.5, 1.5, K)[:, None] + R.normal(0, .10, (K, 3)); D /= np.linalg.norm(D, axis=1, keepdims=True)
    line, nor, ph = [pos], [N0], R.uniform(0, 6.28, K); lay = off * R.uniform(.5, 2.2, K)
    for i in range(n):
        want = comb(pos, nor[-1]) + R.normal(0, .05, (K, 3)); D = D * (1 - stiff) + want * stiff; D[:, 1] -= grav * (i + 1) / n
        if curl: D += np.stack([np.sin(ph + i * 1.7), 0 * ph, np.cos(ph + i * 1.7)], 1) * curl
        D /= np.linalg.norm(D, axis=1, keepdims=True); pos = pos + D * (L / n)[:, None]; g = grad(f, pos); sd = sample(f, pos); far = sd > .9; sd = np.where(far, 1, sd)
        for _ in range(2):
            push = np.maximum(lay - sd, 0); pos = pos + g * push[:, None]; sd = sample(f, pos)
        bs = body_sd(pos); bp = np.maximum(.010 + lay - bs, 0) * (pos[:, 1] < 1.50); bg = np.stack([(body_sd(pos + d) - body_sd(pos - d)) for d in np.eye(3) * .004], 1); bg /= np.linalg.norm(bg, axis=1, keepdims=True) + 1e-9; pos = pos + bg * bp[:, None]; nn = np.where(far[:, None], nor[-1] * .85 + bg * .15, g); nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9; line.append(pos); nor.append(nn)
    line = np.stack(line, 1); nor = np.stack(nor, 1); ok = np.abs(line[:, :, 0]).max(1) < .112; line, nor, w, K = line[ok], nor[ok], w[ok], int(ok.sum()); tan = np.gradient(line, axis=1); tan /= np.linalg.norm(tan, axis=2, keepdims=True) + 1e-9; side = np.cross(tan, nor); side /= np.linalg.norm(side, axis=2, keepdims=True) + 1e-9; nor = np.cross(side, tan); t = np.linspace(0, 1, n + 1); prof = (np.minimum(1, .55 + t * 2) * (1 - t ** 2.5) ** .7 + .04)[None, :, None] * w[:, None, None]
    V = np.stack([line - side * prof * .5, line + side * prof * .5], 2); NN = np.stack([nor - side * .55, nor + side * .55], 2); NN /= np.linalg.norm(NN, axis=3, keepdims=True); C = np.concatenate([tan * .5 + .5, np.broadcast_to(t[None, :, None], (K, n + 1, 1))], 2); C = np.stack([C, C], 2)
    b = (np.arange(K)[:, None] * (n + 1) + np.arange(n)[None]).reshape(-1) * 2; T = np.concatenate([np.stack([b, b + 1, b + 2], 1), np.stack([b + 1, b + 3, b + 2], 1)]); rnd = np.repeat(R.uniform(0, 1, K), (n + 1) * 2)
    return V.reshape(-1, 3).astype(F), NN.reshape(-1, 3).astype(F), T.astype(np.uint32), C.reshape(-1, 4), rnd

def scatter(P, N, T, dens, count, seed):
    R = np.random.default_rng(seed); a = P[T]; area = np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1) * dens[T].mean(1); i = R.choice(len(T), count, p=area / area.sum()); u = R.random((count, 2)); u = np.where(u.sum(1, keepdims=True) > 1, 1 - u, u); b = np.stack([1 - u.sum(1), u[:, 0], u[:, 1]], 1)[:, :, None]; q = (P[T[i]] * b).sum(1); n = (N[T[i]] * b).sum(1); return q, n / np.linalg.norm(n, axis=1, keepdims=True)

def tang(v, n): v = v - n * (v * n).sum(1, keepdims=True); return v / (np.linalg.norm(v, axis=1, keepdims=True) + 1e-6)
def hair(style, p, f, P, N, T, scalp, seed, count=3000, S=1.):
    WD = S ** 1.4
    if style == 'none': return []
    q, n = scatter(P, N, T, scalp ** 1.2, count, seed); up = np.array((0, 1., 0))
    if style == 'short':
        def comb(x, m): part = np.where(x[:, 0] > .022, 1., -1.); back = ss(.03, -.03, x[:, 2]); return tang(np.stack([part * (.75 - .4 * back), -.25 - .75 * back - 6 * np.maximum(np.abs(x[:, 0]) - .045, 0), .55 - 1.0 * back], 1), m)
        high = ss(1.690, 1.735, q[:, 1]); return [strands(p, f, q, n, comb, .013 + .032 * high, 5, .40, .05, .0019 * WD, .75, .0026, seed)]
    if style == 'grey':
        def comb(x, m): return tang(np.stack([-.75 + 0 * x[:, 0], -.2 - ss(.0, -.05, x[:, 2]), -.35 + 0 * x[:, 0]], 1), m)
        return [strands(p, f, q, n, comb, .013 + .026 * ss(1.69, 1.73, q[:, 1]), 5, .5, .04, .0017 * WD, .5, .0018, seed)]
    if style == 'bun':
        B = np.array((0, 1.728, -.112))
        def comb(x, m): return tang(B - x, m)
        out = [strands(p, f, q, n, comb, np.linalg.norm(q - B, axis=1) * .96, 8, .85, 0, .0020 * WD, .10, .0016, seed)]; r = np.random.default_rng(seed); th, ph = r.uniform(0, 6.28, 700), np.arccos(r.uniform(-1, 1, 700)); d = np.stack([np.sin(ph) * np.cos(th), np.cos(ph), np.sin(ph) * np.sin(th)], 1)
        g = Field(B - .06, B + .06, .004); g.add(g.ell(B, (.030, .029, .027)), .001)
        def swirl(x, m): e = x - B; return tang(np.stack([-e[:, 1] + .3 * e[:, 2], e[:, 0], .4 * e[:, 0] + 0 * e[:, 1]], 1), m)
        s = strands(p, g, B + d * (.030, .029, .027), d, swirl, .062, 7, .8, 0, .0036, .05, .0025, seed + 1); w = q[(q[:, 2] > .03)][:26]; m = n[(q[:, 2] > .03)][:26]; return out + [s, strands(p, f, w, m, lambda x, k: tang(np.stack([np.sign(x[:, 0]) * .7, -.9 + 0 * x[:, 0], .15 + 0 * x[:, 0]], 1), k), .055, 7, .30, .12, .0010, .5, .003, seed + 2, .06)]
    def comb(x, m): s = np.sign(x[:, 0] - .012); low = ss(1.735, 1.665, x[:, 1]); wide = ss(.066, .080, np.abs(x[:, 0])); return tang(np.stack([s * (.80 - .80 * low - .55 * wide), -.45 - .8 * low, -.62 + .55 * low], 1), m * (1 - .7 * low)[:, None])
    return [strands(p, f, q, n, comb, .23 + .10 * ss(1.66, 1.74, q[:, 1]), 14, .62, .16, .0021 * WD, .22, .0042, seed, .022)]

def fuzz(p, f, P, N, T, style, seed, S=1.):
    WD = S ** 1.4; K = 1 / S ** 3
    x, y, z = P.T; ax = np.abs(x); out = []; bt = np.clip((ax - .011) / .038, 0, 1); mid = 1.6742 + .0062 * np.sin(bt * 2.35) - .0050 * bt ** 2 - .0018; th = (.0034 - .0010 * p['fem']) * (1 - .62 * bt ** 1.5); br = ss(th, th * .5, np.abs(y - mid)) * ss(.0095, .0130, ax) * ss(.0500, .0470, ax) * ss(.045, .055, z) + 1e-9
    q, n = scatter(P, N, T, br, int(560 * K), seed); s = np.sign(q[:, 0]); out.append(strands(p, f, q, n, lambda a, m: tang(np.stack([np.sign(a[:, 0]) * 1., .55 - 18 * (np.abs(a[:, 0]) - .015), 0 * a[:, 0]], 1), m), .0080, 3, .5, 0, .00058 * WD, .22, .0005, seed))
    for sg in (1, -1):
        t = np.linspace(-.95, .97, 46); uu = t * .0140; X = sg * (EX + uu); _, _, up, lo, _ = curves(X, np.full_like(X, EY), p)
        for edge, ln, dy in ((up, .0036 + .0018 * p['fem'], .55), (lo, .0022, -.6)):
            y0 = EY + p['tilt'] * uu + edge; r = np.sqrt(np.maximum((ER + .0019) ** 2 - uu ** 2 - (y0 - EY) ** 2, 1e-8)); q = np.stack([X, y0, EZ + r], 1); n = q - (sg * EX, EY, EZ); n /= np.linalg.norm(n, axis=1, keepdims=True); out.append(strands(p, f, q, n, lambda a, m, sg=sg, dy=dy: m * .9 + np.stack([sg * (np.abs(a[:, 0]) - EX) * 45, dy + 0 * a[:, 0], 0 * a[:, 0]], 1), ln, 3, .4, -.25 * dy, .00042 * WD, .9, 0, seed + 5))
    if style:
        lipz = ss(.0225, .0265, np.hypot(ax * .86, (y - 1.5905) * 1.75)); d = ss(1.6060, 1.5960, y - np.where(ax > .030, (ax - .030) * 1.35, 0)) * ss(1.538, 1.556, y) * ss(-.008, .012, z) * lipz; mous = ss(1.6000, 1.6022, y) * ss(1.6110, 1.6085, y) * ss(.027, .022, ax) * ss(.07, .078, z); q, n = scatter(P, N, T, np.maximum(d, mous) + 1e-9, int((4200 if style == 'full' else 2600) * K), seed + 7)
        out.append(strands(p, f, q, n, lambda a, m: tang(np.stack([np.sign(a[:, 0]) * .25, -1 + 0 * a[:, 0], .1 + 0 * a[:, 0]], 1), m), .0095 if style == 'full' else .0030, 4 if style == 'full' else 2, .5, .05, (.00062 if style == 'full' else .00042) * WD, .45, .0007, seed + 8, .10))
    return out
