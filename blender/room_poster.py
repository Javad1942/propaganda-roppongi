"""The still that stands in for the 3D room (no WebGL, data saver): Cycles, from the same place the page's camera rests.
  D:/blender/blender.exe -b design/room/room.blend -P blender/room_poster.py -- [--spp 256] [--w 2400] [--h 1350]
Writes design/room/web/poster.png"""
import bpy, math, re, sys
from pathlib import Path
from mathutils import Vector
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(k, d): return ARGS[ARGS.index(k) + 1] if k in ARGS else d
S = bpy.context.scene; ROOT = Path.cwd()
prefs = bpy.context.preferences.addons['cycles'].preferences
for kind in ('OPTIX', 'CUDA'):
    try:
        prefs.compute_device_type = kind; prefs.get_devices()
        for d in prefs.devices: d.use = d.type == kind
        S.cycles.device = 'GPU'; break
    except Exception as e: print(kind, e)
# the page's resting view (room3d.js HOME), in Blender's axes
# homeFor(aspect) for a wide screen: the closest distance that keeps every corner of the room inside 92% of the frame
from bpy_extras.object_utils import world_to_camera_view
target = Vector((4.9, 5.1, .2)); az = -2.66; el = .96
OUTLINE = [(0, 0), (8.4, 0), (8.4, 6.65), (9.6, 6.8), (9.6, 11.65), (7.05, 11.65), (7.05, 8.1), (0, 8.1)]
CORNERS = [Vector((x, y, z)) for x, y in OUTLINE for z in (0, 1.1)]
cd = bpy.data.cameras.new('poster'); cd.sensor_fit = 'VERTICAL'; cd.angle_y = math.radians(40); cd.clip_start = .1; cd.clip_end = 60
cam = bpy.data.objects.new('poster', cd); S.collection.objects.link(cam); S.camera = cam
S.render.resolution_x = int(arg('--w', '2400')); S.render.resolution_y = int(arg('--h', '1350')); S.render.resolution_percentage = 100
def place(d):
    cam.location = target + d * Vector((math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), math.sin(el)))
    cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler(); bpy.context.view_layer.update()
def fits(d):
    place(d)
    return all(abs(q.x * 2 - 1) < .92 and abs(q.y * 2 - 1) < .92 and q.z > 0 for q in (world_to_camera_view(S, cam, c) for c in CORNERS))
lo, hi = 4, 40
for _ in range(20):
    mid = (lo + hi) / 2
    if fits(mid): hi = mid
    else: lo = mid
place(hi); cam_p = cam.location.copy(); print('POSTER dist', round(hi, 3))
# walls between the camera and the room step aside, with whatever hangs on them, as on the page
segs = {}
for o in bpy.data.objects:
    if re.fullmatch(r'wall\d\d', o.name):
        bb = [o.matrix_world @ Vector(c) for c in o.bound_box]; side = o['side']
        lo = Vector((min(v.x for v in bb), min(v.y for v in bb))); hi = Vector((max(v.x for v in bb), max(v.y for v in bb)))
        line = (lo.x if side == '-x' else hi.x) if side in ('+x', '-x') else (lo.y if side == '-y' else hi.y)
        out = {'+x': line - cam_p.x, '-x': cam_p.x - line, '+y': line - cam_p.y, '-y': cam_p.y - line}[side]
        segs[o.name] = (side, line, lo, hi, out > 0)
def centre(o): return o.matrix_world @ (sum((Vector(c) for c in o.bound_box), Vector()) / 8)
cut = {k for k, v in segs.items() if v[4]}
for o in bpy.data.objects:
    m = re.match(r'w(\d+)[a-z]', o.name)
    if o.name in cut or (m and 'wall%02d' % int(m.group(1)) in cut): o.hide_render = True; continue
    cs = [c.name for c in o.users_collection]
    if any(c.startswith('wall_') for c in cs) and not re.fullmatch(r'wall\d\d', o.name) and not m: o.hide_render = True   # the window wall's glass and frames
    if any(c in ('decor', 'neon') for c in cs) and o.type in ('MESH', 'CURVE', 'FONT'):
        c = centre(o)
        for k in cut:
            side, line, lo, hi, _ = segs[k]
            near = abs((c.x if side in ('+x', '-x') else c.y) - line) < .3
            span = lo.y - .05 <= c.y <= hi.y + .05 if side in ('+x', '-x') else lo.x - .05 <= c.x <= hi.x + .05
            if near and span: o.hide_render = True
for name in ('street',): bpy.data.objects[name].hide_render = True
bpy.data.collections['ceiling'].hide_render = True
S.world.color = (0, 0, 0)
S.cycles.samples = int(arg('--spp', '256')); S.cycles.use_denoising = True
S.render.resolution_x = int(arg('--w', '2400')); S.render.resolution_y = int(arg('--h', '1350')); S.render.resolution_percentage = 100
S.view_settings.exposure = 1.55; S.render.image_settings.file_format = 'PNG'
S.render.filepath = str(ROOT / 'design/room/web/poster.png'); bpy.ops.render.render(write_still=True)
