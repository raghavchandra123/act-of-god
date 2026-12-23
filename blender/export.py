import sys, os, json, math, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import bpy; bpy.ops.wm.read_factory_settings(use_empty=True)
import numpy as np, importlib, pack, kit
from kit import *
args = sys.argv[sys.argv.index('--') + 1:]; what, out = args[0], args[1]; T0 = time.time(); FLIP = np.array(((1, 0, 0), (0, 0, 1), (0, -1, 0)), np.float32)

def merge(name, objs):
    me = bpy.data.meshes.new(name); bm = bmesh.new(); part = bm.faces.layers.int.new('part'); surf = bm.faces.layers.int.new('surf')
    for k, o in enumerate(objs):
        n = len(bm.faces); bm.from_mesh(o.data); bm.faces.ensure_lookup_table(); ids = [SURF.index(m.name) for m in o.data.materials]
        for f in bm.faces[n:]: f[part] = k; f[surf] = ids[f.material_index]; f.material_index = 0; f.smooth = True
    bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.to_mesh(me); bm.free(); me.set_sharp_from_angle(angle=math.radians(38)); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    for q in objs: bpy.data.objects.remove(q)
    me.materials.append(BAKE); me.color_attributes.new('ao', 'BYTE_COLOR', 'CORNER'); return o

def arrays(o):
    me = o.data; L = len(me.loops); vi = np.empty(L, np.int32); me.loops.foreach_get('vertex_index', vi); P = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3) @ FLIP.T; N = np.empty(L * 3, np.float32); me.corner_normals.foreach_get('vector', N); N = N.reshape(-1, 3) @ FLIP.T
    A = np.empty(L * 4, np.float32); me.color_attributes['ao'].data.foreach_get('color', A); A = A.reshape(-1, 4)[:, 0]; F_ = len(me.polygons); part = np.empty(F_, np.int32); surf = np.empty(F_, np.int32); me.attributes['part'].data.foreach_get('value', part); me.attributes['surf'].data.foreach_get('value', surf); part = np.repeat(part, 3); surf = np.repeat(surf, 3)
    n8 = np.round(N * 127).astype(np.int8); key = np.stack([vi, n8[:, 0].astype(np.int32) * 65536 + n8[:, 1].astype(np.int32) * 256 + n8[:, 2], part * 256 + surf], 1); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); ao = np.bincount(inv, A) / np.bincount(inv)
    T = inv.reshape(-1, 3).astype(np.uint32); seen = np.full(len(first), -1, np.int64); u, ix = np.unique(T.reshape(-1), return_index=True); order = u[np.argsort(ix)]; seen[order] = np.arange(len(order)); first, ao, T = first[order], ao[order], seen[T].astype(np.uint32)
    return P[vi[first]], np.pad(n8[first], ((0, 0), (0, 1))), np.stack([surf[first], part[first], np.clip(np.round(ao * 255), 0, 255).astype(np.int32), 0 * part[first]], 1).astype(np.uint8), T

objs = []
if what == 'things':
    for m in args[2].split(','): importlib.import_module(m)
    names = [n for n in SPEC if n in MODELS]; missing = [n for n in SPEC if n not in MODELS]
else: import hotel; names = list(hotel.OUT)
SURF = list(kit.PALETTE); BAKE = bpy.data.materials.new('bake')
for i, n in enumerate(names):
    if what == 'things': root, _ = build(n); kids = [next(c for c in root.children if c.name.split('|')[1].split('.')[0] == p) for p in SPEC[n]['parts']]; o = merge(n, kids); bpy.data.objects.remove(root); o.location = ((i % 13) * 60, (i // 13) * 60, 0)
    else: o = merge(n, [bpy.data.objects['hotel|' + n]])
    objs.append(o)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 24; w = bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = .45 if what == 'things' else 1.6; sc.render.bake.target = 'VERTEX_COLORS'
for o in objs: o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.bake(type='AO')
hdr = {'surfaces': [[n, *kit.PALETTE[n]] for n in SURF], 'items': {}}; acc = {k: [] for k in 'PNST'}; v = t = 0
for n, o in zip(names, objs):
    P, N, S, T = arrays(o); size = np.abs(P).max() if what == 'things' else max(60., float(np.abs(P).max())); hdr['items'][n] = dict(v=[v, len(P)], t=[t, len(T)], scale=float(size), parts=SPEC[n]['parts'] if what == 'things' else [n]); acc['P'].append((P / size).astype(np.float32)); acc['N'].append(N); acc['S'].append(S); acc['T'].append(T); v += len(P); t += len(T)
size = pack.write(out, hdr, {k: np.concatenate(a) for k, a in acc.items()}); print('PACK', what, len(names), 'items', v, 'verts', t, 'tris', round(size / 1e6, 2), 'MB', round(time.time() - T0, 1), 's', 'ao', round(float(np.concatenate(acc['S'])[:, 2].mean() / 255), 2), 'missing', len(missing) if what == 'things' else 0)
