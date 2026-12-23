import sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy; bpy.ops.wm.read_factory_settings(use_empty=True)
import kit; from kit import *; import importlib
args = sys.argv[sys.argv.index('--') + 1:]; mode, mods, out = args[0], args[1].split(','), args[2]
for m in mods: importlib.import_module(m)
names = list(MODELS) if len(args) < 4 else args[3].split(','); total = 0; roots = []
for n in names: r, t = build(n); total += t; roots.append((n, r))
print(f'BUILT {len(names)} models, {total} triangles, {len(SPEC) - len(MODELS)} kinds not modelled yet')
if mode == 'export': bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_apply=True, export_texcoords=False, export_animations=False)
else:
    cols = math.ceil(math.sqrt(len(roots) * 1.7)); rows = math.ceil(len(roots) / cols); cell = 2.0
    for i, (n, r) in enumerate(roots): s = 1.62 / max(SPEC[n]['size']); r.scale = (s, s, s); r.rotation_euler = (0, 0, -.45); r.location = ((i % cols - (cols - 1) / 2) * cell, 0, ((rows - 1) / 2 - i // cols) * cell)
    sc = bpy.context.scene; cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); cam.data.type = 'ORTHO'; cam.data.ortho_scale = max(cols, rows * 1.0) * cell; cam.location = (0, -20, 5); cam.rotation_euler = (math.radians(76), 0, 0); sc.camera = cam
    for loc, e, sz, c in (((-6, -9, 9), 1500, 5, (1, .86, .68)), ((9, -7, 4), 700, 6, (.65, .8, 1)), ((0, 8, 8), 900, 6, (1, 1, 1))): l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'AREA')); l.data.energy = e; l.data.size = sz; l.data.color = c; l.location = loc; l.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(l)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.10, .105, .12, 1); sc.render.resolution_x = 1800; sc.render.resolution_y = int(1800 * rows / cols); sc.render.engine = 'BLENDER_EEVEE' if 'BLENDER_EEVEE' in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items else 'BLENDER_EEVEE_NEXT'; sc.eevee.taa_render_samples = 24; sc.view_settings.view_transform = 'AgX'; sc.render.filepath = out; bpy.ops.render.render(write_still=True)
