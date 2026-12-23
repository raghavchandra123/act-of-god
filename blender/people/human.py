import sys, os, json, time, math
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from sdf import Field, smooth, ss, F
import head as H_, cloth as C_
import pack
SKIN, TOP, LOWER, HAIR, SHOE, ACCENT, SATIN, TEETH, SHIRT, APRON, GEAR = range(11)
J = {'hips': (None, (0, .95, 0)), 'spine': ('hips', (0, 1.08, 0)), 'chest': ('spine', (0, 1.25, -.01)), 'neck': ('chest', (0, 1.465, -.022)), 'head': ('neck', (0, 1.555, -.002)), 'jaw': ('head', (0, 1.612, -.004)), 'lidL': ('head', (H_.EX, H_.EY, H_.EZ)), 'lidR': ('head', (-H_.EX, H_.EY, H_.EZ))}
for s, x in (('L', 1), ('R', -1)):
    J |= {'arm' + s: ('chest', (x * .172, 1.405, -.02)), 'fore' + s: ('arm' + s, (x * .335, 1.172, -.024)), 'hand' + s: ('fore' + s, (x * .478, .967, .004)), 'fing' + s: ('hand' + s, (x * .530, .893, .014)),
          'thigh' + s: ('hips', (x * .090, .915, 0)), 'shin' + s: ('thigh' + s, (x * .094, .500, .012)), 'foot' + s: ('shin' + s, (x * .094, .085, -.022)), 'toe' + s: ('foot' + s, (x * .102, .026, .105))}
names = list(J); pos = {k: np.array(v[1], F) for k, v in J.items()}; at = names.index
END = {'jaw': (0, 1.565, .09), 'lidL': (.03, 1.655, .08), 'lidR': (-.03, 1.655, .08), 'head': (0, 1.70, 0), 'hips': pos['spine'], 'spine': pos['chest'], 'chest': pos['neck'], 'neck': pos['head']}
for s, x in (('L', 1), ('R', -1)): END |= {'arm' + s: pos['fore' + s], 'fore' + s: pos['hand' + s], 'hand' + s: pos['fing' + s], 'fing' + s: (x * .572, .832, .022), 'thigh' + s: pos['shin' + s], 'shin' + s: pos['foot' + s], 'foot' + s: pos['toe' + s], 'toe' + s: (x * .105, .022, .18)}
seg = {k: (pos[k], np.array(END[k], F)) for k in names}
unit = lambda v: v / np.linalg.norm(v)
DROP = .022

def settle(P):
    y, r = P[:, 1], np.hypot(P[:, 0], P[:, 2] + .025); k = 1 + .10 * ss(1.572, 1.525, y) * ss(.095, .062, r); return np.stack([P[:, 0] * k, y - DROP, (P[:, 2] + .025) * k - .025], 1)
def nearest(Q, P): ix = np.concatenate([((c[:, None] - P[None]) ** 2).sum(2).argmin(1) for c in np.array_split(Q, max(1, len(Q) // 200))]); return np.linalg.norm(Q - P[ix], axis=1), ix
def seams(P, N, T, W, C, uvs, lab, turn=2 * np.pi):
    k = np.round(np.median(lab[T], 1)).astype(int); back = np.where(k == 0, .150, .058); u = np.stack([uvs[i][:, 0] for i in range(3)], 1)[T, k[:, None]]; wrap = (u.max(1, keepdims=True) - u) > turn * .5 * back[:, None]
    key = T.astype(np.int64) * 6 + k[:, None] * 2 + wrap; q, inv = np.unique(key, return_inverse=True); v = q // 6; l = (q % 6) // 2; uv = np.stack(uvs, 1)[v, l]; uv[:, 0] += (q % 2) * turn * np.where(l == 0, .150, .058); return P[v], N[v], inv.reshape(-1, 3).astype(np.uint32), W[v], C[v], uv
def crest(s, p=2.0): return (.5 + .5 * s) ** p
def level(cut, P, e=.004): c = cut(*P.T); g = np.stack([cut(*(P + d).T) - cut(*(P - d).T) for d in np.eye(3) * e], 1); n = np.linalg.norm(g, axis=1); return c / np.maximum(n / (2 * e), .3), -g / (n[:, None] + 1e-9)
def main_piece(T, n):
    lab = np.arange(n); T = T.astype(np.int64)
    while True:
        m = lab[T].min(1); new = lab.copy(); np.minimum.at(new, T.reshape(-1), np.repeat(m, 3)); new = new[new]
        if (new == lab).all(): break
        lab = new
    c = np.bincount(lab[T[:, 0]], minlength=n); return T[c[lab[T[:, 0]]] > c.max() * .05].astype(np.uint32)
def chain(q, t):
    a, b, h = pos['arm' + q], pos['fore' + q], pos['hand' + q]; l1, l2 = np.linalg.norm(b - a), np.linalg.norm(h - b); s = t * (l1 + l2); return (a + unit(b - a) * s, unit(b - a)) if s < l1 else (b + unit(h - b) * (s - l1), unit(h - b))

def garment(f, cut, body, pin, S, folds=None, grow=(1.09, 1.012, 1.09), gap=.0045, bend=.10, steps=60, grav=.00012, tether=.026, lp=16):
    whole = Field.__new__(Field); whole.__dict__ = {**f.__dict__, 'd': f.d.copy()}; f.d = np.maximum(f.d, -cut(f.X, f.Y, f.Z)).astype(F); P, N, T = f.mesh(); P, N, _ = smooth(P, N, T, 1, .5); dist, nr = level(cut, P); on = (np.abs(dist) < f.h * .62) & ((N * nr).sum(1) > .45) | (C_.Probe(whole)(P)[0] < -.55 * f.h); cap = on[T].sum(1) >= 2
    T = main_piece(T[~cap], len(P)); P, T = C_.compact(P, T); P = C_.smooth_rim(P, T, 10); home = P.copy(); edge = C_.rim_dist(P, T, lambda q: q[:, 0] < 9); P, avg, rim = C_.drape(P, T, body, pin(P), grow=np.array(grow), gap=gap, bend=bend, steps=steps, grav=grav, tether=tether); D = P - home; pr = C_.Probe(body); fr = (1 - pin(home))[:, None]
    for _ in range(int(lp / S)): D = avg(D)
    P = home + D; N = C_.normals(home, T)
    for _ in range(5): N = avg(N)
    if folds is not None: P = P + N * folds(home)[:, None] * fr
    for _ in range(3): sd, g = pr(P); P = P + g * np.maximum(gap - sd, 0)[:, None]
    for _ in range(2): P = P + (avg(P) - P) * .5 * (~rim)[:, None]
    P = C_.smooth_rim(P, T, 12); return home, P, C_.normals(P, T), T, edge, avg

def build(name, o, S=1.):
    fem, w, belly = o['fem'], o['w'], o['belly']; parts, ready = [], []; hipw = 1 + .08 * fem; seed = o['seed']; two = lambda f: [f(x) for x in (1, -1)]
    def torso(f, g=0.):
        f.add(f.cone((-.050 * w, 1.325, -.014), (.050 * w, 1.325, -.014), .116 * w * (1 - .05 * fem) + g, .116 * w * (1 - .05 * fem) + g, (1, 1.2, .88)), .04); f.add(f.cone((0, 1.26, -.006), (0, 1.09, .002), .114 * w * (1 - .05 * fem) + g, .104 * w * (1 - .13 * fem) + g, (1.14, 1, .84)), .09); f.add(f.ell((0, .960, -.010), (.160 * w * hipw + g, .125 + g, .112 * w + g)), .09)
        if belly: f.add(f.ell((0, 1.095, .050), (.128 * w + g, .125 + g, .055 + .085 * belly + g)), .06)
        for x in (1, -1):
            f.add(f.ell((x * .068, .925, -.062), (.070 * w + g, .080 + g, .058 * w + g)), .04); f.add(f.ell((x * .066, 1.283, .066), (.050 + g, .056 + g, .041 + g)) if fem > .5 else f.ell((x * .070, 1.335, .062), (.072 + g, .052 + g, .036 + g)), .055 if fem > .5 else .05)
            f.add(f.cone((x * .020, 1.492, -.036), (x * .150 * (1 - .05 * fem), 1.414, -.024), .042 * w + g, .029 * w + g), .05); f.add(f.ell((x * .162 * (1 - .05 * fem), 1.382, -.02), (.040 * w + g, .056 + g, .044 * w + g)), .045); f.add(f.cone((x * .112, 1.32, -.022), (x * .092, 1.14, -.012), .054 * w + g, .046 * w + g), .06)
    def arms(f, g=0., k=1., sm=.03):
        for q in 'LR': a, b, h = pos['arm' + q], pos['fore' + q], pos['hand' + q]; f.add(f.cone(a, b, .050 * w * k + g, .044 * w * k + g), sm); f.add(f.cone(b, h, .044 * w * k + g, .031 * k + g), .02)
    def limbs(f, g=0.):
        arms(f, g)
        for x in (1, -1): f.add(f.cone((x * .086, .92, -.006), (x * .095, .50, .010), .080 * w * (1 + .04 * fem) + g, .054 * w + g), .03); f.add(f.cone((x * .095, .50, .010), (x * .094, .10, -.02), .054 * w + g, .036 + g), .02)
    BOX = ((-.56, .03, -.26), (.56, 1.54, .32)); body = Field(*BOX, .0100); torso(body); limbs(body)
    def armness(H):
        k, fo = np.zeros(len(H)), np.zeros(len(H))
        for q in 'LR':
            a, b, h = pos['arm' + q], pos['fore' + q], pos['hand' + q]; d, d2 = unit(b - a), unit(h - b); r = H - a; al = r @ d; pe = np.minimum(np.linalg.norm(r - al[:, None] * d, axis=1), np.linalg.norm(H - b - ((H - b) @ d2)[:, None] * d2, axis=1)); m = H[:, 0] * (1 if q == 'L' else -1) > 0; k = np.maximum(k, ss(.005, .085, al) * ss(.100 * w, .080 * w, pe) * m); fo = np.where(m, ss(-.045, .045, (H - b) @ d2), fo)
        return k, fo
    def chart(home):
        sv = np.zeros(len(home)); uvs = [np.stack([np.arctan2(home[:, 0] / 1.15, home[:, 2] + .012) * .150 + .9, home[:, 1]], 1)]; k, _ = armness(home)
        for q, x in (('L', 1), ('R', -1)): a = pos['arm' + q]; d = unit(pos['hand' + q] - a); r = home - a; al = r @ d; pe = r - al[:, None] * d; u = unit(np.cross(d, (0, 0, 1.))); uvs.append(np.stack([np.arctan2(pe @ u, pe[:, 2]) * .058 + .5, 1.36 - al], 1)); sv[(k > .55) & (home[:, 0] * x > 0)] = 1 + (q == 'R')
        return dict(uvs=uvs, lab=sv, rest=home)
    def folds(H, low, tuck):
        R = np.random.default_rng(seed + 40); r = lambda: R.random() * 6.283; x, y, z = H.T; th = np.arctan2(x / 1.15, z); arc = th * .15 * w; sl, fo = armness(H); d = 0 * x; amp = o.get('crumple', .55); bd = ss(1.40, 1.20, y) * (1 - sl)
        for lam, a in ((.125, .0085), (.078, .0075), (.052, .0036)): d += amp * a * bd * crest(np.sin(arc * 6.283 / lam + r() + 1.1 * np.sin(y * 17 + r()) + .5 * np.sin(y * 41 + r()))) * (.55 + .45 * np.sin(y * 13 + th * 2 + r()))
        for sx in (1, -1):
            for sz in (1, -1): q = np.stack([x - sx * .142 * w, y - 1.338, z - sz * .052 * w], 1); l = np.linalg.norm(q, axis=1); an = np.arctan2(q[:, 1], -q[:, 0] * sx); d += .0085 * crest(np.sin(an * 7.5 + r() + l * 9)) * np.exp(-l / .085) * ss(.008, .045, l) * (z * sz > -.02)
        if tuck: h = y - low; d += (.0125 + .0050 * np.sin(th * 5 + r()) + .0036 * np.sin(th * 11 + r())) * np.exp(-((h - .100 - .010 * np.sin(th * 3 + r())) / .032) ** 2) * ss(.058, .078, h); d *= ss(.050, .075, h)
        t = np.hypot(np.abs(x) - .172, y - 1.405); an = np.arctan2(z, y - 1.3); elbow = np.exp(-((t - .285) / .055) ** 2); cuffs = np.exp(-((t - .50) / .05) ** 2)
        return d + sl * (.0024 * crest(np.sin(t * 6.283 / .062 + r() + 1.4 * np.sin(an + r()))) * (.5 + elbow + .9 * cuffs) + .0036 * elbow * crest(np.sin(t * 6.283 / .034 + r() + .8 * np.sin(an * 2 + r()))) * (z > -.03))
    def coat(low, fit, reach, neck, vee=None, slope=.27, tuck=False, box=True, wedge=0., mat=TOP, lapel=None, col=.34, scoop=0., flare=.34):
        t = Field((-.56, low - .06, -.26), (.56, 1.56, .32), .0082 * S); torso(t, fit)
        if box: t.add(t.cone((0, 1.30, -.008), (0, 1.09, -.004), .110 * w + fit, (.104 + .02 * belly) * w + fit, (1.14, 1, .84)), .05); t.add(t.cone((0, 1.06, -.004), (0, low + .02, -.006), (.106 + .02 * belly) * w + fit, (.142 * hipw) * w + fit * .6, (1.14, 1, .84)), .06); [t.add(t.cone((x * .045, 1.472, -.032), (x * .184 * w ** .5, 1.436, -.022), .034 * w + fit * .6, .024 * w + fit), .035) for x in (1, -1)]
        ends = []
        for q in 'LR':
            a, b, h = pos['arm' + q], pos['fore' + q], pos['hand' + q]; e, d = chain(q, reach); ends.append((e, d)); sl = Field.__new__(Field); sl.__dict__ = {**t.__dict__, 'd': np.full_like(t.d, 1.)}; sl.add(sl.cone(a + (0, -.006, 0), b, .049 * w + fit * .7, .045 * w + fit * .7)); sl.add(sl.cone(b, h + unit(h - b) * .06, .047 * w + fit * .7, .033 + fit * .7), .02); t.add(np.maximum(sl.d, (t.X - e[0]) * d[0] + (t.Y - e[1]) * d[1] + (t.Z - e[2]) * d[2] - .02).astype(F), .028)
        uncut = Field.__new__(Field); uncut.__dict__ = {**t.__dict__, 'd': t.d.copy()}; nr, ny, nz = neck
        def collar_cut(X, Y, Z):
            c = np.sqrt((X / 1.12) ** 2 + (Z + .020 - nz * ss(1.52, 1.40, Y) * 1.2) ** 2) - (nr + flare * np.maximum(Y - ny, 0)); fr = ss(-.04, .06, Z)
            if vee is None: return np.maximum(c, ny + .030 - (.045 + scoop) * fr - Y)
            return np.minimum(np.maximum(c, 1.400 - Y), np.where(Z > -.045, (np.abs(X) - (Y - vee) * slope) * .95, 9.))
        def rest_cut(X, Y, Z):
            c = Y - low
            for e, d in ends: a0, a1, a2 = X - e[0], Y - e[1], Z - e[2]; al = a0 * d[0] + a1 * d[1] + a2 * d[2]; pe = np.sqrt(np.maximum(a0 * a0 + a1 * a1 + a2 * a2 - al * al, 0)); c = np.minimum(c, np.where((pe < .082) & (al > -.07), -al, 9.))
            if wedge: c = np.minimum(c, np.where(Z > .02, (np.abs(X + .012) - (low + wedge - Y) * .42) * .92, 9.))
            return c
        cut = lambda X, Y, Z: np.minimum(collar_cut(X, Y, Z), rest_cut(X, Y, Z))
        pin = lambda P: np.clip((ss(low + .02, low, P[:, 1]) if tuck else 0) + ss(.012, .002, np.abs(level(collar_cut, P)[0])), 0, 1); sb = body
        if not tuck: sb = Field(*BOX, .0100); torso(sb, .003); limbs(sb); sb.add(sb.ell((0, .960, -.010), (.166 * w + .012, .137, .118 * w + .012)), .01); two(lambda x: sb.add(sb.ell((x * .066, .925, -.060), (.074 * w + .010, .092, .062 * w + .010)), .04))
        home, P, N, T, edge, avg = garment(t, cut, sb, pin, S, lambda H: folds(H, low, tuck)); zero = 0 * edge; parts.append(('top', mat, P, N, T, dict(**chart(home), col=np.stack([np.clip(edge / .05, 0, 1), zero, zero, C_.cavity(P, N, avg)], 1))))
        if lapel is not None: ribbon(P, N, T, uncut, vee, lapel, *(([0, .20, .29, .33, .355, .43, .75, 1], [.036, .038, .046, .050, .028, .076, .048, .004]) if vee < 1.3 else ([0, .40, .56, .60, .635, .70, .85, 1], [.040, .044, .058, .062, .040, .046, .030, .004])))
        return home, P, N, T, edge, collar_cut
    def ribbon(P, N, T, uncut, vee, mat, ks, vs):
        e_, c_ = C_.edges_of(T); q = P[np.unique(e_[c_ == 1])]; ring = q[(np.abs(q[:, 0]) < .135) & (q[:, 1] > vee - .015) & ((q[:, 1] > 1.40) | (q[:, 2] > 0))]; an = np.arctan2(ring[:, 0], -(ring[:, 2] + .02)); od = np.argsort(an); an, ring = an[od], ring[od]; n, K = int(150 / S), 9; m = 900; A = np.linspace(-1, 1, m) * 3.10; R_ = np.stack([np.interp(A, an, ring[:, i], period=2 * np.pi) for i in range(3)], 1)
        for _ in range(60): R_[1:-1] += (R_[2:] + R_[:-2] - 2 * R_[1:-1]) * .25
        l_ = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(R_, axis=0), axis=1))]); R_ = np.stack([np.interp(np.linspace(0, l_[-1], n), l_, R_[:, i]) for i in range(3)], 1)
        for _ in range(8): R_[1:-1] += (R_[2:] + R_[:-2] - 2 * R_[1:-1]) * .25
        tg = np.gradient(R_, axis=0); tg /= np.linalg.norm(tg, axis=1, keepdims=True) + 1e-9; _, g = C_.Probe(uncut)(R_); out_ = np.cross(tg, g); out_ *= np.sign((out_ * (R_ - np.array((0, 1.40, -.02)))).sum(1).mean())
        for _ in range(24): out_[1:-1] += (out_[2:] + out_[:-2] - 2 * out_[1:-1]) * .25; g[1:-1] += (g[2:] + g[:-2] - 2 * g[1:-1]) * .25
        out_ /= np.linalg.norm(out_, axis=1, keepdims=True); g /= np.linalg.norm(g, axis=1, keepdims=True); L_ = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(R_, axis=0), axis=1))]); u_ = np.abs(L_ / L_[-1] * 2 - 1); wd = np.interp(u_, ks, vs); near = np.flatnonzero((P[:, 1] > vee - .10) & (np.abs(P[:, 0]) < .21)); G = np.zeros((n, K, 3))
        for k_ in range(K):
            v = k_ / (K - 1); Q = R_ + out_ * (wd * v)[:, None] + g * (.0035 + .009 * np.sin(min(v * 1.7 + .12, 1) * np.pi) * ss(1., .75, u_) + .002)[:, None]
            for _ in range(3): di, ix = nearest(Q, P[near]); ix = near[ix]; h_ = ((Q - P[ix]) * N[ix]).sum(1); Q = Q + N[ix] * np.maximum(.0045 - h_, 0)[:, None] * (di < .05)[:, None]
            G[:, k_] = Q
        for _ in range(10): G[1:-1] += (G[2:] + G[:-2] - 2 * G[1:-1]) * .22
        for k_ in range(1, K):
            Q = G[:, k_]; di, ix = nearest(Q, P[near]); ix = near[ix]; h_ = ((Q - P[ix]) * N[ix]).sum(1); push = np.maximum(.0050 - h_, 0) * (di < .05)
            for _ in range(8): push[1:-1] = np.maximum(push[1:-1], .5 * push[1:-1] + .25 * (push[2:] + push[:-2]))
            G[:, k_] = Q + g * push[:, None]
        for _ in range(3): G[1:-1, 1:-1] += (G[2:, 1:-1] + G[:-2, 1:-1] + G[1:-1, 2:] + G[1:-1, :-2] - 4 * G[1:-1, 1:-1]) * .15
        P_ = G.reshape(-1, 3); i_ = np.arange(n * K).reshape(n, K); q = np.stack([i_[:-1, :-1], i_[1:, :-1], i_[1:, 1:], i_[:-1, 1:]], -1).reshape(-1, 4); T_ = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]).astype(np.uint32); N_ = C_.normals(P_, T_)
        if (N_ * np.repeat(g, K, 0)).sum() < 0: T_ = T_[:, ::-1].copy(); N_ = -N_
        v = np.tile(np.arange(K) / (K - 1), n); ed = np.repeat(wd, K) * (1 - v); parts.append(('collar', mat, P_, N_, T_, dict(uv=np.stack([np.repeat(L_, K) + .3, 1.5 - v * np.repeat(wd, K)], 1), col=np.stack([np.clip(ed / .05, 0, 1), 0 * v, 0 * v, .70 + .30 * v], 1), rest=P_)))
    def plain(tag, mat, f, colr=0., it=1): P, N, T = f.mesh(); P, N, _ = smooth(P, N, T, it, .4); T = main_piece(T, len(P)); P, T, N = C_.compact(P, T, N); parts.append((tag, mat, P, N, T, dict(uv=P[:, :2] + .5, col=np.stack([colr + 0 * P[:, 0], 0 * P[:, 0], 0 * P[:, 0], H_.occl(f, P, N)], 1), rest=P)))
    def panel(tag, mat, src, mask, off, rim=8):
        home, P, N, T, edge = src[:5]; P, T, N, home = C_.compact(P, T[mask(*home.T)[T].all(1)], N, home); av = C_.adj(C_.edges_of(T)[0], len(P))
        for _ in range(3): P = av(P); N = av(N)
        N /= np.linalg.norm(N, axis=1, keepdims=True); P = C_.smooth_rim(P + N * off, T, rim); ed = C_.rim_dist(P, T, lambda q: q[:, 0] < 9); parts.append((tag, mat, P, C_.normals(P, T), T, dict(uv=home[:, :2] + .5, col=np.stack([np.clip(ed / .05, 0, 1), 0 * ed, 0 * ed, 0 * ed + 1], 1), rest=home)))
    def shirt(cut, tie):
        f = Field((-.19, 1.00, -.17), (.19, 1.56, .22), .0070 * S); torso(f, .0045); f.add(f.cone((0, 1.40, -.030), (0, 1.52, -.026), .052, .0465), .03); P, N, T = f.mesh(); P, N, _ = smooth(P, N, T, 1, .5); keep = cut(*P.T) < .030; P, T, N = C_.compact(P, T[keep[T].all(1) & (P[T][:, :, 1] < 1.512).all(1)], N); parts.append(('shirt', SHIRT, P, N, T, dict(uv=P[:, :2] + .5, col=np.stack([0 * P[:, 0] + 1, 0 * P[:, 0], 0 * P[:, 0], H_.occl(f, P, N, (.01, .02, .03, .05))], 1), rest=P)))
        k = max(S * .85, 1); c = Field((-.085, 1.435, -.115), (.085, 1.535, .075), .0027 * S ** .7); r = np.sqrt((c.X / 1.0) ** 2 + ((c.Z + .024) / 1.06) ** 2); fr = ss(-.05, .05, c.Z); topy = 1.518 - .020 * fr; lowy = 1.468 - .018 * fr; R0 = .0600 + .11 * (topy - c.Y); c.d = np.maximum(np.maximum(np.abs(r - R0) - .0034 * k, c.Y - topy), lowy - c.Y).astype(F); spread = (np.abs(c.X) - (topy - c.Y) * (.75 if tie == 'bow' else .55) - .004) * .85; c.d = np.where(c.Z > 0, np.maximum(c.d, -spread), c.d).astype(F); band = np.maximum(np.maximum(np.abs(r - .0575) - .0034 * k, c.Y - topy + .006), 1.455 - c.Y); c.add(band.astype(F), .001); plain('neckwear', SHIRT, c, 1.)
        z0 = P[(np.abs(P[:, 0]) < .012) & (np.abs(P[:, 1] - 1.468) < .01), 2].max(initial=.036); z0 = max(z0, .0385)
        if tie == 'bow':
            b = Field((-.075, 1.435, z0 - .015), (.075, 1.505, z0 + .035), .0032 * S); c0 = np.array((0, 1.4705, z0 + .010)); b.add(b.ell(c0, (.0090, .0110, .0095)), .001)
            for x in (1, -1): b.add(b.cone(c0 + (x * .006, 0, 0), c0 + (x * .050, .0015 * x, -.006), .0070, .0215, (1, 1, .36)), .004); b.cut(b.ell(c0 + (x * .078, 0, -.004), (.018, .040, .03)), .003)
            b.d += (.0010 * np.sin(b.Y * 420) * ss(.05, .012, np.abs(b.X))).astype(F); plain('neckwear', ACCENT, b)
        else:
            b = Field((-.03, 1.425, z0 - .015), (.03, 1.50, z0 + .03), .0030 * S); c0 = np.array((0, 1.476, z0 + .007)); b.add(b.cone(c0 + (0, .006, 0), c0 + (0, -.020, .002), .0155, .0085, (1, 1, .62)), .001); plain('neckwear', ACCENT, b); m = 26; tt = np.linspace(0, 1, m); y = 1.458 - tt * (1.458 - o['tie_to']); pr = C_.Probe(f); line = np.stack([0 * y, y, .09 + 0 * y], 1)
            for _ in range(14): sd, g = pr(line); line[:, 2] -= (sd - .0075) * .8
            for _ in range(4): line[1:-1, 2] += (line[2:, 2] + line[:-2, 2] - 2 * line[1:-1, 2]) * .25
            P, T = C_.strip(line, np.tile((1., 0, 0), (m, 1)), .024 + .034 * tt, 7); N = C_.normals(P, T)
            if N[:, 2].sum() < 0: T = T[:, ::-1].copy(); N = -N
            parts.append(('shirt', ACCENT, P, N, T, dict(uv=P[:, :2] + .5, col=np.tile((1., 0, 0, 1.), (len(P), 1)), rest=P)))
    def trousers(waist, fit=0., loose=0.):
        g = Field((-.27, .02, -.24), (.27, waist + .05, .26), .0082 * S); g.add(g.ell((0, .960, -.010), (.166 * w * hipw + fit, .125, .118 * w + fit)), .01); g.add(g.ell((0, .905, -.012), (.150 * w * hipw, .085, .108 * w)), .03)
        if waist > 1.04: g.add(g.cone((0, 1.0, -.006), (0, 1.12, 0), .118 * w + fit, .112 * w + fit, (1.14, 1, .88)), .04)
        if belly: g.add(g.ell((0, 1.075, .050), (.132 * w + fit, .125 + fit, .060 + .085 * belly + fit)), .05)
        for x in (1, -1): g.add(g.ell((x * .066, .925, -.060), (.074 * w, .082, .062 * w)), .04); g.add(g.cone((x * .088, .91, -.004), (x * .098, .50, .006), .092 * w, .070 * w ** .5 + loose), .018); g.add(g.cone((x * .098, .50, .006), (x * .0965, .05, -.006), .070 * w ** .5 + loose, .0605 + loose), .02)
        cut = lambda X, Y, Z: np.minimum(waist - Y, Y - .046 + .16 * (Z + .01)); xc = lambda H: H[:, 0] - np.sign(H[:, 0]) * .0965
        def fold(H): y = H[:, 1]; an = np.arctan2(xc(H), H[:, 2] + .006); lg = ss(.86, .74, y); bk = np.arctan2(xc(H), -(H[:, 2] + .006)); r_ = np.hypot(H[:, 0], y - .90); return lg * .0070 * (np.exp(-(an / .17) ** 2) + .7 * np.exp(-(bk / .17) ** 2)) * (0. if loose else 1.) + .0055 * crest(np.sin(np.arctan2(y - .90, np.abs(H[:, 0]) + .012) * 8 + 1.2 * np.sign(H[:, 0]))) * np.exp(-r_ / .10) * ss(.02, .06, r_) + (.0050 + loose * .3) * crest(np.sin(y * 6.283 / .062 + 1.6 * np.sin(an * 1.0 + np.sign(H[:, 0]) + seed))) * (ss(.24, .11, y) + .22 * (.5 - .5 * np.cos(an)) * np.exp(-((y - .47) / .06) ** 2))
        home, P, N, T, edge, avg = garment(g, cut, body, lambda P: ss(waist - .035, waist - .015, P[:, 1]), S, fold, grow=(1.05, 1.02, 1.05), gap=.005, tether=.018); hide = o.get('trouser_top', 9.); x_ = home[:, 0]; uv = np.stack([np.arctan2(xc(home), home[:, 2]) * .1 + .5, home[:, 1]], 1); col = np.stack([np.clip(edge / .05, 0, 1), 0 * edge, 0 * edge, C_.cavity(P, N, avg)], 1); P, T, N, home, uv, col = C_.compact(P, T[(home[T][:, :, 1] < hide).any(1)], N, home, uv, col); parts.append(('legs', LOWER, P, N, T, dict(uv=uv, col=col, rest=home)))
    def skirtfield(f, y0, prof, zs=.90, back=0.): t = np.clip((y0 - f.Y) / y0, 0, 1.2); R = np.interp(t.ravel(), *prof).reshape(t.shape) * w ** .5; return ((np.sqrt(f.X ** 2 + ((f.Z + .008 + back * t ** 2) / zs) ** 2) - R) * .90).astype(F)
    def gown(style, prof, back):
        t = Field((-.50 if style != 'sleeved' else -.56, .0, -.50), (.50 if style != 'sleeved' else .56, 1.54, .46), .0092 * S); fit = o.get('fit', .005); torso(t, fit); t.add(np.maximum(skirtfield(t, 1.10, prof, back=back), t.Y - 1.12).astype(F), .05); ends = []
        if style == 'sleeved':
            for q in 'LR': a, b, h = pos['arm' + q], pos['fore' + q], pos['hand' + q]; e, d = chain(q, .93); ends.append((e, d)); sl = Field.__new__(Field); sl.__dict__ = {**t.__dict__, 'd': np.full_like(t.d, 1.)}; sl.add(sl.cone(a, b, .058 * w, .050 * w)); sl.add(sl.cone(b, h + unit(h - b) * .05, .050 * w, .043), .02); t.add(np.maximum(sl.d, (t.X - e[0]) * d[0] + (t.Y - e[1]) * d[1] + (t.Z - e[2]) * d[2] - .02).astype(F), .028)
        def neckline(X, Y, Z):
            if style == 'strapless': fr = ss(-.02, .06, Z); return 1.318 + .034 * fr - .020 * np.exp(-(X / .030) ** 2) * fr + .010 * np.exp(-((np.abs(X) - .07) / .035) ** 2) * fr - Y
            c = np.sqrt((X / 1.12) ** 2 + (Z + .020 - .04 * ss(1.52, 1.40, Y)) ** 2) - (.070 + .55 * np.maximum(Y - 1.452, 0))
            if style == 'sleeved': return np.maximum(c, 1.475 - .060 * ss(-.04, .06, Z) - Y)
            V_ = np.where(Z > -.03, (np.abs(X) - (Y - 1.195) * .36) * .94, (np.abs(X) - (Y - 1.10) * .30) * .95); hole = np.sqrt(((np.abs(X) - .186) / .82) ** 2 + ((Y - 1.392) / 1.15) ** 2 + ((Z + .02) / 1.6) ** 2) - .074; return np.minimum(np.minimum(np.maximum(c, 1.40 - Y), V_), hole * .85)
        def cut(X, Y, Z):
            c = np.minimum(neckline(X, Y, Z), Y - .014)
            for e, d in ends: a0, a1, a2 = X - e[0], Y - e[1], Z - e[2]; al = a0 * d[0] + a1 * d[1] + a2 * d[2]; pe = np.sqrt(np.maximum(a0 * a0 + a1 * a1 + a2 * a2 - al * al, 0)); c = np.minimum(c, np.where((pe < .08) & (al > -.07), -al, 9.))
            return c
        R = np.random.default_rng(seed + 9); ph = R.random(8) * 6.283; nf = o.get('pleats', 11)
        def fold(H):
            x, y, z = H.T; th = np.arctan2(x, z + .01); d_ = np.clip(1.0 - y, 0, 1); a = .030 * d_ ** 1.3 * o.get('swish', 1.); q = nf * th + ph[0] + .9 * np.sin(th * 2 + ph[1]) + .5 * np.sin(y * 5 + ph[2]); sl, _ = armness(H); return a * (crest(np.sin(q), 1.6) - .4 + .35 * np.sin(q * 1.9 + ph[3])) + (1 - sl) * .0028 * crest(np.sin(y * 6.283 / .040 + 2.2 * np.sin(th * 1.5 + ph[4]))) * np.exp(-((y - 1.09) / .06) ** 2) + (folds(H, 1., False) * sl if ends else 0)
        home, P, N, T, edge, avg = garment(t, cut, body, lambda P: np.clip(ss(.014, .003, np.abs(level(neckline, P)[0])) + .6 * ss(1.0, 1.06, P[:, 1]), 0, 1), S, fold, grow=(1.02, 1.0, 1.02), gap=.004, grav=.0002, tether=.022, steps=40, lp=10); parts.append(('gown', TOP, P, N, T, dict(**chart(home), col=np.stack([np.clip(edge / .05, 0, 1), 0 * edge, 0 * edge, C_.cavity(P, N, avg, .006)], 1)))); skinny(neckline, ends, style)
        for x in (1, -1): f = Field(*zip(*(sorted((x * .04, x * .16)), (-.012, .125), (-.12, .20))), .0060 * S); shoe(f, x, .92); plain('shoe' + 'LR'[x < 0], SHOE, f)
        return home, P, N, T, edge
    def skinny(cover, ends, style_, collar=.024):
        f = Field((-.50, .95, -.17), (.50, 1.575, .17), .0074 * S); torso(f, .0005); f.add(f.cone((0, 1.430, -.0265), (0, 1.530, -.0255), (.0565 - .0060 * fem) * w ** .3, .0475 - .0055 * fem), .030); aw = w * (1 - .13 * fem)
        for q, x in (('L', 1), ('R', -1)):
            a, b, h = pos['arm' + q], pos['fore' + q], pos['hand' + q]; m = b * .72 + h * .28; f.add(f.cone(a, b, .043 * aw, .0372 * aw), .035); f.add(f.ell(a * .5 + b * .5 + (0, 0, .010), (.032 * aw, .070, .031 * aw)), .05); f.add(f.cone(b, m, .0368 * aw, .0365 * aw), .010); f.add(f.cone(m, h, .0360 * aw, .0225 * (1 - .06 * fem), (1, 1, .9)), .02); f.add(f.cone((x * .012, 1.437, .030), (x * .125, 1.452, -.010), .0065, .0060), .018); f.cut(f.ell((x * .055, 1.474, .012), (.026, .006, .010)), .025)
        P, N, T = f.mesh(); P, N, _ = smooth(P, N, T, 1, .4); far = armness(P)[0] > .5; far &= np.logical_or.reduce([((P - e_) @ d_ > -.012) & (P[:, 0] * d_[0] > 0) for e_, d_ in ends]) if ends else True; keep = (cover(*P.T) < collar) & (P[:, 1] > (1.10 if style_ == 'vneck' else 1.2)) | far; e = np.minimum(np.linalg.norm(P - pos['handL'], axis=1), np.linalg.norm(P - pos['handR'], axis=1)); keep &= e > .004; P, T, N = C_.compact(P, T[keep[T].all(1)], N); parts.append(('bare', SKIN, P, N, T, dict(uv=P[:, :2] * 0, col=np.stack([0 * P[:, 0], 0 * P[:, 0], 0 * P[:, 0], H_.occl(f, P, N, (.006, .015, .03, .05))], 1), rest=P)))
    def shoe(g, x, k=1.):
        g.add(g.cone((x * .094, .105, -.020), (x * .094, .062, -.034), .036, .039), .01); g.add(g.cone((x * .094, .040, -.048), (x * .103, .034, .108), .038 * k, .037 * k, (1, .86, 1)), .025); g.add(g.cone((x * .100, .060, .0), (x * .103, .036, .09), .033, .028), .03); g.add(g.ell((x * .1045, .024, .142), (.030 * k, .024, .050)), .022); sole = np.maximum(np.abs(g.Y - .0065) - .0055, np.sqrt(((g.X - x * (.099 + .03 * (g.Z - .03))) / (.043 * k)) ** 2 + ((g.Z - .048) / .146) ** 2 + 0 * g.Y) * .042 - .042); g.d = np.maximum(g.d, .010 - g.Y); g.d = np.where((g.Z > -.028) & (g.Z < .030), np.maximum(g.d, .014 - g.Y), g.d); sole = np.where((g.Z > -.026) & (g.Z < .034), np.maximum(sole, .009 - g.Y), sole); g.add(sole.astype(F), .001)
    def band(mat, tag, y0, half, off, tilt, mark=0.): b = Field((-.27, y0 - .08, -.24), (.27, y0 + .08, .32), .0058 * S); torso(b, off); b.add(b.cone((0, y0 + .10, -.004), (0, y0 - .10, -.006), .108 * w + off, .126 * w * hipw + off, (1.14, 1, .86)), .04); b.d = np.maximum(np.abs(b.d) - .0060 * S ** .6, np.abs(b.Y - y0 + tilt * b.X) - half).astype(F); plain(tag, mat, b, mark); parts[-1][5]['col'][:, 3] = .92
    def apron(y0, y1, off, wrap_z=.0):
        f = Field((-.30, y1 - .04, -.26), (.30, y0 + .05, .34), .0084 * S); t = np.clip((y0 - f.Y) / .6, 0, 1.2); rx = .158 * w * hipw + off + .014 * t; rz = .122 * w + off + .055 * belly * (1 - t).clip(0, 1) + .020 * t; f.d = ((np.sqrt((f.X / rx) ** 2 + ((f.Z + .008) / rz) ** 2) - 1) * np.minimum(rx, rz)).astype(F); f.d = np.broadcast_to(f.d, np.broadcast_shapes(f.X.shape, f.Y.shape, f.Z.shape)).copy(); cut = lambda X, Y, Z: np.minimum(np.minimum(Y - y1, y0 - Y), Z - wrap_z); ph = seed * 1.7
        home, P, N, T, edge, avg = garment(f, cut, body, lambda P: ss(y0 - .03, y0 - .01, P[:, 1]), S, lambda H: .013 * ss(y0, y0 - .5, H[:, 1]) * (crest(np.sin(H[:, 0] * 52 + ph + .8 * np.sin(H[:, 1] * 6))) - .3), grow=(1.02, 1.0, 1.02), gap=.006, tether=.014, steps=36, lp=8); parts.append(('skirt', APRON, P, N, T, dict(uv=home[:, :2] + .5, col=np.stack([np.clip(edge / .05, 0, 1), 0 * edge, 0 * edge, C_.cavity(P, N, avg)], 1), rest=home)))
        band(APRON, 'belt', y0, .016, off, 0., 1.)
    fit = o['outfit']
    if fit in ('tux', 'suit', 'guard'):
        low = o.get('low', .830); o['trouser_top'] = low + .05; vee = o['vee']; o['tie_to'] = vee - .04; src = coat(low, o.get('fit', .016),   .965, (.0615, 1.452, .030), vee, o.get('open', .222), wedge=.10, lapel=SATIN); shirt(src[5], 'bow' if fit == 'tux' else 'long'); trousers(1.035)
        for q in 'LR':
            e, d = chain(q, .975); c = Field(e - .055, e + .055, .0050 * S); al = (c.X - e[0]) * d[0] + (c.Y - e[1]) * d[1] + (c.Z - e[2]) * d[2]; pe = np.sqrt(np.maximum((c.X - e[0]) ** 2 + (c.Y - e[1]) ** 2 + (c.Z - e[2]) ** 2 - al ** 2, 0)); c.d = np.maximum(pe - .0330, np.abs(al) - .013).astype(F); plain('cuff' + q, SHIRT, c, 1.)
        if fit == 'guard':
            h = Field((-.255, .80, -.055), (-.16, .985, .075), .0050 * S); h.add(h.cone((-.205, .945, .008), (-.205, .850, .004), .022, .016, (.72, 1, 1.35)), .004); h.add(h.cone((-.206, .955, .004), (-.208, .968, -.030), .012, .013, (.8, 1, 1)), .004); plain('gearhips', GEAR, h); src2 = None
    elif fit == 'chef':
        o['trouser_top'] = .92; coat(.87, .017, .95, (.0640, 1.470, .024), box=True, scoop=-.030); trousers(1.035); apron(1.035, .40, .030)
        c = Field((-.10, 1.425, -.125), (.10, 1.545, .095), .0034 * S); r = np.sqrt(c.X ** 2 + ((c.Z + .023) / 1.05) ** 2); fr = ss(-.05, .05, c.Z); c.d = (np.sqrt(((r - .0640) / .85) ** 2 + ((c.Y - 1.500 + .022 * fr) / 1.35) ** 2) - .0125 - .0015 * np.sin(np.arctan2(c.X, c.Z) * 9)).astype(F); z1 = .052; c.add(c.ell((0, 1.470, z1), (.014, .013, .011)), .006); two(lambda x: c.add(c.cone((x * .006, 1.466, z1 + .004), (x * .020, 1.432, z1 + .012), .006, .014, (1, 1, .4)), .004)); plain('neckwear', ACCENT, c)
    elif fit == 'cleaner':
        o['trouser_top'] = .93; src = coat(.875, .013, .40, (.059, 1.446, .026), 1.375, .42, box=True, lapel=SHIRT); trousers(1.035); apron(1.050, .56, .026); panel('toppanel', APRON, src, lambda x, y, z: (np.abs(x) < .088 + .14 * (y - 1.04)) & (y > 1.03) & (y < 1.325) & (z > .03), .010)
    elif fit == 'engineer':
        src = coat(1.000, .012, .60, (.059, 1.446, .026), 1.385, .42, tuck=True, box=False, lapel=TOP); trousers(1.085, .012, .009); panel('toppanel', LOWER, src, lambda x, y, z: (np.abs(x) < .118) & (y > 1.035) & (y < 1.335) & (z > .02), .012); strap = lambda x, y, z: (np.abs(np.abs(x) - (.088 - .20 * np.maximum(1.36 - y, 0) * (z < 0))) < .019 + .004 * S) & ((y > 1.31) | (z < -.02)) & (y > 1.05); panel('toppanel', LOWER, src, lambda x, y, z: strap(x, y, z) & (x > -.004), .013, 4); panel('toppanel', LOWER, src, lambda x, y, z: strap(x, y, z) & (x < .004), .013, 4)
        band(GEAR, 'gearhips', 1.005, .021, .021, .10)
        p = Field((-.28, .80, -.10), (.28, 1.05, .14), .0064 * S); [p.add((np.maximum(np.maximum(np.abs(p.X - x_) - .022, np.abs(p.Y - y_) - .048), np.abs(p.Z - z_) - .038) - .008).astype(F), .004) for x_, y_, z_ in ((.196, .945, .028), (-.194, .965, -.030))]; plain('gearhips', GEAR, p)
        m = Field((-.275, .74, .02), (.275, 1.06, .115), .0060 * S); m.add(m.cone((-.184, 1.02, .066), (-.196, .80, .060), .0085, .0085), .001); m.add(m.cone((-.184, 1.028, .038), (-.184, 1.028, .100), .0125, .0135), .003); m.add(m.cone((.194, 1.03, .030), (.194, .985, .030), .008, .010), .001); plain('gearhips', GEAR, m, 1.)
    else: gown(o['cut'], o['prof'], o.get('train', .05))
    hands_only = fit in ('tux', 'suit', 'guard', 'chef'); hem = {'cleaner': .40, 'engineer': .60}.get(fit)
    for s, x in (('L', 1), ('R', -1)):
        if fit != 'gown': lo, hi = sorted((x * .02, x * .20)); g = Field((lo, -.012, -.12), (hi, .150, .22), .0060 * S); shoe(g, x); plain('shoe' + s, SHOE, g)
        if hem: lo, hi = sorted((x * .10, x * .50)); aw = w * (1 - .08 * fem); a = Field((lo, .93, -.10), (hi, 1.46, .08), .0080 * S); a.add(a.cone(pos['arm' + s], pos['fore' + s], .043 * aw, .0372 * aw), .01); m = pos['fore' + s] * .72 + pos['hand' + s] * .28; a.add(a.cone(pos['fore' + s], m, .0368 * aw, .0365 * aw), .010); a.add(a.cone(m, pos['hand' + s], .0360 * aw, .0225 * (1 - .06 * fem), (1, 1, .9)), .02); parts.append(('arm' + s, SKIN, *a.mesh(), a))
        d = unit(pos['fing' + s] - pos['hand' + s]); n = np.array((0, 0, 1.)); u = unit(np.cross(d, n)); n = np.cross(u, d); H = pos['hand' + s]; K = pos['fing' + s]; lo, hi = sorted((x * .43, x * .64)); g = Field((lo, .78, -.075), (hi, 1.02, .095), .0036 * S); g.add(g.cone(H - d * (.045 if hands_only else .02), H + d * .02, .0235, .0245, (1, 1, .85)), .01); palm = np.array((-x * 1., 0, 0)); palm = unit(palm - d * (palm @ d)); tips = []; M = np.stack([palm, d, np.cross(palm, d)], 1); g.add(g.ell(H + d * .045 + n * .002, (.0130, .044, .036), M), .010); g.add(g.ell(H + d * .028 + n * .024 + palm * .006, (.0135, .026, .0135), M), .010)
        for i in range(4):
            off = n * (.0330 - .0215 * i); ln = (.070, .079, .074, .058)[i]; cr = (.16, .22, .30, .40)[i]; b1 = K + off * 1.02 - d * (.004, 0, .003, .010)[i]; g.add(g.cone(H + d * .030 + off * .80, b1, .0105, .0098), .010); dirn, at_ = d.copy(), b1
            for seg_, (fr, r0, r1) in enumerate(((.45, .0094, .0086), (.30, .0086, .0078), (.25, .0078, .0066))): dirn = unit(dirn + palm * cr * (1, 1.2, .8)[seg_] + n * (.05, .015, -.015, -.05)[i]); to = at_ + dirn * ln * fr; g.add(g.cone(at_, to, r0, r1), .0028); g.add(g.ell(to, (r1 * 1.08,) * 3), .003); at_ = to
            tips.append((at_ - palm * .0058 + dirn * .001, dirn))
        tb, tm = H + n * .022 + d * .014, H + n * .047 + d * .050 + palm * .010; te = tm + (n * .30 + d * .92 + palm * .22) * .034; g.add(g.cone(tb, tm, .0140, .0108), .012); g.add(g.cone(tm, te, .0106, .0080), .004); tips.append((te - palm * .0062, d)); hp, hn, ht = g.mesh(); nail = np.max([ss(.0070, .0055, np.linalg.norm((hp - c_) - ((hp - c_) @ e_)[:, None] * e_ * .35, axis=1)) * ((hn @ -palm) > .35) for c_, e_ in tips], 0); parts.append(('hand' + s, SKIN, hp, hn, ht, g, nail))
    p, hf, HP, HN, HT, _ = H_.head({**o['face'], 'fem': fem}, S); COL, scalp = H_.paint(p, hf, HP, HN); ready.append(('head', SKIN, HP, HN, HT, H_.weights(p, HP, names), COL, np.ones(len(HP)))); q, n, t = H_.teeth(); W = np.zeros((len(q), len(names))); W[:, at('jaw')] = q[:, 1] < 1.5893; W[:, at('head')] = 1 - W.sum(1); ready.append(('teeth', TEETH, q, n, t, W, np.tile([0, 0, 0, .8], (len(q), 1)), np.zeros(len(q)))); hat = o.get('hat')
    def crown(f, mat, colr=0.): q, n, t = f.mesh(); q, n, _ = smooth(q, n, t, 1, .4); W = np.zeros((len(q), len(names))); W[:, at('head')] = 1; ready.append(('hat', mat, q, n, t, W, np.stack([colr + 0 * q[:, 0], 0 * q[:, 0], 0 * q[:, 0], H_.occl(f, q, n)], 1), np.zeros(len(q))))
    if hat == 'toque':
        f = Field((-.145, 1.69, -.155), (.145, 1.99, .135), .0042 * S); an = np.arctan2(f.X, f.Z + .010); line = 1.7120 - .22 * (f.Z - .02).clip(-.09, .09) * -.3; r = np.sqrt((f.X / .93) ** 2 + (f.Z + .010) ** 2); f.d = np.maximum(np.maximum(r - .0905 - .02 * (f.Y - 1.72), line - f.Y), f.Y - 1.84).astype(F); f.add((f.ell((0, 1.885, -.014), (.116, .062, .116)) + .0045 * np.sin(an * 24) * ss(1.80, 1.86, f.Y)).astype(F), .016); crown(f, APRON); scalp = scalp * (HP[:, 1] < 1.712)
    if hat == 'beanie':
        f = Field((-.105, 1.665, -.125), (.105, 1.83, .110), .0034 * S); line = 1.7080 + .20 * (f.Z - .02); f.add(f.ell((0, 1.694, -.012), (.0800, .0960, .0960)), .01); f.d = np.maximum(f.d, line - f.Y); r = np.sqrt((f.X / .0825) ** 2 + ((f.Z + .012) / .0985) ** 2); f.add((np.sqrt(((r - 1) * .09) ** 2 / .36 + ((f.Y - line - .012) / 1.5) ** 2) - .0110).astype(F), .003); f.d += (.0009 * np.sin(np.arctan2(f.X, f.Z + .012) * 42)).astype(F); crown(f, ACCENT); scalp = scalp * (HP[:, 1] < 1.708 + .2 * (HP[:, 2] - .02))
    if fit == 'guard':
        f = Field((-.092, 1.60, -.055), (.092, 1.685, .115), .0026 * max(S * .8, 1)); [f.add(f.ell((x * .0330, 1.6515, .0905), (.0275, .0215, .0046), [[1, 0, x * .20], [0, 1, 0], [-x * .20, 0, 1]]), .001) for x in (1, -1)]; f.add(f.cone((-.012, 1.659, .0945), (.012, 1.659, .0945), .0022, .0022), .002); [f.add(f.cone((x * .051, 1.659, .086), (x * .0745, 1.652, -.010), .0022, .0024), .001) for x in (1, -1)]; crown(f, GEAR, .5); f = Field((.045, 1.44, -.085), (.095, 1.655, .010), .0028 * max(S * .8, 1)); pts = [(.0735, 1.640, -.004), (.0790, 1.622, -.020), (.0700, 1.585, -.046), (.0600, 1.530, -.062), (.0590, 1.480, -.070)]; f.add(f.ell(pts[0], (.007, .007, .007)), .001); [f.add(f.cone(a, b, .0028, .0028), .001) for a, b in zip(pts, pts[1:])]; crown(f, SHIRT, 1.)
    hairs = H_.hair(o['hair'], p, hf, HP, HN, HT, scalp, seed, int(o.get('count', 6500) / S ** 3), S); fuzz = H_.fuzz(p, hf, HP, HN, HT, o.get('beard'), seed, S)
    for tag, groups in (('hair', hairs), ('fuzz', fuzz)):
        for V_, N_, T_, Ct, rnd in groups:
            W = np.zeros((len(V_), len(names)))
            if tag == 'fuzz': W = H_.weights(p, V_, names)
            else: c_ = ss(1.52, 1.34, V_[:, 1]) * .75; W[:, at('chest')] = c_; W[:, at('head')] = 1 - c_
            ready.append((tag, HAIR, V_, N_, T_, W, Ct, rnd))
    out = {q: [] for q in ('P', 'N', 'JI', 'JW', 'MAT', 'COL', 'UV', 'T')}; hair0 = 0; base = 0; trunk = ['hips', 'spine', 'chest']
    def emit(mat, P, N, T, W, C, m2, uv=None, flow=0.):
        nonlocal base
        W = W / W.sum(1, keepdims=True); top = np.argsort(-W, 1)[:, :4]; tw = np.take_along_axis(W, top, 1); tw /= tw.sum(1, keepdims=True); tw = np.round(tw * 255); tw[:, 0] += 255 - tw.sum(1); zero = np.zeros(len(P))
        if len(P): out['P'].append(P.astype(F)); out['N'].append(np.pad(np.round(np.clip(N, -1, 1) * 127), ((0, 0), (0, 1))).astype(np.int8)); out['JI'].append(top.astype(np.uint8)); out['JW'].append(tw.astype(np.uint8)); out['MAT'].append(np.stack([zero + mat, m2 * 255, zero + flow, zero], 1).astype(np.uint8)); out['COL'].append(np.round(np.clip(C, 0, 1) * 255).astype(np.uint8)); out['T'].append(T + base); out['UV'].append(np.round(np.clip((uv if uv is not None else np.zeros((len(P), 2))) / 2, 0, 1) * 65535).astype(np.uint16)); base += len(P)
    for part in parts:
        pn, mat, P, N, T = part[:5]; fld = part[5]; raw = isinstance(fld, Field); P, N, avg = smooth(P, N, T, 1, .4) if raw else (P, N, C_.adj(C_.edges_of(T)[0], len(P))); s = pn[-1]; W = np.zeros((len(P), len(names))); RP = P if raw else fld['rest']; y = RP[:, 1]; soft = 0; flow = 0.
        def seg_w(ks, r=.05, p_=3):
            for kk in ks: a, e = seg[kk]; ba = e - a; t = np.clip(((RP - a) @ ba) / (ba @ ba), 0, 1); d = np.linalg.norm(RP - a - t[:, None] * ba, axis=1); W[:, at(kk)] = 1 / np.maximum(d - r, .006) ** p_
            W[:] = W / W.sum(1, keepdims=True)
        def hang(amount, half, shin):
            tl = ss(1.0, .72, y) * amount; sd = ss(-half, half, RP[:, 0]); kn = ss(.58, .34, y) * shin; W[:] *= (1 - tl)[:, None]
            for q, v in (('L', sd), ('R', 1 - sd)): W[:, at('thigh' + q)] += tl * v * (1 - kn); W[:, at('shin' + q)] += tl * v * kn
        def sleeves():
            k, fo = armness(RP); W[:] *= (1 - k)[:, None]
            for q, x in (('L', 1), ('R', -1)): m = RP[:, 0] * x > 0; W[:, at('arm' + q)] += k * (1 - fo) * m; W[:, at('fore' + q)] += k * fo * m
        if pn in ('top', 'toppanel', 'gown', 'bare'):
            seg_w(trunk, .04); k_ = ss(1.415, 1.475, y) * (pn == 'bare'); W *= (1 - k_)[:, None]; W[:, at('neck')] = k_; sleeves(); soft = 5
            if pn == 'gown': hang(.86, .10, .60); flow = 255.
            elif pn != 'bare': tl = .55 * ss(.97, .82, y); sd = ss(-.05, .05, RP[:, 0]); W *= (1 - tl)[:, None]; W[:, at('thighL')] += tl * sd; W[:, at('thighR')] += tl * (1 - sd)
        elif pn == 'skirt': W[:, at('hips')] = 1; hang(.90, .09, .45); flow = 255.; soft = 4
        elif pn == 'legs': W[:, at('hips')] = 1; k_ = ss(1.36, 1.05, y); seg_w(['hips', 'spine'], .05) if y.max() > 1.05 else None; tl = ss(.985, .80, y); sd = ss(-.018, .018, RP[:, 0]); kn = ss(.575, .425, y); W *= (1 - tl)[:, None]; [W.__setitem__((slice(None), at(b_ + q)), W[:, at(b_ + q)] + tl * v * u_) for q, v in (('L', sd), ('R', 1 - sd)) for b_, u_ in (('thigh', 1 - kn), ('shin', kn))]; soft = 5
        elif pn == 'collar': k_ = ss(1.40, 1.48, y) * .35; W[:, at('chest')] = 1 - k_; W[:, at('neck')] = k_; low_ = ss(1.30, 1.16, y); W[:, at('spine')] = W[:, at('chest')] * low_; W[:, at('chest')] *= 1 - low_
        elif pn == 'shirt': seg_w(trunk, .04); k_ = ss(1.44, 1.49, y) * .8; W *= (1 - k_)[:, None]; W[:, at('neck')] = k_; soft = 2
        elif pn == 'neckwear': W[:, at('chest')] = .45; W[:, at('neck')] = .55
        elif pn == 'belt': W[:, at('hips')] = .8; W[:, at('spine')] = .2
        elif pn == 'gearhips': W[:, at('hips')] = 1
        elif pn[:4] == 'cuff': W[:, at('fore' + s)] = 1
        elif pn[:4] == 'shoe': k_ = ss(.050, .095, P[:, 2]); W[:, at('foot' + s)] = 1 - k_; W[:, at('toe' + s)] = k_
        elif pn[:3] == 'arm': seg_w(['chest', 'arm' + s, 'fore' + s, 'hand' + s], .028); soft = 3
        else: seg_w(['fore' + s, 'hand' + s, 'fing' + s], .008); soft = 3
        for _ in range(soft): W = W * .4 + avg(W) * .6
        if pn[:3] == 'arm': e, d = chain(s, hem); hid = ((P - e) @ d) < -.028; P, T, N, W = C_.compact(P, T[~hid[T].any(1)], N, W); y = P[:, 1]
        if raw: emit(mat, P, N, T, W, np.stack([part[6] if len(part) > 6 else 0 * y, 0 * y, 0 * y, H_.occl(fld, P, N, (.006, .015, .03, .05))], 1), 0 * y)
        elif 'uvs' in fld: P, N, T, W, c4, uv2 = seams(P, N, T, W, fld['col'], fld['uvs'], fld['lab']); emit(mat, P, N, T, W, c4, 0 * P[:, 0], uv2, flow)
        else: emit(mat, P, N, T, W, fld['col'], 0 * y, fld['uv'], flow)
    for tag, mat, P, N, T, W, C, m2 in ready:
        if tag == 'head': P = H_.close(p, P)
        if tag in ('hair', 'fuzz') and not hair0: hair0 = sum(len(t) for t in out['T'])
        emit(mat, settle(P), N, T, W, C, m2)
    A = {q: np.concatenate(v) for q, v in out.items()}; hdr = {'bones': [{'name': q, 'parent': J[q][0], 'pos': [float(J[q][1][0]), float(J[q][1][1]) - DROP * (q in ('head', 'jaw', 'lidL', 'lidR')), float(J[q][1][2])]} for q in names], 'eyes': [[H_.EX, H_.EY - DROP, H_.EZ], [-H_.EX, H_.EY - DROP, H_.EZ]], 'eyeR': H_.ER, 'hair0': int(hair0) * 3, 'opts': {k: v for k, v in o.items() if isinstance(v, (int, float, str))}}
    size = pack.write(os.path.join(HERE, '..', '..', 'public', 'people', name + ('' if S == 1 else '_far')), hdr, A); print('HUMAN', name, 'near' if S == 1 else 'far', 'tris', len(A['T']), 'hair', len(A['T']) - hair0, 'MB', round(size / 1e6, 2), 'low', round(float(A['P'][:, 1].min()), 3), 'high', round(float(A['P'][:, 1].max()), 3), 'nan', bool(np.isnan(A['P']).any() or np.isnan(A['JW']).any()), flush=True)

base = dict(fem=0, w=1.0, belly=0, hair='short', seed=1, face={}, outfit='tux', vee=1.125)
A_LINE, MERMAID, COLUMN = ([0, .06, .13, .20, .40, .70, 1.0, 1.2], [.090, .112, .150, .180, .243, .325, .415, .47]), ([0, .06, .13, .20, .40, .58, .76, 1.0, 1.2], [.090, .110, .146, .166, .166, .172, .225, .360, .42]), ([0, .06, .13, .20, .40, .70, 1.0, 1.2], [.090, .112, .150, .172, .204, .245, .300, .33])
CASTING = {
    'man_slim': dict(w=.96, seed=3, count=7000, face=dict(jaw=1.04, nosew=1.02, lip=.95, brow=1.02, cheek=1.08)),
    'man_broad': dict(w=1.14, belly=.75, hair='grey', count=3600, beard='full', seed=2, vee=1.10, fit=.018, face=dict(fat=.75, jaw=1.08, nosew=1.18, brow=1.15, lip=.85, age=.40, wide=1.04, hood=.3)),
    'man_elder': dict(w=1.0, belly=.35, seed=6, hair='grey', count=4500, face=dict(age=1., fat=.20, nosel=1.1, nosew=1.12, hook=.5, lip=.62, brow=1.15, hood=.8, open=.84)),
    'woman_long': dict(outfit='gown', cut='vneck', prof=MERMAID, train=.12, pleats=9, swish=.8, fem=1, w=.88, hair='long', seed=4, count=7000, face=dict(jaw=.84, nosew=.84, nosel=.92, lip=1.05, brow=.45, cheek=1.12, open=1.08, tilt=.09, wide=.97)),
    'woman_bun': dict(outfit='gown', cut='strapless', prof=A_LINE, train=.04, pleats=12, fem=1, w=.86, hair='bun', seed=5, face=dict(jaw=.80, nosew=.96, nosel=.86, lip=1.30, brow=.38, cheek=1.18, open=1.12, tilt=.12, wide=.97)),
    'woman_elder': dict(outfit='gown', cut='sleeved', prof=COLUMN, train=.03, pleats=10, swish=.7, fem=1, w=.98, belly=.15, hair='bun', seed=8, face=dict(age=.9, fat=.30, jaw=.92, nosew=1.0, nosel=1.0, lip=.75, brow=.55, hood=.7, open=.90, cheek=1.05)),
    'chef': dict(outfit='chef', w=1.06, belly=.45, seed=9, hair='short', count=3000, hat='toque', beard='stubble', face=dict(fat=.45, jaw=1.0, nosew=1.14, lip=1.0, brow=.95, cheek=1.12)),
    'cleaner': dict(outfit='cleaner', fem=.6, w=.93, seed=10, hair='bun', face=dict(jaw=.90, nosew=.98, nosel=.92, lip=1.02, brow=.62, cheek=1.08, open=1.02, tilt=.08, age=.15)),
    'engineer': dict(outfit='engineer', w=1.02, seed=7, hair='short', count=3000, hat='beanie', beard='stubble', face=dict(nosew=1.14, lip=1.02, cheek=1.10, age=.35, jaw=1.02, hood=.2)),
    'guard': dict(outfit='guard', w=1.08, seed=12, vee=1.18, hair='grey', count=5000, face=dict(jaw=1.10, chin=1.15, nosew=1.10, brow=1.10, lip=.85, cheek=1.0))}
if __name__ == '__main__':
    os.makedirs(os.path.join(HERE, '..', '..', 'public', 'people'), exist_ok=True); T0 = time.time(); only = [a for a in sys.argv[1:] if a in CASTING]; sizes = [2.7] if 'far' in sys.argv else [2.7, 1.]
    for n, o in CASTING.items():
        if not only or n in only:
            for S in sizes: build(n, {**base, **o}, S)
    print('secs', round(time.time() - T0, 1))
