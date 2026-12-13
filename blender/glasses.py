"""Seven glasses on the counter, one for each section of the menu. Real path-traced glass and drink.
  D:/blender/blender.exe -b --factory-startup -P blender/glasses.py -- [samples] [width] [--still]
Every light is rendered on its own, once with empty glasses and once with full ones, in linear EXR. The page adds
them up again (pour.js), so a glass that lights up there is lit by its own lamp, reflections included.
Output: design/menu/layers/*.exr and counter.json; blender/pack_menu.py packs them for the page."""
import bpy, json, math, sys, random
import numpy as np
from pathlib import Path
from mathutils import Vector
A=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []; STILL='--still' in A; A=[a for a in A if a.isdigit()]
SPP=int(A[0]) if A else 384; W=int(A[1]) if len(A)>1 else 2400
OUT=Path('design/menu/layers').resolve(); OUT.mkdir(parents=True,exist_ok=True); random.seed(8)
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.render.engine='CYCLES'
pr=bpy.context.preferences.addons['cycles'].preferences
for k in ('OPTIX','CUDA'):
    try:
        pr.compute_device_type=k; pr.get_devices()
        for d in pr.devices: d.use=d.type==k
        S.cycles.device='GPU'; break
    except Exception as e: print(e)
c=S.cycles; c.samples=SPP; c.max_bounces=32; c.transmission_bounces=28; c.glossy_bounces=12; c.sample_clamp_indirect=6; c.caustics_refractive=True; c.use_denoising=True
def mat(name,**k):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    for a,v in k.items(): b.inputs[a.replace('_',' ')].default_value=v
    return m
GLASS=mat('glass',Base_Color=(1,1,1,1),Roughness=0,IOR=1.5,Transmission_Weight=1)
def drink(name,color,density):
    m=mat(name,Base_Color=(1,1,1,1),Roughness=0,IOR=1.34,Transmission_Weight=1); nt=m.node_tree; v=nt.nodes.new('ShaderNodeVolumeAbsorption'); v.inputs[0].default_value=(*color,1); v.inputs[1].default_value=density
    nt.links.new(v.outputs[0],nt.nodes['Material Output'].inputs['Volume']); return m
ICE=mat('ice',Base_Color=(1,1,1,1),Roughness=.04,IOR=1.31,Transmission_Weight=1)
nt=ICE.node_tree; n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=38; b=nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value=.25; b.inputs['Distance'].default_value=.02; nt.links.new(n.outputs[0],b.inputs['Height']); nt.links.new(b.outputs[0],nt.nodes['Principled BSDF'].inputs['Normal'])
POURED=[]; LEVEL={}; GROUP={}
def lathe(pts,m,x=0,y=0,seg=128,smooth=2,z0=0):
    """A profile turned around the axis; a Catmull-Clark pass rounds it."""
    verts=[(max(r,1e-4)*math.cos(2*math.pi*j/seg),max(r,1e-4)*math.sin(2*math.pi*j/seg),z) for r,z in pts for j in range(seg)]
    f=[(i*seg+j,i*seg+(j+1)%seg,(i+1)*seg+(j+1)%seg,(i+1)*seg+j) for i in range(len(pts)-1) for j in range(seg)]
    me=bpy.data.meshes.new('l'); me.from_pydata(verts,[],f); o=bpy.data.objects.new('l',me); S.collection.objects.link(o); o.location=(x,y,z0); me.materials.append(m)
    bpy.context.view_layer.objects.active=o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
    w=o.modifiers.new('w','WELD'); w.merge_threshold=.0004; bpy.ops.object.modifier_apply(modifier='w')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
    if smooth: s=o.modifiers.new('s','SUBSURF'); s.levels=s.render_levels=smooth
    bpy.ops.object.shade_smooth(); return o
def vessel(x,y,outer,inner,fills):
    """outer and inner run bottom to top. A drink is poured up to a height and overlaps the wall a hair, so light passes cleanly."""
    lathe([(0,outer[0][1])]+outer+inner[::-1]+[(0,inner[0][1])],GLASS,x,y)
    z=np.array([p[1] for p in inner]); r=np.array([p[0] for p in inner])
    for lo,hi,m in fills:
        zs=np.linspace(max(lo,z[0]),hi,9); rs=np.interp(zs,z,r)+.0012
        pts=[(0,zs[0]-.0006)]+[(rs[0]*.96,zs[0]-.0006)]+list(zip(rs,zs))+[(rs[-1]*.985,hi+.0007),(0,hi)]
        POURED.append(lathe(pts,m,x,y,smooth=1))
    LEVEL[len(LEVEL)]=dict(x=x,y=y,r=float(np.interp(fills[-1][1],z,r)),lo=fills[0][0],hi=fills[-1][1],prof=[round(float(np.interp(q,z,r)/np.interp(fills[-1][1],z,r)),3) for q in np.linspace(max(fills[0][0],z[0]),fills[-1][1],6)])
def cube(x,y,z,s,rot):
    bpy.ops.mesh.primitive_cube_add(size=s,location=(x,y,z),rotation=rot); o=bpy.context.object; m=o.modifiers.new('b','BEVEL'); m.width=s*.13; m.segments=4; o.data.materials.append(ICE); bpy.ops.object.shade_smooth(); return o

# one unit is ten centimetres
X=[-3.30,-2.28,-1.10,.06,1.14,2.22,3.34]
# 1 Shots: a layered shooter and a red one beside it
so=[(.205,0),(.212,.02),(.215,.10),(.245,.60),(.250,.63)]; si=[(.165,.13),(.178,.15),(.222,.60),(.236,.63)]
vessel(X[0]-.10,-.10,so,si,[(.13,.28,drink('kahlua',(.42,.12,.03),16)),(.282,.42,mat('irish',Base_Color=(.82,.62,.40,1),Roughness=.25,Subsurface_Weight=.6)),(.422,.55,drink('orange',(1,.36,.03),9))])
vessel(X[0]+.42,.16,so,si,[(.13,.55,drink('red',(.95,.03,.03),9))])
# 2 Cocktails: a coupe with a twist of lemon
co=[(.36,0),(.365,.012),(.30,.03),(.06,.055),(.034,.10),(.030,.45),(.034,.80),(.07,.86),(.30,.93),(.47,1.06),(.52,1.22),(.522,1.25)]
ci=[(.02,.885),(.16,.905),(.30,.955),(.445,1.07),(.502,1.22),(.512,1.25)]
vessel(X[1],0,co,ci,[(.885,1.185,drink('daiquiri',(1,.22,.30),3.4))])
peel=mat('peel',Base_Color=(.95,.62,.04,1),Roughness=.38,Subsurface_Weight=.2)
cu=bpy.data.curves.new('p','CURVE'); cu.dimensions='3D'; cu.extrude=.028; cu.bevel_depth=.007; sp=cu.splines.new('NURBS'); P=[(math.cos(t)*.085+.49,math.sin(t)*.085,1.28-.05*t) for t in np.linspace(0,11,30)]; sp.points.add(len(P)-1)
for q,p in zip(sp.points,P): q.co=(*p,1)
sp.use_endpoint_u=True; o=bpy.data.objects.new('p',cu); o.location=(X[1],-.10,0); S.collection.objects.link(o); cu.materials.append(peel)
# 3 Beer: a heavy mug, bubbles and a head
mo=[(.36,0),(.385,.02),(.39,.10),(.385,.60),(.375,1.12),(.372,1.16)]; mi=[(.30,.12),(.325,.15),(.332,.60),(.335,1.12),(.350,1.16)]
vessel(X[2],0,mo,mi,[(.12,.94,drink('lager',(1,.60,.03),3.0))])
foam=mat('foam',Base_Color=(1,.93,.80,1),Roughness=.75,Subsurface_Weight=.7); foam.node_tree.nodes['Principled BSDF'].inputs['Subsurface Radius'].default_value=(.2,.14,.09); foam.node_tree.nodes['Principled BSDF'].inputs['Subsurface Scale'].default_value=.3
f=lathe([(0,.938),(.30,.938),(.336,.95),(.337,1.10),(.345,1.18),(.30,1.245),(.16,1.275),(0,1.28)],foam,X[2],0)
t=bpy.data.textures.new('froth','CLOUDS'); t.noise_scale=.09; d=f.modifiers.new('d','DISPLACE'); d.texture=t; d.strength=.018; POURED.append(f)
bub=bpy.data.meshes.new('b'); bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,radius=1); proto=bpy.context.object; proto.data.materials.append(mat('air',Base_Color=(1,1,1,1),Roughness=0,IOR=.75,Transmission_Weight=1)); proto.location=(0,0,-50); bpy.ops.object.shade_smooth()
def bubbles(x,y,r,lo,hi,k):
    for _ in range(k):
        a=random.uniform(0,6.28); q=r*math.sqrt(random.random()); o=bpy.data.objects.new('b',proto.data); o.location=(x+q*math.cos(a),y+q*math.sin(a),random.uniform(lo,hi)); o.scale=(random.uniform(.0035,.009),)*3; S.collection.objects.link(o); POURED.append(o)
bubbles(X[2],0,.30,.17,.92,90)
bpy.ops.curve.primitive_bezier_curve_add(); h=bpy.context.object; h.data.bevel_depth=.055; h.data.bevel_resolution=10; h.data.resolution_u=40; sp=h.data.splines[0]; sp.bezier_points.add(2)
for q,(p,l,r) in zip(sp.bezier_points,[((.36,0,.95),(.20,0,.95),(.50,0,.97)),((.66,0,.78),(.66,0,.92),(.66,0,.66)),((.64,0,.42),(.66,0,.56),(.62,0,.28)),((.36,0,.24),(.50,0,.24),(.2,0,.24))]): q.co,q.handle_left,q.handle_right=p,l,r
h.location=(X[2],0,0); h.rotation_euler.z=math.radians(-24); h.data.materials.append(GLASS)
# 4 Whisky: a tumbler with one clear ball of ice
wo=[(.37,0),(.395,.015),(.40,.08),(.405,.50),(.41,.80),(.41,.82)]; wi=[(.32,.14),(.36,.17),(.378,.50),(.388,.80),(.398,.82)]
vessel(X[3],-.06,wo,wi,[(.14,.42,drink('whisky',(1,.46,.03),5))])
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=6,radius=.285,location=(X[3],-.06,.475)); bpy.context.object.data.materials.append(ICE); bpy.ops.object.shade_smooth()
# 5 Spirits: a highball, ice to the top and a wedge of lime
ho=[(.27,0),(.29,.012),(.293,.08),(.30,.70),(.305,1.36),(.305,1.38)]; hi=[(.235,.10),(.268,.13),(.277,.70),(.287,1.36),(.296,1.38)]
vessel(X[4],.05,ho,hi,[(.10,1.20,drink('gin',(.72,.96,.80),.5))])
for i,zz in enumerate((.27,.55,.83,1.10,1.26)): cube(X[4]+random.uniform(-.05,.05),.05+random.uniform(-.04,.04),zz,.275,(random.uniform(-.3,.3),random.uniform(-.3,.3),i*.7))
bubbles(X[4],.05,.26,.15,1.18,60)
lime=mat('lime',Base_Color=(.10,.30,.02,1),Roughness=.35,Subsurface_Weight=.2); flesh=mat('flesh',Roughness=.16,Subsurface_Weight=.5); nt=flesh.node_tree; N=nt.nodes.new; L=nt.links.new
tc=N('ShaderNodeTexCoord'); sx=N('ShaderNodeSeparateXYZ'); L(tc.outputs['Object'],sx.inputs[0])
def M(op,a,b=0.,c=0.):
    n=N('ShaderNodeMath'); n.operation=op
    for i,v in enumerate((a,b,c)): (L(v,n.inputs[i]) if hasattr(v,'links') else setattr(n.inputs[i],'default_value',v))
    return n.outputs[0]
rad=M('SQRT',M('ADD',M('MULTIPLY',sx.outputs[0],sx.outputs[0]),M('MULTIPLY',sx.outputs[1],sx.outputs[1]))); ang=M('ARCTAN2',sx.outputs[1],sx.outputs[0])
wall=M('MULTIPLY',M('ABSOLUTE',M('SINE',M('MULTIPLY',ang,4.5))),rad); wall=M('LESS_THAN',wall,.016); rim=M('GREATER_THAN',rad,.146); core=M('LESS_THAN',rad,.017); pith=M('MAXIMUM',M('MAXIMUM',wall,rim),core)
pulp=N('ShaderNodeTexNoise'); pulp.inputs['Scale'].default_value=34; cr=N('ShaderNodeValToRGB'); L(pulp.outputs[0],cr.inputs[0]); cr.color_ramp.elements[0].position=.35; cr.color_ramp.elements[0].color=(.20,.44,.03,1); cr.color_ramp.elements[1].position=.68; cr.color_ramp.elements[1].color=(.55,.78,.20,1)
mx=N('ShaderNodeMix'); mx.data_type='RGBA'; L(pith,mx.inputs[0]); L(cr.outputs[0],mx.inputs[6]); mx.inputs[7].default_value=(.78,.86,.55,1); L(mx.outputs[2],nt.nodes['Principled BSDF'].inputs['Base Color'])
bpy.ops.mesh.primitive_cylinder_add(vertices=96,radius=.17,depth=.045,location=(X[4]+.27,-.02,1.40),rotation=(math.radians(80),0,math.radians(16))); o=bpy.context.object; o.data.materials.append(lime); o.data.materials.append(flesh)
for p in o.data.polygons: p.material_index=1 if len(p.vertices)>4 else 0
m=o.modifiers.new('b','BEVEL'); m.width=.006; m.segments=2
# Cold glasses sweat: drops on the outside of the beer, the highball and the cola
bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=10,radius=1); dew=bpy.context.object; dew.data.materials.append(mat('dew',Base_Color=(1,1,1,1),Roughness=0,IOR=1.33,Transmission_Weight=1)); bpy.ops.object.shade_smooth(); dew.location=(0,0,-60)
def sweat(x,y,outer,lo,hi,k):
    z=np.array([p[1] for p in outer]); r_=np.array([p[0] for p in outer])
    for _ in range(k):
        a=random.uniform(math.pi,2*math.pi); zz=random.uniform(lo,hi); q=float(np.interp(zz,z,r_)); d=.0035+.0135*random.random()**3.2
        o=bpy.data.objects.new('dew',dew.data); o.location=(x+(q+d*.12)*math.cos(a),y+(q+d*.12)*math.sin(a),zz); o.rotation_euler=(0,0,a); o.scale=(d*.5,d,d*random.uniform(1,1.45)); S.collection.objects.link(o)
sweat(X[2],0,mo,.14,1.0,420); sweat(X[4],.05,ho,.12,1.2,380); sweat(X[6],.04,ho,.12,1.1,340)
# 6 Wine
vo=[(.34,0),(.345,.012),(.28,.028),(.05,.05),(.030,.10),(.028,.62),(.05,.70),(.24,.80),(.375,1.02),(.385,1.22),(.33,1.52),(.305,1.62)]
vi=[(.01,.735),(.10,.745),(.22,.815),(.362,1.02),(.374,1.22),(.321,1.52),(.298,1.62)]
vessel(X[5],0,vo,vi,[(.735,1.08,drink('wine',(.80,.03,.08),9))])
# 7 Soft drinks: cola, ice, a straw
vessel(X[6],.04,ho,hi,[(.10,1.14,drink('cola',(.36,.085,.02),9))])
for i,zz in enumerate((.95,1.16,1.28)): cube(X[6]+random.uniform(-.06,.06),.04+random.uniform(-.05,.05),zz,.26,(random.uniform(-.4,.4),random.uniform(-.4,.4),i*.9))
bpy.ops.mesh.primitive_cylinder_add(vertices=40,radius=.026,depth=1.7,location=(X[6]+.07,-.02,1.05),rotation=(0,math.radians(13),0)); bpy.context.object.data.materials.append(mat('straw',Base_Color=(.70,.02,.015,1),Roughness=.3)); bpy.ops.object.shade_smooth()

# The counter: dark varnished planks with a little spilled water
bpy.ops.mesh.primitive_plane_add(size=1,location=(0,1.2,0)); bar=bpy.context.object; bar.scale=(22,9,1)
w=mat('bar',Roughness=.2,Coat_Weight=.7,Coat_Roughness=.06); nt=w.node_tree; N=nt.nodes.new; L=nt.links.new; bs=nt.nodes['Principled BSDF']
co_=N('ShaderNodeTexCoord'); mp=N('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(.5,9,1); L(co_.outputs['Object'],mp.inputs[0]); bar.select_set(True); bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
g=N('ShaderNodeTexNoise'); g.inputs['Scale'].default_value=2.4; g.inputs['Detail'].default_value=9; g.inputs['Distortion'].default_value=.7; L(mp.outputs[0],g.inputs[0])
r=N('ShaderNodeValToRGB'); L(g.outputs[0],r.inputs[0]); r.color_ramp.elements[0].position=.34; r.color_ramp.elements[0].color=(.010,.003,.0015,1); r.color_ramp.elements[1].position=.72; r.color_ramp.elements[1].color=(.16,.048,.016,1)
L(r.outputs[0],bs.inputs['Base Color']); bp=N('ShaderNodeBump'); bp.inputs['Strength'].default_value=.12; bp.inputs['Distance'].default_value=.02; L(g.outputs[0],bp.inputs['Height']); L(bp.outputs[0],bs.inputs['Normal'])
ro=N('ShaderNodeTexNoise'); ro.inputs['Scale'].default_value=1.7; rr=N('ShaderNodeMapRange'); rr.inputs['To Min'].default_value=.10; rr.inputs['To Max'].default_value=.34; L(co_.outputs['Object'],ro.inputs[0]); L(ro.outputs[0],rr.inputs[0]); L(rr.outputs[0],bs.inputs['Roughness']); bar.data.materials.append(w)
# The room behind: paper lanterns far out of focus
def glow(name,col,e):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(0,0,0,1); b.inputs['Emission Color'].default_value=(*col,1); b.inputs['Emission Strength'].default_value=e; return m
EMIT=[]; red,gold=glow('r',(1,.05,.012),2.0),glow('g',(1,.42,.07),3.0)
for i in range(15):
    x=-11.5+i*1.64; bpy.ops.mesh.primitive_uv_sphere_add(radius=.52,location=(x,11+.6*math.sin(i*1.9),2.55+.011*x*x)); o=bpy.context.object; o.scale=(1,1,.9); o.data.materials.append(gold if i%5==2 else red); EMIT.append(o)
for i in range(36):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,radius=.05,location=(random.uniform(-11,11),random.uniform(10,14),random.uniform(.2,2.1))); bpy.context.object.data.materials.append(gold if random.random()<.75 else red); EMIT.append(bpy.context.object)
S.world=bpy.data.worlds.new('w'); S.world.use_nodes=True; S.world.node_tree.nodes['Background'].inputs[0].default_value=(.012,.004,.003,1)
def area(loc,e,s,col,to=(0,0,.6)):
    l=bpy.data.lights.new('l','AREA'); l.energy=e; l.shape='RECTANGLE'; l.size,l.size_y=s; l.color=col; o=bpy.data.objects.new('l',l); o.location=loc; o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(o); return o
room=[area((0,4.6,4.6),150,(9,.6),(1,.66,.42)),area((-5.5,-1.2,2.6),26,(.5,2.6),(1,.62,.40)),area((5.8,-.6,2.2),26,(.5,2.4),(1,.30,.16)),area((0,-6,5),46,(7,2),(1,.62,.44))]; room[-1].visible_glossy=False
for i,x in enumerate(X):
    k=area((x-.9,-5.2,4.6),62,(1.1,1.1),(1,.88,.72),(x,0,.55)); k.visible_glossy=False; k.data.spread=math.radians(26)     # front key, narrow
    t=area((x+.1,.9,4.2),16,(.9,.5),(1,.82,.60),(x,0,.4)); t.data.spread=math.radians(40)                                  # rim from above
    GROUP[i]=[k,t]
# A soft glow behind each glass, seen only through it: this is what makes the drinks light up
gm=bpy.data.materials.new('glow-card'); gm.use_nodes=True; nt=gm.node_tree; nt.nodes.clear(); N=nt.nodes.new; L=nt.links.new
tc=N('ShaderNodeTexCoord'); ma=N('ShaderNodeMapping'); ma.inputs['Location'].default_value=(-1,-1,0); ma.inputs['Scale'].default_value=(2,2,0); gr=N('ShaderNodeTexGradient'); gr.gradient_type='QUADRATIC_SPHERE'; L(tc.outputs['UV'],ma.inputs[0]); L(ma.outputs[0],gr.inputs[0])
mu=N('ShaderNodeMath'); mu.operation='MULTIPLY'; mu.inputs[1].default_value=3.6; L(gr.outputs[1],mu.inputs[0]); em=N('ShaderNodeEmission'); em.inputs[0].default_value=(1,.74,.46,1); L(mu.outputs[0],em.inputs[1]); ad=N('ShaderNodeAddShader'); L(em.outputs[0],ad.inputs[0]); L(N('ShaderNodeBsdfTransparent').outputs[0],ad.inputs[1]); L(ad.outputs[0],N('ShaderNodeOutputMaterial').inputs[0])
CARDS=[]
for x in X:
    bpy.ops.mesh.primitive_plane_add(size=1,location=(x*1.14,1.9,.72),rotation=(math.radians(90),0,0)); o=bpy.context.object; o.scale=(1.75,2.3,1); o.data.materials.append(gm); o.visible_camera=False; o.visible_glossy=False; o.visible_shadow=False; GROUP[len(CARDS)].append(o); CARDS.append(o)
cam=bpy.data.cameras.new('c'); cam.lens=49; co=bpy.data.objects.new('c',cam); co.location=(0,-11.2,1.75); co.rotation_euler=(Vector((0,0,1.02))-co.location).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(co); S.camera=co
cam.dof.use_dof=True; cam.dof.focus_distance=11.2; cam.dof.aperture_fstop=.28; cam.dof.aperture_blades=0
S.render.resolution_x=W; S.render.resolution_y=round(W*.42); S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Punchy'; S.view_settings.exposure=-.15
from bpy_extras.object_utils import world_to_camera_view as see
bpy.context.view_layer.update()
def px(x,y,z): q=see(S,co,Vector((x,y,z))); return [round(q.x,5),round(1-q.y,5)]
V=[]
for i,v in LEVEL.items():                                   # where each drink starts, ends and how wide its surface is on the picture
    lo,hi_=v['lo'],1.28 if abs(v['x']-X[2])<1e-6 else v['hi']; a_,b_=px(v['x'],v['y'],lo),px(v['x'],v['y'],hi_); w_=px(v['x']+v['r'],v['y'],v['hi'])[0]-a_[0]
    n_,f_=px(v['x'],v['y']-v['r'],v['hi'])[1],px(v['x'],v['y']+v['r'],v['hi'])[1]; V.append(dict(x=a_[0],w=round(w_,5),lo=a_[1],hi=b_[1],base=px(v['x'],v['y']-.3,0)[1],oval=round((n_-f_)/2,5),prof=v['prof']))
(OUT/'counter.json').write_text(json.dumps(dict(vessels=V,glasses=[px(x,0,0)[0] for x in X]))); print('VESSELS',V)
if '--json' in sys.argv: sys.exit(0)
ims=S.render.image_settings
try: ims.media_type='IMAGE'
except Exception: pass
def show(lights,full):
    for o in room+EMIT: o.hide_render='room' not in lights
    S.world.node_tree.nodes['Background'].inputs[1].default_value=float('room' in lights)
    for i,g in GROUP.items():
        for o in g: o.hide_render=i not in lights
    for o in POURED: o.hide_render=not full
def shoot(name): S.render.filepath=str(OUT/name); bpy.ops.render.render(write_still=True); print('DONE',name,flush=True)
if STILL: show({'room',*GROUP},True); shoot('still.png')
else:
    ims.file_format='OPEN_EXR'; ims.color_mode='RGB'; ims.color_depth='16'; S.render.use_persistent_data=True
    half=.17
    for full in (0,1):
        S.render.use_border=False; show({'room'},full); shoot(f'room-{full}.exr')
        S.render.use_border=True; S.render.use_crop_to_border=False; S.render.border_min_y=0; S.render.border_max_y=1
        for i,x in enumerate(X):
            q=px(x,0,0)[0]; S.render.border_min_x=max(0,q-half); S.render.border_max_x=min(1,q+half); show({i},full); shoot(f'g{i}-{full}.exr')
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'counter.blend'))
