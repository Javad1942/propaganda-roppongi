"""The whole bar, built from design/room/plan.json (Astra's reading of Meysam's 20 photos, metres, x right, y away from the windows).
Every bookable table and seat is its own object, named T_<id> / S_<id> / BQ_<id>, so the page can light it up.
  D:/blender/blender.exe -b --factory-startup -P blender/room.py -- [--views overview,bar,vip,graffiti,window] [--spp 128] [--w 1280] [--no-xmas]
Writes design/room/room.blend and, with --views, design/room/view-<name>.png"""
import bpy, bmesh, math, json, random, sys
from pathlib import Path
from mathutils import Vector, Matrix

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(k, d):
    return ARGS[ARGS.index(k) + 1] if k in ARGS else d
ROOT = Path.cwd(); WORK = ROOT / 'design/room'; TEX = WORK / 'tex'
PLAN = json.loads((WORK / 'plan.json').read_text(encoding='utf8'))
R = random.Random(7)
H = 2.55  # ceiling

bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; S.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
for kind in ('OPTIX', 'CUDA'):
    try:
        prefs.compute_device_type = kind; prefs.get_devices()
        for d in prefs.devices: d.use = d.type == kind
        S.cycles.device = 'GPU'; break
    except Exception as e: print(kind, e)
S.unit_settings.system = 'METRIC'
S.world = bpy.data.worlds.new('night'); S.world.use_nodes = True
S.world.node_tree.nodes['Background'].inputs[0].default_value = (.002, .002, .003, 1)

# ---------------------------------------------------------------- collections
COLS = {}
def col(name):
    if name not in COLS:
        c = bpy.data.collections.new(name); S.collection.children.link(c); COLS[name] = c
    return COLS[name]

def link(ob, c):
    col(c).objects.link(ob); return ob

# ---------------------------------------------------------------- materials
def mat(name, color=(.5, .5, .5), rough=.5, metal=0., **k):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    for key, v in k.items(): b.inputs[key.replace('_', ' ')].default_value = v
    return m

def I(n, name): return next(x for x in n.inputs if x.name == name and x.enabled)
def O(n, name): return next(x for x in n.outputs if x.name == name and x.enabled)

def nodes(m):
    nt = m.node_tree; return nt, nt.nodes, nt.links, nt.nodes['Principled BSDF']

def emit(name, color, strength):
    m = mat(name, (0, 0, 0), .4); _, _, _, b = nodes(m)
    b.inputs['Emission Color'].default_value = (*color, 1); b.inputs['Emission Strength'].default_value = strength; return m

def image(nt, file, cs='sRGB', interp='Cubic', ext='REPEAT'):
    n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(str(TEX / file), check_existing=True)
    n.image.colorspace_settings.name = cs; n.interpolation = interp; n.extension = ext; return n

def hexc(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x ** 2.2 for x in c)

def grain(m, scale=(1, 18, 1), dark=.6, bump=.15):
    """Wood grain: stretched noise darkening the base colour, plus a little bump."""
    nt, N, L, b = nodes(m); tc = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = scale
    nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 6; nz.inputs['Detail'].default_value = 8; nz.inputs['Distortion'].default_value = 2.5
    L.new(tc.outputs['Object'], mp.inputs[0]); L.new(mp.outputs[0], nz.inputs[0])
    mix = N.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; I(mix,'Factor').default_value = 1
    base = b.inputs['Base Color'].default_value[:]; I(mix,'A').default_value = base
    ramp = N.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].color = (dark, dark, dark, 1); ramp.color_ramp.elements[1].color = (1.15, 1.1, 1.05, 1)
    L.new(nz.outputs['Fac'], ramp.inputs[0]); L.new(ramp.outputs[0], I(mix,'B')); L.new(O(mix,'Result'), b.inputs['Base Color'])
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .002
    L.new(nz.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
    ao = N.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = .05; ao.samples = 8
    gm = N.new('ShaderNodeMapRange'); gm.inputs['To Min'].default_value = .62; L.new(ao.outputs['AO'], gm.inputs['Value'])
    dm = N.new('ShaderNodeMix'); dm.data_type = 'RGBA'; dm.blend_type = 'MULTIPLY'; I(dm, 'Factor').default_value = 1
    L.new(O(mix, 'Result'), I(dm, 'A')); L.new(gm.outputs[0], I(dm, 'B')); L.new(O(dm, 'Result'), b.inputs['Base Color'])
    return m

def marked(m, file='marks.png', amount=1.):
    """Signatures over a surface: the image's alpha mixes its colour in, satin like marker ink."""
    nt, N, L, b = nodes(m); im = image(nt, file); mix = N.new('ShaderNodeMix'); mix.data_type = 'RGBA'
    src = b.inputs['Base Color'].links[0].from_socket if b.inputs['Base Color'].links else None
    if src: L.new(src, I(mix,'A'))
    else: I(mix,'A').default_value = b.inputs['Base Color'].default_value[:]
    mul = N.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; mul.inputs[1].default_value = amount
    L.new(im.outputs['Alpha'], mul.inputs[0]); L.new(mul.outputs[0], I(mix,'Factor')); L.new(im.outputs['Color'], I(mix,'B')); L.new(O(mix,'Result'), b.inputs['Base Color'])
    return m

def textured(name, file, rough=.8, emission=0., bump=0.):
    m = mat(name, rough=rough); nt, N, L, b = nodes(m); im = image(nt, file); L.new(im.outputs['Color'], b.inputs['Base Color'])
    if emission:
        L.new(im.outputs['Color'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = emission
    if bump:
        nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 140; bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .002
        L.new(nz.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
    return m

def floor_mat():
    """Narrow oak-look laminate, worn, satin: planks 1.2 m x 14 cm, each a slightly different brown."""
    m = mat('floor', (.12, .065, .035), .32); nt, N, L, b = nodes(m); tc = N.new('ShaderNodeTexCoord')
    br = N.new('ShaderNodeTexBrick'); br.offset = .37; br.offset_frequency = 1
    for k, v in (('Scale', 1.), ('Mortar Size', .0018), ('Brick Width', 1.2), ('Row Height', .14), ('Bias', 0.)): br.inputs[k].default_value = v
    br.inputs['Color1'].default_value = (.15, .082, .042, 1); br.inputs['Color2'].default_value = (.09, .048, .025, 1); br.inputs['Mortar'].default_value = (.02, .012, .008, 1)
    L.new(tc.outputs['Object'], br.inputs['Vector'])
    mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.6, 14, 1); L.new(tc.outputs['Object'], mp.inputs[0])
    wv = N.new('ShaderNodeTexNoise'); wv.inputs['Scale'].default_value = 5; wv.inputs['Detail'].default_value = 10; wv.inputs['Distortion'].default_value = 3; L.new(mp.outputs[0], wv.inputs[0])
    ramp = N.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].color = (.55, .55, .55, 1); ramp.color_ramp.elements[1].color = (1.2, 1.15, 1.1, 1); L.new(wv.outputs['Fac'], ramp.inputs[0])
    mix = N.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; I(mix,'Factor').default_value = 1
    L.new(br.outputs['Color'], I(mix,'A')); L.new(ramp.outputs[0], I(mix,'B')); L.new(O(mix,'Result'), b.inputs['Base Color'])
    wear = N.new('ShaderNodeTexNoise'); wear.inputs['Scale'].default_value = 1.6; wear.inputs['Detail'].default_value = 6; L.new(tc.outputs['Object'], wear.inputs[0])
    rr = N.new('ShaderNodeMapRange'); rr.inputs['To Min'].default_value = .2; rr.inputs['To Max'].default_value = .55; L.new(wear.outputs['Fac'], rr.inputs['Value']); L.new(rr.outputs[0], b.inputs['Roughness'])
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .35; bp.inputs['Distance'].default_value = .001; L.new(br.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
    return m

def brick_mat():
    m = mat('brick', (.3, .1, .05), .85); nt, N, L, b = nodes(m); tc = N.new('ShaderNodeTexCoord'); br = N.new('ShaderNodeTexBrick')
    for k, v in (('Scale', 1.), ('Mortar Size', .009), ('Brick Width', .21), ('Row Height', .065), ('Bias', .2)): br.inputs[k].default_value = v
    br.inputs['Color1'].default_value = (.38, .12, .05, 1); br.inputs['Color2'].default_value = (.24, .075, .035, 1); br.inputs['Mortar'].default_value = (.32, .29, .24, 1)
    uvn = N.new('ShaderNodeUVMap'); L.new(uvn.outputs[0], br.inputs['Vector'])  # box UVs in metres: courses run along every face
    L.new(br.outputs['Color'], b.inputs['Base Color'])
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .6; bp.inputs['Distance'].default_value = .004; bp.invert = True; L.new(br.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
    return m

def vinyl(name, color, rough=.32):
    """Vinyl upholstery: fine leather pores, soft creases where people sit, worn shine on the high spots, dirt in the folds."""
    m = mat(name, color, rough, Coat_Weight=.35, Coat_Roughness=.2); nt, N, L, b = nodes(m)
    tc = N.new('ShaderNodeTexCoord')
    nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 420; nz.inputs['Detail'].default_value = 4; L.new(tc.outputs['Object'], nz.inputs[0])
    cr = N.new('ShaderNodeTexVoronoi'); cr.feature = 'DISTANCE_TO_EDGE'; cr.inputs['Scale'].default_value = 9; cr.inputs['Randomness'].default_value = .9; L.new(tc.outputs['Object'], cr.inputs[0])
    crr = N.new('ShaderNodeMapRange'); crr.inputs['From Max'].default_value = .06; L.new(cr.outputs['Distance'], crr.inputs['Value'])
    hm = N.new('ShaderNodeMath'); hm.operation = 'MULTIPLY_ADD'; hm.inputs[1].default_value = .25; L.new(nz.outputs['Fac'], hm.inputs[0]); L.new(crr.outputs[0], hm.inputs[2])
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .14; bp.inputs['Distance'].default_value = .0008; L.new(hm.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
    ao = N.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = .06; ao.samples = 8
    dirt = N.new('ShaderNodeMix'); dirt.data_type = 'RGBA'; I(dirt, 'A').default_value = tuple(c * .55 for c in color) + (1,); I(dirt, 'B').default_value = (*color, 1)
    L.new(ao.outputs['AO'], I(dirt, 'Factor')); L.new(O(dirt, 'Result'), b.inputs['Base Color'])
    rr = N.new('ShaderNodeMapRange'); rr.inputs['To Min'].default_value = rough + .12; rr.inputs['To Max'].default_value = rough - .1; L.new(crr.outputs[0], rr.inputs['Value']); L.new(rr.outputs[0], b.inputs['Roughness'])
    return m

M = {}
M['floor'] = floor_mat()
M['black'] = mat('black paint', (.010, .010, .011), .75)
M['ceiling'] = mat('ceiling', (.008, .008, .009), .85)
M['wood'] = grain(mat('dark walnut', (.045, .022, .012), .45))
M['woodmarks'] = marked(grain(mat('signed walnut', (.05, .025, .014), .5)), amount=.35)
M['top'] = grain(mat('bar top', (.06, .028, .012), .14, Coat_Weight=.9, Coat_Roughness=.05), bump=.03)
M['tabletop'] = grain(mat('table top', (.16, .085, .04), .25, Coat_Weight=.7, Coat_Roughness=.08), bump=.03)
M['tablered'] = mat('vip table', (.20, .035, .03), .2, Coat_Weight=.8, Coat_Roughness=.06)
M['tableblack'] = mat('black table', (.02, .018, .018), .22, Coat_Weight=.8, Coat_Roughness=.06)
M['brass'] = mat('brass', (.78, .52, .22), .22, 1)
M['chrome'] = mat('chrome', (.92, .92, .93), .07, 1)
M['steel'] = mat('brushed steel', (.35, .35, .37), .5, 1)
M['blackmetal'] = mat('black metal', (.015, .015, .016), .35, .6)
M['vinylblack'] = vinyl('black vinyl', (.012, .012, .014))
M['vinylred'] = vinyl('burgundy vinyl', (.17, .035, .025), .38)
M['plaster'] = textured('signed plaster', 'plaster.png', .82, bump=.25)
M['plaster'].node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = .3
M['mural'] = textured('mural', 'mural.png', .6)
M['collage'] = textured('collage', 'collage.png', .5)
M['brick'] = brick_mat()
M['glass'] = mat('glass', (1, 1, 1), .01, Transmission_Weight=1., IOR=1.45)
M['window'] = mat('window glass', (.8, .85, .9), .02, Transmission_Weight=1., IOR=1.5)
M['mirror'] = mat('mirror', (.9, .9, .9), .02, 1)
M['gold'] = mat('gold leaf', (.85, .6, .25), .3, 1)
M['blinds'] = mat('blinds', (.09, .045, .02), .55)
M['paper'] = mat('white card', (.85, .83, .78), .6)
M['screenframe'] = mat('tv bezel', (.01, .01, .01), .25)
M['cdshelf'] = textured('cd spines', 'cds.png', .35)
M['city'] = textured('street', 'city.png', 1., emission=1.4); nodes(M['city'])[3].inputs['Base Color'].default_value = (0, 0, 0, 1)
M['fridge'] = textured('fridge light', 'fridge.png', .5, emission=.9)
M['chalkshot'] = textured('chalk shot', 'chalk-shot.png', .9, emission=.15)
M['chalkrank'] = textured('chalk ranking', 'chalk-ranking.png', .9, emission=.15)
for name in ('red', 'violet', 'blue'): M['tv' + name] = textured('tv ' + name, f'tv-{name}.png', .3, emission=2.5)
LED = {k: emit('led ' + k, hexc(c), s) for k, c, s in (('blue', '#063CFF', 30), ('fascia', '#153DFF', 30), ('violet', '#841CFF', 9), ('red', '#FF2416', 30),
                                                       ('cyan', '#00DCFF', 40), ('magenta', '#EE20FF', 40), ('green', '#15FF68', 30), ('amber', '#FF931C', 25), ('warm', '#FFC27A', 18), ('pink', '#FF5AA0', 35), ('yellow', '#FFE14A', 35))}
LANTERN = emit('lantern paper', (1., .30, .05), 6.)

# ---------------------------------------------------------------- geometry helpers (meshes are written in world space)
def new_obj(name, bm, m, c, smooth=False, mats=None):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for mm in (mats or [m]): me.materials.append(mm)
    if smooth:
        for p in me.polygons: p.use_smooth = True
    ob = bpy.data.objects.new(name, me); return link(ob, c)

def boxuv(me, su=1., sv=1., z0=0., world=None):
    """Box-map UVs in metres: walls get (along, height), floors (x, y)."""
    uv = me.uv_layers.new(name='uv') if not me.uv_layers else me.uv_layers[0]
    W = world or Matrix()
    for p in me.polygons:
        n = (W.to_3x3() @ p.normal); ax = max(range(3), key=lambda i: abs(n[i]))
        for li in p.loop_indices:
            v = W @ me.vertices[me.loops[li].vertex_index].co
            if ax == 2: u, w = v.x / su, v.y / sv
            elif ax == 0: u, w = (-v.y if n[0] < 0 else v.y) / su, (v.z - z0) / sv
            else: u, w = (v.x if n[1] < 0 else -v.x) / su, (v.z - z0) / sv
            uv.data[li].uv = (u, w)

def box(name, a, b, m, c='arch', bevel=0., uv=None, rot=0., pivot=None):
    """Axis-aligned box from corner a to corner b (x, y, z), optional bevel and z-rotation about pivot."""
    bm = bmesh.new(); r = bmesh.ops.create_cube(bm, size=1.)
    lo, hi = Vector(a), Vector(b); bmesh.ops.scale(bm, vec=hi - lo, verts=bm.verts); bmesh.ops.translate(bm, vec=(lo + hi) / 2, verts=bm.verts)
    if rot: bmesh.ops.rotate(bm, cent=Vector(pivot or (lo + hi) / 2), matrix=Matrix.Rotation(rot, 3, 'Z'), verts=bm.verts)
    ob = new_obj(name, bm, m, c)
    if bevel:
        md = ob.modifiers.new('bevel', 'BEVEL'); md.width = bevel; md.segments = 3; md.limit_method = 'ANGLE'; md.harden_normals = True
        for p in ob.data.polygons: p.use_smooth = True
    if uv: boxuv(ob.data, *uv)
    return ob

def cyl(name, x, y, z0, z1, r, m, c='arch', seg=48, smooth=True):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=z1 - z0)
    bmesh.ops.translate(bm, vec=(x, y, (z0 + z1) / 2), verts=bm.verts); ob = new_obj(name, bm, m, c, smooth)
    if smooth:
        md = ob.modifiers.new('ew', 'EDGE_SPLIT'); md.split_angle = math.radians(40)
    return ob

def lathe_mesh(name, pts, seg=48):
    """Profile [(r, z)] spun about z: a shared mesh for instancing."""
    bm = bmesh.new(); ring = []
    for i in range(seg):
        a = 2 * math.pi * i / seg; ring.append([bm.verts.new((r * math.cos(a), r * math.sin(a), z)) for r, z in pts])
    for i in range(seg):
        A, B = ring[i], ring[(i + 1) % seg]
        for j in range(len(pts) - 1):
            if pts[j][0] == 0 and pts[j + 1][0] == 0: continue
            bm.faces.new((A[j], B[j], B[j + 1], A[j + 1]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    return me

def place(name, me, loc, c, rot=0., scale=1., m=None):
    ob = bpy.data.objects.new(name, me); ob.location = loc; ob.rotation_euler = (0, 0, rot); ob.scale = (scale,) * 3 if isinstance(scale, (int, float)) else scale
    return link(ob, c)

def tube(name, pts, r, m, c='arch', closed=False, res=6):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = res // 2; cu.use_fill_caps = True
    sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1)
    for p, q in zip(sp.points, pts): p.co = (*q, 1)
    sp.use_cyclic_u = closed; cu.materials.append(m); ob = bpy.data.objects.new(name, cu); return link(ob, c)

def torus(name, x, y, z, R_, r, m, c):
    bm = bmesh.new(); segs, ring = 48, 10; vs = []
    for i in range(segs):
        a = 2 * math.pi * i / segs; row = []
        for j in range(ring):
            b = 2 * math.pi * j / ring; rr = R_ + r * math.cos(b); row.append(bm.verts.new((x + rr * math.cos(a), y + rr * math.sin(a), z + r * math.sin(b))))
        vs.append(row)
    for i in range(segs):
        for j in range(ring): bm.faces.new((vs[i][j], vs[(i + 1) % segs][j], vs[(i + 1) % segs][(j + 1) % ring], vs[i][(j + 1) % ring]))
    return new_obj(name, bm, m, c, True)

def text(name, body, font_file, size, loc, rot, m, c, extrude=0., bevel=0., fill='BOTH', align='CENTER'):
    cu = bpy.data.curves.new(name, 'FONT'); cu.body = body; cu.size = size; cu.align_x = align; cu.align_y = 'CENTER'
    try: cu.font = bpy.data.fonts.load(font_file, check_existing=True)
    except Exception as e: print('font', e)
    cu.extrude = extrude; cu.bevel_depth = bevel; cu.fill_mode = fill; cu.materials.append(m)
    cu.resolution_u = 3; cu.bevel_resolution = 1; cu.offset = 0
    ob = bpy.data.objects.new(name, cu); ob.location = loc; ob.rotation_euler = rot; return link(ob, c)

def face(dirn):
    """Rotation for an object built facing -y so that it faces dirn (one of +x, -x, +y, -y)."""
    return {'-y': 0., '+x': math.pi / 2, '+y': math.pi, '-x': -math.pi / 2}[dirn]

# ---------------------------------------------------------------- floor, ceiling, walls
OUTLINE = [(0, 0), (8.4, 0), (8.4, 6.65), (7.15, 6.65), (7.15, 6.8), (9.6, 6.8), (9.6, 11.65), (7.05, 11.65), (7.05, 10.0), (6.25, 10.0), (6.25, 9.05), (7.05, 9.05), (7.05, 8.1), (0, 8.1)]
def slab(name, pts, z0, z1, m, c):
    bm = bmesh.new(); vs = [bm.verts.new((x, y, z0)) for x, y in pts]; f = bm.faces.new(vs)
    if z1 != z0:
        ex = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, vec=(0, 0, z1 - z0), verts=[e for e in ex['geom'] if isinstance(e, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); ob = new_obj(name, bm, m, c); boxuv(ob.data, 1, 1); return ob
slab('floor', OUTLINE, -.05, 0, M['floor'], 'arch')
ceil = slab('ceiling', OUTLINE, H, H + .05, M['ceiling'], 'ceiling')

# Walls: (p0, p1, inward normal, finish). Finishes are skins hung on a black core so the dollhouse cut shows a clean edge.
T = .14
WALLS = [((0, 0), (0, 1.18), '+x', 'entry'), ((0, 2.08), (0, 8.1), '+x', 'entry'),
         ((0, 0), (.65, 0), '+y', 'black'), ((6.95, 0), (8.4, 0), '+y', 'black'),
         ((8.4, 0), (8.4, 6.65), '-x', 'graffiti'), ((8.4, 6.65), (7.15, 6.65), '-y', 'graffiti'),
         ((7.15, 6.8), (9.6, 6.8), '+y', 'plaster'), ((9.6, 6.8), (9.6, 8.35), '-x', 'plaster'), ((9.6, 8.35), (9.6, 11.65), '-x', 'vip'),
         ((9.6, 11.65), (7.05, 11.65), '-y', 'vip'), ((7.05, 11.65), (7.05, 10.0), '+x', 'collage'),
         ((7.05, 9.05), (7.05, 8.1), '+x', 'plaster'), ((0, 8.1), (7.05, 8.1), '-y', 'backbar'),
         ((7.05, 10.0), (6.25, 10.0), '-y', 'plaster'), ((6.25, 10.0), (6.25, 9.05), '+x', 'plaster'), ((6.25, 9.05), (7.05, 9.05), '+y', 'plaster')]
N2V = {'+x': (1, 0), '-x': (-1, 0), '+y': (0, 1), '-y': (0, -1)}

def skin(name, p0, p1, n, z0, z1, m, depth=.012, c='walls', uv=(4, 1.5, 0)):
    """A thin finish on the room side of a wall line."""
    (x0, y0), (x1, y1) = p0, p1; lx, hx, ly, hy = min(x0, x1), max(x0, x1), min(y0, y1), max(y0, y1)
    if n == '+x': lx, hx = x0, x0 + depth
    elif n == '-x': lx, hx = x0 - depth, x0
    elif n == '+y': ly, hy = y0, y0 + depth
    else: ly, hy = y0 - depth, y0
    return box(name, (lx, ly, z0), (hx, hy, z1), m, c, uv=uv)

for i, (p0, p1, n, fin) in enumerate(WALLS):
    nx, ny = N2V[n]; x0, y0 = p0; x1, y1 = p1
    # core sits behind the line, away from the room
    a = (min(x0, x1) - (T if nx > 0 else 0) * abs(nx), min(y0, y1) - (T if ny > 0 else 0) * abs(ny), 0)
    b = (max(x0, x1) + (T if nx < 0 else 0) * abs(nx), max(y0, y1) + (T if ny < 0 else 0) * abs(ny), H)
    w = box(f'wall{i:02d}', a, b, M['black'], f'wall_{n}'); w['side'] = n
    c = f'wall_{n}'
    if fin == 'graffiti':
        skin(f'w{i}panel', p0, p1, n, 0, 1.02, M['woodmarks'], .03, c, (4, 1, 0)); skin(f'w{i}plaster', p0, p1, n, 1.02, H, M['plaster'], .01, c, (4, 1.5, 1.02))
        skin(f'w{i}led', p0, p1, n, 1.02, 1.04, LED['red'], .04, c)
    elif fin == 'vip':
        skin(f'w{i}panel', p0, p1, n, 0, .98, M['woodmarks'], .03, c, (4, 1, 0)); skin(f'w{i}mural', p0, p1, n, .98, 2.15, M['mural'], .01, c, (5, 1.56, .98))
        skin(f'w{i}led', p0, p1, n, .98, 1.0, LED['red'], .04, c)
    elif fin == 'collage':
        skin(f'w{i}panel', p0, p1, n, 0, .98, M['woodmarks'], .03, c, (4, 1, 0)); skin(f'w{i}col', p0, p1, n, 1.05, 2.2, M['collage'], .02, c, (2.2, 1.1, 1.05))
        skin(f'w{i}led', p0, p1, n, .98, 1.0, LED['red'], .04, c)
    elif fin == 'plaster':
        skin(f'w{i}plaster', p0, p1, n, 0, H, M['plaster'], .01, c, (4, 1.5, 0))
    elif fin == 'entry':
        skin(f'w{i}panel', p0, p1, n, 0, 1.25, M['woodmarks'], .025, c, (4, 1, 0)); skin(f'w{i}plaster', p0, p1, n, 1.25, H, M['plaster'], .01, c, (4, 1.5, 1.25))

# the narrow block between the graffiti corner and the DJ wall
box('divider', (7.15, 6.65, 0), (8.4, 6.8, H), M['black'], 'arch')

# Window wall: low sill, black frame, five panes onto the crossing. Blinds over the first pane.
WX = [.65] + PLAN['windows'][0]['mullionX'] + [6.95]
box('sill', (.65, -T, 0), (6.95, .02, .22), M['black'], 'wall_+y'); box('head', (.65, -T, 2.1), (6.95, 0, H), M['black'], 'wall_+y')
box('sillboard', (.6, -.02, .22), (7.0, .14, .25), M['wood'], 'wall_+y', bevel=.005)
for i, x in enumerate(WX):
    box(f'mullion{i}', (x - .03, -.06, .22), (x + .03, .02, 2.1), M['blackmetal'], 'wall_+y', bevel=.004)
box('transom', (.65, -.06, 2.04), (6.95, .02, 2.1), M['blackmetal'], 'wall_+y'); box('glass', (.65, -.035, .25), (6.95, -.025, 2.04), M['window'], 'wall_+y')
st = bpy.data.objects.new('street', bpy.data.meshes.new('street')); bm = bmesh.new()
for v in ((-3, -2.2, -1.5), (11.5, -2.2, -1.5), (11.5, -2.2, 5), (-3, -2.2, 5)): bm.verts.new(v)
bm.faces.new(bm.verts); bm.to_mesh(st.data); bm.free(); st.data.materials.append(M['city']); link(st, 'wall_+y')
uvl = st.data.uv_layers.new(name='uv')
for li, (u, v) in zip(range(4), ((0, 0), (1, 0), (1, 1), (0, 1))): uvl.data[li].uv = (u, v)
# colour band of shop signs just below the window line, outside
for i in range(9):
    x = .8 + i * .68; box(f'signband{i}', (x, -.5, -.05), (x + .55, -.45, .2), R.choice([LED['pink'], LED['cyan'], LED['amber'], LED['green']]), 'wall_+y')
for k in range(26):
    z = 2.06 - k * .045; box(f'slat{k}', (.66, .03, z - .006), (2.11, .07, z), M['blinds'], 'wall_+y', rot=0)
box('blindrail', (.64, .02, 2.06), (2.13, .08, 2.1), M['blinds'], 'wall_+y')

# The entrance: a heavy plank door with studs, "push to exit" plate.
DX = PLAN['doors'][0]['line']
door = box('door', (-.02, DX[0][1] + .03, 0), (.04, DX[1][1] - .03, 2.0), M['woodmarks'], 'decor', uv=(1, 1, 0))
for zz in (.25, 1.0, 1.75):
    box(f'doorbrace{zz}', (.04, DX[0][1] + .05, zz), (.06, DX[1][1] - .05, zz + .1), M['wood'], 'decor', bevel=.004)
box('pushplate', (.06, DX[0][1] + .55, 1.2), (.065, DX[0][1] + .75, 1.32), M['paper'], 'decor')
box('doorframe', (-.02, DX[0][1], 2.0), (.08, DX[1][1], 2.08), M['wood'], 'decor')

# ---------------------------------------------------------------- the bar
BAR = PLAN['barCounter']['polygon'][:-1]
def counter():
    poly = [(x, y) for x, y in BAR]
    body = slab('bar body', [(x, y + .05 if y < 6.5 else y) for x, y in poly], 0, 1.0, M['woodmarks'], 'bar'); boxuv(body.data, 4, 1, 0)
    for p in body.data.polygons: p.use_smooth = False
    # the top overhangs the seating side by 7 cm and the end by 5 cm
    top = [(x - (.04 if x < 1 else 0), y - .07 if y < 6.5 else y + .02) for x, y in poly]
    top = [(x + (.05 if x > 5.8 else 0), y) for x, y in top]
    t = slab('bar top', top, 1.0, 1.06, M['top'], 'bar'); md = t.modifiers.new('bevel', 'BEVEL'); md.width = .012; md.segments = 4
    edge = [(x, y, 1.045) for x, y in top if y < 6.5 or x > 5.8]
    tube('bar brass edge', edge, .017, M['brass'], 'bar')
    box('bar fascia led', (.9, 6.13, .93), (5.85, 6.16, .95), LED['fascia'], 'bar')
    box('bar kick led', (.9, 6.17, .05), (5.85, 6.19, .07), LED['blue'], 'bar')
    tube('foot rail', [(.95, 6.0, .23), (5.9, 6.0, .23)], .022, M['chrome'], 'bar')
    for x in (1.2, 2.4, 3.6, 4.8, 5.7): tube(f'rail bracket{x}', [(x, 6.0, .23), (x, 6.2, .32)], .012, M['chrome'], 'bar')
    box('well', (1.0, 6.45, .95), (5.7, 6.78, 1.0), M['steel'], 'bar')
    # the row of glowing shot glasses along the bar top
    sg = lathe_mesh('shot glass', [(0, 0), (.022, 0), (.024, .003), (.027, .065), (.024, .066), (.021, .006), (0, .006)], 24)
    sg.materials.append(M['glass'])
    for k in range(34):
        x = 1.3 + k * .09 + (.4 if k > 16 else 0)
        if x > 5.6: break
        place(f'shot{k}', sg, (x, 6.44, 1.06), 'bar')
    box('shot glow', (1.28, 6.41, 1.058), (5.6, 6.47, 1.062), LED['blue'], 'bar')
counter()

def chair_mesh(name, seat, back, legs):
    """High chair: padded seat, tall padded back with a handle slot, four square legs and a stretcher."""
    parts = []
    bm = bmesh.new()
    def cube(a, b):
        r = bmesh.ops.create_cube(bm, size=1.); vs = r['verts']; lo, hi = Vector(a), Vector(b)
        bmesh.ops.scale(bm, vec=hi - lo, verts=vs); bmesh.ops.translate(bm, vec=(lo + hi) / 2, verts=vs); return vs
    cube((-.21, -.2, .66), (.21, .21, .76)); cube((-.21, .17, .76), (.21, .235, 1.2))
    me1 = bpy.data.meshes.new(name + ' pad'); bm.to_mesh(me1); bm.free(); me1.materials.append(seat)
    bm = bmesh.new()
    for sx in (-1, 1):
        for sy in (-1, 1): cube((sx * .18 - .017, sy * .17 - .017, 0), (sx * .18 + .017, sy * .17 + .017, .66))
    cube((-.18, -.19, .26), (.18, -.165, .29)); cube((-.18, .165, .26), (.18, .19, .29)); cube((-.19, -.17, .3), (-.165, .17, .33)); cube((.165, -.17, .3), (.19, .17, .33))
    me2 = bpy.data.meshes.new(name + ' legs'); bm.to_mesh(me2); bm.free(); me2.materials.append(legs)
    bm = bmesh.new(); cube((-.06, .236, 1.07), (.06, .239, 1.1))
    me3 = bpy.data.meshes.new(name + ' handle'); bm.to_mesh(me3); bm.free(); me3.materials.append(M['chrome'])
    return me1, me2, me3

def stool_meshes(name, h=.74):
    seat = lathe_mesh(name + ' seat', [(0, h - .01), (.15, h - .01), (.172, h + .01), (.178, h + .04), (.17, h + .07), (.14, h + .085), (0, h + .09)], 48); seat.materials.append(M['vinylblack'])
    col_ = lathe_mesh(name + ' column', [(0, h - .06), (.08, h - .06), (.08, h - .02), (.035, h - .02), (.03, .02), (.2, 0), (.205, .012), (0, .012)], 32); col_.materials.append(M['blackmetal'])
    ring = lathe_mesh(name + ' ring', [(.17, .3), (.19, .3), (.19, .32), (.17, .32), (.17, .3)], 48); ring.materials.append(M['blackmetal'])
    return seat, col_, ring

def put_chair(sid, x, y, dirn, mats, c='seating'):
    rot = face(dirn); parent = bpy.data.objects.new('S_' + sid, None); parent.location = (x, y, 0); parent.rotation_euler = (0, 0, rot); link(parent, c)
    for me in mats:
        o = bpy.data.objects.new(f'S_{sid}.{me.name}', me); o.parent = parent; link(o, c)
        md = o.modifiers.new('bevel', 'BEVEL'); md.width = .012 if 'pad' in me.name else .003; md.segments = 3; md.harden_normals = True
        for p in me.polygons: p.use_smooth = True
    parent['seat'] = sid; return parent

def put_stool(sid, x, y, meshes, c='seating'):
    parent = bpy.data.objects.new('S_' + sid, None); parent.location = (x, y, 0); parent.rotation_euler = (0, 0, R.uniform(0, 6.28)); link(parent, c)
    for me in meshes:
        o = bpy.data.objects.new(f'S_{sid}.{me.name}', me); o.parent = parent; link(o, c)
    parent['seat'] = sid; return parent

BARCHAIR = chair_mesh('bar chair', M['vinylred'], None, M['wood'])
WOODCHAIR = chair_mesh('wood chair', M['wood'], None, M['wood'])
STOOL = stool_meshes('stool')
LOWSTOOL = stool_meshes('low stool', .46)

def table(tid, x, y, d, high, m, ring=False, z=0.):
    """Round pedestal table: thick edged top, column, cast base; the window tables also get a chrome foot ring."""
    h = 1.02 if high else .72; parent = bpy.data.objects.new('T_' + tid, None); parent.location = (x, y, z); link(parent, 'seating'); parent['table'] = tid
    r = d / 2
    top = lathe_mesh(f'T_{tid} top', [(0, h - .035), (r - .01, h - .035), (r, h - .028), (r + .003, h - .015), (r, h - .002), (r - .01, h), (0, h)], 64); top.materials.append(m)
    leg = lathe_mesh(f'T_{tid} leg', [(0, 0), (.24 if high else .22, 0), (.245, .012), (.2, .03), (.04, .045), (.032, .06), (.032, h - .05), (.08, h - .04), (.08, h - .035), (0, h - .035)], 48); leg.materials.append(M['blackmetal'] if not ring else M['chrome'])
    for me in (top, leg):
        o = bpy.data.objects.new(me.name, me); o.parent = parent; link(o, 'seating')
    if ring:
        tr = torus(f'T_{tid} footring', 0, 0, .3, .2, .011, M['chrome'], 'seating'); tr.parent = parent
    # the small folded card in the middle: reserved signs exist in the bar, the page decides what it says
    card = box(f'T_{tid} card', (-.04, -.012, h), (.04, .012, h + .045), M['paper'], 'seating'); card.parent = parent
    return parent

for t in PLAN['tables']:
    high = t['height'] == 'high' or t['id'] in ('V2', 'V3')
    z = .22 if t['id'] == 'V1' else 0
    m = M['tabletop'] if t['id'][0] in 'WJ' else M['tablered'] if t['id'] in ('V1', 'V2') else M['tableblack'] if t['id'] == 'V3' else M['tabletop']
    table(t['id'], *t['centre'], t['diameter'], high, m, ring=t['id'][0] == 'W', z=z)

# Stools as planned sit too close in places (G3/G4, the VIP tables). Spread them: every stool keeps 52 cm
# to its neighbours, stays 18-40 cm off its table's edge, and keeps clear of the benches and walls behind it.
OBSTACLES = [[8.19, 7.26, 8.44, 8.01], [8.19, 7.26, 9.16, 7.48], PLAN['djBooth']['speakerRect'], PLAN['dartMachines'][0]['rect'],
             PLAN['christmasTree']['baseRect']] + [c['rect'] for c in PLAN['columns']]
def spread_stools():
    tabs = {t['id']: (t['centre'], t['diameter'] / 2) for t in PLAN['tables']}
    pts = {s['id']: [*s['centre'], s.get('table')] for g in PLAN['seatGroups'] if g['zone'] not in ('Bar', 'Aquarium', 'Window', 'Window spare') for s in g['seats']}
    keep = lambda x, y: (min(x, 7.92 if y < 7.1 else 8.9), y)     # in front of the graffiti benches (8.18 - 0.26) and the VIP side bench
    for _ in range(400):
        moved = 0
        ids = list(pts)
        for i, a in enumerate(ids):
            for b in ids[i + 1:]:
                ax, ay, _ = pts[a]; bx, by, _ = pts[b]; d = math.hypot(ax - bx, ay - by)
                if d < .52:
                    k = (.52 - d) / 2 / max(d, 1e-4); dx, dy = (ax - bx) * k, (ay - by) * k
                    pts[a][0] += dx; pts[a][1] += dy; pts[b][0] -= dx; pts[b][1] -= dy; moved += 1
        for sid, p_ in pts.items():
            (tx, ty), r = tabs[p_[2]]; dx, dy = p_[0] - tx, p_[1] - ty; d = math.hypot(dx, dy)
            want = min(max(d, r + .18), r + .40)
            p_[0], p_[1] = tx + dx / d * want, ty + dy / d * want
            p_[0], p_[1] = keep(p_[0], p_[1])
            for x0, y0, x1, y1 in OBSTACLES:     # out of the DJ counter, speakers, darts, columns, tree
                x0, y0, x1, y1 = x0 - .22, y0 - .22, x1 + .22, y1 + .22
                if x0 < p_[0] < x1 and y0 < p_[1] < y1:
                    exits = [(p_[0] - x0, (x0, p_[1])), (x1 - p_[0], (x1, p_[1])), (p_[1] - y0, (p_[0], y0)), (y1 - p_[1], (p_[0], y1))]
                    p_[0], p_[1] = min(exits)[1]; moved += 1
        if not moved: break
    for g in PLAN['seatGroups']:
        for s_ in g['seats']:
            if s_['id'] in pts: s_['centre'] = [round(pts[s_['id']][0], 3), round(pts[s_['id']][1], 3)]
spread_stools()

for g in PLAN['seatGroups']:
    for s in g['seats']:
        x, y = s['centre']
        if g['zone'] == 'Bar': put_chair(s['id'], x, y, '+y', BARCHAIR)  # facing the counter
        elif g['zone'] == 'Aquarium': put_chair(s['id'], x, y, '-x', WOODCHAIR)
        elif g['zone'] == 'Window':
            tx = next(t['centre'] for t in PLAN['tables'] if t['id'] == s['table'])
            put_chair(s['id'], x, y, '-x' if x > tx[0] else '+x', BARCHAIR)
        else: put_stool(s['id'], x, y, STOOL)

# Banquettes: black vinyl, the backs split into stitched panels, blue light underneath.
def banquette(bid, p0, p1, n, seat_h, z0=0., depth=.48, back_h=.48):
    nx, ny = N2V[n]; parent = bpy.data.objects.new('BQ_' + bid, None); link(parent, 'seating'); parent['bench'] = bid
    x0, y0 = p0; x1, y1 = p1; L_ = math.hypot(x1 - x0, y1 - y0); ux, uy = (x1 - x0) / L_, (y1 - y0) / L_
    # the centreline is the seat's middle; the wall is behind it, opposite n
    bx, by = -nx * depth / 2, -ny * depth / 2
    def strip(a, b, w0, w1, z_0, z_1, m, nm, bev=.03):
        pts = [(x0 + ux * a + nx * w0 + bx, y0 + uy * a + ny * w0 + by), (x0 + ux * b + nx * w1 + bx, y0 + uy * b + ny * w1 + by)]
        lo = (min(pts[0][0], pts[1][0]), min(pts[0][1], pts[1][1]), z_0); hi = (max(pts[0][0], pts[1][0]), max(pts[0][1], pts[1][1]), z_1)
        o = box(f'BQ_{bid} {nm}', lo, hi, m, 'seating', bevel=bev); o.parent = None; return o
    obs = [strip(0, L_, .03, depth, z0, z0 + seat_h - .13, M['wood'], 'base', .004),
           strip(0, L_, .06, depth - .02, z0 + .03, z0 + .05, LED['blue'], 'glow', 0)]
    # seat cushion
    obs.append(strip(.01, L_ - .01, .02, depth, z0 + seat_h - .13, z0 + seat_h, M['vinylblack'], 'seat', .035))
    k = max(1, round(L_ / .55))
    for i in range(k):
        a, b = L_ * i / k + .008, L_ * (i + 1) / k - .008
        obs.append(strip(a, b, 0, .13, z0 + seat_h, z0 + seat_h + back_h, M['vinylblack'], f'back{i}', .04))
    for o in obs: o.parent = parent; o.matrix_parent_inverse = parent.matrix_world.inverted()
    return parent

# Astra's long runs are cut where one table's bench ends and the next begins, so each booking lights its own seat.
# Runs that meet at a corner or end to end stop a centimetre short of each other, so no two cushions share space.
BENCHES = [('G1N', (7.15, 6.43), (7.93, 6.43), '-y'), ('G1E', (8.18, 5.28), (8.18, 6.65), '-x'),
           ('GE5', (8.18, .9), (8.18, 1.945), '-x'), ('GE4', (8.18, 1.955), (8.18, 3.145), '-x'), ('GE3', (8.18, 3.155), (8.18, 4.41), '-x'),
           ('V1L', (7.27, 10.03), (7.27, 11.18), '+x'), ('V1B', (7.05, 11.43), (9.6, 11.43), '-y'), ('V1R', (9.38, 10.03), (9.38, 11.18), '-x'),
           ('VE2', (9.38, 8.955), (9.38, 9.99), '-x'), ('VE3', (9.38, 8.28), (9.38, 8.945), '-x')]
for bid, p0, p1, n in BENCHES:
    low = bid.startswith('V1'); banquette(bid, p0, p1, n, .46 if low else .62, .22 if low else 0, back_h=.44 if low else .4)

# VIP platform with a blue lit step edge
VP = PLAN['raisedFloors'][0]
box('vip platform', (VP['rect'][0], VP['rect'][1], 0), (VP['rect'][2], VP['rect'][3], .22), M['floor'], 'vip', uv=(1, 1, 0))
box('vip step', (VP['frontStepRect'][0], VP['frontStepRect'][1], 0), (VP['frontStepRect'][2], VP['frontStepRect'][3], .11), M['floor'], 'vip', uv=(1, 1, 0))
box('vip step glow', (VP['frontStepRect'][0], VP['frontStepRect'][1] - .005, .09), (VP['frontStepRect'][2], VP['frontStepRect'][1], .1), LED['blue'], 'vip')
box('vip edge glow', (VP['rect'][0], VP['rect'][1] - .005, .2), (VP['rect'][2], VP['rect'][1], .21), LED['blue'], 'vip')

# Brick projections on the graffiti wall
for c_ in PLAN['columns']:
    x0, y0, x1, y1 = c_['rect']; box(c_['id'], (x0, y0, 0), (x1, y1, H), M['brick'], 'arch', bevel=.01, uv=(1, 1, 0))

# ---------------------------------------------------------------- back bar
def back_bar():
    BB = PLAN['backBar']; sx0, sy0, sx1, sy1 = BB['bottleShelves']['rect']
    box('back counter', (.6, 7.45, 0), (6.6, 8.1, .92), M['wood'], 'backbar', bevel=.006); box('back top', (.58, 7.43, .92), (6.62, 8.1, .96), M['top'], 'backbar', bevel=.005)
    box('back panel', (sx0, 8.04, .96), (sx1, 8.08, 2.45), emit('back glow', hexc('#841CFF'), .7), 'backbar')  # the glowing back wall behind the bottles
    shelves = [1.2, 1.5, 1.8, 2.1]
    for i, z in enumerate(shelves):
        box(f'shelf{i}', (sx0, sy0 + .02, z - .025), (sx1, 8.04, z), M['wood'], 'backbar', bevel=.003)
        tube(f'shelf rail{i}', [(sx0, sy0 + .03, z + .03), (sx1, sy0 + .03, z + .03)], .004, M['brass'], 'backbar')
        box(f'shelf led{i}', (sx0, sy0 + .05, z - .03), (sx1, sy0 + .07, z - .025), LED['violet'], 'backbar')
    for x in (sx0, (sx0 + sx1) / 2, sx1): box(f'upright{x:.2f}', (x - .025, sy0, .96), (x + .025, 8.06, 2.45), M['wood'], 'backbar', bevel=.004)
    box('crown', (sx0 - .1, sy0 - .03, 2.42), (sx1 + .1, 8.08, 2.55), M['wood'], 'backbar', bevel=.006)
    # bottles: eight shapes, tinted glass, invented labels
    profiles = [[(0, 0), (.040, 0), (.042, .006), (.042, .19), (.034, .23), (.015, .25), (.014, .29), (.017, .3), (0, .302)],
                [(0, 0), (.037, 0), (.038, .2), (.03, .24), (.013, .27), (.012, .31), (0, .31)],
                [(0, 0), (.05, 0), (.052, .01), (.05, .14), (.03, .18), (.015, .2), (.014, .23), (0, .23)],
                [(0, 0), (.035, 0), (.036, .24), (.02, .29), (.012, .31), (.012, .35), (0, .35)],
                [(0, 0), (.042, 0), (.045, .03), (.045, .16), (.03, .215), (.014, .235), (.014, .27), (0, .27)],
                [(0, 0), (.038, 0), (.04, .02), (.036, .12), (.028, .2), (.014, .24), (.013, .28), (0, .28)],
                [(0, 0), (.032, 0), (.033, .26), (.017, .3), (.011, .33), (0, .33)],
                [(0, 0), (.046, 0), (.047, .17), (.025, .19), (.016, .2), (.016, .25), (0, .25)]]
    tints = [(.95, .75, .4), (.35, .6, .3), (.9, .9, .92), (.5, .25, .1), (.3, .45, .75), (.95, .95, .95), (.75, .2, .2), (.6, .8, .55)]
    glass = []
    for i, c_ in enumerate(tints):
        g = mat(f'bottle{i}', c_, .02, Transmission_Weight=.95, IOR=1.5); _, _, _, b = nodes(g); b.inputs['Base Color'].default_value = (*c_, 1); glass.append(g)
    lab = mat('labels', rough=.55); nt, N_, L_, b = nodes(lab); im = image(nt, 'labels.png'); L_.new(im.outputs['Color'], b.inputs['Base Color'])
    # each bottle picks one of 64 labels from its object's random value
    oi = N_.new('ShaderNodeObjectInfo'); uvn = N_.new('ShaderNodeUVMap'); sep = N_.new('ShaderNodeSeparateXYZ'); L_.new(uvn.outputs[0], sep.inputs[0])
    m64 = N_.new('ShaderNodeMath'); m64.operation = 'MULTIPLY'; m64.inputs[1].default_value = 64; L_.new(oi.outputs['Random'], m64.inputs[0])
    fl = N_.new('ShaderNodeMath'); fl.operation = 'FLOOR'; L_.new(m64.outputs[0], fl.inputs[0])
    col8 = N_.new('ShaderNodeMath'); col8.operation = 'MODULO'; col8.inputs[1].default_value = 8; L_.new(fl.outputs[0], col8.inputs[0])
    row8 = N_.new('ShaderNodeMath'); row8.operation = 'DIVIDE'; row8.inputs[1].default_value = 8; L_.new(fl.outputs[0], row8.inputs[0]); rowf = N_.new('ShaderNodeMath'); rowf.operation = 'FLOOR'; L_.new(row8.outputs[0], rowf.inputs[0])
    ux = N_.new('ShaderNodeMath'); ux.operation = 'ADD'; L_.new(sep.outputs[0], ux.inputs[0]); L_.new(col8.outputs[0], ux.inputs[1]); ux2 = N_.new('ShaderNodeMath'); ux2.operation = 'DIVIDE'; ux2.inputs[1].default_value = 8; L_.new(ux.outputs[0], ux2.inputs[0])
    vy = N_.new('ShaderNodeMath'); vy.operation = 'ADD'; L_.new(sep.outputs[1], vy.inputs[0]); L_.new(rowf.outputs[0], vy.inputs[1]); vy2 = N_.new('ShaderNodeMath'); vy2.operation = 'DIVIDE'; vy2.inputs[1].default_value = 8; L_.new(vy.outputs[0], vy2.inputs[0])
    cmb = N_.new('ShaderNodeCombineXYZ'); L_.new(ux2.outputs[0], cmb.inputs[0]); L_.new(vy2.outputs[0], cmb.inputs[1]); L_.new(cmb.outputs[0], im.inputs['Vector'])
    meshes = []
    for i, p in enumerate(profiles):
        me = lathe_mesh(f'bottle{i}', p, 32); me.materials.append(glass[i])
        lo, hi = p[1][1] + .04 if p[1][1] < .1 else .05, max(q[1] for q in p) * .55
        r = max(q[0] for q in p) + .0012
        lb = lathe_mesh(f'label{i}', [(r, lo), (r, hi)], 32); lb.materials.append(lab)
        uvl = lb.uv_layers.new(name='uv')
        for poly in lb.polygons:
            for li in poly.loop_indices:
                v = lb.vertices[lb.loops[li].vertex_index].co; uvl.data[li].uv = ((math.atan2(v.y, v.x) / 6.283 + .5), (v.z - lo) / (hi - lo))
        meshes.append((me, lb))
    n = 0
    for z in [.96] + shelves:
        x = sx0 + .06
        while x < sx1 - .05:
            if abs(x - (sx0 + sx1) / 2) < .05: x += .06; continue
            k = R.randrange(8); me, lb = meshes[k]; s = R.uniform(.9, 1.08); rot = R.uniform(0, 6.28); y = R.uniform(7.88, 7.97)
            if z == .96 and R.random() < .55: x += .07; continue
            place(f'bottle{n}', me, (x, y, z), 'bottles', rot, s); place(f'label{n}', lb, (x, y, z), 'bottles', rot, s); n += 1
            x += max(q[0] for q in profiles[k]) * 2 * s + R.uniform(.006, .02)
    print('bottles', n)
    # glasses on the back counter
    gm = lathe_mesh('rocks glass', [(0, 0), (.04, 0), (.041, .004), (.043, .09), (.039, .09), (.037, .008), (0, .008)], 32); gm.materials.append(M['glass'])
    for i in range(36): place(f'glass{i}', gm, (sx0 + .1 + (i % 18) * .16, 7.6 + (i // 18) * .1, .96), 'backbar')
    # fridges with lit shelves behind the glass
    for i, (x0, y0, x1, y1) in enumerate(BB['refrigerators']):
        box(f'fridge{i}', (x0, y0, 0), (x1, y1, 1.9), M['black'], 'backbar', bevel=.01)
        f = box(f'fridge{i} inside', (x0 + .05, y0 - .005, .12), (x1 - .05, y0, 1.82), M['fridge'], 'backbar')
        uv = f.data.uv_layers.new(name='uv')
        for p in f.data.polygons:
            for li in p.loop_indices:
                v = f.data.vertices[f.data.loops[li].vertex_index].co; uv.data[li].uv = ((v.x - x0) / (x1 - x0), (v.z - .12) / 1.7)
        box(f'fridge{i} glass', (x0 + .04, y0 - .02, .1), (x1 - .04, y0 - .012, 1.84), M['glass'], 'backbar')
        box(f'fridge{i} handle', (x1 - .1, y0 - .05, .7), (x1 - .08, y0 - .02, 1.3), M['chrome'], 'backbar')
    # brass bell on its post and two beer taps on the bar
    bell = lathe_mesh('bell', [(0, .0), (.07, 0), (.072, .01), (.055, .05), (.045, .1), (.02, .13), (.01, .15), (0, .15)], 48); bell.materials.append(M['brass'])
    place('bell', bell, (3.5, 7.85, 2.24), 'backbar')
    for x in (2.6, 4.4):
        tap = lathe_mesh(f'tap{x}', [(0, 0), (.06, 0), (.06, .02), (.03, .04), (.028, .38), (.045, .42), (.045, .46), (0, .47)], 32); tap.materials.append(M['brass']); place(f'tap{x}', tap, (x, 6.6, 1.06), 'bar')
        h = lathe_mesh(f'handle{x}', [(0, 0), (.015, 0), (.018, .16), (0, .17)], 16); h.materials.append(M['black']); place(f'tap handle{x}', h, (x, 6.55, 1.48), 'bar')
back_bar()

# ---------------------------------------------------------------- the rest of the room
def tv(name, x, y, z, dirn, m, w=1.05):
    rot = face(dirn); hh = w * .5625; parent = bpy.data.objects.new(name, None); parent.location = (x, y, z); parent.rotation_euler = (math.radians(-12), 0, rot); link(parent, 'decor')
    a = box(name + ' bezel', (-w / 2 - .02, -.03, -hh / 2 - .02), (w / 2 + .02, .02, hh / 2 + .02), M['screenframe'], 'decor', bevel=.006)
    s = box(name + ' screen', (-w / 2, -.031, -hh / 2), (w / 2, -.03, hh / 2), m, 'decor'); uv = s.data.uv_layers.new(name='uv')
    for p in s.data.polygons:
        for li in p.loop_indices:
            v = s.data.vertices[s.data.loops[li].vertex_index].co; uv.data[li].uv = (v.x / w + .5, v.z / hh + .5)
    for o in (a, s): o.parent = parent
TVS = {'TV1': ('-y', 'tvred'), 'TV2': ('-y', 'tvred'), 'TV3': ('+x', 'tvviolet'), 'TV4': ('-y', 'tvblue'), 'TV5': ('-x', 'tvred'), 'TV6': ('-x', 'tvviolet'), 'TV7': ('-y', 'tvviolet')}
for t in PLAN['televisions']:
    d, m = TVS[t['id']]; x, y = t['centre']
    off = {'-y': (0, -.05), '+y': (0, .05), '+x': (.1, 0), '-x': (-.1, 0)}[d]
    tv(t['id'], x + off[0], y + off[1], 2.13 if t['id'] != 'TV7' else 1.75, d, M[m])

# Aquarium ledge with two chairs, a lit tank
AQ = PLAN['aquarium']; x0, y0, x1, y1 = AQ['ledgeRect']
box('ledge', (x0, y0, 0), (x1, y1, 1.0), M['woodmarks'], 'decor', uv=(4, 1, 0)); box('ledge top', (x0, y0 - .02, 1.0), (x1 + .05, y1 + .02, 1.04), M['top'], 'decor', bevel=.006)
x0, y0, x1, y1 = AQ['tankRect']
box('tank', (x0, y0, 1.04), (x1, y1, 1.04 + AQ['tankHeight']), M['glass'], 'decor')
water = box('tank water', (x0 + .01, y0 + .01, 1.06), (x1 - .01, y1 - .01, 1.4), textured('aquarium water', 'aquarium.png', .25, emission=1.25), 'decor')
def tank_uv(ob, a, b):
    """The long faces take the left three quarters of the painting, the ends the right quarter, the top a strip of light."""
    me = ob.data; uv = me.uv_layers.new(name='uv') if not me.uv_layers else me.uv_layers[0]
    for p in me.polygons:
        n = p.normal; ax = max(range(3), key=lambda i: abs(n[i]))
        for li in p.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co
            h = (v.z - a[2]) / (b[2] - a[2])
            if ax == 0: u = (v.y - a[1]) / (b[1] - a[1]) * .75; u = .75 - u if n[0] < 0 else u
            elif ax == 1: u = .75 + (v.x - a[0]) / (b[0] - a[0]) * .25
            else: u, h = .2 + (v.y - a[1]) / (b[1] - a[1]) * .3, .995
            uv.data[li].uv = (u, h)
tank_uv(water, (x0 + .01, y0 + .01, 1.06), (x1 - .01, y1 - .01, 1.4))
box('tank gravel', (x0 + .01, y0 + .01, 1.045), (x1 - .01, y1 - .01, 1.075), mat('gravel', (.45, .35, .2), .9), 'decor')

FONT = 'C:/Windows/Fonts/'
# Framed snapshots on the graffiti wall, cut from the invented collage
for i, (y, z, w, h) in enumerate(((1.4, 1.7, .55, .42), (2.6, 1.55, .4, .5), (3.2, 1.85, .5, .38), (3.9, 1.6, .45, .55), (5.6, 1.7, .6, .45), (6.2, 1.5, .3, .4))):
    fr = box(f'frame{i}', (8.36, y - w / 2 - .03, z - h / 2 - .03), (8.39, y + w / 2 + .03, z + h / 2 + .03), M['black'], 'decor', bevel=.004)
    pic = box(f'picture{i}', (8.355, y - w / 2, z - h / 2), (8.36, y + w / 2, z + h / 2), M['collage'], 'decor'); uv = pic.data.uv_layers.new(name='uv'); u0, v0 = R.random() * .6, R.random() * .5
    for p in pic.data.polygons:
        for li in p.loop_indices:
            v = pic.data.vertices[pic.data.loops[li].vertex_index].co; uv.data[li].uv = (u0 + (y + w / 2 - v.y) / 4, v0 + (v.z - z + h / 2) / 2)
heart = text('heart', '\u2665', FONT + 'seguisym.ttf', .35, (8.37, 4.3, 2.15), (math.pi / 2, 0, -math.pi / 2), emit('heart', (1, .1, .1), 1.5), 'decor', extrude=.02)

# Ranking boards on the left wall: chalk, crown neon, red frames
for i, (y, m) in enumerate(((5.75, 'chalkrank'), (6.55, 'chalkshot'), (7.3, 'chalkrank'))):
    b = box(f'board{i}', (.02, y - .3, 1.25), (.05, y + .3, 2.1), M[m], 'decor'); uv = b.data.uv_layers.new(name='uv')
    for p in b.data.polygons:
        for li in p.loop_indices:
            v = b.data.vertices[b.data.loops[li].vertex_index].co; uv.data[li].uv = ((v.y - y + .3) / .6, (v.z - 1.25) / .85)
    box(f'board{i} frame', (.015, y - .33, 1.22), (.035, y + .33, 2.13), M['tablered'], 'decor', bevel=.004)

def neon(name, body, ff, size, loc, dirn, m, extra_rot=0.):
    rot = (math.pi / 2, 0, face(dirn) + extra_rot)
    o = text(name, body, FONT + ff, size, loc, rot, m, 'neon', bevel=.006, fill='NONE'); return o
neon('vip neon', 'VIP', 'georgiab.ttf', .3, (8.27, 11.6, 2.25), '-y', LED['magenta'])
neon('music neon', 'Music is\nmy Life', 'segoesc.ttf', .17, (9.55, 8.0, 1.85), '-x', LED['cyan'])
neon('shot neon', 'SHOT', 'impact.ttf', .2, (.06, 6.55, 2.33), '+x', LED['yellow'])
neon('clover neon', '\u2663', 'seguisym.ttf', .3, (2.75, .06, 2.32), '+y', LED['green'])
neon('exit sign', 'EXIT', 'arialbd.ttf', .08, (.9, .05, 2.33), '+y', LED['green'])

# Paper lantern by the window: the bar's name in katakana
LZ = 1.75
lan = lathe_mesh('lantern', [(0, -.33), (.11, -.33)] + [(.11 + .12 * math.sin(math.pi * k / 16), -.32 + .64 * k / 16) for k in range(17)] + [(.11, .33), (0, .33)], 48); lan.materials.append(LANTERN)
place('lantern', lan, (1.2, .55, LZ), 'decor')
for z in (-.34, .34): cyl(f'lantern cap{z}', 1.2, .55, LZ + z - .02, LZ + z + .02, .115, M['black'], 'decor')
text('lantern name', '\u30d7\n\u30ed\n\u30d1\n\u30ac\n\u30f3\n\u30c0', FONT + 'YuGothB.ttc', .085, (1.2, .55 + .235, LZ + .02), (math.pi / 2, 0, math.pi), M['black'], 'decor', extrude=.002)
tube('lantern cord', [(1.2, .55, LZ + .36), (1.2, .55, H)], .004, M['black'], 'decor')

# Dart machine: tall black cabinet, glowing board, red side panels
DM = PLAN['dartMachines'][0]; x0, y0, x1, y1 = DM['rect']
box('dart cabinet', (x0, y0, 0), (x1, y1, 2.3), M['black'], 'decor', bevel=.02)
for yy in (y0 - .005, y1): box(f'dart side{yy}', (x0 + .05, yy, .3), (x1 - .05, yy + .005, 2.1), emit('dart panel', (1, .05, .08), .35), 'decor')
dart = emit('dartboard', (1, .55, .75), 3.)
db = cyl('dart board', 0, 0, -.01, .01, .2, dart, 'decor', 64, False); db.data.transform(Matrix.Rotation(math.pi / 2, 4, 'Y')); db.location = (x0 - .015, (y0 + y1) / 2, 1.73)
torus('dart ring', 0, 0, 0, .22, .02, M['black'], 'decor'); dr = bpy.data.objects['dart ring']; dr.data.transform(Matrix.Rotation(math.pi / 2, 4, 'Y')); dr.location = (x0 - .02, (y0 + y1) / 2, 1.73)
box('dart display', (x0 - .01, y0 + .12, 2.0), (x0, y1 - .12, 2.22), M['tvblue'], 'decor')
for i in range(12): cyl(f'dart btn{i}', x0 - .01, y0 + .18 + (i % 6) * .08, .95 + (i // 6) * .07, .95 + (i // 6) * .07 + .03, .015, R.choice([LED['amber'], LED['green'], LED['red']]), 'decor', 12, False)

# Pole
P = PLAN['pole']; cyl('pole', *P['centre'], 0, H, .025, M['chrome'], 'decor', 32)

# DJ booth: brick base, signed timber top, fairy lights, CDs behind
DJ = PLAN['djBooth']
dj = slab('dj base', DJ['counterPolygon'][:-1], 0, .95, M['brick'], 'decor')  # slab() box-maps in metres
slab('dj top', [(x - .02 if x < 8.3 else x + .02, y) for x, y in DJ['counterPolygon'][:-1]], .95, 1.0, M['woodmarks'], 'decor')
box('dj deck', (8.3, 7.3, 1.0), (9.05, 7.44, 1.08), M['black'], 'decor', bevel=.005)
x0, y0, x1, y1 = DJ['speakerRect']; box('speaker', (x0, y0, 0), (x1, y1, .62), M['black'], 'decor', bevel=.01)
for i, (x0, y0, x1, y1) in enumerate(DJ['cdShelves']):
    box(f'cd case{i}', (x0, y0, .1), (x1, y1, 2.3), M['wood'], 'decor', bevel=.004)
    facing = '-x' if (x1 - x0) < (y1 - y0) else '+y'
    for r in range(11):
        z = .18 + r * .19
        if facing == '-x': o = box(f'cds{i}.{r}', (x0 - .005, y0 + .03, z), (x0, y1 - .03, z + .145), M['cdshelf'], 'decor')
        else: o = box(f'cds{i}.{r}', (x0 + .03, y1, z), (x1 - .03, y1 + .005, z + .145), M['cdshelf'], 'decor')
        uv = o.data.uv_layers.new(name='uv'); off = R.random()
        for p in o.data.polygons:
            for li in p.loop_indices:
                v = o.data.vertices[o.data.loops[li].vertex_index].co; uv.data[li].uv = (off + (v.y if facing == '-x' else v.x) / 2.4, (v.z - z) / .145)
fairy = LED['amber']
def lights_along(name, pts, n, m, c='decor', r=.008):
    bm = bmesh.new()
    for k in range(n):
        t = k / (n - 1) * (len(pts) - 1); i = min(int(t), len(pts) - 2); f = t - i; p = Vector(pts[i]).lerp(Vector(pts[i + 1]), f)
        p += Vector((0, 0, -abs(math.sin(k * .7)) * .02)); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=r, matrix=Matrix.Translation(p))
    return new_obj(name, bm, m, c)
lights_along('dj fairy', [(8.17, 7.25, 1.0), (9.18, 7.25, 1.0)], 30, LED['red'])
lights_along('bar garland', [(.9, 7.45, 2.4), (3.5, 7.45, 2.3), (6.1, 7.45, 2.4)], 70, LED['red'])
lights_along('graffiti garland', [(8.38, .9, 2.28), (8.38, 3.3, 2.2), (8.38, 6.6, 2.28)], 90, LED['warm'])
lights_along('window garland', [(.7, .06, 2.15), (3.5, .06, 2.1), (6.9, .06, 2.15)], 80, LED['warm'])

# White ice machine by the bar's end and the gold mirror over the mural
box('ice machine', (6.25, 7.5, 0), (6.85, 8.05, 1.1), mat('white enamel', (.8, .8, .78), .3), 'decor', bevel=.01)
torus('mirror frame', 0, 0, 0, .42, .06, M['gold'], 'decor'); mf = bpy.data.objects['mirror frame']
mf.data.transform(Matrix.Rotation(math.pi / 2, 4, 'Y')); mf.location = (9.52, 9.3, 2.05)
cyl('mirror glass', 0, 0, -.005, .005, .4, M['mirror'], 'decor', 64, False); mg = bpy.data.objects['mirror glass']; mg.data.transform(Matrix.Rotation(math.pi / 2, 4, 'Y')); mg.location = (9.53, 9.3, 2.05)

# Ceiling clutter: beams, a duct, speakers, the mirror ball and dome lamps
for i, x in enumerate((1.5, 3.4, 5.3, 7.4)): box(f'beam{i}', (x - .12, 0, H - .22), (x + .12, 8.1 if x < 7 else 11.65, H), M['black'], 'ceiling')
tube('duct', [(.4, 4.6, H - .2), (6.8, 4.6, H - .2), (6.8, 9.5, H - .2)], .13, M['steel'], 'ceiling')
for i, (x, y) in enumerate(((.4, 7.7), (8.1, .4), (9.3, 11.3), (4.0, .4))): box(f'speaker{i}', (x - .15, y - .12, H - .45), (x + .15, y + .12, H - .05), M['black'], 'ceiling', bevel=.01)
BALL = Vector((3.9, 3.7, H - .3))
ball = bpy.data.objects.new('mirror ball', None); link(ball, 'ceiling')
bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=24, radius=.17, matrix=Matrix.Translation(BALL))
for f in bm.faces: f.smooth = False
new_obj('mirror ball mesh', bm, mat('facets', (.9, .9, .9), .05, 1), 'ceiling')
tube('ball rod', [tuple(BALL + Vector((0, 0, .17))), tuple(BALL + Vector((0, 0, .3)))], .006, M['chrome'], 'ceiling')
dome = lathe_mesh('dome', [(0, .2), (.03, .2), (.035, .17), (.17, .02), (.19, 0), (.185, -.005), (.16, .015), (.03, .155), (0, .16)], 48); dome.materials.append(M['blackmetal'])
DOMES = [(3.5, 7.0, 2.05), (1.6, .9, 2.1), (4.5, .9, 2.1), (7.6, 9.3, 2.1), (7.7, 11.0, 2.0)]
for i, (x, y, z) in enumerate(DOMES):
    place(f'dome{i}', dome, (x, y, z), 'ceiling'); tube(f'dome cord{i}', [(x, y, z + .2), (x, y, H)], .004, M['black'], 'ceiling')
    cyl(f'dome bulb{i}', x, y, z + .03, z + .09, .03, LED['warm'], 'ceiling', 16)

# ---------------------------------------------------------------- Christmas (it is December): tree, baubles, lights. One collection, easy to switch off.
if '--no-xmas' not in ARGS:
    TR = PLAN['christmasTree']; tx, ty = TR['centre']
    needles = mat('needles', (.02, .07, .03), .7); nt, N_, L_, b = nodes(needles); nz = N_.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 60; nz.inputs['Detail'].default_value = 10
    bp = N_.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 1; bp.inputs['Distance'].default_value = .02; L_.new(nz.outputs['Fac'], bp.inputs['Height']); L_.new(bp.outputs[0], b.inputs['Normal'])
    for k in range(7):
        z = .35 + k * .24; r = .46 * (1 - k / 7.6)
        tier = lathe_mesh(f'tier{k}', [(0, z + .4), (r * .35, z + .25), (r, z), (r * .7, z - .02), (0, z + .05)], 18); tier.materials.append(needles)
        o = place(f'tree tier{k}', tier, (tx, ty, 0), 'xmas', rot=k * .4)
        md = o.modifiers.new('disp', 'DISPLACE'); tx_ = bpy.data.textures.new(f'needle{k}', 'CLOUDS'); tx_.noise_scale = .05; md.texture = tx_; md.strength = .06
        md2 = o.modifiers.new('sub', 'SUBSURF'); md2.levels = md2.render_levels = 2; o.modifiers.move(1, 0)
    cyl('tree pot', tx, ty, 0, .3, .2, mat('pot', (.5, .05, .04), .4), 'xmas', 32)
    cols = [LED['red'], LED['amber'], LED['cyan'], LED['green'], LED['magenta']]
    bm = bmesh.new()
    for k in range(140):
        t = k / 140; z = .4 + t * 1.65; r = .42 * (1 - (z - .35) / 1.85) + .02; a = t * 6.28 * 9
        bmesh.ops.create_icosphere(bm, subdivisions=1, radius=.012, matrix=Matrix.Translation((tx + r * math.cos(a), ty + r * math.sin(a), z)))
    new_obj('tree lights', bm, LED['warm'], 'xmas')
    for c_i, cm in enumerate(cols):
        bm = bmesh.new()
        for k in range(10):
            z = R.uniform(.45, 1.9); r = .4 * (1 - (z - .35) / 1.85) + .03; a = R.uniform(0, 6.28)
            bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=8, radius=.035, matrix=Matrix.Translation((tx + r * math.cos(a), ty + r * math.sin(a), z)))
        new_obj(f'baubles{c_i}', bm, mat(f'bauble{c_i}', [(.8, .05, .04), (.85, .6, .2), (.2, .5, .9), (.1, .6, .2), (.8, .2, .8)][c_i], .15, .9), 'xmas', True)
    # tinsel along the bar and mural, a wreath on the wall by the DJ corner
    tin = mat('tinsel', (.9, .1, .08), .25, .9)
    tube('tinsel bar', [(.9 + k * .26, 7.47, 2.35 - abs(math.sin(k * 1.3)) * .1) for k in range(20)], .025, tin, 'xmas')
    tube('tinsel mural', [(9.55, 8.4 + k * .17, 2.18 - abs(math.sin(k * 1.1)) * .14) for k in range(20)], .025, mat('gold tinsel', (.9, .65, .2), .25, 1), 'xmas')
    torus('wreath', 0, 0, 0, .2, .07, needles, 'xmas'); w_ = bpy.data.objects['wreath']; w_.data.transform(Matrix.Rotation(math.pi / 2, 4, 'X')); w_.location = (7.8, 6.62, 1.85)

# ---------------------------------------------------------------- lights
def light(name, kind, loc, power, color, aim=None, size=.1, spot=None, blend=.4, c='lights', size_y=None):
    L = bpy.data.lights.new(name, kind); L.energy = power; L.color = color
    if kind == 'SPOT': L.spot_size = math.radians(spot or 45); L.spot_blend = blend; L.shadow_soft_size = size
    elif kind == 'AREA':
        L.shape = 'RECTANGLE'; L.size = size; L.size_y = size_y or size
    else: L.shadow_soft_size = size
    o = bpy.data.objects.new(name, L); o.location = loc; o.visible_camera = False; o.visible_glossy = o.visible_transmission = kind != 'AREA' or size * (size_y or size) < .05
    if aim: o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return link(o, c)

WARM = (1., .62, .34)
# warm downlights over every table and along the bar
for t in PLAN['tables']:
    x, y = t['centre']; z = .22 if t['id'] == 'V1' else 0
    light(f'spot {t["id"]}', 'SPOT', (x, y, H - .03), 55, WARM, (x, y, 0), .05, 48, .55)
for x in (1.5, 2.6, 3.7, 4.8, 5.7): light(f'bar spot{x}', 'SPOT', (x, 6.5, H - .03), 40, WARM, (x, 6.4, 0), .05, 40, .5)
for x in (2.2, 2.9, 3.6, 4.3, 4.9): light(f'shelf spot{x}', 'SPOT', (x, 7.35, H - .03), 22, WARM, (x, 7.95, 1.5), .04, 30, .5)
light('door spot', 'SPOT', (.6, 1.6, H - .03), 25, WARM, (.1, 1.6, 1), .05, 50, .5)
light('aquarium spot', 'SPOT', (.6, 3.8, H - .03), 25, WARM, (.3, 3.9, 1), .05, 50, .5)
light('dj spot', 'SPOT', (8.7, 7.5, H - .03), 30, WARM, (9.4, 7.6, 1.2), .05, 55, .5)
for i, (x, y, z) in enumerate(DOMES): light(f'dome light{i}', 'SPOT', (x, y, z + .05), 45, (1, .66, .38), (x, y, 0), .04, 80, .7)
# coloured washes that throw the LED colours into the room
light('bar front blue', 'AREA', (3.4, 6.05, .9), 60, hexc('#153DFF'), (3.4, 5.6, 0), 4.8, size_y=.05)
light('bar kick blue', 'AREA', (3.4, 6.1, .08), 25, hexc('#063CFF'), (3.4, 5.6, 0), 4.8, size_y=.03)
for z in (1.18, 1.48, 1.78, 2.08): light(f'shelf violet{z}', 'AREA', (3.5, 7.83, z - .04), 5, hexc('#841CFF'), (3.5, 7.95, z - 1), 2.9, size_y=.03)
light('back violet', 'AREA', (3.5, 8.0, 1.7), 8, hexc('#841CFF'), (3.5, 6.0, 1.7), 2.9, size_y=1.3)
for y in (1.0, 2.2, 3.4, 4.6, 5.9): light(f'wall wash{y}', 'SPOT', (7.75, y, H - .03), 35, WARM, (8.4, y, 1.5), .05, 60, .6)
light('graffiti red', 'AREA', (8.32, 3.3, 1.08), 8, hexc('#FF2416'), (7.0, 3.3, 1.2), 6.4, size_y=.03)
light('bench blue', 'AREA', (8.0, 3.3, .06), 30, hexc('#063CFF'), (7.0, 3.3, 0), 6.0, size_y=.03)
light('vip red', 'AREA', (8.3, 11.55, 1.25), 25, hexc('#FF2416'), (8.3, 10.5, 1.0), 2.4, size_y=.05)
light('vip red side', 'AREA', (9.5, 9.6, 1.05), 25, hexc('#FF2416'), (8.0, 9.6, 1.0), 3.0, size_y=.03)
light('vip blue', 'AREA', (8.3, 10.0, .2), 25, hexc('#063CFF'), (8.3, 9.4, 0), 2.4, size_y=.03)
light('vip magenta', 'POINT', (8.27, 11.4, 2.25), 8, hexc('#EE20FF'), size=.1)
light('music cyan', 'POINT', (9.3, 8.0, 1.85), 6, hexc('#00DCFF'), size=.15)
light('lantern glow', 'POINT', (1.2, .55, LZ), 25, (1, .42, .12), size=.2)
light('fridge glow0', 'AREA', (1.44, 7.45, 1.0), 20, (1, .6, .3), (1.44, 6, 1), .9, size_y=1.6)
light('fridge glow1', 'AREA', (5.57, 7.45, 1.0), 20, (1, .6, .3), (5.57, 6, 1), .9, size_y=1.6)
light('street', 'AREA', (3.8, -.6, 1.2), 120, (.45, .55, 1.), (3.8, 3, 1.0), 6.3, size_y=1.8)
light('tree glow', 'POINT', (6.32, .52, 1.2), 12, (1, .7, .4), size=.3)
# the mirror ball throws dots: 70 narrow spots in red, green, blue and white
dots = [(1, .1, .1), (.1, 1, .2), (.15, .3, 1), (1, 1, 1)]
for k in range(70):
    a = R.uniform(0, 6.28); el = R.uniform(-1.35, -.05); d = Vector((math.cos(a) * math.cos(el), math.sin(a) * math.cos(el), math.sin(el)))
    light(f'dot{k}', 'SPOT', BALL + d * .18, 1.2, dots[k % 4], BALL + d * 5, .001, 1.2, .15, 'dots')

# ---------------------------------------------------------------- render setup
S.view_settings.view_transform = 'AgX'; S.view_settings.exposure = float(arg('--exposure', '1.1'))
try: S.view_settings.look = 'AgX - Punchy'
except Exception as e: print('look', e)
S.cycles.use_denoising = True; S.cycles.denoiser = 'OPENIMAGEDENOISE'
try: S.cycles.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
except Exception: pass
S.cycles.use_adaptive_sampling = True; S.cycles.adaptive_threshold = .02; S.cycles.max_bounces = 10; S.cycles.diffuse_bounces = 5; S.cycles.glossy_bounces = 4
S.cycles.transmission_bounces = 8; S.cycles.sample_clamp_indirect = 8; S.cycles.blur_glossy = .7; S.cycles.use_light_tree = True
S.cycles.caustics_reflective = S.cycles.caustics_refractive = False
S.render.film_transparent = False

def camera(name, loc, aim, lens=18, shift=(0, 0)):
    cd = bpy.data.cameras.new(name); cd.lens = lens; cd.shift_x, cd.shift_y = shift; cd.clip_start = .05; cd.clip_end = 60
    o = bpy.data.objects.new(name, cd); o.location = loc; o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); link(o, 'cameras'); return o

VIEWS = {
    'overview': ((-1.2, -3.6, 9.2), (4.7, 5.2, 0), 22),
    'bar': ((3.4, 2.4, 1.45), (3.4, 8.1, 1.35), 16),
    'vip': ((7.65, 7.4, 1.7), (8.6, 11.6, .9), 15),
    'graffiti': ((3.6, 3.4, 1.55), (8.4, 3.0, 1.0), 16),
    'window': ((4.2, 6.3, 1.6), (3.3, 0, 1.15), 16),
    'door': ((5.2, 4.4, 1.55), (0, 3.6, 1.2), 16),
}
for k, (loc, aim, lens) in VIEWS.items(): camera('cam ' + k, loc, aim, lens)

bpy.ops.wm.save_as_mainfile(filepath=str(WORK / 'room.blend'))
print('SAVED', len(bpy.data.objects), 'objects')

views = [v for v in arg('--views', '').split(',') if v]
if views:
    S.cycles.samples = int(arg('--spp', '128')); w = int(arg('--w', '1280')); S.render.resolution_x = w; S.render.resolution_y = int(w * 9 / 16)
    for v in views:
        cutaway = v == 'overview'
        for c_name in ('ceiling',): COLS[c_name].hide_render = cutaway
        for side in ('+y', '+x'):  # the window wall and the entry wall face the overview camera
            if f'wall_{side}' in COLS: COLS[f'wall_{side}'].hide_render = cutaway and side in ('+y', '+x')
        S.camera = bpy.data.objects['cam ' + v]; S.render.filepath = str(WORK / f'view-{v}.png'); bpy.ops.render.render(write_still=True); print('VIEW', v, flush=True)
