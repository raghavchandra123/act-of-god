import bpy, bmesh, math, random, json, os
from mathutils import Vector, Matrix
HERE = os.path.dirname(os.path.abspath(__file__)); SPEC = json.load(open(os.path.join(HERE, 'things.json')))
TO_BLENDER = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
PALETTE = dict(walnut=(.10, .045, .02, .35, 0), oak=(.30, .16, .07, .45, 0), ebony=(.012, .01, .01, .12, 0), pine=(.42, .27, .14, .6, 0), gold=(.83, .55, .20, .22, 1), brass=(.70, .47, .20, .28, 1), iron=(.05, .05, .055, .5, 1), steel=(.55, .56, .58, .28, 1), chrome=(.8, .8, .82, .08, 1), copper=(.75, .33, .18, .25, 1),
  glass=(.85, .93, .95, .03, 0), crystal=(.95, .97, 1, .02, 0), mirror=(.95, .95, .95, .02, 1), bulb=(1, .82, .52, .3, 0), wax=(.90, .84, .70, .45, 0), marble=(.82, .80, .76, .18, 0), stone=(.32, .30, .28, .85, 0), plaster=(.75, .70, .62, .8, 0), porcelain=(.88, .90, .93, .1, 0), cobalt=(.03, .09, .35, .12, 0),
  red=(.35, .015, .02, .85, 0), velvet=(.16, .01, .03, .9, 0), green=(.02, .10, .05, .85, 0), navy=(.015, .03, .10, .8, 0), linen=(.82, .79, .72, .9, 0), cream=(.70, .60, .45, .85, 0), leather=(.16, .06, .025, .4, 0), black=(.012, .012, .014, .4, 0), rubber=(.02, .02, .02, .8, 0), white=(.85, .85, .85, .4, 0),
  paper=(.80, .74, .62, .9, 0), leaf=(.03, .12, .035, .6, 0), needle=(.012, .055, .025, .8, 0), petal=(.80, .30, .34, .6, 0), fur=(.09, .045, .02, .95, 0), bone=(.62, .52, .38, .5, 0), ice=(.70, .87, .95, .05, 0), snow=(.90, .93, .97, .8, 0), ember=(1, .28, .04, .6, 0), canvas=(.30, .22, .13, .7, 0), screen=(.02, .025, .03, .1, 0), meat=(.35, .08, .05, .5, 0), bread=(.55, .32, .13, .7, 0), cheese=(.90, .62, .16, .45, 0), choc=(.08, .03, .015, .2, 0), pink=(.80, .32, .42, .6, 0), lime=(.45, .60, .12, .5, 0), orange=(.85, .30, .04, .5, 0), wine=(.18, .005, .02, .05, 0), amber=(.65, .26, .04, .05, 0), bottle=(.012, .045, .018, .06, 0), pane=(.02, .024, .028, .05, 0), readout=(.03, .16, .17, .15, 0), led=(1, .30, .08, .3, 0), tube_red=(1, .16, .08, .3, 0), tube_amber=(1, .55, .14, .3, 0), tube_green=(.25, 1, .35, .3, 0), tube_blue=(.25, .45, 1, .3, 0), neon=(1, .28, .34, .3, 0), uv=(.55, .45, 1, .3, 0), paint_red=(.42, .02, .018, .3, 0), paint_green=(.02, .10, .055, .32, 0), paint_navy=(.02, .045, .14, .32, 0), paint_cream=(.66, .58, .44, .35, 0))
MATS = {}
def mat(n):
    if n not in MATS:
        r, g, b, rough, metal = PALETTE[n]; m = bpy.data.materials.new(n); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = (r, g, b, 1); p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal
        if n in ('glass', 'crystal', 'ice'): p.inputs['Transmission Weight'].default_value = .85
        if n in ('bulb', 'ember'): p.inputs['Emission Color'].default_value = (r, g, b, 1); p.inputs['Emission Strength'].default_value = 6
        MATS[n] = m
    return MATS[n]

def xf(bm, at, rot, scale=(1, 1, 1)):
    m = Matrix.Translation(at) @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[0], 4, 'X') @ Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Diagonal((*scale, 1)); bmesh.ops.transform(bm, matrix=m, verts=bm.verts); return bm
def box(w, h, d, at=(0, 0, 0), bevel=.012, rot=(0, 0, 0), seg=2, taper=1):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: k = taper if v.co.y > 0 else 1; v.co = Vector((v.co.x * w * k, v.co.y * h, v.co.z * d * k))
    if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bevel, w * .4, h * .4, d * .4), segments=seg, affect='EDGES', profile=.5)
    return xf(bm, at, rot)
def lathe(prof, at=(0, 0, 0), rot=(0, 0, 0), n=28, squash=(1, 1, 1), fn=None):
    bm = bmesh.new(); rings = []
    for r, y in prof:
        if r < 1e-5: rings.append([bm.verts.new((0, y, 0))]); continue
        rings.append([bm.verts.new((math.sin(a) * r * (fn(a, y) if fn else 1), y, math.cos(a) * r * (fn(a, y) if fn else 1))) for a in (2 * math.pi * i / n for i in range(n))])
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n; q = [a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]]; q = list(dict.fromkeys(q))
            if len(q) > 2: bm.faces.new(q)
    for r in (rings[0][::-1], rings[-1]):
        if len(r) > 2: bm.faces.new(r)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return xf(bm, at, rot, squash)
def cyl(r, h, at=(0, 0, 0), rot=(0, 0, 0), r2=None, bevel=.006, n=24):
    r2 = r if r2 is None else r2; b = min(bevel, r * .4, max(r2, .002) * .4, h * .4); return lathe([(r - b, -h / 2), (r, -h / 2 + b), (r2, h / 2 - b), (max(r2 - b, 0), h / 2)], at, rot, n)
def ball(r, at=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), sub=3, lump=0, seed=1):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r); rnd = random.Random(seed); o = [rnd.uniform(0, 9) for _ in range(3)]
    if lump:
        for v in bm.verts: p = v.co / r; v.co *= 1 + lump * (math.sin(p.x * 3.1 + o[0]) * math.sin(p.y * 2.7 + o[1]) + .5 * math.sin(p.z * 5.3 + o[2]) * math.sin(p.x * 4.9 + o[1]))
    return xf(bm, at, rot, scale)
def curve(pts, r, k=5):
    P = [Vector((*p, q)) for p, q in zip(pts, r)]; P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]; out = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]
        for j in range(k): t = j / k; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out.append(P[-2]); return [v.xyz for v in out], [max(v.w, .0004) for v in out]
def tube(pts, r, n=8, close=False, smooth=None):
    P = [Vector(p) for p in pts]; R = list(r) if isinstance(r, (list, tuple)) else [r] * len(P)
    if smooth is None: smooth = 2 < len(P) < 9 and not close
    if smooth: P, R = curve(P, R)
    bm = bmesh.new(); rings = []; up = Vector((0, 1, 0)) if abs((P[1] - P[0]).normalized().y) < .9 else Vector((1, 0, 0)); L = len(P)
    for i, p in enumerate(P):
        t = (P[(i + 1) % L] - P[i - 1]) if close else (P[min(i + 1, L - 1)] - P[max(i - 1, 0)]); t.normalize(); s = t.cross(up); s = s.normalized() if s.length > 1e-4 else Vector((1, 0, 0)); up = s.cross(t).normalized(); rings.append([bm.verts.new(p + (s * math.cos(a) + up * math.sin(a)) * max(R[i], .0004)) for a in (2 * math.pi * k / n for k in range(n))])
    for a, b in list(zip(rings, rings[1:])) + ([(rings[-1], rings[0])] if close else []):
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    if not close: bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return bm
def ring(R, r, at=(0, 0, 0), rot=(0, 0, 0), n=36, m=8, squash=(1, 1, 1)): return xf(tube([(math.sin(a) * R, 0, math.cos(a) * R) for a in (2 * math.pi * i / n for i in range(n))], r, m, True), at, rot, squash)
def sheet(fn, nu, nv, thick=.006):
    bm = bmesh.new(); g = [[bm.verts.new(fn(u / nu, v / nv)) for v in range(nv + 1)] for u in range(nu + 1)]
    for u in range(nu):
        for v in range(nv): bm.faces.new((g[u][v], g[u + 1][v], g[u + 1][v + 1], g[u][v + 1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=thick); return bm
def drape(w, h, folds=7, depth=.06, at=(0, 0, 0), gather=1., seed=0):
    def f(u, v): a = u * folds * 2 * math.pi + seed; k = .45 + .55 * v; x = (u - .5) * w * (1 - (1 - gather) * math.sin(v * math.pi) ** 2); return (at[0] + x + math.sin(a * 2 + 1) * .008, at[1] + h / 2 - v * h, at[2] + math.sin(a) * depth * k + math.sin(a * .5 + 2) * depth * .3)
    return sheet(f, folds * 10, 14)
def leaf(L, w, at, yaw, pitch, bend=.6):
    c, s = math.cos(yaw), math.sin(yaw)
    def f(u, v): a = pitch - bend * v; r = L * v; x = (u - .5) * w * math.sin(min(v * 1.08, 1) * math.pi) ** .8; y = math.sin(a) * r + .02 * abs(u - .5) * L; z = math.cos(a) * r; return (at[0] + x * c + z * s, at[1] + y, at[2] - x * s + z * c)
    return sheet(f, 2, 6, .002)
def spin(n, fn, off=0): return [g for i in range(n) for g in fn(off + 2 * math.pi * i / n, i)]

MODELS = {}
def model(name):
    def w(f): MODELS[name] = f; return f
    return w
PAINTED, PAINT = set('boiler generator steam_press fuse_box hotel_sign snow_cannon snowmobile cable_car patio_heater fire_alarm fire_extinguisher fire_blanket gas_hob meat_slicer walk_in_freezer cooking_oil_drum water_heater jukebox snow_groomer fire_ladder clay_trap floor_polisher'.split()), dict(red='paint_red', green='paint_green', navy='paint_navy')
def build(name):
    want = SPEC[name]; got = MODELS[name](*want['size']); missing = [p for p in want['parts'] if p not in got]; extra = [p for p in got if p not in want['parts']]
    if missing or extra: raise SystemExit(f'{name}: missing parts {missing}, unknown parts {extra}')
    root = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(root); lo, hi = Vector((9e9,) * 3), Vector((-9e9,) * 3); tris = 0
    for part, pieces in got.items():
        me = bpy.data.meshes.new(f'{name}|{part}'); out = bmesh.new(); slots = []
        for bm, m in pieces:
            if name in PAINTED: m = PAINT.get(m, m)
            if m not in slots: slots.append(m)
            for f in bm.faces: f.material_index = slots.index(m); f.smooth = True
            tmp = bpy.data.meshes.new('tmp'); bm.to_mesh(tmp); bm.free(); out.from_mesh(tmp); bpy.data.meshes.remove(tmp)
        for v in out.verts: lo = Vector(map(min, lo, v.co)); hi = Vector(map(max, hi, v.co))
        bmesh.ops.transform(out, matrix=TO_BLENDER, verts=out.verts); out.to_mesh(me); out.free(); me.set_sharp_from_angle(angle=math.radians(38)); [me.materials.append(mat(s)) for s in slots]; me.calc_loop_triangles(); tris += len(me.loop_triangles)
        o = bpy.data.objects.new(f'{name}|{part}', me); o.parent = root; bpy.context.collection.objects.link(o)
    size = hi - lo; mid = (hi + lo) / 2; bad = [i for i in range(3) if abs(size[i] - want['size'][i]) > max(.12, want['size'][i] * .2) or abs(mid[i]) > max(.08, want['size'][i] * .12)]
    if bad: print(f'SIZE {name}: is {tuple(round(v, 2) for v in size)} centred {tuple(round(v, 2) for v in mid)}, wants {want["size"]}')
    return root, tris
