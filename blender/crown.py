"""The Shot Kings crown: the little hand-drawn crown on the bar's boards, made as raised brass strokes.
Renders a transparent still for the ranking page (leader of each board).
  D:/blender/blender.exe -b --factory-startup -P blender/crown.py -- design/kings
"""
import bpy, math, random, sys, os
from mathutils import Vector

OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else 'design/kings'
os.makedirs(OUT, exist_ok=True)
R = random.Random(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def mat_brass():
    m = bpy.data.materials.new('brass'); m.use_nodes = True; nt = m.node_tree; n = nt.nodes; L = nt.links
    b = n['Principled BSDF']; b.inputs['Metallic'].default_value = 1
    tc = n.new('ShaderNodeTexCoord'); noise = n.new('ShaderNodeTexNoise'); noise.inputs['Scale'].default_value = 38; noise.inputs['Detail'].default_value = 9
    L.new(tc.outputs['Object'], noise.inputs['Vector'])
    # fine directional scratches: a stretched noise along the strokes
    mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1, 1, 60); L.new(tc.outputs['Object'], mp.inputs['Vector'])
    scr = n.new('ShaderNodeTexNoise'); scr.inputs['Scale'].default_value = 24; scr.inputs['Detail'].default_value = 4; L.new(mp.outputs['Vector'], scr.inputs['Vector'])
    ao = n.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = .02; ao.samples = 16
    # tarnish in the creases, polish on the edges
    mix = n.new('ShaderNodeMix'); mix.data_type = 'RGBA'
    mix.inputs[6].default_value = (.26, .15, .04, 1); mix.inputs[7].default_value = (.88, .60, .22, 1)
    cr = n.new('ShaderNodeMapRange'); cr.inputs['From Min'].default_value = .55; cr.inputs['From Max'].default_value = 1
    L.new(ao.outputs['AO'], cr.inputs['Value']); L.new(cr.outputs['Result'], mix.inputs['Factor']); L.new(mix.outputs[2], b.inputs['Base Color'])
    rr = n.new('ShaderNodeMapRange'); rr.inputs['To Min'].default_value = .22; rr.inputs['To Max'].default_value = .5
    mx = n.new('ShaderNodeMath'); mx.operation = 'MAXIMUM'; L.new(noise.outputs['Fac'], mx.inputs[0]); L.new(scr.outputs['Fac'], mx.inputs[1])
    L.new(mx.outputs['Value'], rr.inputs['Value']); L.new(rr.outputs['Result'], b.inputs['Roughness'])
    bump = n.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = .08; bump.inputs['Distance'].default_value = .0004
    L.new(scr.outputs['Fac'], bump.inputs['Height']); L.new(bump.outputs['Normal'], b.inputs['Normal'])
    return m

def stroke(name, pts, r, m, sharp=False):
    """A hand-drawn line: the pen wobbles, the stroke swells in the middle and thins at its ends."""
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 8; cu.resolution_u = 24
    cu.use_fill_caps = True
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1)
    for i, (p, bp) in enumerate(zip(pts, sp.bezier_points)):
        j = Vector((R.uniform(-.004, .004), R.uniform(-.002, .002), R.uniform(-.004, .004)))
        bp.co = Vector(p) + j; bp.handle_left_type = bp.handle_right_type = 'VECTOR' if sharp else 'AUTO'
        t = i / max(1, len(pts) - 1); bp.radius = .55 + .45 * math.sin(math.pi * t) + R.uniform(-.06, .06)
    o = bpy.data.objects.new(name, cu); sc.collection.objects.link(o); cu.materials.append(m); return o

def bead(name, c, r, m):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=r, location=c)
    o = bpy.context.object; o.name = name; o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True
    o.scale = (1, .8, 1); return o

brass = mat_brass()
W, H = .30, .19                                  # crown 30 cm wide in model units, the camera frames it
# The band: two wobbly lines with a row of little gems between them, as on the boards.
base_y = 0.
# the band drawn in one go: up the left side, along the top, down the right, back along the bottom
band = [(-W / 2 + .012, 0, base_y + .045), (-W / 2 + .006, 0, base_y + .002), (-.04, 0, base_y - .005), (.05, 0, base_y + .003),
        (W / 2 - .004, 0, base_y), (W / 2, 0, base_y + .044)]
stroke('band', band, .0085, brass, sharp=True)
stroke('band top', [(-W / 2 + .004, 0, base_y + .046), (-.02, 0, base_y + .051), (W / 2 - .002, 0, base_y + .045)], .0075, brass)
for i, x in enumerate((-.09, 0, .09)):
    bead(f'gem{i}', (x, -.004, base_y + .0225), .011 if i != 1 else .014, brass)
# Five points: the middle one tallest, each ending in a small ball.
tips = [(-W / 2, .14), (-.075, .155), (0, .19), (.075, .152), (W / 2, .138)]
vals = [(-.11, .075), (-.037, .085), (.038, .083), (.112, .074)]
line = [(-W / 2, 0, base_y + .045)]
for i, (x, z) in enumerate(tips):
    line.append((x, 0, z))
    if i < len(vals): line.append((vals[i][0], 0, vals[i][1]))
line.append((W / 2, 0, base_y + .044))
stroke('points', line, .009, brass, sharp=True)
for i, (x, z) in enumerate(tips): bead(f'tip{i}', (x, 0, z + .012), .013 if i != 2 else .016, brass)

# A little floor to catch the shadow; the render is transparent.
bpy.ops.mesh.primitive_plane_add(size=3, location=(0, 0, -.012)); fl = bpy.context.object; fl.is_shadow_catcher = True
fl.data.materials.append(bpy.data.materials.new('floor'))

# Light: warm key from the upper left as a broad strip, a narrow burgundy rim from behind, a violet edge on the right,
# and black cards so the brass has something dark to reflect.
def area(name, loc, look, size, power, col, shape='RECTANGLE', sy=None):
    l = bpy.data.lights.new(name, 'AREA'); l.energy = power; l.color = col; l.shape = shape; l.size = size
    if sy: l.size_y = sy
    o = bpy.data.objects.new(name, l); o.location = loc; sc.collection.objects.link(o)
    d = Vector(look) - Vector(loc); o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); return o
area('key', (-.55, -.6, .65), (0, 0, .08), 1.1, 90, (1, .84, .62), 'RECTANGLE', .22)
area('rim', (.15, .7, .3), (0, 0, .1), .5, 70, (1, .18, .16), 'RECTANGLE', .05)
area('edge', (.8, -.1, .2), (0, 0, .1), .3, 25, (.55, .4, 1))
area('top', (0, -.1, 1.2), (0, 0, 0), .8, 25, (1, .9, .75))
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs['Color'].default_value = (.012, .008, .007, 1)

cam = bpy.data.cameras.new('cam'); cam.lens = 85; c = bpy.data.objects.new('cam', cam); sc.collection.objects.link(c); sc.camera = c
c.location = (0, -1.22, .3); c.rotation_euler = (Vector((0, 0, .085)) - c.location).to_track_quat('-Z', 'Y').to_euler()
cam.dof.use_dof = True; cam.dof.focus_distance = 1.24; cam.dof.aperture_fstop = 5.6

sc.render.engine = 'CYCLES'; cy = sc.cycles
try:
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
    for d in p.devices: d.use = d.type == 'OPTIX'
    cy.device = 'GPU'
except Exception: pass
cy.samples = 384; cy.use_denoising = True; cy.adaptive_threshold = .01; cy.max_bounces = 12; cy.glossy_bounces = 6
sc.render.film_transparent = True; sc.render.resolution_x = 768; sc.render.resolution_y = 512; sc.render.resolution_percentage = 100
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Punchy'; sc.view_settings.exposure = -.6
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.color_depth = '16'
sc.render.filepath = os.path.abspath(os.path.join(OUT, 'crown.png'))
bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(os.path.join(OUT, 'crown.blend')))
print('CROWN', sc.render.filepath)
