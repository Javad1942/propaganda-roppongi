"""Turns design/room/room.blend into what the tables page loads: geometry in parts, three baked light atlases, the bottle wall as a card.
Each bookable unit is its own part so the page can light it. Lighting is baked with Cycles (diffuse, gloss and emission), denoised,
and saved through the scene's AgX view so the page shows exactly what Cycles saw.
  D:/blender/blender.exe -b design/room/room.blend -P blender/room_web.py -- [--res 4096] [--spp 256] [--seatres 2048] [--poster]
Writes design/room/web/*.png and preview/assets/room/room.bin, room.json"""
import bpy, bmesh, math, json, sys, time
import numpy as np
from pathlib import Path
from mathutils import Vector, Matrix

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(k, d): return ARGS[ARGS.index(k) + 1] if k in ARGS else d
RES = int(arg('--res', '4096')); SEATRES = int(arg('--seatres', str(RES // 2))); SPP = int(arg('--spp', '256'))
ROOT = Path.cwd(); WEB = ROOT / 'design/room/web'; WEB.mkdir(parents=True, exist_ok=True)
OUT = ROOT / 'preview/assets/room'; OUT.mkdir(parents=True, exist_ok=True)
S = bpy.context.scene; T0 = time.time()
def log(*a): print(f'[{time.time() - T0:7.1f}s]', *a, flush=True)
S.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
for kind in ('OPTIX', 'CUDA'):
    try:
        prefs.compute_device_type = kind; prefs.get_devices()
        for d in prefs.devices: d.use = d.type == kind
        S.cycles.device = 'GPU'; break
    except Exception as e: print(kind, e)
S.view_settings.exposure = float(arg('--exposure', '1.35'))

# The mirror ball's dots move on the page, so none are baked.
bpy.data.collections['dots'].hide_render = True

# ---------------------------------------------------------------- which object goes where
UNITS = {f'B{i}': [f'S_B{i}'] for i in range(1, 10)}
UNITS.update({'A': ['S_A1', 'S_A2'], 'W1': ['T_W1', 'S_W1a', 'S_W1b'], 'W2': ['T_W2', 'S_W2a', 'S_W2b'],
              'G1': ['T_G1', 'S_G1a', 'S_G1b', 'BQ_G1N', 'BQ_G1E'], 'G2': ['T_G2', 'S_G2a'],
              'G3': ['T_G3', 'S_G3a', 'S_G3b', 'S_G3c', 'BQ_GE3'], 'G4': ['T_G4', 'S_G4a', 'S_G4b', 'S_G4c', 'BQ_GE4'], 'G5': ['T_G5', 'S_G5a', 'S_G5b', 'BQ_GE5'],
              'V12': ['T_V1', 'T_V2', 'S_V2a', 'S_V2b', 'BQ_V1L', 'BQ_V1B', 'BQ_V1R', 'BQ_VE2'], 'V3': ['T_V3', 'S_V3a', 'S_V3b', 'S_V3c', 'BQ_VE3'], 'J1': ['T_J1']})
SHELF = (1.94, 7.7, .955, 5.07, 8.12, 2.46)   # the bottle wall, replaced by a rendered card
def inside(ob, box):
    p = ob.matrix_world.translation if ob.type != 'MESH' else ob.matrix_world @ (sum((Vector(c) for c in ob.bound_box), Vector()) / 8)
    return box[0] <= p.x <= box[3] and box[1] <= p.y <= box[4] and box[2] <= p.z <= box[5]
GLASSY = ('glass', 'window glass', 'bottle', 'labels')
def glassy(ob):
    return ob.type == 'MESH' and ob.data.materials and all(m and (m.name.startswith(GLASSY)) for m in ob.data.materials)

def tree(ob):
    yield ob
    for c in ob.children: yield from tree(c)

# Wall segments: the black core 'wallNN' knows its side; finishes 'wN...' and anything hung within 30 cm of it go with it
import re
WALLSEG = {}
for o in bpy.data.objects:
    m_ = re.fullmatch(r'wall(\d\d)', o.name)
    if m_:
        bb = [o.matrix_world @ Vector(c) for c in o.bound_box]; lo = Vector((min(v.x for v in bb), min(v.y for v in bb), 0)); hi = Vector((max(v.x for v in bb), max(v.y for v in bb), 0))
        side = o['side']; line = (lo.x if side == '-x' else hi.x) if side in ('+x', '-x') else (lo.y if side == '-y' else hi.y)
        WALLSEG['wall' + m_.group(1)] = {'side': side, 'line': round(line, 3), 'lo': lo, 'hi': hi}
def hung(o):
    c = o.matrix_world @ (sum((Vector(c) for c in o.bound_box), Vector()) / 8) if o.type == 'MESH' else o.matrix_world.translation
    for k, w in WALLSEG.items():
        if w['side'] in ('+x', '-x'):
            if abs(c.x - w['line']) < .3 and w['lo'].y - .05 <= c.y <= w['hi'].y + .05: return k
        elif abs(c.y - w['line']) < .3 and w['lo'].x - .05 <= c.x <= w['hi'].x + .05: return k
    return None

owner = {}
for u, names in UNITS.items():
    for n in names:
        for o in tree(bpy.data.objects[n]): owner[o.name] = 'u:' + u
for o in bpy.data.objects:
    if o.name in owner or o.type not in ('MESH', 'CURVE', 'FONT'): continue
    cs = [c.name for c in o.users_collection]
    if o.name == 'street': owner[o.name] = 'street'
    elif glassy(o) or 'bottles' in cs: owner[o.name] = None
    elif 'dots' in cs or 'cameras' in cs or 'lights' in cs: owner[o.name] = None
    elif inside(o, SHELF) and 'backbar' in cs: owner[o.name] = None   # on the card
    elif re.fullmatch(r'wall\d\d', o.name): owner[o.name] = o.name
    elif re.match(r'w\d+[a-z]', o.name): owner[o.name] = 'wall%02d' % int(re.match(r'w(\d+)', o.name).group(1))
    elif any(c.startswith('wall_') for c in cs): owner[o.name] = 'window'
    elif any(c in ('decor', 'neon') for c in cs) and hung(o) and o.name not in ('ice machine',): owner[o.name] = hung(o)
    elif o.name in ('floor', 'vip platform', 'vip step'): owner[o.name] = 'floor'
    elif 'ceiling' in cs: owner[o.name] = 'ceiling'
    elif 'seating' in cs: owner[o.name] = 'seats'
    else: owner[o.name] = 'fixtures'
ATLAS = lambda part: 'seat' if part.startswith('u:') or part == 'seats' else 'shell' if part in ('floor', 'ceiling', 'window') or part.startswith('wall') else 'fix'

# ---------------------------------------------------------------- bake copies: one joined mesh per part, originals hidden from render
dg = bpy.context.evaluated_depsgraph_get()
groups = {}
for name, part in owner.items():
    if part: groups.setdefault(part, []).append(bpy.data.objects[name])
parts = {}
bake_col = bpy.data.collections.new('bake'); S.collection.children.link(bake_col)
for part, obs in sorted(groups.items()):
    bm = bmesh.new(); mats = []; uvname = 'uv'
    for ob in obs:
        if ob.hide_render or any(c.hide_render for c in ob.users_collection): continue
        try: me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
        except RuntimeError: log('no geometry', ob.name); continue
        if len(me.polygons) > 4000: log('heavy', ob.name, len(me.polygons))
        me.transform(ob.matrix_world)
        if ob.matrix_world.determinant() < 0: me.flip_normals()
        remap = []
        for m in me.materials:
            if m not in mats: mats.append(m)
            remap.append(mats.index(m))
        if not me.uv_layers: me.uv_layers.new(name='uv')
        me.uv_layers[0].name = 'uv'
        b2 = bmesh.new(); b2.from_mesh(me)
        for f in b2.faces: f.material_index = remap[f.material_index] if remap else 0
        tmp = bpy.data.meshes.new('tmp'); b2.to_mesh(tmp); b2.free(); bm.from_mesh(tmp); bpy.data.meshes.remove(tmp); bpy.data.meshes.remove(me)
        ob.hide_render = True
    if not bm.faces: bm.free(); continue
    me = bpy.data.meshes.new('P ' + part); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    o = bpy.data.objects.new('P ' + part, me); bake_col.objects.link(o); parts[part] = o
    log('part', part, len(me.polygons), 'faces')

# ---------------------------------------------------------------- UVs: every atlas packed with one texel density
def unwrap(obs, margin):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        lay = o.data.uv_layers.get('bake') or o.data.uv_layers.new(name='bake'); o.data.uv_layers.active = lay
        o.data.uv_layers['uv'].active_render = True; o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=margin, area_weight=0., correct_aspect=True, scale_to_bounds=False)
    bpy.ops.uv.pack_islands(margin=margin, rotate=True, shape_method='CONCAVE')
    bpy.ops.object.mode_set(mode='OBJECT')

ATLASES = {}
for part, o in parts.items():
    if part != 'street': ATLASES.setdefault(ATLAS(part), []).append(o)
for name, obs in ATLASES.items():
    unwrap(obs, .0025 if name != 'seat' else .004); log('unwrapped', name, len(obs))

# ---------------------------------------------------------------- bake, denoise, save through the view transform
S.cycles.samples = SPP; S.cycles.use_denoising = False; S.render.bake.margin = 16; S.render.bake.margin_type = 'EXTEND'
S.cycles.sample_clamp_indirect = 6
comp = bpy.data.node_groups.new('denoise', 'CompositorNodeTree'); comp.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
cn_img = comp.nodes.new('CompositorNodeImage'); cn_dn = comp.nodes.new('CompositorNodeDenoise'); cn_out = comp.nodes.new('NodeGroupOutput')
comp.links.new(cn_img.outputs['Image'], cn_dn.inputs['Image']); comp.links.new(cn_dn.outputs['Image'], cn_out.inputs[0])
try: cn_dn.inputs['HDR'].default_value = True
except Exception: pass
cam = bpy.data.objects.new('bake cam', bpy.data.cameras.new('bake cam')); S.collection.objects.link(cam); cam.location = (0, 0, 50)

def bake(name, obs, res):
    img = bpy.data.images.new('bake ' + name, res, res, float_buffer=True, alpha=False)
    mats = {m for o in obs for m in o.data.materials if m}
    for m in mats:
        nt = m.node_tree; n = nt.nodes.get('BAKE') or nt.nodes.new('ShaderNodeTexImage'); n.name = 'BAKE'; n.image = img; nt.nodes.active = n
        n.select = True
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.bake(type='COMBINED', pass_filter={'DIRECT', 'INDIRECT', 'DIFFUSE', 'GLOSSY', 'TRANSMISSION', 'EMIT'}, margin=16, use_clear=True)
    log('baked', name, res)
    raw = WEB / f'{name}.exr'; img.filepath_raw = str(raw); img.file_format = 'OPEN_EXR'; img.save()
    # denoise: render an empty frame whose compositor shows the baked image through OIDN
    keep = (S.render.engine, S.render.resolution_x, S.render.resolution_y, S.render.resolution_percentage, S.camera)
    S.render.engine = 'BLENDER_WORKBENCH'; S.render.resolution_x = S.render.resolution_y = res; S.render.resolution_percentage = 100; S.camera = cam
    cn_img.image = img; S.compositing_node_group = comp; S.render.use_compositing = True
    hidden = [c for c in S.collection.children if not c.hide_render]
    for c in hidden: c.hide_render = True
    bpy.ops.render.render()
    for c in hidden: c.hide_render = False
    rr = bpy.data.images['Render Result']; png = WEB / f'{name}.png'
    S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_depth = '8'
    rr.save_render(str(png), scene=S)
    S.render.engine, S.render.resolution_x, S.render.resolution_y, S.render.resolution_percentage, S.camera = keep
    S.compositing_node_group = None
    for m in mats: m.node_tree.nodes.remove(m.node_tree.nodes['BAKE'])
    log('saved', png.name)

for name, obs in ATLASES.items():
    bake(name, obs, SEATRES if name == 'seat' else RES)

# ---------------------------------------------------------------- the bottle wall, rendered straight on through the shelves' front
def card():
    cd = bpy.data.cameras.new('card'); cd.type = 'ORTHO'; w = SHELF[3] - SHELF[0]; h = SHELF[5] - SHELF[2]; cd.ortho_scale = w; cd.clip_start = .02; cd.clip_end = 2
    c = bpy.data.objects.new('card cam', cd); S.collection.objects.link(c); c.location = ((SHELF[0] + SHELF[3]) / 2, 7.45, (SHELF[2] + SHELF[5]) / 2); c.rotation_euler = (math.pi / 2, 0, 0)
    for o in bpy.data.objects:
        if owner.get(o.name, 1) is None and o.type in ('MESH', 'CURVE', 'FONT') and inside(o, SHELF): o.hide_render = False
    for o in bake_col.objects: o.hide_render = True
    S.camera = c; S.render.resolution_x = 2048; S.render.resolution_y = round(2048 * h / w); S.render.resolution_percentage = 100
    S.cycles.samples = max(64, SPP); S.cycles.use_denoising = True; S.render.use_compositing = False
    S.render.image_settings.file_format = 'PNG'; S.render.filepath = str(WEB / 'bottles.png'); bpy.ops.render.render(write_still=True)
    for o in bake_col.objects: o.hide_render = False
    log('card rendered')
card()

# ---------------------------------------------------------------- export: positions int16 over the room's box, bake uvs uint16, uint32 indices
CEN = Vector((4.8, 5.4, 1.2)); EXT = 8.5
blob = bytearray(); info = {'centre': list(CEN), 'extent': EXT, 'parts': {}, 'atlases': {}}
def put(a):
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob.extend(a.tobytes()); return [o, int(a.size)]
def export(part, ob, layer):
    me = ob.data; me.calc_loop_triangles(); uv = me.uv_layers[layer].data
    key = {}; P, U, I = [], [], []
    for t in me.loop_triangles:
        for li in t.loops:
            v = me.vertices[me.loops[li].vertex_index].co; u = uv[li].uv
            k = (round(v.x, 4), round(v.y, 4), round(v.z, 4), round(u.x, 5), round(u.y, 5))
            if k not in key: key[k] = len(P); P.append(v[:]); U.append(u[:])
            I.append(key[k])
    p = (np.array(P) - np.array(CEN)) / EXT; assert abs(p).max() <= 1, (part, abs(p).max())
    u = np.array(U); lo, hi = u.min(0), u.max(0)
    if layer == 'uv': u = (u - lo) / np.maximum(hi - lo, 1e-6)  # the street keeps its own picture
    P_ = np.array(P); c = (P_.min(0) + P_.max(0)) / 2
    extra = {'side': WALLSEG[part]['side'], 'line': WALLSEG[part]['line']} if part in WALLSEG else {'side': '+y', 'line': 0.} if part == 'window' else {}
    info['parts'][part] = {**extra, 'atlas': 'street' if part == 'street' else ATLAS(part), 'pos': put((p * 32767).round().astype('<i2')),
                           'uv': put((np.clip(u, 0, 1) * 65535).round().astype('<u2')), 'ix': put(np.array(I, '<u4')),
                           'min': [round(x, 3) for x in P_.min(0)], 'max': [round(x, 3) for x in P_.max(0)], 'centre': [round(x, 3) for x in c]}
    log('export', part, len(P), 'verts', len(I) // 3, 'tris')
for part, o in sorted(parts.items()): export(part, o, 'uv' if part == 'street' else 'bake')
x0, y0, z0, x1, y1, z1 = SHELF
info['card'] = {'min': [x0 + .05, 7.77, z0], 'max': [x1 - .05, 7.77, z1]}
(OUT / 'room.bin').write_bytes(blob); (OUT / 'room.json').write_text(json.dumps(info, separators=(',', ':')))
log('wrote', len(blob), 'bytes')

if '--poster' in ARGS:
    for o in bake_col.objects: o.hide_render = True
    for name, part in owner.items():
        if part: bpy.data.objects[name].hide_render = False
    bpy.data.collections['dots'].hide_render = False
    S.render.use_compositing = False; S.cycles.use_denoising = True; S.cycles.samples = 512
    S.render.resolution_x, S.render.resolution_y = 2400, 1500
    bpy.data.collections['ceiling'].hide_render = True
    cam_p = bpy.data.objects['cam overview'].location
    for name, part in owner.items():
        w = WALLSEG.get(part) if part else None
        if part == 'window' or (w and ((w['side'] == '+x' and cam_p.x < w['line']) or (w['side'] == '-x' and cam_p.x > w['line']) or (w['side'] == '+y' and cam_p.y < w['line']) or (w['side'] == '-y' and cam_p.y > w['line']))):
            bpy.data.objects[name].hide_render = True
    S.camera = bpy.data.objects['cam overview']; S.render.filepath = str(WEB / 'poster.png'); bpy.ops.render.render(write_still=True); log('poster')
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'design/room/room-baked.blend'))
