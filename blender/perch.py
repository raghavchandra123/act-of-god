import sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import bpy; bpy.ops.wm.read_factory_settings(use_empty=True)
import time, pack, numpy as np
from mathutils import noise
from mathutils.bvhtree import BVHTree
from kit import *
from hall2 import put, poly, rect, text, line, slim
args = sys.argv[sys.argv.index('--') + 1:]; out = args[0]; T0 = time.time(); pi, sin, cos = math.pi, math.sin, math.cos; ALONG = (pi / 2, 0, 0); rough = lambda *p: noise.noise(Vector(p))

PLAIN, WALNUT, BLUED, STEEL, LEATHER, SNOW, TARP, FORM, LINEN, NEEDLE, LENS, TEA = range(12)
TONE = dict(walnut=(.150, .058, .022, .32, 0, WALNUT), ebony=(.010, .008, .008, .22, 0, PLAIN), blued=(.040, .046, .060, .30, 1, BLUED), matte=(.045, .048, .056, .52, 1, BLUED), knurl=(.040, .044, .054, .45, 1, BLUED, 1), steel=(.60, .62, .65, .24, 1, STEEL), brass=(.74, .50, .20, .27, 1, STEEL), gold=(.92, .62, .24, .18, 1, STEEL), leather=(.200, .072, .028, .46, 0, LEATHER), strap=(.085, .034, .017, .50, 0, LEATHER, 1), rubber=(.018, .018, .021, .85, 0, PLAIN),
  snow=(.72, .78, .88, .85, 0, SNOW), tarp=(.050, .066, .048, .72, 0, TARP), form=(.95, .89, .68, .85, 0, FORM), copy=(.87, .50, .56, .85, 0, PLAIN), sheet=(.80, .82, .84, .85, 0, PLAIN), ink=(.016, .041, .275, .8, 0, PLAIN), nib=(.010, .012, .020, .6, 0, PLAIN), board=(.200, .092, .040, .42, 0, WALNUT, 1), linen=(.84, .85, .86, .9, 0, LINEN), lacquer=(.006, .007, .012, .07, 0, PLAIN), needle=(.016, .050, .034, .62, 0, NEEDLE), bark=(.060, .036, .024, .9, 0, PLAIN), lens=(.010, .012, .022, .04, 0, LENS), tea=(.090, .030, .007, .05, 0, TEA))
NAMES = list(TONE)

def turn(prof, n=28, at=(0, 0, 0), c=.0009, rot=ALONG, cut=.07):
    P = [Vector((*p, 0)) for p in prof]; Q = [P[0]]
    for a, p, b in zip(P, P[1:], P[2:]):
        u, v = p - a, b - p; k = min(c, u.length * .3, v.length * .3)
        if p.x < 1e-5 or u.angle(v, 0) < .4: Q.append(p); continue
        U, V = u.length > k * 8, v.length > k * 8; u.normalize(); v.normalize(); Q += [p - u * k * 2.4] * U + [p - u * k, p + v * k] + [p + v * k * 2.4] * V
    Q.append(P[-1]); prof = [Q[0]]
    for a, b in zip(Q, Q[1:]): m = int((b - a).length / cut) + 1; prof += [a.lerp(b, i / m) for i in range(1, m + 1)]
    return lathe([(p.x, p.y) for p in prof], at, rot, n)
def skin(fn, nu, nv, keep=None, thick=0, face=None):
    bm = bmesh.new(); g = [[bm.verts.new(fn(u / nu, v / nv)) for v in range(nv + 1)] for u in range(nu + 1)]
    for u in range(nu):
        for v in range(nv):
            if not keep or keep((u + .5) / nu, (v + .5) / nv): bm.faces.new((g[u][v], g[u + 1][v], g[u + 1][v + 1], g[u][v + 1]))
    [bm.verts.remove(v) for v in bm.verts[:] if not v.link_faces]; bm.normal_update()
    if face: [f.normal_flip() for f in bm.faces if f.normal.dot(Vector(face)) < 0]
    if thick: bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=thick)
    return bm

KEYS = [(-.347, .012, -.016, -.030, 2.0, 0), (-.340, .028, -.010, -.038, 2.2, 0), (-.322, .037, -.007, -.044, 2.4, 0), (-.300, .040, -.006, -.047, 2.5, .05), (-.200, .046, -.005, -.053, 2.6, .08), (-.060, .050, -.003, -.058, 2.8, .05), (.090, .050, -.003, -.059, 2.8, .05), (.155, .046, -.005, -.057, 2.6, .05), (.190, .038, -.010, -.058, 2.3, .05), (.220, .035, -.020, -.070, 2.1, .08), (.246, .035, -.029, -.098, 2.1, .10), (.268, .036, -.034, -.112, 2.2, .10), (.292, .036, -.036, -.108, 2.2, .10), (.315, .036, -.034, -.086, 2.1, .12), (.345, .038, -.025, -.080, 2.1, .16), (.375, .041, -.014, -.086, 2.2, .18), (.460, .043, -.012, -.102, 2.2, .18), (.560, .043, -.016, -.120, 2.2, .16), (.640, .042, -.022, -.134, 2.3, .12), (.668, .041, -.024, -.138, 2.3, .12)]
def section(z):
    i = next((j for j, k in enumerate(KEYS) if k[0] >= z and j), len(KEYS) - 1); a, b = KEYS[i - 1], KEYS[i]; o, d = KEYS[max(i - 2, 0)], KEYS[min(i + 1, len(KEYS) - 1)]; h = b[0] - a[0]; t = (z - a[0]) / h; s = []
    for k in range(1, 6): p = (b[k] - o[k]) / (b[0] - o[0]) * h; q = (d[k] - a[k]) / (d[0] - a[0]) * h; s.append((2 * t ** 3 - 3 * t * t + 1) * a[k] + (t ** 3 - 2 * t * t + t) * p + (3 * t * t - 2 * t ** 3) * b[k] + (t ** 3 - t * t) * q)
    return s
def stock(z, a, up=0):
    w, top, bot, p, egg = section(z); pw = lambda q: math.copysign(abs(q) ** (2 / p), q)
    def f(a): c, s = pw(cos(a)), pw(sin(a)); return Vector((w / 2 * s * (1 - egg * c), (top + bot) / 2 + (top - bot) / 2 * c, z))
    v = f(a)
    if up: t = f(a + .02) - f(a - .02); v += Vector((-t.y, t.x, 0)).normalized() * up
    return v
def loft(zs, n=22):
    bm = bmesh.new(); L = [[bm.verts.new(stock(z, 2 * pi * i / n)) for i in range(n)] for z in zs]
    for a, b in zip(L, L[1:]): [bm.faces.new((a[i - 1], a[i], b[i], b[i - 1])) for i in range(n)]
    bm.faces.new(L[0][::-1]); bm.faces.new(L[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return bm
def wrapped(z0, z1, a0, a1, t, nu, nv, puff=0):
    e = lambda q: min(q, 1 - q); hill = lambda q, p: sin(min(1, e(q) / .5) * pi / 2) ** p; U, V = ([-.001] + [i / n for i in range(n + 1)] + [1.001] for n in (nu, nv)); bm = bmesh.new()
    def at(u, v): k = min(e(u), e(v)); u, v = (min(max(q, 0), 1) for q in (u, v)); return stock(z0 + (z1 - z0) * u, a0 + (a1 - a0) * v, -.001 if k < 0 else t * min(1, .45 + k * 14) + puff * hill(u, .7) * hill(v, 1))
    g = [[bm.verts.new(at(u, v)) for v in V] for u in U]; [bm.faces.new((g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1])) for i in range(len(U) - 1) for j in range(len(V) - 1)]; bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return bm

SY = .054
def drift(z0, z1, y, r, wide, tall, seed, nu, nv=6):
    def at(u, v):
        z = z0 + (z1 - z0) * u; w = wide * (.55 + .75 * abs(rough(z * 21, seed, 0))) * (1 - abs(2 * u - 1) ** 5); a = (v - .5) * 2 * w + .22 * rough(z * 16, seed, 5); e = max(0, 1 - abs(2 * v - 1) ** 2.4) * (1 - abs(2 * u - 1) ** 6); taper = r if r > .02 or y else r + (z - z0) * .010
        q = taper - .0012 + (tall * (.55 + .8 * abs(rough(z * 30, seed, 9))) + .0014) * e ** .6; return (sin(a) * q, y + cos(a) * q, z)
    return skin(at, nu, nv, face=(0, 1, 0))
def scope():
    A = (0, SY, 0); LEFT = (0, 0, pi / 2); UPRIGHT = (0, 0, 0); y = lambda prof, at, rot: turn(prof, 20, at, .0008, rot)
    P = [(turn([(0, -.300), (.0290, -.300), (.0318, -.298), (.0318, -.262), (.0308, -.260), (.0308, -.256), (.0318, -.254), (.0318, -.205), (.0290, -.180), (.0185, -.146), (.0170, -.138), (.0170, .192), (.0182, .194), (.0182, .200)], 26, A), 'blued'), (turn([(.0182, .200), (.0232, .202), (.0232, .224), (.0216, .226)], 26, A), 'knurl'), (turn([(.0216, .226), (.0212, .232), (.0226, .240), (.0226, .262), (.0216, .263), (.0216, .266), (.0236, .268), (.0236, .286), (.0222, .291), (.0200, .291), (.0192, .284), (.0186, .276)], 26, A), 'blued'), (turn([(.0195, .2765), (.0120, .2785), (0, .2790)], 18, A), 'lens')]
    for at, rot in (((0, SY + .014, .045), UPRIGHT), ((-.0135, SY, .045), LEFT)): P += [(y([(0, 0), (.0168, 0), (.0168, .0080), (.0150, .0092)], at, rot), 'blued'), (y([(.0150, .0092), (.0158, .0100), (.0158, .0235)], at, rot), 'knurl'), (y([(.0158, .0235), (.0148, .0262), (.0060, .0266), (0, .0266)], at, rot), 'blued')]
    P += [(box(.0040, .0060, .016, (-.0155, SY + .0195, .213), .0015, (0, 0, .67)), 'blued')] + [(box(.0007, .0030 if i % 3 else .0046, .0004, (sin(-2.2 + i * .28) * .0170, SY + .0190, .045 + cos(-2.2 + i * .28) * .0170), 0, (0, -2.2 + i * .28, 0)), 'sheet') for i in range(9)]
    for z in (-.055, .118): P += [(turn([(.0168, -.0095), (.0224, -.0095), (.0224, .0095), (.0168, .0095)], 24, (0, SY, z)), 'matte'), (box(.026, .024, .018, (0, .032, z), .002), 'matte')] + [(box(.0085, .0110, .0180, (s * .0245, SY, z), .0012), 'matte') for s in (-1, 1)] + [(cyl(.0026, .0022, (s * .0250, SY + .0062, z + q * .0050), n=8, bevel=.0004), 'steel') for s in (-1, 1) for q in (-1, 1)]
    slots = [-.075 + i * .0105 for i in range(21)]; return P + [(box(.0200, .0060, .225, (0, .0190, .030), .0008), 'matte')] + [(box(.0212, .0042, .0052, (0, .0236, z), 0), 'matte') for z in slots if min(abs(z + .055), abs(z - .118)) > .012]

PORT = (.036, .114)
def receiver():
    n, z0, z1 = 32, -.036, .206; Z = [z0, z0 + .001, z0 + .003, 0, PORT[0], .062, .088, PORT[1], .15, .18, z1 - .003, z1 - .001, z1]; M = len(Z) - 1
    def at(u, v): z = Z[round(u * M)]; r = .0170 if z in (z0, z1) else .0182; return (-sin(2 * pi * v) * r, cos(2 * pi * v) * r, z)
    shut = lambda u, v: not (PORT[0] < (Z[int(u * M)] + Z[int(u * M) + 1]) / 2 < PORT[1] and .07 < v < .285); return [(skin(at, M, n, shut), 'blued'), (turn([(.0182, -.0360), (.0200, -.0350), (.0200, -.0290), (.0182, -.0280)], 28), 'blued'), (box(.0060, .0100, .0200, (-.0200, .0010, .176), .0018), 'blued'), (skin(lambda u, v: (-sin(pi * 2 * v) * .0145, cos(pi * 2 * v) * .0145, PORT[0] - .004 + .086 * u), 4, 24, lambda u, v: not .07 < v < .285), 'matte')]

def rifle():
    zs = [-.299, -.28, -.24, -.20, -.14, -.08, -.02, .04, .10, .14, .165, .185, .200, .212, .224, .234, .243, .252, .260, .268, .276, .284, .292, .300, .308, .317, .328, .342, .358, .375, .40, .44, .48, .52, .56, .60, .638]
    P = [(loft([-.347, -.345, -.340, -.333, -.322, -.310, -.302]), 'ebony'), (loft([-.302, -.299]), 'sheet'), (loft(zs), 'walnut'), (loft([.638, .641]), 'sheet'), (loft([.641, .650, .660, .668]), 'rubber')]
    P += [(turn([(0, -.52), (.0106, -.52), (.0120, -.30), (.0150, -.06), (.0168, -.036), (0, -.036)], 16), 'blued'), (turn([(.0060, -.756), (.0062, -.7745), (.0150, -.7750), (.0205, -.7700), (.0230, -.7620), (.0230, -.7420), (.0216, -.7400), (.0216, -.7355), (.0230, -.7335), (.0230, -.5480), (.0216, -.5460), (.0216, -.5400)], 24), 'matte'), (turn([(.0216, -.5400), (.0232, -.5385), (.0232, -.5110), (.0216, -.5095)], 24), 'knurl'), (turn([(.0216, -.5095), (.0195, -.5030), (.0128, -.4960), (.0105, -.4950)], 24), 'matte')]
    P += [(wrapped(.372, .566, -1.95, 1.95, .0030, 12, 16, .0085), 'leather')]
    for z in (.405, .533): P += [(wrapped(z - .009, z + .009, -pi, pi, .0118, 2, 22), 'strap'), (ring(.0112, .0014, stock(z, -1.12, .0128), (0, 0, 1.12), 14, 5, (.80, 1, 1)), 'brass'), (slim([stock(z, -1.24, .0134), stock(z, -1.00, .0134)], .0011, 4, 2), 'brass')]
    P += [(tube([(0, -.056, .052), (0, -.078, .062), (0, -.088, .095), (0, -.084, .130), (0, -.060, .148)], [.0040, .0034, .0032, .0034, .0042], 8), 'blued'), (slim([(0, -.056, .102), (0, -.068, .098), (0, -.078, .103)], [.0026, .0022, .0018], 6), 'steel')]
    P += [(drift(-.768, -.525, 0, .0230, 1.05, .0085, 3, 16), 'snow'), (drift(-.296, -.168, SY, .0318, .80, .0085, 11, 10), 'snow'), (drift(-.125, -.070, SY, .0170, .85, .0048, 5, 5), 'snow'), (drift(-.036, .024, SY, .0170, .70, .0036, 8, 5), 'snow'), (drift(-.500, -.300, 0, .0113, .85, .0040, 14, 10), 'snow')]
    return P + receiver() + scope()
def bolt(): return [(turn([(0, .002), (.0098, .002), (.0098, .200), (0, .200)], 16, cut=.05), 'steel'), (turn([(0, .2065), (.0128, .2065), (.0146, .2100), (.0146, .2300), (.0120, .2440), (.0066, .2500), (0, .2505)], 22), 'blued'), (cyl(.0034, .0060, (0, 0, .2520), ALONG, n=12, bevel=.001), 'brass'), (tube([(-.006, 0, .183), (-.021, -.0025, .184), (-.040, -.0130, .188), (-.055, -.0250, .194)], [.0070, .0056, .0046, .0052], 8), 'steel'), (lathe([(0, -.0128), (.0052, -.0117), (.0092, -.0084), (.0116, -.0030), (.0118, .0024), (.0098, .0074), (.0062, .0106), (.0050, .0126)], (-.0605, -.0295, .1965), (.35, 0, -1.05), 16), 'steel')]
def case(): return [(lathe([(0, -.0255), (.0050, -.0255), (.0060, -.0248), (.0060, -.0238), (.0051, -.0228), (.0060, -.0214), (.0057, .0130), (.0043, .0166), (.0042, .0250), (.0033, .0250), (.0033, .0120)], (0, 0, 0), ALONG, 10), 'brass')]

PIVOT = Vector((0, -.012, -.262)); REST = dict(at=(.440, -.342, -1.690), yaw=math.radians(3.6), pitch=math.radians(-4.4))
RIFLE = Matrix.Translation(REST['at']) @ Matrix.Rotation(REST['yaw'], 4, 'Y') @ Matrix.Rotation(REST['pitch'], 4, 'X') @ Matrix.Translation(-PIVOT)
FEET = [Vector((REST['at'][0] + x, -.503, REST['at'][2] + z)) for x, z in ((-.112, -.030), (.118, -.046))]
def bipod():
    o = Vector(REST['at']) + Vector((.002, -.052, 0)); P = [(box(.034, .018, .036, o, .003, (0, REST['yaw'], 0)), 'matte'), (cyl(.0062, .052, o + Vector((0, -.010, 0)), (0, REST['yaw'], pi / 2), n=14), 'steel')]
    for s, f in zip((-1, 1), FEET):
        a = o + Vector((s * .020, -.010, 0)); at = lambda t: a + (f - a) * t; q = lambda r, t0, t1, n=12: tube([at(t0), at(t0 + .008), at((t0 + t1) / 2), at(t1 - .008), at(t1)], [r * .8, r, r, r, r * .8], n, smooth=False)
        P += [(q(.0074, 0, .56), 'matte'), (q(.0092, .50, .60, 14), 'knurl'), (q(.0050, .56, .93), 'steel'), (q(.0088, .90, 1.02), 'rubber'), (ball(.0105, f, sub=2), 'rubber'), (tube([at(.06 + .40 * i / 36) + Vector((cos(i * 1.4) * .0098, 0, sin(i * 1.4) * .0098)) for i in range(37)], .0010, 3, smooth=False), 'steel')]
    return P

SHELF, LEDGE = -.513, (-1.13, -.33, -2.04, -1.44); lerp = lambda x, X, Y: float(np.interp(x, X, Y))
def step(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
BEAR = [-70, -48, -34, -27, -19, -9, -2, 5, 10, 16, 23, 30, 40, 55, 70]; CREST = [-.30, -.33, -.355, -.375, -.425, -.545, -.605, -.595, -.512, -.498, -.500, -.462, -.405, -.340, -.30]; AWAY = [2.45, 2.40, 2.36, 2.32, 2.24, 2.16, 2.14, 2.10, 2.00, 1.98, 2.02, 2.10, 2.2, 2.3, 2.35]; FLOOR = [-.50, -.50, -.52, -.52, -.53, -.60, -.66, -.63, -.535, -.504, -.520, -.55, -.54, -.52, -.50]
def dune(x, z):
    b = math.degrees(math.atan2(x, -z)); r = math.hypot(x, z); h = lerp(b, BEAR, CREST) - .013 + .020 * rough(b * .13, 9.4, 0) + .005 * rough(b * .42, 5.2, 0); c = lerp(b, BEAR, AWAY) + .05 * rough(b * .11, 3.1, 0) + .012 * rough(b * .40, 1.7, 0); f = lerp(b, BEAR, FLOOR) - .013
    y = f + (h - f) * step(c - .46, c, r) ** 1.15 if r < c else h - .7 * (r - c) - 5 * (r - c) ** 2; y += .010 * rough(x * 5, z * 5, 0) + .0020 * rough(x * 13, z * 13, 4)
    x0, x1, z0, z1 = LEDGE; y += (SHELF - y) * step(x0 - .17, x0 + .01, x) * step(x1 + .26, x1 - .01, x) * step(z0 - .130, z0 + .012, z) * step(z1 + .10, z1, z)
    for f in FEET: d = math.hypot(x - f.x, (z - f.z) * 1.1); y += (f.y + .004 - y) * math.exp(-(d / .038) ** 4) + .015 * math.exp(-((d - .040) / .013) ** 2)
    return y
def cloth(x, z): return SHELF + .0055 + .0035 * rough(x * 7, z * 7, 2) * (1 if z > -1.6 or z < -2 else .5) + .0030 * (math.exp(-(((x + 1.5) % .22 - .11) / .006) ** 2) + math.exp(-(((z + 3) % .20 - .10) / .006) ** 2))
def ground():
    A = [-68, -56, -48, -42] + [-38 + i * 1.15 for i in range(67)] + [42, 48, 56, 68]; R = [.50, .80, 1.08, 1.28, 1.42, 1.52, 1.61, 1.69, 1.76, 1.82, 1.88, 1.93, 1.98, 2.02, 2.06, 2.10, 2.14, 2.19, 2.26, 2.36, 2.50]; x0, x1, z0, z1 = LEDGE; r = random.Random(5)
    def at(u, v): a = math.radians(A[round(u * (len(A) - 1))]); d = R[round(v * (len(R) - 1))]; x, z = sin(a) * d, -cos(a) * d; return (x, dune(x, z) - (.016 if x0 + .01 < x < x1 - .03 and z0 + .02 < z < z1 - .04 else 0), z)
    bm = skin(at, len(A) - 1, len(R) - 1, face=(0, 1, 0)); bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(x0 + .06 < v.co.x < x1 - .05 and z0 + .06 < v.co.z < z1 - .05 for v in f.verts)], context='FACES'); P = [(bm, 'snow')]
    return P
def tarp():
    x0, x1, z0, z1 = LEDGE; x0 += .02; x1 -= .02; z0 += .014; z1 -= .03; Z = [z0, z0 + .008] + [z0 + (z1 - z0) * i / 12 for i in range(1, 12)] + [z1 - .008, z1]; n = 32; M = len(Z) - 1
    def at(u, v): x = x0 + (x1 - x0) * v; z = Z[round(u * M)]; return (x, cloth(x, z) - (.016 if min(u * M, M - u * M, v * n, n - v * n) < .5 else 0), z)
    P = [(skin(at, M, n, face=(0, 1, 0)), 'tarp')]
    for i in range(6):
        for z in (z1 - .03, z0 + .022): x = x0 + .03 + i * (x1 - x0 - .06) / 5; P.append((ring(.0088, .0022, (x, cloth(x, z) + .0012, z), (math.atan2(cloth(x, z - .01) - cloth(x, z + .01), .02), 0, 0), 12, 4), 'brass'))
    return P

def flask(): t = lambda prof, n=26: turn(prof, n, (0, 0, 0), .0011, (0, 0, 0), .045); return [(t([(0, 0), (.0310, 0), (.0350, .0040), (.0350, .0300)]), 'steel'), (t([(.0345, .0300), (.0366, .0305), (.0366, .1290), (.0345, .1295)]), 'leather'), (t([(.0350, .1295), (.0350, .1610), (.0335, .1715), (.0275, .1835), (.0248, .1865), (.0248, .1885), (.0262, .1895), (.0262, .1935), (.0240, .1945)]), 'steel'), (t([(.0215, .1945), (.0228, .1955), (.0228, .2130), (.0205, .2165), (.0060, .2175), (0, .2175)]), 'knurl')]
def cup(): return [(turn([(0, 0), (.0290, 0), (.0302, .0020), (.0336, .0460), (.0350, .0500), (.0344, .0512), (.0328, .0500), (.0318, .0440), (.0290, .0060), (0, .0050)], 24, (0, 0, 0), .0007, (0, 0, 0)), 'steel'), (lathe([(.0317, .0415), (.0200, .0412), (0, .0412)], n=24), 'tea'), (tube([(.0318, .0415, 0), (.0480, .0425, 0), (.0560, .0350, 0), (.0530, .0220, 0), (.0420, .0135, 0), (.0305, .0125, 0)], [.0030, .0028, .0028, .0028, .0028, .0030], 8), 'steel')]
def pen(): f = lambda prof, n=14: turn(prof, n, (0, 0, 0), .0004, (0, 0, -pi / 2), .03); return [(f([(0, -.0700), (.0028, -.0695), (.0046, -.0675), (.0056, -.0600), (.0064, -.0300), (.0066, .0000)]), 'lacquer'), (f([(.0062, .0000), (.0073, .0003), (.0073, .0030), (.0062, .0033)]), 'gold'), (f([(.0070, .0033), (.0071, .0450), (.0066, .0580), (.0046, .0660), (.0025, .0680), (0, .0682)]), 'lacquer'), (f([(.0068, .0560), (.0073, .0562), (.0072, .0580), (.0064, .0582)]), 'gold'), (box(.0420, .0014, .0030, (.0370, .0084, 0), .0005), 'gold'), (ball(.0022, (.0165, .0080, 0), sub=2), 'gold')]
def handkerchief():
    P = []; T = .0050
    for i, (w, d, dx, a) in enumerate(((.120, .118, 0, 0), (.119, .117, .0012, .012), (.117, .116, -.0006, -.010))):
        def at(u, v):
            g = lambda q: math.copysign(1 - (1 - abs(q)) ** 1.8, q); x, z = g(u * 2 - 1), g(v * 2 - 1); e = max(0, (1 - abs(x) ** 7) * (1 - abs(z) ** 7)) ** .5; soft = (.0034 * (1 - x * x) * (1 - z * z) - .0012 * e * math.exp(-(x / .05) ** 2) + .0010 * rough(x * 1.7, z * 1.7, 3)) * (i == 2); X, Z = x * w / 2 * (1 - .030 * z ** 8), z * d / 2 * (1 - .030 * x ** 8)
            return (X * cos(a) - Z * sin(a) + dx, T * i + T * (.32 + .68 * e) + soft, X * sin(a) + Z * cos(a))
        P += [(skin(at, 12, 12, face=(0, 1, 0)), 'linen'), (box(w * .975, T * .7, d * .975, (dx, T * (i + .36), 0), .0016, (0, -a, 0), 1), 'linen')]
    return P
def clipboard():
    W, H = .235, .325; q = lambda P, z=.0036, m='ink': (poly(P, 0, (0, 0, z)), m); arc = lambda cx, cy, a0: [(cx + cos(a0 + i * pi / 6) * .010, cy + sin(a0 + i * pi / 6) * .010) for i in range(4)]
    P = [(poly(arc(W / 2 - .01, H - .01, 0) + arc(.01 - W / 2, H - .01, pi / 2) + arc(.01 - W / 2, .01, pi) + arc(W / 2 - .01, .01, 1.5 * pi), .0040, (0, 0, -.0020), bevel=.0008), 'board')] + [(box(.2100, .2790, .0009, (0, .1535, .0005 + i * .0010), 0), m) for i, m in enumerate(('sheet', 'copy', 'sheet'))] + [(skin(lambda u, v: (-.105 + .210 * u, .0140 + .279 * v, .0034 + .0030 * (1 - v) ** 6 * u ** 4), 10, 14, face=(0, 0, 1)), 'form')]
    P += [(text('NOTICE OF CLAIM', .0178, (0, .2520, .0037), res=2), 'ink'), (text('Cause of loss', .0110, (-.0610, .1750, .0037)), 'ink')]
    for i, (s, dx) in enumerate((('Fire', .0085), ('Theft', .0115), ('Flood', .0117), ('Act of God', .0225))): x, y = -.0890, .1530 - i * .0165; P += [q(rect(.0095, .0011, x, y + k * .0047)) for k in (-1, 1)] + [q(rect(.0011, .0095, x + k * .0047, y)) for k in (-1, 1)] + [(text(s, .0112, (x + .011 + dx, y, .0037)), 'ink')]
    P += [q(line([(-.0935, .1050), (-.0895, .0995), (-.0800, .1140)], .0022), .0040, 'nib'), q(line([(.010 + i * .0021, .0405 + .0060 * sin(i * 1.3) * (1 - i / 44) + .0024 * sin(i * .53)) for i in range(38)], .0011), .0040, 'nib')]
    return P + [(box(.1120, .0300, .0022, (0, .3030, .0048), .0008), 'steel'), (tube([(x, .3035, .0110) for x in (-.0500, -.0496, 0, .0496, .0500)], [.0062, .0070, .0070, .0070, .0062], 14, smooth=False), 'steel'), (skin(lambda u, v: ((u - .5) * (.108 - .050 * v ** 2), .2850 + .058 * v, .0066 + .0125 * sin(v * 2.2)), 8, 8, thick=.0012), 'steel')] + [(cyl(.0034, .0022, (s * .0400, .2935, .0066), ALONG, n=12, bevel=.0007), 'steel') for s in (-1, 1)]

def fir(base, way, L, droop, seed, bend=(0, 0, 0)):
    r = random.Random(seed); way = Vector(way).normalized(); base = Vector(base); bend = Vector(bend); N, W = [], []; M = 12; UP = Vector((0, 1, 0)); side = way.cross(UP).normalized(); at = lambda t: base + way * L * t + (bend - UP * droop) * L * t * t; P = [(tube([at(i / M) for i in range(M + 1)], [.0062 * (1 - i / M * .82) for i in range(M + 1)], 6, smooth=False), 'bark')]
    def dress(f, l, k):
        n = max(4, int(l / .0045))
        for i in range(n):
            t = (i + r.random() * .6) / n; o = f(t); d = (f(t + .02) - f(t - .02)).normalized(); s = d.cross(UP).normalized(); u = s.cross(d)
            for q, lift in ((s, .15), (-s, .15), (s * .5, 1)) if i % 2 else ((s, .1), (-s, .1)): e = (d * r.uniform(.45, .9) + q * .9 + u * (lift + r.uniform(-.15, .35))).normalized(); m = r.uniform(.021, .031) * k * (1 - .35 * t); w = d * .0018; N.append((o - w, o + w, o + e * m, (q * .55 + Vector((0, .85, .25))).normalized(), r.random()))
    def pile(f, l, k): a = r.uniform(.05, .25); b = min(1, a + r.uniform(.45, .75)); m = max(4, int(l * (b - a) / .014)); R = [.0014 + k * (.0030 + .0052 * abs(rough(i * .7, seed, l * 90))) * sin(pi * (i + .35) / (m + .7)) for i in range(m + 1)]; W.append((tube([f(a + (b - a) * i / m) + UP * (R[i] * .55 + .0015) for i in range(m + 1)], R, 6, smooth=False), 'snow'))
    dress(at, L, 1); pile(at, L, 1.1); K = int(L / .021)
    for j in range(2, K):
        t = j / K; s = side * (1 if j % 2 else -1); l = L * (.50 * (1 - t) ** .8 + .06) * r.uniform(.8, 1.15); o = at(t); d = (way * r.uniform(.62, .85) + s * .85 + UP * r.uniform(-.10, .12)).normalized(); f = lambda q, o=o, d=d, l=l: o + d * l * q - UP * droop * .55 * l * q * q; P.append((tube([f(0), f(.5), f(1)], [.0024, .0018, .0008], 4, smooth=False), 'bark')); dress(f, l, .95)
        if r.random() < .5 and l > .05 and d.y > -.2: pile(f, l, .9)
    return P + W, N

def heap(base, way, L, droop, *_):
    f = lambda t: Vector(base) + Vector(way).normalized() * L * t - Vector((0, droop * L * t * t, 0)); c = next(p for p in map(f, (i / 80 for i in range(81))) if p.y > dune(p.x, p.z) + .003)
    def at(u, v): a = 2 * pi * u; d = .044 * v * (1 + .22 * sin(a * 3 + c.x * 40)); x, z = c.x + cos(a) * d * 1.25, c.z + sin(a) * d; return (x, dune(x, z) + .020 * (1 - v * v) ** 1.4 - .013 * v ** 3, z)
    bm = skin(at, 14, 4, face=(0, 1, 0)); bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-6); return [(bm, 'snow')]

def pick(M, cold=0): return [[*TONE[NAMES[m]], 0][:7] + [cold] for m in M]
def harvest(pieces, cold=0, limit=.62):
    V, N, M, W, T = [], [], [], [], []
    for bm, m in pieces:
        bm.normal_update(); bm.verts.index_update(); bm.faces.index_update(); F = [f.normal.copy() for f in bm.faces]; A = [f.calc_area() for f in bm.faces]; seen, at = {}, {}; worn = [max([0] + [e.calc_face_angle_signed(0) for e in v.link_edges if len(e.link_faces) == 2]) for v in bm.verts]
        for f in bm.faces:
            for l in f.loops:
                s = sum((F[g.index] * A[g.index] for g in l.vert.link_faces if F[g.index].dot(F[f.index]) > limit), Vector()); s = s.normalized() if s.length > 1e-14 else F[f.index]; k = (l.vert.index, *(round(c * 150) for c in s))
                if k not in seen: seen[k] = len(V); s = s if s.length > .5 else Vector((0, 1, 0)); V.append(tuple(l.vert.co)); N.append(tuple(s)); M.append(NAMES.index(m)); W.append(min(1, max(0, (worn[l.vert.index] - .30) / .45)))
                at[l] = seen[k]
        T += [tuple(at[l] for l in t) for t in bm.calc_loop_triangles() if (t[1].vert.co - t[0].vert.co).cross(t[2].vert.co - t[0].vert.co).length > 1e-12]; bm.free()
    TALLY.append(len(T)); return dict(Q=np.array(V, np.float32), N=np.array(N, np.float32), K=np.array(pick(M, cold), np.float32), W=np.array(W, np.float32), T=np.array(T, np.int64))
def needles(L):
    Q, N, W = [], [], []
    for a, b, c, n, r in L: Q += [a, b, c]; N += [n] * 3; W += [0, 0, .5 + r * .5]
    return dict(Q=np.array([tuple(q) for q in Q], np.float32), N=np.array([tuple(n) for n in N], np.float32), K=np.array(pick([NAMES.index('needle')] * len(Q)), np.float32), W=np.array(W, np.float32), T=np.arange(len(Q)).reshape(-1, 3))
def join(D): off = np.cumsum([0] + [len(d['Q']) for d in D]); return {k: np.concatenate([d[k] + (o if k == 'T' else 0) for d, o in zip(D, off)]) for k in D[0]}
def seat(d, M=Matrix()): m = np.array(M, np.float32); return dict(d, P=d['Q'] @ m[:3, :3].T + m[:3, 3], N=d['N'] @ m[:3, :3].T)
def cull(d, slack):
    P = d['P'][d['T']]; n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12; c = P.mean(1); c /= np.linalg.norm(c, axis=1, keepdims=True); keep = ((n * c).sum(1) < slack) | (d['K'][d['T'][:, 0], 5] == NEEDLE); T = d['T'][keep]; ids, inv = np.unique(T, return_inverse=True); return dict({k: v[ids] for k, v in d.items() if k != 'T'}, T=inv.reshape(-1, 3))

at = lambda x, y, z, turned=0, lean=0: Matrix.Translation((x, y, z)) @ Matrix.Rotation(turned, 4, 'Y') @ Matrix.Rotation(lean, 4, 'X'); TOP = SHELF + .0070; CUP = (-.700, TOP, -1.850)
LAID = [(flask, at(-.850, TOP, -1.930, .5)), (cup, at(*CUP, -.45)), (clipboard, at(-.545, TOP + .004, -1.905, 0, -math.radians(64.5))), (pen, at(-.545, TOP + .0070, -1.800)), (handkerchief, at(-.815, TOP - .001, -1.765))]
BOUGHS = [((-1.24, -.430, -1.985), (.44, .206, -.150), .47, .24, 3), ((-1.27, -.425, -1.940), (.30, .195, .020), .28, .20, 21), ((1.32, -.455, -1.700), (-.34, .125, -.250), .44, .20, 5)]
TALLY = []
still = [seat(harvest(ground())), seat(harvest(tarp())), seat(harvest(bipod(), 1))] + [seat(harvest(f()), M) for f, M in LAID]
for (x, y, z), *b in BOUGHS: o = (x, min(y, dune(x, z) - .035), z); P, N = fir(o, *b); still += [seat(harvest(P + heap(o, *b))), seat(needles([n for n in N if n[4] > .05 and n[2].y > dune(n[2].x, n[2].z) - .004]))]
ITEMS = dict(still=(join(still), Matrix(), .22), rifle=(harvest(rifle(), 1), RIFLE, .30), bolt=(harvest(bolt(), 1), RIFLE, 2), case=(harvest(case()), Matrix.Translation((0, 9, 0)), 2)); ITEMS = {k: (seat(d, M) if 'P' not in d else d, s) for k, (d, M, s) in ITEMS.items()}
solid = join([{k: d[k] for k in ('Q', 'P', 'T')} for n, (d, s) in ITEMS.items()]); tree = BVHTree.FromPolygons([tuple(map(float, p)) for p in solid['P']], [tuple(map(int, t)) for t in solid['T']])

def frame(n): n = n / np.linalg.norm(n); a = np.cross(n, (0, 1, 0) if abs(n[1]) < .9 else (1, 0, 0)); a /= np.linalg.norm(a); return a, np.cross(n, a), n
def cone(d, k, spread, squash=1): a, b, n = frame(np.array(d, float)); return [Vector(n + a * cos(i * 2.39996) * math.sqrt((i + .5) / k) * spread + b * sin(i * 2.39996) * math.sqrt((i + .5) / k) * spread * squash).normalized() for i in range(k)]
MOON, HOTEL = cone((-.52, .62, .59), 10, .045), cone((0, .05, -1), 14, .42, .22); DOME = [(math.sqrt((i + .5) / 40), i * 2.39996) for i in range(40)]
def light(p, n):
    a, b, m = frame(n); o = Vector(p + n * .0014); hit = 0
    for r, t in DOME: d = tree.ray_cast(o, Vector(a * cos(t) * r + b * sin(t) * r + m * math.sqrt(1 - r * r)), .32)[3]; hit += (1 - d / .32) ** .6 if d is not None else 0
    return 1 - hit / len(DOME), sum(tree.ray_cast(o, v, 4)[3] is None for v in MOON) / len(MOON), sum(tree.ray_cast(o, v, 4)[3] is None for v in HOTEL) / len(HOTEL)
hdr = dict(items={}, rest=dict(at=REST['at'], yaw=REST['yaw'], pitch=REST['pitch'], pivot=tuple(PIVOT)), port=(-.018, .012, sum(PORT) / 2), cup=(CUP[0], CUP[1] + .045, CUP[2]), muzzle=(0, 0, -.775), spots=[(x, dune(x, z), z) for x, z in ((.300, -1.880), (.245, -1.905), (.345, -1.925), (.268, -1.850), (.215, -1.880), (.322, -1.845))]); acc = {k: [] for k in 'PQNCST'}; v = t = 0
for name, (d, slack) in ITEMS.items():
    d = cull(d, slack); B = np.array([light(p, n) for p, n in zip(d['P'].astype(float), d['N'].astype(float))]) if name != 'case' else np.ones((len(d['P']), 3)); m = np.array(RIFLE)[:3, :3]; own = name != 'still'; P = d['Q'] if own else d['P']; N = d['N'] @ m if name in ('rifle', 'bolt') else d['N']; K = d['K']; hdr['items'][name] = dict(v=[v, len(P)], t=[t, len(d['T'])]); byte = lambda a: np.clip(np.round(a * 255), 0, 255).astype(np.uint8)
    acc['P'].append(P.astype(np.float32)); acc['Q'].append(d['Q'].astype(np.float32)); acc['N'].append(N.astype(np.float32)); acc['C'].append(np.concatenate([byte(np.sqrt(K[:, :3])), byte(K[:, 3:4])], 1)); acc['S'].append(np.concatenate([(K[:, 5:6] + K[:, 6:7] * 32 + K[:, 4:5] * 64 + K[:, 7:8] * 128).astype(np.uint8), byte(d['W'])[:, None], byte(B[:, :2])], 1)); acc['T'].append(np.concatenate([d['T'].astype(np.uint32)], 1)); d['B'] = B; v += len(P); t += len(d['T']); ITEMS[name] = (d, slack); print(name, len(P), 'verts', len(d['T']), 'tris', round(time.time() - T0, 1))
acc['H'] = [np.round(d['B'][:, 2:3] * 255).astype(np.uint8) for d, _ in ITEMS.values()]; print('pieces before hidden faces go', TALLY); size = pack.write(out, hdr, {k: np.concatenate(a) for k, a in acc.items()}); print('PACK perch', v, 'verts', t, 'tris', round(size / 1e6, 2), 'MB', round(time.time() - T0, 1), 's')

if len(args) > 1:
    sc = bpy.context.scene; d = join([{k: x[k] for k in ('Q', 'P', 'T', 'K', 'B')} for n, (x, _) in ITEMS.items() if n != 'case']); me = bpy.data.meshes.new('perch'); me.from_pydata([(p[0], -p[2], p[1]) for p in d['P'].tolist()], [], d['T'].tolist()); lit = d['K'][:, :3] * (d['B'][:, :1] * .55 + d['B'][:, 1:2] * .45); me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.concatenate([lit, np.ones((len(lit), 1))], 1).astype(np.float32).ravel()); me.shade_smooth(); o = bpy.data.objects.new('perch', me); sc.collection.objects.link(o)
    sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'STUDIO'; sc.display.shading.color_type = 'VERTEX'; sc.display.shading.show_cavity = False; sc.display.render_aa = '8'; w = bpy.data.worlds.new('w'); w.color = (.05, .07, .12); sc.world = w; cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.clip_start = .05
    for name, look, fov, size in (('wide', None, 34, (1600, 900)), ('desk', (-.62, -.40, -1.9), 15, (1500, 900)), ('rifle', (.42, -.27, -1.5), 19, (1500, 900)), ('action', (.44, -.24, -1.28), 11, (1500, 900))):
        cam.data.sensor_fit = 'VERTICAL'; cam.data.angle = math.radians(fov); cam.rotation_euler = (Vector((look[0], -look[2], look[1])) if look else Vector((0, 1, 0))).to_track_quat('-Z', 'Y').to_euler(); sc.render.resolution_x, sc.render.resolution_y = size; sc.render.filepath = f'{args[1]}-{name}.png'; bpy.ops.render.render(write_still=True)
