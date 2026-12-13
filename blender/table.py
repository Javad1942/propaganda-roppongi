"""For the table: a champagne bucket and a shisha on the same counter, again one render per lamp (see glasses.py).
  D:/blender/blender.exe -b --factory-startup -P blender/table.py -- [samples] [width] [--still]
Output: design/menu/layers/table-*.exr"""
import bpy, math, sys, random
import numpy as np
from pathlib import Path
from mathutils import Vector
src=Path('blender/glasses.py').read_text(encoding='utf8')
# The same materials, lathe, counter and lanterns as the glasses: everything before the first glass, and the bar block.
head=src[src.index('import bpy'):src.index('# one unit is ten centimetres')]
exec(compile(head,'glasses-head','exec'))
random.seed(5)
def solid(name,col,rough,metal=0,**k): return mat(name,Base_Color=(*col,1),Roughness=rough,Metallic=metal,**k)
STEEL=solid('steel',(.80,.78,.75),.16,1); DARKG=mat('bottle',Base_Color=(.012,.075,.022,1),Roughness=.02,IOR=1.5,Transmission_Weight=.88); FOIL=solid('foil',(.78,.50,.16),.27,1); LABEL=solid('label',(.86,.80,.66),.6); BRASS=solid('brass',(.72,.46,.16),.2,1); BLACK=solid('black',(.012,.010,.010),.3); RED=mat('ruby',Base_Color=(.75,.012,.02,1),Roughness=.02,IOR=1.5,Transmission_Weight=.85); CLAY=solid('clay',(.30,.085,.035),.75); HOSE=solid('hose',(.055,.004,.005),.5)
nt=FOIL.node_tree; n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=22; b=nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value=.5; b.inputs['Distance'].default_value=.02; nt.links.new(n.outputs[0],b.inputs['Height']); nt.links.new(b.outputs[0],nt.nodes['Principled BSDF'].inputs['Normal'])
def tilt(obs,at,rot):
    e=bpy.data.objects.new('e',None); S.collection.objects.link(e); e.location=at; e.rotation_euler=rot
    for o in obs: o.parent=e
    return e
# Bucket: hammered steel, two ring handles, crushed ice
bx=-1.75
lathe([(0,0),(.62,0),(.66,.03),(.66,.09),(.60,.12),(.64,.20),(.93,1.50),(.99,1.56),(1.01,1.60),(.99,1.64),(.95,1.62),(.90,1.52),(.60,.22),(0,.20)],STEEL,bx,0,seg=160)
for s in (-1,1):
    bpy.ops.mesh.primitive_torus_add(major_radius=.17,minor_radius=.026,major_segments=64,minor_segments=16,location=(bx+s*.99,-.02,1.18),rotation=(math.radians(90),0,math.radians(12*s))); bpy.context.object.data.materials.append(STEEL); bpy.ops.object.shade_smooth()
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.06,location=(bx+s*.90,0,1.36)); bpy.context.object.data.materials.append(STEEL); bpy.ops.object.shade_smooth()
for i in range(130):
    a=random.uniform(0,6.28); q=.82*math.sqrt(random.random()); cube(bx+q*math.cos(a),q*math.sin(a),1.42+random.uniform(0,.30)*(1.25-q),random.uniform(.17,.27),tuple(random.uniform(0,3) for _ in range(3)))
# Two bottles leaning in the ice, plain labels: no brand
def bottle(x,y,z,rot,glass,label,foil):
    o=[lathe([(0,0),(.36,0),(.395,.03),(.40,.10),(.40,1.55),(.385,1.75),(.30,2.02),(.19,2.30),(.150,2.52),(.145,2.86),(.165,2.88),(.165,2.95),(.14,2.97),(0,2.97)],glass)]
    o.append(lathe([(.404,1.02),(.4045,1.03),(.4045,1.50),(.404,1.51)],label,smooth=0)); o.append(lathe([(.232,2.20),(.200,2.30),(.160,2.52),(.154,2.85),(.175,2.88),(.176,2.97),(.168,3.06),(.120,3.13),(0,3.15)],foil))
    tilt(o,(x,y,z),rot)
bottle(bx-.17,.20,.50,(math.radians(-7),math.radians(-13),0),DARKG,LABEL,FOIL); bottle(bx+.13,-.16,.46,(math.radians(5),math.radians(14),0),DARKG,solid('label2',(.10,.012,.014),.5),FOIL)
# Two flutes
def flute(x,y):
    o=[(.30,0),(.305,.012),(.24,.03),(.045,.055),(.028,.10),(.026,.85),(.05,.95),(.155,1.12),(.205,1.45),(.200,2.02),(.190,2.18)]; i=[(.01,.985),(.06,.995),(.140,1.12),(.194,1.45),(.190,2.02),(.182,2.18)]
    vessel(x,y,o,i,[(.985,1.86,drink('champagne',(1,.74,.30),1.25))]); bubbles(x,y,.10,1.05,1.80,120)
proto_src=src[src.index("bub=bpy.data.meshes.new('b')"):src.index("bubbles(X[2]")]; exec(compile(proto_src,'bubbles','exec'))
flute(-.32,-.55); flute(.28,-.12)
# Shisha: glass base, brass stem, tray, clay bowl, glowing coals, hose
sx_=2.15
vessel(sx_,.25,[(.50,0),(.56,.03),(.62,.25),(.66,.55),(.58,.95),(.34,1.25),(.20,1.42),(.19,1.62),(.23,1.66)],[(.46,.06),(.52,.10),(.58,.27),(.615,.55),(.54,.93),(.30,1.22),(.165,1.42),(.16,1.62),(.20,1.66)],[(.06,.72,drink('water',(.62,.09,.12),1.1))])
P=[(0,.30),(.045,.30),(.045,1.60),(.20,1.62),(.24,1.70),(.20,1.78),(.09,1.84),(.075,1.95),(.14,2.04),(.16,2.12),(.14,2.20),(.07,2.28),(.06,2.52),(.10,2.60),(.11,2.66),(.06,2.74),(.055,3.02),(.10,3.06),(.055,3.10),(.05,3.24),(0,3.24)]
lathe(P,BRASS,sx_,.25)
lathe([(0,3.02),(.10,3.02),(.48,3.06),(.54,3.10),(.55,3.14),(.53,3.15),(.46,3.10),(.08,3.06),(0,3.06)],BRASS,sx_,.25)
lathe([(.05,3.20),(.10,3.22),(.14,3.34),(.25,3.50),(.28,3.60),(.27,3.63),(.24,3.62),(.20,3.52),(0,3.50)],CLAY,sx_,.25)
lathe([(0,3.64),(.20,3.64),(.29,3.63),(.295,3.60),(.28,3.58)],solid('foil2',(.75,.74,.72),.3,1),sx_,.25,smooth=1)
coal=bpy.data.materials.new('coal'); coal.use_nodes=True; nt=coal.node_tree; b=nt.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(.02,.017,.016,1); b.inputs['Roughness'].default_value=.9; n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=2.1; n.inputs['Detail'].default_value=6; cr=nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position=.47; cr.color_ramp.elements[1].position=.74; cr.color_ramp.elements[1].color=(1,.14,.012,1); cr.color_ramp.elements[0].color=(0,0,0,1); nt.links.new(n.outputs[0],cr.inputs[0]); nt.links.new(cr.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=6
COALS=[]
for i,(dx,dy) in enumerate(((-.12,-.06),(.11,-.08),(0,.12))):
    bpy.ops.mesh.primitive_cube_add(size=.17,location=(sx_+dx,.25+dy,3.725),rotation=(.1,.06,i*.8)); o=bpy.context.object; m=o.modifiers.new('b','BEVEL'); m.width=.02; m.segments=3; o.data.materials.append(coal); COALS.append(o)
cu=bpy.data.curves.new('hose','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.052; cu.bevel_resolution=8; cu.resolution_u=48; sp=cu.splines.new('NURBS')
Q=[(sx_+.20,.22,1.72),(sx_+.50,.10,1.86),(sx_+1.05,-.15,1.95),(sx_+1.42,-.55,1.25),(sx_+1.25,-.95,.35),(sx_+.75,-1.15,.055),(sx_+.05,-1.15,.055),(sx_-.55,-1.0,.055),(sx_-.80,-.85,.055)]; sp.points.add(len(Q)-1)
for q,p in zip(sp.points,Q): q.co=(*p,1)
sp.use_endpoint_u=True; sp.order_u=4; o=bpy.data.objects.new('hose',cu); S.collection.objects.link(o); cu.materials.append(HOSE)
bpy.ops.mesh.primitive_cylinder_add(vertices=40,radius=.045,depth=.75,location=(sx_-1.13,-.70,.07),rotation=(0,math.radians(90),math.radians(-25))); bpy.context.object.data.materials.append(BRASS); bpy.ops.object.shade_smooth()
# The bar and the lanterns from the glasses scene
bar_src=src[src.index("# The counter: dark varnished"):src.index("room=[area(")]; exec(compile(bar_src,'bar','exec'))
for o in EMIT: o.location.z+=1.15
X=[-1.3,2.15]
room=[area((0,4.6,5.6),170,(9,.6),(1,.66,.42)),area((-5.5,-1.2,3.2),34,(.5,3.4),(1,.62,.40)),area((6.2,-.6,3),34,(.5,3.2),(1,.30,.16)),area((0,-6,6),60,(7,2),(1,.62,.44))]; room[-1].visible_glossy=False
for i,x in enumerate(X):
    k=area((x-1.4,-5.4,5.6),150,(1.6,1.6),(1,.88,.72),(x,0,1.4)); k.visible_glossy=False; k.data.spread=math.radians(34)
    t=area((x+.3,1.6,6.4),80,(1.6,.9),(1,.82,.60),(x,0,1.6)); t.data.spread=math.radians(50)
    c_=area((x-3.0*(1 if i==0 else -1),-1.6,2.2),48,(.5,3.2),(1,.80,.58),(x,0,1.6)); c_.data.spread=math.radians(70); GROUP[i]=[k,t,c_]
card=src[src.index("# A soft glow behind each glass"):src.index("cam=bpy.data.cameras")].replace("CARDS=[]","CARDS=[]; KEEP=GROUP; GROUP={0:[],1:[],2:[],3:[]}; XX=X; X=[-1.75,0,2.15]")
exec(compile(card,'cards','exec'))
for i,o in enumerate(CARDS): o.location.z=1.5; o.location.x=(-1.9,.02,2.3)[i]; o.scale=((3.0,4.2,1),(1.6,3.2,1),(2.4,4.4,1))[i]; KEEP[0 if i<2 else 1].append(o)
GROUP=KEEP; GROUP[1]+=COALS[:0]
cam=bpy.data.cameras.new('c'); cam.lens=50; co=bpy.data.objects.new('c',cam); co.location=(.1,-12.2,2.35); co.rotation_euler=(Vector((.1,0,1.86))-co.location).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(co); S.camera=co
cam.dof.use_dof=True; cam.dof.focus_distance=12.1; cam.dof.aperture_fstop=.28
S.render.resolution_x=W; S.render.resolution_y=round(W*.56); S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Punchy'; S.view_settings.exposure=-.15
ims=S.render.image_settings
try: ims.media_type='IMAGE'
except Exception: pass
def show(lights):
    for o in room+EMIT: o.hide_render='room' not in lights
    S.world.node_tree.nodes['Background'].inputs[1].default_value=float('room' in lights)
    for i,g in GROUP.items():
        for o in g: o.hide_render=i not in lights
    b=coal.node_tree.nodes['Principled BSDF']; b.inputs['Emission Strength'].default_value=6 if 1 in lights else 0
def shoot(n): S.render.filepath=str(OUT/n); bpy.ops.render.render(write_still=True); print('DONE',n,flush=True)
if STILL: show({'room',0,1}); shoot('table-still.png')
else:
    ims.file_format='OPEN_EXR'; ims.color_mode='RGB'; ims.color_depth='16'; S.render.use_persistent_data=True
    show({'room'}); shoot('table-room.exr'); show({0}); shoot('table-0.exr'); show({1}); shoot('table-1.exr')
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'table.blend'))
