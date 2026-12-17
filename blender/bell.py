"""The bar's hand bell, the one you ring to buy everyone a shot. Aged cast brass, a turned mahogany handle under lacquer,
a brass collar, an iron clapper, and SHAKE IT!.. in white paint marker round the skirt (blender/bell_paint.py).
It hangs from a screw eye at the end of the lantern string, so it is lit by the lanterns on its left.
  python blender/bell_paint.py
  D:/blender/blender.exe -b --factory-startup -P blender/bell.py -- [--spp 768] [--h 1536] [--look]
Writes design/bell/body.png and clapper.png (same frame, transparent), still.png (both), bell.json (pivots in pixels)"""
import bpy, bmesh, math, json, sys
from pathlib import Path
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(k, d): return ARGS[ARGS.index(k) + 1] if k in ARGS else d
SPP = int(arg('--spp', '768')); HEIGHT = int(arg('--h', '1536'))
OUT = Path('design/bell').resolve(); OUT.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; S.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
for kind in ('OPTIX', 'CUDA'):
    try:
        prefs.compute_device_type = kind; prefs.get_devices()
        for d in prefs.devices: d.use = d.type == kind
        S.cycles.device = 'GPU'; break
    except Exception as e: print(kind, e)
CM = .01

# ---------- Shapes: everything is turned, so every part is a profile spun round z ----------
def catmull(pts, n=12):
    """Smooth curve through (r, z) points; n samples per span."""
    out = []
    P = [pts[0]] + pts + [pts[-1]]
    for i in range(1, len(P) - 2):
        a, b, c, d = map(Vector, (P[i - 1], P[i], P[i + 1], P[i + 2]))
        for k in range(n):
            t = k / n; t2 = t * t; t3 = t2 * t
            out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3))
    out.append(Vector(pts[-1])); return out

def lathe(name, prof, seg=192, mat=None):
    """prof: closed (r, z) loop in cm. Points on the axis collapse into poles."""
    bm = bmesh.new(); rings = []
    for p in prof:
        r, z = max(0., p[0]) * CM, p[1] * CM
        rings.append([bm.verts.new((r * math.cos(2 * math.pi * j / seg), r * math.sin(2 * math.pi * j / seg), z)) for j in range(seg)])
    for i in range(len(rings)):
        a, b = rings[i], rings[(i + 1) % len(rings)]
        for j in range(seg):
            try: bm.faces.new((a[j], a[(j + 1) % seg], b[(j + 1) % seg], b[j]))
            except ValueError: pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-7)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); S.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38)); ob.select_set(False)
    if mat: me.materials.append(mat)
    return ob

# Bell: cast, thick at the sound bow, a rolled lip, a straight flared skirt and a round shoulder.
OUTER = [(5.47, .16), (5.53, .42), (5.44, .80), (5.17, 1.38), (4.72, 2.45), (4.27, 3.62), (3.91, 4.82), (3.63, 6.02),
         (3.43, 7.00), (3.16, 7.80), (2.68, 8.40), (2.00, 8.78), (1.30, 8.95), (1.05, 8.98)]
outer = catmull(OUTER, 14)
inner = []
for i, p in enumerate(outer):
    q = outer[min(i + 1, len(outer) - 1)] - outer[max(i - 1, 0)]; n = Vector((q.y, -q.x)).normalized()   # points outwards
    if n.x < 0: n = -n
    t = .44 - .20 * min(1, max(0, (p.y - .5) / 2.2))
    inner.append(p - n * t)
inner = [v for v in inner if v.y < 8.62]
lip = [Vector((inner[0].x + (outer[0].x - inner[0].x) * k, .16 - .16 * math.sin(math.pi * k) - .02)) for k in (.15, .35, .5, .65, .85)]
bell_prof = [*outer, Vector((0, 8.98)), Vector((0, 8.62)), *reversed(inner), *lip]
# Collar: a brass ferrule with a bead where it meets the bell and a step under the wood.
collar_prof = [Vector(p) for p in [(0, 8.80), (1.22, 8.80), (1.30, 8.92), (1.27, 9.08), (1.12, 9.18), (1.04, 9.40), (.98, 9.90), (.97, 10.40), (1.04, 10.52), (1.08, 10.66), (1.05, 10.80), (0, 10.80)]]
# Handle: turned mahogany, two cut rings low down, a long swell and an egg-shaped top.
H = [(.93, 10.80), (.97, 10.95), (1.00, 11.25), (1.02, 11.62)]
cut = lambda z: [(1.03, z - .10), (.94, z - .03), (.92, z), (.94, z + .03), (1.04, z + .10)]
handle_prof = [Vector((0, 10.80)), *map(Vector, H), *map(Vector, cut(11.80)), *map(Vector, cut(12.28)),
               *catmull([(1.06, 12.45), (1.08, 13.6), (1.12, 15.2), (1.20, 17.1), (1.30, 19.0), (1.36, 20.35), (1.34, 21.25), (1.19, 21.98), (.86, 22.52), (.42, 22.84), (0, 22.92)], 10)]

# ---------- Materials ----------
def nodes(m): m.use_nodes = True; return m.node_tree.nodes, m.node_tree.links.new
def ramp(nt, x, *stops):
    r = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(x, r.inputs[0]); e = r.color_ramp.elements
    while len(e) < len(stops): e.new(.5)
    for s, (p, c) in zip(e, stops): s.position = p; s.color = (*c, 1) if len(c) == 3 else c
    return r.outputs[0]
def noise(nt, scale, detail=4, rough=.55, dist=0., co=None, dim='3D'):
    n = nt.nodes.new('ShaderNodeTexNoise'); n.noise_dimensions = dim; n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail
    n.inputs['Roughness'].default_value = rough; n.inputs['Distortion'].default_value = dist
    if co is not None: nt.links.new(co, n.inputs['Vector'])
    return n
def op(nt, kind, a, b=None):
    n = nt.nodes.new('ShaderNodeMath'); n.operation = kind
    for i, v in enumerate((a, b)):
        if v is None: continue
        if isinstance(v, (int, float)): n.inputs[i].default_value = v
        else: nt.links.new(v, n.inputs[i])
    return n.outputs[0]
def mixc(nt, f, a, b, blend='MIX'):
    m = nt.nodes.new('ShaderNodeMix'); m.data_type = 'RGBA'; m.blend_type = blend
    if isinstance(f, (int, float)): m.inputs[0].default_value = f
    else: nt.links.new(f, m.inputs[0])
    for s, v in ((6, a), (7, b)):
        if isinstance(v, tuple): m.inputs[s].default_value = (*v, 1)
        else: nt.links.new(v, m.inputs[s])
    return m.outputs[2]

PAINT = bpy.data.images.load(str(OUT / 'paint.png')); PAINT.colorspace_settings.name = 'Non-Color'

def brass(name, painted=False):
    """Cast brass that has been handled for years: tarnish in the hollows, bright where hands and the bar top rub it,
    fine lathe marks round the axis, fingerprints in the gloss, and a few scratches."""
    m = bpy.data.materials.new(name); N, L = nodes(m); nt = m.node_tree
    b = N['Principled BSDF']; tc = N.new('ShaderNodeTexCoord'); obj = tc.outputs['Object']
    ao = N.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = .012; ao.samples = 16
    geo = N.new('ShaderNodeNewGeometry')
    patches = noise(nt, 18, 6, .62, .4, obj); smudge = noise(nt, 55, 3, .5, 0, obj); micro = noise(nt, 2600, 2, .5, 0, obj)
    edge = ramp(nt, geo.outputs['Pointiness'], (.5, (0, 0, 0)), (.56, (1, 1, 1)))
    tarnish = op(nt, 'MULTIPLY', ramp(nt, patches.outputs['Fac'], (.38, (0, 0, 0)), (.62, (1, 1, 1))), .72)
    tarnish = op(nt, 'MAXIMUM', tarnish, ramp(nt, ao.outputs['AO'], (.35, (1, 1, 1)), (.92, (0, 0, 0))))
    base = mixc(nt, tarnish, (.64, .50, .17), (.21, .16, .055))                   # aged brass to dark tarnish
    base = mixc(nt, op(nt, 'MULTIPLY', edge, .7), base, (.86, .66, .33))           # worn bright on the rims
    rough = ramp(nt, smudge.outputs['Fac'], (.30, (.15, .15, .15)), (.72, (.34, .34, .34)))
    rough = mixc(nt, tarnish, rough, (.52, .52, .52))
    # lathe marks: rings round the axis, too fine to see, that stretch the highlights sideways
    tan = N.new('ShaderNodeTangent'); tan.direction_type = 'RADIAL'; tan.axis = 'Z'
    L(tan.outputs[0], b.inputs['Tangent']); b.inputs['Anisotropic'].default_value = .2
    sep = N.new('ShaderNodeSeparateXYZ'); L(obj, sep.inputs[0])
    rings = N.new('ShaderNodeTexWave'); rings.wave_type = 'BANDS'; rings.bands_direction = 'Z'; rings.inputs['Scale'].default_value = 520; rings.inputs['Distortion'].default_value = 3
    rings.inputs['Detail'].default_value = 2; L(obj, rings.inputs['Vector'])
    scr = N.new('ShaderNodeTexWave'); scr.wave_type = 'BANDS'; scr.bands_direction = 'DIAGONAL'; scr.inputs['Scale'].default_value = 34; scr.inputs['Distortion'].default_value = 22
    scr.inputs['Detail'].default_value = 1; scr.inputs['Detail Scale'].default_value = 3; L(obj, scr.inputs['Vector'])
    scratch = ramp(nt, scr.outputs['Fac'], (.0, (1, 1, 1)), (.008, (0, 0, 0)))
    scratch = op(nt, 'MULTIPLY', scratch, ramp(nt, noise(nt, 6, 2, .5, 0, obj).outputs['Fac'], (.55, (0, 0, 0)), (.62, (1, 1, 1))))
    height = op(nt, 'ADD', op(nt, 'MULTIPLY', rings.outputs['Fac'], .10), op(nt, 'MULTIPLY', micro.outputs['Fac'], .5))
    height = op(nt, 'SUBTRACT', height, op(nt, 'MULTIPLY', scratch, .0))
    bump = N.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = .16; bump.inputs['Distance'].default_value = .00025; L(height, bump.inputs['Height'])
    dents = N.new('ShaderNodeBump'); dents.inputs['Strength'].default_value = .5; dents.inputs['Distance'].default_value = .0006
    L(noise(nt, 9, 2, .5, 0, obj).outputs['Fac'], dents.inputs['Height']); L(dents.outputs[0], bump.inputs['Normal'])
    b.inputs['Metallic'].default_value = 1; L(base, b.inputs['Base Color']); L(rough, b.inputs['Roughness']); L(bump.outputs[0], b.inputs['Normal'])
    if not painted: return m
    # SHAKE IT!.. : u runs round the bell (0 faces the camera), v from the lip to the shoulder
    ang = op(nt, 'ARCTAN2', sep.outputs['X'], op(nt, 'MULTIPLY', sep.outputs['Y'], -1))
    u = op(nt, 'ADD', op(nt, 'MULTIPLY', ang, 1.22 / (2 * math.pi)), .5)
    v = op(nt, 'DIVIDE', sep.outputs['Z'], 8.8 * CM)
    uv = N.new('ShaderNodeCombineXYZ'); L(u, uv.inputs[0]); L(v, uv.inputs[1])
    tex = N.new('ShaderNodeTexImage'); tex.image = PAINT; tex.extension = 'CLIP'; tex.interpolation = 'Cubic'; L(uv.outputs[0], tex.inputs[0])
    wear = ramp(nt, noise(nt, 120, 3, .6, 0, obj).outputs['Fac'], (.30, (.55, .55, .55)), (.48, (1, 1, 1)))
    paint = op(nt, 'MULTIPLY', tex.outputs['Color'], wear)
    paint = op(nt, 'MINIMUM', op(nt, 'MULTIPLY', paint, 1.25), 1)
    p = N.new('ShaderNodeBsdfPrincipled'); p.inputs['Roughness'].default_value = .62
    L(mixc(nt, ramp(nt, ao.outputs['AO'], (.4, (1, 1, 1)), (.95, (0, 0, 0))), (.80, .78, .72), (.42, .38, .30)), p.inputs['Base Color'])
    pb = N.new('ShaderNodeBump'); pb.inputs['Strength'].default_value = .6; pb.inputs['Distance'].default_value = .00035; L(paint, pb.inputs['Height']); L(bump.outputs[0], pb.inputs['Normal'])
    L(pb.outputs[0], p.inputs['Normal']); L(pb.outputs[0], b.inputs['Normal'])
    mx = N.new('ShaderNodeMixShader'); L(paint, mx.inputs[0]); L(b.outputs[0], mx.inputs[1]); L(p.outputs[0], mx.inputs[2])
    L(mx.outputs[0], N['Material Output'].inputs['Surface'])
    return m

def mahogany():
    """Turned mahogany: long grain up the handle, open pores, deep red-brown under a thick, slightly worn lacquer."""
    m = bpy.data.materials.new('mahogany'); N, L = nodes(m); nt = m.node_tree; b = N['Principled BSDF']
    obj = N.new('ShaderNodeTexCoord').outputs['Object']
    mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (90, 90, 3.0); L(obj, mp.inputs[0])
    grain = noise(nt, 1, 8, .62, 1.6, mp.outputs[0])
    wave = N.new('ShaderNodeTexWave'); wave.wave_type = 'RINGS'; wave.rings_direction = 'Z'; wave.inputs['Scale'].default_value = .9; wave.inputs['Distortion'].default_value = 9
    wave.inputs['Detail'].default_value = 4; L(mp.outputs[0], wave.inputs['Vector'])
    f = op(nt, 'ADD', op(nt, 'MULTIPLY', grain.outputs['Fac'], .55), op(nt, 'MULTIPLY', wave.outputs['Fac'], .45))
    col = ramp(nt, f, (.30, (.020, .004, .003)), (.48, (.060, .011, .007)), (.66, (.13, .026, .016)), (.86, (.21, .050, .030)))
    pores = noise(nt, 1, 2, .5, 0, None); mp2 = N.new('ShaderNodeMapping'); mp2.inputs['Scale'].default_value = (900, 900, 40); L(obj, mp2.inputs[0]); L(mp2.outputs[0], pores.inputs['Vector'])
    col = mixc(nt, .5, col, ramp(nt, pores.outputs['Fac'], (.30, (.35, .30, .28)), (.42, (1, 1, 1))), 'MULTIPLY')
    ao = N.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = .006
    col = mixc(nt, 1, col, ramp(nt, ao.outputs['AO'], (.3, (.25, .2, .2)), (.9, (1, 1, 1))), 'MULTIPLY')
    L(col, b.inputs['Base Color']); b.inputs['Roughness'].default_value = .45
    b.inputs['Coat Weight'].default_value = .55; b.inputs['Coat IOR'].default_value = 1.52
    L(ramp(nt, noise(nt, 30, 3, .5, 0, obj).outputs['Fac'], (.4, (.05, .05, .05)), (.75, (.16, .16, .16))), b.inputs['Coat Roughness'])
    bump = N.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = .25; bump.inputs['Distance'].default_value = .0003; L(f, bump.inputs['Height']); L(bump.outputs[0], b.inputs['Normal'])
    return m

def iron():
    m = bpy.data.materials.new('iron'); N, L = nodes(m); nt = m.node_tree; b = N['Principled BSDF']; obj = N.new('ShaderNodeTexCoord').outputs['Object']
    n = noise(nt, 90, 5, .6, 0, obj)
    L(ramp(nt, n.outputs['Fac'], (.35, (.16, .15, .14)), (.65, (.30, .19, .11))), b.inputs['Base Color'])
    b.inputs['Metallic'].default_value = .85; L(ramp(nt, n.outputs['Fac'], (.3, (.38, .38, .38)), (.7, (.62, .62, .62))), b.inputs['Roughness'])
    return m

BRASS = brass('brass'); BELL = brass('bell', painted=True); WOOD = mahogany(); IRON = iron()
bell = lathe('bell', bell_prof, 224, BELL)
collar = lathe('collar', collar_prof, 128, BRASS)
handle = lathe('handle', handle_prof, 128, WOOD)

# Screw eye in the top of the handle: the cord ties on here, and this is where the bell swings from.
bpy.ops.mesh.primitive_torus_add(major_radius=.42 * CM, minor_radius=.085 * CM, major_segments=48, minor_segments=16, location=(0, 0, 23.40 * CM), rotation=(math.pi / 2, 0, 0))
eye = bpy.context.object; eye.name = 'eye'; eye.data.materials.append(BRASS); bpy.ops.object.shade_smooth()
bpy.ops.mesh.primitive_cylinder_add(radius=.09 * CM, depth=.62 * CM, vertices=16, location=(0, 0, 22.76 * CM))
shank = bpy.context.object; shank.data.materials.append(BRASS); bpy.ops.object.shade_smooth()
PIVOT = Vector((0, 0, (23.40 + .42 - .085) * CM))

# Clapper: an iron ball on a rod, hung from a loop under the crown. It hangs a little below the lip, so you see it swing on its own.
bpy.ops.mesh.primitive_uv_sphere_add(radius=.86 * CM, segments=48, ring_count=24, location=(0, 0, -.62 * CM))
ball = bpy.context.object; ball.data.materials.append(IRON); bpy.ops.object.shade_smooth()
bpy.ops.mesh.primitive_cylinder_add(radius=.15 * CM, depth=8.3 * CM, vertices=16, location=(0, 0, 4.27 * CM))
rod = bpy.context.object; rod.data.materials.append(IRON); bpy.ops.object.shade_smooth()
bpy.ops.mesh.primitive_torus_add(major_radius=.30 * CM, minor_radius=.07 * CM, location=(0, 0, 8.42 * CM), rotation=(math.pi / 2, 0, 0))
loop = bpy.context.object; loop.data.materials.append(IRON)
CLAPPER_PIVOT = Vector((0, 0, 8.55 * CM))
clapper = [ball, rod, loop]; body = [bell, collar, handle, eye, shank]

# ---------- Light: a dark bar, the lantern string on the left, a warm lamp above, neon behind ----------
S.world = bpy.data.worlds.new('bar'); S.world.use_nodes = True
S.world.node_tree.nodes['Background'].inputs[0].default_value = (.010, .006, .005, 1)
def area(name, loc, size, power, color, shape='SQUARE', size_y=None, aim=(0, 0, .11)):
    d = bpy.data.lights.new(name, 'AREA'); d.shape = shape; d.size = size; d.energy = power; d.color = color
    if size_y: d.size_y = size_y
    ob = bpy.data.objects.new(name, d); S.collection.objects.link(ob); ob.location = loc
    ob.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return ob
area('key', (-.44, -.50, .30), .10, 30, (1, .86, .70), 'RECTANGLE', .55)
area('top', (.04, -.08, .72), .30, 5, (1, .88, .74))
area('fill', (.50, -.62, .10), .7, 1.6, (1, .55, .45))
area('neon', (.36, .34, .17), .05, 16, (1, .42, .32), 'RECTANGLE', .62)
area('amber', (-.30, .42, .26), .24, 14, (1, .46, .18))
glow = bpy.data.materials.new('lantern'); N, L = nodes(glow); N.remove(N['Principled BSDF'])
em = N.new('ShaderNodeEmission'); em.inputs['Color'].default_value = (1, .20, .055, 1); em.inputs['Strength'].default_value = 34; L(em.outputs[0], N['Material Output'].inputs['Surface'])
for i in range(6):   # the string runs off to the left, falling away
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.055, location=(-.20 - .19 * i, .04 + .05 * i, .245 - .012 * i * i))
    s = bpy.context.object; s.data.materials.append(glow); s.visible_camera = False

# ---------- Camera: level with the handle, a few degrees above the lip so the mouth stays closed ----------
cd = bpy.data.cameras.new('cam'); cd.lens = 135; cd.sensor_fit = 'VERTICAL'; cd.sensor_height = 36
cam = bpy.data.objects.new('cam', cd); S.collection.objects.link(cam); S.camera = cam
FRAME_H = 26.6 * CM; centre = Vector((0, 0, 11.10 * CM)); el = math.radians(6)   # room under the lip for the clapper
dist = FRAME_H / 2 / math.tan(math.atan(18 / 135))
cam.location = centre + dist * Vector((0, -math.cos(el), math.sin(el)))
cam.rotation_euler = (centre - cam.location).to_track_quat('-Z', 'Y').to_euler()
cd.clip_start = .05; cd.clip_end = 5
S.render.resolution_x = HEIGHT // 2; S.render.resolution_y = HEIGHT; S.render.resolution_percentage = 100
S.render.film_transparent = True
S.cycles.samples = SPP; S.cycles.use_denoising = True; S.cycles.adaptive_threshold = .006
S.cycles.max_bounces = 12; S.cycles.glossy_bounces = 6; S.cycles.sample_clamp_indirect = 6
S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Punchy'; S.view_settings.exposure = -.35
S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGBA'; S.render.image_settings.color_depth = '16'
bpy.context.view_layer.update()

def px(p):
    q = world_to_camera_view(S, cam, p); return [round(q.x * S.render.resolution_x, 2), round((1 - q.y) * S.render.resolution_y, 2)]
info = {'w': S.render.resolution_x, 'h': S.render.resolution_y, 'pivot': px(PIVOT), 'clapper': px(CLAPPER_PIVOT), 'ball': px(Vector((0, 0, -.62 * CM))),
        'lip': px(Vector((0, -5.5 * CM, 0))), 'eye': px(Vector((0, 0, 23.40 * CM)))}
(OUT / 'bell.json').write_text(json.dumps(info)); print('BELL', info)

def render(path):
    S.render.filepath = str(OUT / path); bpy.ops.render.render(write_still=True); print('RENDERED', path)
if '--look' in ARGS:
    render('still.png')
elif '--clapper' in ARGS:
    for o in body: o.visible_camera = False
    render('clapper.png')
    for o in body: o.visible_camera = True
    render('still.png')
else:
    # The body alone. The clapper still shades the inside of the bell, it just isn't seen.
    for o in clapper: o.visible_camera = False
    render('body.png')
    # The clapper alone, in the bell's shadow; the page puts it under the body and swings it on its own pivot.
    for o in clapper: o.visible_camera = True
    for o in body: o.visible_camera = False
    render('clapper.png')
    for o in body: o.visible_camera = True
    render('still.png')
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / 'bell.blend'))
