"""Models the five brush strokes of 正 and the print frame, built like the bar's own door: stained planks and brass studs.
  D:/blender/blender.exe -b --factory-startup -P blender/props.py -- [bake samples] [--still]
Outputs go straight to the page: preview/assets/lantern/props.bin, props.json, frame-wood.webp, frame-normal.webp"""
import bpy, bmesh, math, json, sys, random
import numpy as np
from pathlib import Path
from mathutils import Vector
ARGS=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
SPP=int(next((a for a in ARGS if a.isdigit()),'256'))
OUT=Path('preview/assets/lantern').resolve(); WORK=Path('design/lantern').resolve()
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene; scene.render.engine='CYCLES'
prefs=bpy.context.preferences.addons['cycles'].preferences
for kind in ('OPTIX','CUDA'):
    try:
        prefs.compute_device_type=kind; prefs.get_devices()
        for d in prefs.devices: d.use=d.type==kind
        scene.cycles.device='GPU'; break
    except Exception as e: print(kind,e)
scene.world=bpy.data.worlds.new('room'); scene.world.use_nodes=True

# ---------- 正, one mesh per stroke, in writing order. One em wide, centred, y up. ----------
# centre line, then half width at entry press, waist and exit press
STROKES=[([(-.355,.335),(-.10,.352),(.16,.366),(.37,.362)],(.036,.026,.047)),
 ([(.020,.350),(.028,.12),(.026,-.12),(.022,-.375)],(.046,.036,.040)),
 ([(.030,.018),(.13,.030),(.23,.040),(.325,.034)],(.030,.025,.043)),
 ([(-.222,.115),(-.214,-.02),(-.214,-.20),(-.212,-.375)],(.046,.034,.038)),
 ([(-.445,-.398),(-.15,-.384),(.16,-.376),(.455,-.386)],(.038,.029,.054))]
def bez(p,t):
    a,b,c,d=map(np.array,p); return ((1-t)**3)*a+3*(1-t)**2*t*b+3*(1-t)*t*t*c+t**3*d
def smooth(x): x=min(1,max(0,x)); return x*x*(3-2*x)
def stroke(i,pts,w,rows=11,seg=8):
    rng=np.random.default_rng(i+5); verts=[]; faces=[]; uvs=[]
    for r in range(rows):
        t=.5-.5*math.cos(math.pi*r/(rows-1)); c=bez(pts,t); d=bez(pts,min(1,t+.01))-bez(pts,max(0,t-.01)); d/=np.linalg.norm(d); n=np.array([-d[1],d[0]])
        half=w[0]*(1-t)**2+2*w[1]*.86*t*(1-t)*1.0+w[2]*t*t; half=max(half,w[1]*.8)*(1+.05*rng.normal())
        cap=min(1,math.sqrt(max(0,1-(1-min(t,1-t)/.075)**2))) if min(t,1-t)<.075 else 1
        half*=max(cap,.42); thick=.016*max(cap,.15)*(.8+.5*t); slant=.85*(1-smooth(t/.22))-.55*smooth((t-.80)/.2)   # the bristles land and lift at an angle
        c=c+n*half*.22*(t-.5)                                         # the brush leans as it travels
        for s in range(seg):
            a=2*math.pi*s/seg; x=math.cos(a); z=math.sin(a)
            off=half*math.copysign(abs(x)**.8,x); q=c+n*off+d*off*slant; verts.append((q[0],q[1],thick*z)); uvs.append((t,s/seg))
    for r in range(rows-1):
        for s in range(seg): a=r*seg+s; b=r*seg+(s+1)%seg; faces.append((a,a+seg,b+seg,b))
    faces+= [tuple(range(seg)),tuple(range((rows-1)*seg,rows*seg))[::-1]]
    me=bpy.data.meshes.new(f'stroke{i}'); me.from_pydata(verts,[],faces); me.update()
    bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
    lay=me.uv_layers.new(name='uv')
    for l in me.loops: lay.data[l.index].uv=uvs[l.vertex_index]
    me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); ob=bpy.data.objects.new(f'stroke{i}',me); scene.collection.objects.link(ob); return ob
strokes=[stroke(i,*s) for i,s in enumerate(STROKES)]

# ---------- The frame. The opening is 1.5 x 1.0; planks, worn edges, studs, brass lip, hanging eyes. ----------
random.seed(4); B,DEEP=.092,.062; IW,IH=.75,.5
def plank(name,x0,x1,y0,y1,z):
    """z is how far the front stands out: the rails lie over the stiles, as on the door."""
    bpy.ops.mesh.primitive_cube_add(size=1); ob=bpy.context.object; ob.name=name
    ob.scale=(x1-x0,y1-y0,DEEP); ob.location=((x0+x1)/2,(y0+y1)/2,z-DEEP/2); ob.rotation_euler.z=math.radians(random.uniform(-.18,.18))
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    m=ob.modifiers.new('worn','BEVEL'); m.width=.0075; m.segments=2; bpy.ops.object.modifier_apply(modifier='worn'); bpy.ops.object.shade_smooth(); return ob
g=.0025; half=B/2
planks=[plank('rail-a',-IW-B,IW+B,IH+half+g/2,IH+B,.030),plank('rail-b',-IW-B,IW+B,IH,IH+half-g/2,.028),
 plank('rail-c',-IW-B,IW+B,-IH-half+g/2,-IH,.029),plank('rail-d',-IW-B,IW+B,-IH-B,-IH-half-g/2,.030),
 plank('stile-a',-IW-B,-IW-half-g/2,-IH,IH,.020),plank('stile-b',-IW-half+g/2,-IW,-IH,IH,.0185),
 plank('stile-c',IW,IW+half-g/2,-IH,IH,.019),plank('stile-d',IW+half+g/2,IW+B,-IH,IH,.020)]
def sweep(name,path,rad,seg=6,closed=False):
    path=[Vector(p) for p in path]; n=len(path); verts=[]; faces=[]
    for i,p in enumerate(path):
        t=(path[(i+1)%n if closed else min(i+1,n-1)]-path[i-1 if closed else max(i-1,0)]).normalized(); up=Vector((0,0,1)) if abs(t.z)<.9 else Vector((0,1,0)); x=t.cross(up).normalized(); y=x.cross(t)
        verts+=[tuple(p+(x*math.cos(a)+y*math.sin(a))*rad) for a in np.linspace(0,2*math.pi,seg,endpoint=False)]
    for i in range(n if closed else n-1):
        for j in range(seg): a=i*seg+j; b=i*seg+(j+1)%seg; c=((i+1)%n)*seg; faces.append((a,b,c+(j+1)%seg,c+j))
    me=bpy.data.meshes.new(name); me.from_pydata(verts,[],faces); me.update(); bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
    me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); ob=bpy.data.objects.new(name,me); scene.collection.objects.link(ob); return ob
def stud(x,y,z,r=.0155):
    verts=[]; faces=[]; seg=14; pts=[(1.18,0),(1.12,.10),(1.0,.14),(.92,.42),(.66,.72),(.34,.89)]
    for rr,zz in pts: verts+=[(x+r*rr*math.cos(2*math.pi*j/seg),y+r*rr*math.sin(2*math.pi*j/seg),z+r*zz) for j in range(seg)]
    verts.append((x,y,z+r*.95)); top=len(verts)-1
    for i in range(len(pts)-1):
        for j in range(seg): faces.append((i*seg+j,i*seg+(j+1)%seg,(i+1)*seg+(j+1)%seg,(i+1)*seg+j))
    faces+=[((len(pts)-1)*seg+j,(len(pts)-1)*seg+(j+1)%seg,top) for j in range(seg)]
    me=bpy.data.meshes.new('stud'); me.from_pydata(verts,[],faces); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); me.update(); ob=bpy.data.objects.new('stud',me); scene.collection.objects.link(ob); return ob
metal=[]
for sy in (1,-1):
    for k in range(9): metal.append(stud(-IW-half+k*(2*IW+B)/8,sy*(IH+half),.0285))
for sx in (1,-1):
    for k in range(3): metal.append(stud(sx*(IW+half),(-.5+k*.5)*.62*2*IH*.82,.0185))
lip=[(-IW,-IH,.004),(IW,-IH,.004),(IW,IH,.004),(-IW,IH,.004)]
for a,b in zip(lip,lip[1:]+lip[:1]): metal.append(sweep('lip',[a,b],.0062,6))
for sx in (1,-1):
    x=sx*.56; metal.append(sweep('eye',[(x+.013*math.cos(a),IH+B+.016+.017*math.sin(a),0) for a in np.linspace(0,2*math.pi,14,endpoint=False)],.0042,6,True)); metal.append(sweep('shank',[(x,IH+B-.01,0),(x,IH+B+.004,0)],.006,6))

# Stained, varnished wood: long grain, pores, the warm wear along every edge and dark dirt in the gaps.
wood=bpy.data.materials.new('door'); wood.use_nodes=True; nt=wood.node_tree; N=nt.nodes.new; L=nt.links.new; bsdf=nt.nodes['Principled BSDF']; bsdf.inputs['Roughness'].default_value=.42
def math_(op,a,b): n=N('ShaderNodeMath'); n.operation=op; (L(a,n.inputs[0]) if hasattr(a,'links') else setattr(n.inputs[0],'default_value',a)); (L(b,n.inputs[1]) if hasattr(b,'links') else setattr(n.inputs[1],'default_value',b)); return n.outputs[0]
def ramp(x,*stops):
    r=N('ShaderNodeValToRGB'); L(x,r.inputs[0]); e=r.color_ramp.elements
    while len(e)<len(stops): e.new(.5)
    for s,(p,c) in zip(e,stops): s.position=p; s.color=(*c,1)
    return r.outputs[0]
attr=N('ShaderNodeVertexColor'); attr.layer_name='grain'; sep=N('ShaderNodeSeparateColor'); L(attr.outputs[0],sep.inputs[0])
co=N('ShaderNodeCombineXYZ'); geo=N('ShaderNodeUVMap'); geo.uv_map='along'; suv=N('ShaderNodeSeparateXYZ'); L(geo.outputs[0],suv.inputs[0]); L(suv.outputs[0],co.inputs[0]); L(suv.outputs[1],co.inputs[1]); L(sep.outputs[0],co.inputs[2])
def noise(sx,sy,detail,dist=0):
    m=N('ShaderNodeMapping'); m.inputs['Scale'].default_value=(sx,sy,23); L(co.outputs[0],m.inputs[0]); n=N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=1; n.inputs['Detail'].default_value=detail; n.inputs['Distortion'].default_value=dist; L(m.outputs[0],n.inputs[0]); return n.outputs[0]
grain=noise(5,95,7,.5); pores=noise(26,420,3); broad=noise(3.2,9,4)
mixv=math_('ADD',math_('MULTIPLY',grain,.62),math_('MULTIPLY',broad,.38))
base=ramp(mixv,(.30,(.030,.0095,.0045)),(.48,(.115,.034,.012)),(.60,(.235,.078,.026)),(.74,(.40,.165,.060)))
bev=N('ShaderNodeBevel'); bev.inputs['Radius'].default_value=.011; bev.samples=12; gn=N('ShaderNodeNewGeometry'); dot=N('ShaderNodeVectorMath'); dot.operation='DOT_PRODUCT'; L(bev.outputs[0],dot.inputs[0]); L(gn.outputs['Normal'],dot.inputs[1])
wear=ramp(math_('ADD',math_('SUBTRACT',1,dot.outputs['Value']),math_('MULTIPLY',math_('SUBTRACT',broad,.5),.10)),(.02,(0,0,0)),(.10,(1,1,1)))
mx=N('ShaderNodeMix'); mx.data_type='RGBA'; L(math_('MULTIPLY',wear,.72),mx.inputs[0]); L(base,mx.inputs[6]); mx.inputs[7].default_value=(.50,.235,.095,1)
ao=N('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value=.035; ao.samples=24
dirt=N('ShaderNodeMix'); dirt.data_type='RGBA'; dirt.blend_type='MULTIPLY'; dirt.inputs[0].default_value=1; L(mx.outputs[2],dirt.inputs[6]); L(ramp(ao.outputs['AO'],(.15,(.10,.08,.07)),(.85,(1,1,1))),dirt.inputs[7])
pm=N('ShaderNodeMix'); pm.data_type='RGBA'; pm.blend_type='MULTIPLY'; pm.inputs[0].default_value=.6; L(dirt.outputs[2],pm.inputs[6]); L(ramp(pores,(.36,(.25,.2,.18)),(.47,(1,1,1))),pm.inputs[7])
L(pm.outputs[2],bsdf.inputs['Base Color'])
bump=N('ShaderNodeBump'); bump.inputs['Strength'].default_value=.55; bump.inputs['Distance'].default_value=.004; L(math_('ADD',math_('MULTIPLY',grain,.7),math_('MULTIPLY',pores,.5)),bump.inputs['Height']); L(bump.outputs[0],bsdf.inputs['Normal'])
for k,ob in enumerate(planks):                                  # grain follows the length of each plank
    me=ob.data; w=me.uv_layers.new(name='along'); tall=ob.dimensions.y>ob.dimensions.x; c=me.color_attributes.new('grain','FLOAT_COLOR','CORNER')
    for l in me.loops:
        v=me.vertices[l.vertex_index].co; n=me.polygons[0].normal; a,b=(v.y,v.x+v.z) if tall else (v.x,v.y+v.z); w.data[l.index].uv=(a+k*3.1,b+k*1.7); c.data[l.index].color=(k*.137,0,0,1)
bpy.ops.object.select_all(action='DESELECT')
for ob in planks: ob.select_set(True)
bpy.context.view_layer.objects.active=planks[0]; bpy.ops.object.join(); door=planks[0]; door.data.materials.clear(); door.data.materials.append(wood)
uv=door.data.uv_layers.new(name='uv'); door.data.uv_layers.active=uv; uv.active_render=True
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(50),island_margin=.004); bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)

def bake(kind,size,**k):
    img=bpy.data.images.new(kind,size,size,float_buffer=True); img.colorspace_settings.name='Non-Color'; node=N('ShaderNodeTexImage'); node.image=img; nt.nodes.active=node
    bpy.ops.object.select_all(action='DESELECT'); door.select_set(True); bpy.context.view_layer.objects.active=door; scene.cycles.samples=SPP; scene.render.bake.margin=6
    bpy.ops.object.bake(type=kind,**k); a=np.empty(size*size*4,'f'); img.pixels.foreach_get(a); nt.nodes.remove(node); return a.reshape(size,size,4)[::-1,:,:3]
for m in metal: m.hide_render=False
col=bake('DIFFUSE',2048,pass_filter={'COLOR'}); nor=bake('NORMAL',2048)
np.savez(WORK/'frame.npz',col=col,nor=nor); print('BAKED',col.min(),col.mean(),col.max())

# ---------- Export: one vertex per distinct corner, int16/uint16, the same layout as the lanterns ----------
blob=bytearray(); info={}
def put(a):
    while len(blob)%4: blob.append(0)
    o=len(blob); blob.extend(a.tobytes()); return [o,len(a.ravel())]
def export(part,obs,layer=None):
    key={}; P,Q,U,I=[],[],[],[]
    for ob in obs:
        me=ob.data; me.calc_loop_triangles(); uvl=me.uv_layers[layer or 0].data if me.uv_layers else None; M=ob.matrix_world
        for t in me.loop_triangles:
            for li in t.loops:
                v=M@me.vertices[me.loops[li].vertex_index].co; n=me.corner_normals[li].vector; u=uvl[li].uv if uvl else (0,0)
                k=(*(round(x,5) for x in v),*(round(x,2) for x in n),*(round(x,4) for x in u))
                if k not in key: key[k]=len(P); P.append(v[:]); Q.append(n[:]); U.append(u[:])
                I.append(key[k])
    p,q,u=np.array(P),np.array(Q),np.array(U); assert len(p)<65536 and abs(p).max()<=1,(len(p),abs(p).max())
    info[part]={'pos':put((p*32767).round().astype('<i2')),'nor':put((np.clip(q,-1,1)*32767).round().astype('<i2')),'uv':put((np.clip(u,0,1)*65535).round().astype('<u2')),'ix':put(np.array(I,'<u2'))}; print(part,len(p),'verts',len(I)//3,'tris')
for i,s in enumerate(strokes): export(f'stroke{i}',[s])
export('wood',[door],'uv'); export('brass',metal)
(OUT/'props.bin').write_bytes(blob); (OUT/'props.json').write_text(json.dumps(info,separators=(',',':'))); print('EXPORT',len(blob))

if '--still' in ARGS:
    brass=bpy.data.materials.new('brass'); brass.use_nodes=True; b=brass.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(.62,.38,.13,1); b.inputs['Metallic'].default_value=1; b.inputs['Roughness'].default_value=.32
    red=bpy.data.materials.new('red'); red.use_nodes=True; b=red.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(.62,.04,.015,1); b.inputs['Roughness'].default_value=.25; b.inputs['Coat Weight'].default_value=.6
    for m in metal: m.data.materials.append(brass)
    for s in strokes: s.data.materials.append(red); s.scale=(.8,)*3; s.location=(0,0,.03)
    scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.02,.010,.007,1)
    cam=bpy.data.cameras.new('c'); cam.lens=60; c=bpy.data.objects.new('c',cam); c.location=(.5,-.5,3.6); c.rotation_euler=(math.radians(8),math.radians(8),0); scene.collection.objects.link(c); scene.camera=c
    for loc,e,s,k in (((-1.2,1.6,1.8),55,.8,(1,.72,.42)),((1.8,.3,1.2),16,.5,(1,.35,.2))):
        l=bpy.data.lights.new('l','AREA'); l.energy=e; l.size=s; l.color=k; o=bpy.data.objects.new('l',l); o.location=loc; o.rotation_euler=(-Vector(loc)).to_track_quat('-Z','Y').to_euler(); scene.collection.objects.link(o)
    scene.render.resolution_x=1500; scene.render.resolution_y=1050; scene.cycles.samples=256; scene.cycles.use_denoising=True; scene.view_settings.view_transform='AgX'
    scene.render.filepath=str(WORK/'still-props.png'); bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=str(WORK/'props.blend'))
