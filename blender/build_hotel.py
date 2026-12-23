import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy; bpy.ops.wm.read_factory_settings(use_empty=True)
import hotel; from kit import *
out = sys.argv[sys.argv.index('--') + 1]; shot = sys.argv[sys.argv.index('--') + 2]
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_texcoords=False, export_animations=False)
sc = bpy.context.scene; cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); cam.data.lens = 60; cam.location = (-2, -112, 26); cam.rotation_euler = (Vector((-2, 0, 5.5)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); sc.camera = cam
for x, y, e in [(-35, 3, 250), (-24, 3.6, 500), (-11, 3.6, 700), (3.5, 6.5, 1300), (16, 3.6, 500), (27, 3.6, 500), (-23, 8, 400), (-10.5, 8, 400), (16.5, 8, 400), (28, 8, 400)]: l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'AREA')); l.data.energy = e; l.data.size = 5; l.data.color = (1, .68, .38); l.location = (x, 5, y); sc.collection.objects.link(l)
s = bpy.data.objects.new('m', bpy.data.lights.new('m', 'SUN')); s.data.energy = .8; s.data.color = (.55, .7, 1); s.rotation_euler = (.8, .3, .5); sc.collection.objects.link(s)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.05, .09, .19, 1); sc.render.resolution_x = 1900; sc.render.resolution_y = 760; sc.render.engine = 'BLENDER_EEVEE' if 'BLENDER_EEVEE' in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items else 'BLENDER_EEVEE_NEXT'; sc.eevee.taa_render_samples = 24; sc.view_settings.view_transform = 'AgX'; sc.render.filepath = shot; bpy.ops.render.render(write_still=True)
