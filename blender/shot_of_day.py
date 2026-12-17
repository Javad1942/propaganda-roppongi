"""Shot of the Day: one heavy shot glass on the bar, the lanterns out of focus behind it.
  D:/blender/blender.exe -b --factory-startup -P blender/shot_of_day.py -- [--spp 768] [--w 1600] [--look [--mat l0/l1/c0/c1]]
The drink changes every day, so it is not rendered: the page pours it (shot.js) from passes that hold the light.
Rendering is linear in a liquid's colour, so with the glass full of black liquid (L0) and of white liquid (L1),
a liquid of colour a looks like L0 + a(L1 - L0). Clear spirits work the same way between a liquid that swallows all
light (C0, its surface only) and one that lets it all through (C1).
Two height passes say, for every pixel, how high in the glass the drink is seen through the front wall and through
the back wall, so the page knows where any level shows the side of the drink and where it shows its surface.
Writes design/shot/{empty,l0,l1,c0,c1,front,back}.exr and shot.json; blender/pack_shot.py packs them."""
import bpy, json, math, sys, random
from pathlib import Path
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view as see

A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(k, d): return A[A.index(k) + 1] if k in A else d
SPP = int(arg('--spp', '768')); W = int(arg('--w', '1600')); H = W
OUT = Path('design/shot').resolve(); OUT.mkdir(parents=True, exist_ok=True); random.seed(3)
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.render.engine = 'CYCLES'
pr = bpy.context.preferences.addons['cycles'].preferences
for k in ('OPTIX', 'CUDA'):
    try:
        pr.compute_device_type = k; pr.get_devices()
        for d in pr.devices: d.use = d.type == k
        S.cycles.device = 'GPU'; break
    except Exception as e: print(e)
c = S.cycles; c.max_bounces = 32; c.transmission_bounces = 28; c.glossy_bounces = 12; c.sample_clamp_indirect = 6; c.caustics_refractive = True

def mat(name, **k):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    for a, v in k.items(): b.inputs[a.replace('_', ' ')].default_value = v
    return m
def lathe(name, pts, m, seg=160, smooth=2):
    verts = [(max(r, 1e-4) * math.cos(2 * math.pi * j / seg), max(r, 1e-4) * math.sin(2 * math.pi * j / seg), z) for r, z in pts for j in range(seg)]
    f = [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j) for i in range(len(pts) - 1) for j in range(seg)]
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], f); o = bpy.data.objects.new(name, me); S.collection.objects.link(o); me.materials.append(m)
    bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
    w = o.modifiers.new('w', 'WELD'); w.merge_threshold = .0004; bpy.ops.object.modifier_apply(modifier='w')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
    if smooth: s = o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = smooth
    bpy.ops.object.shade_smooth(); return o

# ---------- The glass: 50 mm across, 63 mm tall, a heavy base (one unit is ten centimetres, as in glasses.py) ----------
GLASS = mat('glass', Base_Color=(1, 1, 1, 1), Roughness=0, IOR=1.5, Transmission_Weight=1)
nt = GLASS.node_tree; n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 60; n.inputs['Detail'].default_value = 3
rr = nt.nodes.new('ShaderNodeMapRange'); rr.inputs['To Min'].default_value = 0; rr.inputs['To Max'].default_value = .035; rr.inputs['From Min'].default_value = .55
nt.links.new(n.outputs[0], rr.inputs[0]); nt.links.new(rr.outputs[0], nt.nodes['Principled BSDF'].inputs['Roughness'])     # faint smudges
OUTER = [(.205, 0), (.212, .02), (.215, .10), (.245, .60), (.250, .63)]
INNER = [(.165, .13), (.178, .15), (.222, .60), (.236, .63)]
def dense(pts, step=.012):
    """Points every 1.2 mm along the profile, so the smoothing only rounds the corners and the wall stays where r_at says."""
    out = [pts[0]]
    for (r0, z0), (r1, z1) in zip(pts, pts[1:]):
        n = max(1, math.ceil(math.hypot(r1 - r0, z1 - z0) / step))
        out += [(r0 + (r1 - r0) * k / n, z0 + (z1 - z0) * k / n) for k in range(1, n + 1)]
    return out
glass = lathe('glass', dense([(0, OUTER[0][1])] + OUTER + INNER[::-1] + [(0, INNER[0][1])]), GLASS)
LO, HI = .13, .55                                  # the drink fills from the bottom of the bowl up to 8 mm under the rim
def r_at(z):
    for (r0, z0), (r1, z1) in zip(INNER, INNER[1:]):
        if z0 <= z <= z1: return r0 + (r1 - r0) * (z - z0) / (z1 - z0)
    return INNER[-1][0]
zs = [LO + (HI - LO) * k / 40 for k in range(41)]
R = r_at(HI)
# The drink presses 0.3 mm into the wall, so no air is left between them; at the top it climbs the glass a little.
meniscus = [(R + .003, HI + .011), (R - .002, HI + .005), (R - .007, HI + .0018), (R - .016, HI + .0004), (R * .6, HI), (0, HI)]
liquid_pts = [(0, LO - .0006), (r_at(LO) * .96 + .003, LO - .0006)] + [(r_at(z) + .003, z) for z in zs[:-1]] + meniscus
def liquid_mat(name, clear, black):
    m = mat(name); b = m.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .04 if clear else .07
    if clear:
        b.inputs['Base Color'].default_value = (1, 1, 1, 1); b.inputs['Transmission Weight'].default_value = 1; b.inputs['IOR'].default_value = 1.34
        if black:
            v = m.node_tree.nodes.new('ShaderNodeVolumeAbsorption'); v.inputs['Color'].default_value = (0, 0, 0, 1); v.inputs['Density'].default_value = 4000
            m.node_tree.links.new(v.outputs[0], m.node_tree.nodes['Material Output'].inputs['Volume'])
    else:
        b.inputs['Base Color'].default_value = (0, 0, 0, 1) if black else (1, 1, 1, 1); b.inputs['IOR'].default_value = 1.34
        if not black: b.inputs['Subsurface Weight'].default_value = .18; b.inputs['Subsurface Radius'].default_value = (.03, .018, .012)
    return m
LIQ = {'l0': liquid_mat('l0', False, True), 'l1': liquid_mat('l1', False, False), 'c0': liquid_mat('c0', True, True), 'c1': liquid_mat('c1', True, False)}
liquid = lathe('liquid', liquid_pts, LIQ['l1'], smooth=0)

# ---------- The bar top: dark varnished planks, a little spilt water near the glass ----------
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 1.5, 0)); bar = bpy.context.object; bar.scale = (16, 9, 1)     # 60 cm of counter behind the glass
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
w = mat('bar', Roughness=.3, Coat_Weight=.8, Coat_Roughness=.1); nt = w.node_tree; N = nt.nodes.new; L = nt.links.new; bs = nt.nodes['Principled BSDF']
co = N('ShaderNodeTexCoord'); mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.7, 12, 1); L(co.outputs['Object'], mp.inputs[0])
g = N('ShaderNodeTexNoise'); g.inputs['Scale'].default_value = 2.6; g.inputs['Detail'].default_value = 12; g.inputs['Distortion'].default_value = .8; L(mp.outputs[0], g.inputs[0])
r = N('ShaderNodeValToRGB'); L(g.outputs[0], r.inputs[0]); e = r.color_ramp.elements; e[0].position = .30; e[0].color = (.006, .0018, .0009, 1); e[1].position = .78; e[1].color = (.075, .022, .008, 1)
L(r.outputs[0], bs.inputs['Base Color'])
bp = N('ShaderNodeBump'); bp.inputs['Strength'].default_value = .1; bp.inputs['Distance'].default_value = .01; L(g.outputs[0], bp.inputs['Height']); L(bp.outputs[0], bs.inputs['Normal'])
wet = N('ShaderNodeTexNoise'); wet.inputs['Scale'].default_value = 3.2; wet.inputs['Detail'].default_value = 3; L(co.outputs['Object'], wet.inputs[0])
# water only in a small ring round the foot of the glass, where a shot spills
d = N('ShaderNodeVectorMath'); d.operation = 'LENGTH'; L(co.outputs['Object'], d.inputs[0])
near = N('ShaderNodeMapRange'); near.inputs['From Min'].default_value = .55; near.inputs['From Max'].default_value = .25; L(d.outputs['Value'], near.inputs[0])
wm = N('ShaderNodeMath'); wm.operation = 'MULTIPLY'; L(wet.outputs[0], wm.inputs[0]); L(near.outputs[0], wm.inputs[1])
wr = N('ShaderNodeMapRange'); wr.inputs['From Min'].default_value = .30; wr.inputs['From Max'].default_value = .40; wr.inputs['To Min'].default_value = .12; wr.inputs['To Max'].default_value = .02
L(wm.outputs[0], wr.inputs[0]); L(wr.outputs[0], bs.inputs['Coat Roughness']); bar.data.materials.append(w)

# ---------- Behind: the lantern string far out of focus, a few specks of the back bar ----------
def glow(name, col, e):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Emission Color'].default_value = (*col, 1); b.inputs['Emission Strength'].default_value = e; return m
red, gold = glow('r', (1, .05, .012), 1.5), glow('g', (1, .42, .07), 2.2)
BACK = []
# A paper lantern lights brightest in the middle and darkens at its edge, its ribs and its wooden caps
def lantern(name, col, e):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N = nt.nodes.new; L = nt.links.new
    lw = N('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = .5
    face = N('ShaderNodeMath'); face.operation = 'SUBTRACT'; face.inputs[0].default_value = 1; L(lw.outputs['Facing'], face.inputs[1])
    pw = N('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 1.6; L(face.outputs[0], pw.inputs[0])
    tc = N('ShaderNodeTexCoord'); sz = N('ShaderNodeSeparateXYZ'); L(tc.outputs['Object'], sz.inputs[0])
    rib = N('ShaderNodeMath'); rib.operation = 'SINE'; k = N('ShaderNodeMath'); k.operation = 'MULTIPLY'; k.inputs[1].default_value = 34; L(sz.outputs['Z'], k.inputs[0]); L(k.outputs[0], rib.inputs[0])
    rr = N('ShaderNodeMapRange'); rr.inputs['From Min'].default_value = -1; rr.inputs['To Min'].default_value = .62; L(rib.outputs[0], rr.inputs[0])
    ab = N('ShaderNodeMath'); ab.operation = 'ABSOLUTE'; L(sz.outputs['Z'], ab.inputs[0])
    cap = N('ShaderNodeMapRange'); cap.inputs['From Min'].default_value = .52; cap.inputs['From Max'].default_value = .58; cap.inputs['To Min'].default_value = 1; cap.inputs['To Max'].default_value = 0; L(ab.outputs[0], cap.inputs[0])
    m1 = N('ShaderNodeMath'); m1.operation = 'MULTIPLY'; L(pw.outputs[0], m1.inputs[0]); L(rr.outputs[0], m1.inputs[1])
    m2 = N('ShaderNodeMath'); m2.operation = 'MULTIPLY'; L(m1.outputs[0], m2.inputs[0]); L(cap.outputs[0], m2.inputs[1])
    m3 = N('ShaderNodeMath'); m3.operation = 'MULTIPLY'; m3.inputs[1].default_value = e; L(m2.outputs[0], m3.inputs[0])
    em = N('ShaderNodeEmission'); em.inputs['Color'].default_value = (*col, 1); L(m3.outputs[0], em.inputs['Strength']); L(em.outputs[0], N('ShaderNodeOutputMaterial').inputs[0]); return m
lred, lgold = lantern('lantern-r', (1, .07, .015), 3.0), lantern('lantern-g', (1, .40, .08), 3.4)
# the lantern string, about three metres back, sagging across the top of the picture
for i in range(7):
    x = -6.6 + i * 2.2; bpy.ops.mesh.primitive_uv_sphere_add(radius=.7, location=(x, 28 + .8 * math.sin(i * 1.7), .25 + .022 * x * x)); o = bpy.context.object; o.scale = (1, 1, .88)
    o.data.materials.append(lgold if i == 4 else lred); BACK.append(o)
# the back bar: little lights and bottle glints between one and two metres back
for i in range(54):
    x, y = random.uniform(-3.4, 3.4), random.uniform(10, 19)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=random.uniform(.025, .06), location=(x, y, random.uniform(-1.1, 1.1)))
    bpy.context.object.data.materials.append(gold if random.random() < .72 else red); BACK.append(bpy.context.object)
# the back wall, past the lanterns: lit warm from below, so the dark behind the counter has depth
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 36, 0), rotation=(math.radians(90), 0, 0)); wall = bpy.context.object; wall.scale = (40, 9, 1); BACK.append(wall)
wl = bpy.data.materials.new('wall'); wl.use_nodes = True; nt = wl.node_tree; nt.nodes.clear(); N = nt.nodes.new; L = nt.links.new
tc = N('ShaderNodeTexCoord'); sz = N('ShaderNodeSeparateXYZ'); L(tc.outputs['Object'], sz.inputs[0])
gw = N('ShaderNodeMapRange'); gw.inputs['From Min'].default_value = -.5; gw.inputs['From Max'].default_value = .35; gw.inputs['To Min'].default_value = 1; gw.inputs['To Max'].default_value = 0; L(sz.outputs['Y'], gw.inputs[0])
g2 = N('ShaderNodeMath'); g2.operation = 'POWER'; g2.inputs[1].default_value = 2.2; L(gw.outputs[0], g2.inputs[0])
g3 = N('ShaderNodeMath'); g3.operation = 'MULTIPLY'; g3.inputs[1].default_value = .2; L(g2.outputs[0], g3.inputs[0])
em = N('ShaderNodeEmission'); em.inputs['Color'].default_value = (1, .32, .12, 1); L(g3.outputs[0], em.inputs['Strength']); L(em.outputs[0], N('ShaderNodeOutputMaterial').inputs[0]); wall.data.materials.append(wl)
S.world = bpy.data.worlds.new('w'); S.world.use_nodes = True; S.world.node_tree.nodes['Background'].inputs[0].default_value = (.012, .004, .003, 1)
def area(loc, e, s, col, to=(0, 0, .35), spread=None):
    l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.shape = 'RECTANGLE'; l.size, l.size_y = s; l.color = col
    if spread: l.spread = math.radians(spread)
    o = bpy.data.objects.new('l', l); o.location = loc; o.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(o); return o
LIGHTS = [area((-2.2, -3.0, 2.4), 70, (1.0, 1.0), (1, .86, .70), spread=30),        # key, front left
          area((.5, 1.8, 2.2), 55, (1.0, .25), (1, .72, .48)),                     # rim from above and behind: lights the glass edges
          area((2.6, -1.4, 1.0), 12, (.4, 1.4), (1, .38, .22)),                    # a red edge on the right, from the lanterns
          area((0, 4.5, 3.8), 40, (6, .6), (1, .66, .42))]                          # the room
# Two tall strips, seen only in the glass: the long highlights that draw its edges
for loc, e, col in (((-2.5, .1, .42), 30, (1, .9, .78)), ((2.5, .25, .42), 12, (1, .5, .34))):
    st = area(loc, e, (.22, 1.3), col, to=(0, 0, .35)); st.visible_camera = False; st.visible_diffuse = False; LIGHTS.append(st)
# A soft glow behind the glass, seen only through it: this is what makes a drink light up
gm = bpy.data.materials.new('glow-card'); gm.use_nodes = True; nt = gm.node_tree; nt.nodes.clear(); N = nt.nodes.new; L = nt.links.new
tc = N('ShaderNodeTexCoord'); ma = N('ShaderNodeMapping'); ma.inputs['Location'].default_value = (-1, -1, 0); ma.inputs['Scale'].default_value = (2, 2, 0)
gr = N('ShaderNodeTexGradient'); gr.gradient_type = 'QUADRATIC_SPHERE'; L(tc.outputs['UV'], ma.inputs[0]); L(ma.outputs[0], gr.inputs[0])
mu = N('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = 3.0; L(gr.outputs[1], mu.inputs[0])
em = N('ShaderNodeEmission'); em.inputs[0].default_value = (1, .74, .46, 1); L(mu.outputs[0], em.inputs[1]); ad = N('ShaderNodeAddShader'); L(em.outputs[0], ad.inputs[0])
L(N('ShaderNodeBsdfTransparent').outputs[0], ad.inputs[1]); L(ad.outputs[0], N('ShaderNodeOutputMaterial').inputs[0])
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, .9, .38), rotation=(math.radians(90), 0, 0)); card = bpy.context.object; card.scale = (1.0, 1.25, 1)
card.data.materials.append(gm); card.visible_camera = False; card.visible_glossy = False; card.visible_shadow = False
LIGHTS.append(card)

# ---------- Camera: 85 mm, a little above the rim, so the surface of the drink shows as a thin oval ----------
cd = bpy.data.cameras.new('c'); cd.lens = 85; cd.sensor_fit = 'VERTICAL'; cd.sensor_height = 24
cam = bpy.data.objects.new('c', cd); S.collection.objects.link(cam); S.camera = cam
target = Vector((0, 0, .43)); dist = 4.1; el = math.radians(7)
cam.location = target + dist * Vector((0, -math.cos(el), math.sin(el))); cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
# the scene is ten times life size, so f/0.9 here blurs like f/9 on a real shot glass
cd.dof.use_dof = True; cd.dof.focus_distance = (Vector((0, -.1, .35)) - cam.location).length; cd.dof.aperture_fstop = .9; cd.dof.aperture_blades = 0; cd.clip_start = .05; cd.clip_end = 80
S.render.resolution_x = W; S.render.resolution_y = H; S.render.resolution_percentage = 100
S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Punchy'; S.view_settings.exposure = -.2
bpy.context.view_layer.update()
def px(p): q = see(S, cam, Vector(p)); return [round(q.x, 5), round(1 - q.y, 5)]
# where the drink is on the picture: a box round the bowl, the axis at each height, the rim
corners = [px((sx * .26, sy * .26, z)) for sx in (-1, 1) for sy in (-1, 1) for z in (0, .64)]
box = [max(0, min(p[0] for p in corners) - .01), max(0, min(p[1] for p in corners) - .01), min(1, max(p[0] for p in corners) + .01), min(1, max(p[1] for p in corners) + .01)]
info = dict(w=W, h=H, box=box, axis=[px((0, 0, LO + (HI - LO) * k / 10)) for k in range(11)], rim=px((0, -.25, .63)), rimBack=px((0, .25, .63)),
            exposure=-.2)
(OUT / 'shot.json').write_text(json.dumps(info)); print('SHOT', info['box'], info['rim'])

ims = S.render.image_settings
try: ims.media_type = 'IMAGE'
except Exception: pass
def shoot(name, spp, crop=True, denoise=True):
    c.samples = spp; c.use_denoising = denoise
    S.render.use_border = crop; S.render.use_crop_to_border = crop
    if crop: S.render.border_min_x, S.render.border_max_x = box[0], box[2]; S.render.border_min_y, S.render.border_max_y = 1 - box[3], 1 - box[1]
    S.render.filepath = str(OUT / name); bpy.ops.render.render(write_still=True); print('DONE', name, flush=True)
if '--look' in A:
    liquid.data.materials[0] = LIQ[arg('--mat', 'l1')]; ims.file_format = 'PNG'; shoot('look.png', SPP, crop=False); sys.exit(0)
ims.file_format = 'OPEN_EXR'; ims.color_mode = 'RGB'; ims.color_depth = '16'; S.render.use_persistent_data = True
liquid.hide_render = True; shoot('empty.exr', SPP, crop=False)
liquid.hide_render = False
for k in ('l0', 'l1', 'c0', 'c1'): liquid.data.materials[0] = LIQ[k]; shoot(f'{k}.exr', SPP)
# Height passes: the glass only bends light (no reflections), the drink glows with its own height, nothing else is seen.
S.render.use_persistent_data = False
for o in [bar, *BACK, *LIGHTS]: o.hide_render = True
S.world.node_tree.nodes['Background'].inputs[1].default_value = 0
S.view_settings.view_transform = 'Standard'; S.view_settings.look = 'None'; S.view_settings.exposure = 0
glass.data.materials.clear(); bend = bpy.data.materials.new('bend'); bend.use_nodes = True; nt = bend.node_tree; nt.nodes.clear()
rf = nt.nodes.new('ShaderNodeBsdfRefraction'); rf.inputs['IOR'].default_value = 1.5; rf.inputs['Roughness'].default_value = 0
nt.links.new(rf.outputs[0], nt.nodes.new('ShaderNodeOutputMaterial').inputs[0]); glass.data.materials.append(bend)
def height(back):
    m = bpy.data.materials.new('h'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N = nt.nodes.new; L = nt.links.new
    tc = N('ShaderNodeTexCoord'); sp = N('ShaderNodeSeparateXYZ'); L(tc.outputs['Object'], sp.inputs[0])
    hm = N('ShaderNodeMapRange'); hm.inputs['From Min'].default_value = LO; hm.inputs['From Max'].default_value = HI; L(sp.outputs['Z'], hm.inputs[0])
    cc = N('ShaderNodeCombineColor'); L(hm.outputs[0], cc.inputs[0]); cc.inputs[1].default_value = 1; cc.inputs[2].default_value = 0
    e = N('ShaderNodeEmission'); L(cc.outputs[0], e.inputs['Color']); out = N('ShaderNodeOutputMaterial')
    if back:
        mx = N('ShaderNodeMixShader'); L(N('ShaderNodeNewGeometry').outputs['Backfacing'], mx.inputs[0]); L(N('ShaderNodeBsdfTransparent').outputs[0], mx.inputs[1]); L(e.outputs[0], mx.inputs[2]); L(mx.outputs[0], out.inputs[0])
    else: L(e.outputs[0], out.inputs[0])
    return m
c.max_bounces = c.transmission_bounces = 24; c.transparent_max_bounces = 24
for name, back in (('front', False), ('back', True)):
    liquid.data.materials[0] = height(back); shoot(f'{name}.exr', 96, denoise=False)
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / 'shot.blend'))
