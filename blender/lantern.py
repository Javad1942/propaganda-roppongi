"""Models the bar's paper lanterns, path-traces the bulb through the washi and exports what the site needs.
  D:/blender/blender.exe -b --factory-startup -P blender/lantern.py -- [bake samples] [--still]
Inputs from blender/paint.py. Outputs in design/lantern: <name>-lit.png, <name>.json/.bin, lantern.blend, still-*.png"""
import bpy, math, json, sys
import numpy as np
from pathlib import Path
from mathutils import Vector
ARGS=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
SPP=int(next((a for a in ARGS if a.isdigit()),'512'))
OUT=Path('design/lantern').resolve()
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene; scene.render.engine='CYCLES'
prefs=bpy.context.preferences.addons['cycles'].preferences
for kind in ('OPTIX','CUDA'):
    try:
        prefs.compute_device_type=kind; prefs.get_devices()
        for d in prefs.devices: d.use=d.type==kind
        scene.cycles.device='GPU'; break
    except Exception as e: print(kind,e)
cy=scene.cycles; cy.max_bounces=24; cy.diffuse_bounces=16; cy.transmission_bounces=16; cy.sample_clamp_indirect=8
scene.world=bpy.data.worlds.new('night'); scene.world.use_nodes=True
scene.world.node_tree.nodes['Background'].inputs[0].default_value=(0,0,0,1)

SHAPES={ # height, widest radius, radius at the rings, exponents, ribs, segments, rows per rib
 'tall':dict(h=1.10,r=.310,mouth=.150,p=3.4,q=2.2,ribs=30,seg=96,rows=4,sag=.0062),
 'round':dict(h=.78,r=.405,mouth=.150,p=2.15,q=2.0,ribs=20,seg=64,rows=3,sag=.0085)}

def profile(s,n=4000):
    t=np.linspace(0,1,n); a=np.abs(2*t-1)
    r=s['mouth']+(s['r']-s['mouth'])*np.clip(1-a**s['p'],0,1)**(1/s['q'])
    z=s['h']*(.5-t)                                        # t=0 at the top
    L=np.concatenate([[0],np.cumsum(np.hypot(np.diff(r),np.diff(z)))]); return r,z,L/L[-1]

def mesh(name,verts,faces,uvs=None,smooth=True):
    me=bpy.data.meshes.new(name); me.from_pydata(verts,[],faces); me.update()
    if uvs is not None:
        lay=me.uv_layers.new(name='uv'); lay.data.foreach_set('uv',np.array([uvs[l.vertex_index] for l in me.loops],'f').ravel())
    if smooth: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    ob=bpy.data.objects.new(name,me); scene.collection.objects.link(ob); return ob

def paper(name,s):
    r,z,v=profile(s); rows=s['ribs']*s['rows']; V=np.linspace(0,1,rows+1)
    R=np.interp(V,v,r); Z=np.interp(V,v,z)
    phase=(V*s['ribs'])%1; R=R-s['sag']*np.sin(np.pi*phase)**.7*np.clip((R-s['mouth'])/.05,.15,1)
    verts,uvs,faces=[],[],[]; N=s['seg']
    rng=np.random.default_rng(3); wob=rng.normal(0,.0011,(s['ribs']+1,N)); wob=(wob+np.roll(wob,1,1)+np.roll(wob,-1,1))/2
    for i in range(rows+1):
        for j in range(N+1):
            a=2*math.pi*j/N; k=wob[min(i//s['rows'],s['ribs'])][j%N]*math.sin(math.pi*V[i])
            rr=R[i]+k; verts.append((rr*math.sin(a),-rr*math.cos(a),Z[i])); uvs.append((j/N,1-V[i]))
    for i in range(rows):
        for j in range(N):
            a=i*(N+1)+j; faces.append((a,a+N+1,a+N+2,a+1))
    return mesh(name+'-paper',verts,faces,uvs)

def lathe(name,pts,seg,closed=False):
    n=len(pts); verts=[(r*math.sin(2*math.pi*j/seg),-r*math.cos(2*math.pi*j/seg),z) for r,z in pts for j in range(seg)]
    faces=[]
    for i in range(n if closed else n-1):
        for j in range(seg):
            a,b=i*seg+j,((i+1)%n)*seg+j; c,d=((i+1)%n)*seg+(j+1)%seg,i*seg+(j+1)%seg; faces.append((a,b,c,d))
    return mesh(name,verts,faces)

def tube(name,path,rad,seg=8):
    path=[Vector(p) for p in path]; verts=[]; faces=[]; up=Vector((0,1,0))
    for i,p in enumerate(path):
        t=(path[min(i+1,len(path)-1)]-path[max(i-1,0)]).normalized(); x=t.cross(up).normalized(); y=x.cross(t).normalized()
        verts+=[tuple(p+(x*math.cos(a)+y*math.sin(a))*rad) for a in np.linspace(0,2*math.pi,seg,endpoint=False)]
    for i in range(len(path)-1):
        for j in range(seg): a=i*seg+j; b=i*seg+(j+1)%seg; faces.append((a,b,b+seg,a+seg))
    return mesh(name,verts,faces)

def hardware(name,s,seg):
    """Turned wooden rings with bevels and a brass band, the wire bail, its hook and the bulb."""
    H=s['h']/2; m=s['mouth']; parts={'lacquer':[],'brass':[],'wire':[],'bulb':[]}
    for side in (1,-1):
        o,i=m+.013,m-.012; top,bot=H+.052,H-.016
        ring=[(i,bot),(i,top-.006),(i+.005,top),(o-.006,top),(o-.0015,top-.0025),(o,top-.007),(o,top-.012),(o-.0035,top-.0155),(o-.0035,top-.0285),(o,top-.032),(o,bot+.012),(o-.002,bot+.005),(o-.007,bot)]
        ob=lathe(f'{name}-ring{side}',[(r,z*side) for r,z in (ring if side>0 else ring[::-1])],seg,True); parts['lacquer'].append(ob)
        band=[(o-.0036,top-.0155),(o+.0012,top-.0168),(o+.0012,top-.0272),(o-.0036,top-.0285)]
        parts['brass'].append(lathe(f'{name}-band{side}',[(r,z*side) for r,z in (band if side>0 else band[::-1])],seg))
    bar=tube(f'{name}-bar',[(-m+.004,0,H+.02),(0,0,H+.02),(m-.004,0,H+.02)],.0055,10); parts['wire'].append(bar)
    arc=[(m*1.10*math.cos(a),0,H+.024+.155*math.sin(a)) for a in np.linspace(0,math.pi,33)]
    parts['wire'].append(tube(f'{name}-bail',arc,.0042,10))
    for sx in (1,-1):
        loop=[(sx*m*1.10+.011*math.cos(a),.0,H+.024+.011*math.sin(a)) for a in np.linspace(0,2*math.pi,17)]
        parts['brass'].append(tube(f'{name}-eye{sx}',loop,.0032,8))
    top=H+.179; hook=[(0,0,top+.066),(0,0,top+.040)]+[(.0165*math.sin(a),0,top+.0165+.0165*math.cos(a)) for a in np.linspace(.15,math.pi*1.55,18)]
    parts['brass'].append(tube(f'{name}-hook',hook,.0046,10))
    parts['brass'].append(lathe(f'{name}-ferrule',[(.0001,top+.092),(.008,top+.090),(.0095,top+.082),(.0095,top+.064),(.0065,top+.060),(.0001,top+.0595)],20))
    b=[(.0001,-.075),(.018,-.072),(.034,-.058),(.042,-.036),(.042,-.014),(.034,.010),(.022,.032),(.019,.046)]
    parts['bulb'].append(lathe(f'{name}-bulb',b[::-1],28))
    parts['brass'].append(lathe(f'{name}-socket',[(.0001,.115),(.017,.113),(.020,.104),(.0205,.046),(.0001,.0455)],28))
    parts['wire'].append(tube(f'{name}-flex',[(0,0,.112),(0,0,H+.02)],.0035,8))
    return parts

def mat(name,color,rough,metal=0,emit=None,coat=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*color,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if coat: b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.08
    if emit: b.inputs['Emission Color'].default_value=(*emit[0],1); b.inputs['Emission Strength'].default_value=emit[1]
    return m
MATS={'lacquer':mat('lacquer',(.012,.008,.007),.34,0,None,.8),'brass':mat('brass',(.62,.40,.15),.30,1),
 'wire':mat('wire',(.045,.04,.036),.42,.9),'bulb':mat('bulb',(1,.8,.5),.3,0,((1,.62,.28),30))}

def washi(name,color):
    """Thin paper: part of the light scatters back, part comes through. Ink and seams block it."""
    m=bpy.data.materials.new(name+'-washi'); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); N=nt.nodes.new; L=nt.links.new
    img=N('ShaderNodeTexImage'); img.image=bpy.data.images.load(str(OUT/f'{name}-paint.png')); img.image.colorspace_settings.name='Non-Color'
    sep=N('ShaderNodeSeparateColor'); L(img.outputs[0],sep.inputs[0])
    ink=N('ShaderNodeMath'); ink.operation='MULTIPLY_ADD'; L(sep.outputs['Green'],ink.inputs[0]); ink.inputs[1].default_value=.975; ink.inputs[2].default_value=.025
    amt=N('ShaderNodeMath'); amt.operation='MULTIPLY'; L(sep.outputs['Red'],amt.inputs[0]); L(ink.outputs[0],amt.inputs[1])
    col=N('ShaderNodeMix'); col.data_type='RGBA'; col.inputs[6].default_value=(0,0,0,1); col.inputs[7].default_value=(*color,1); L(amt.outputs[0],col.inputs[0])
    nm=N('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value=.8; ni=N('ShaderNodeTexImage'); ni.image=bpy.data.images.load(str(OUT/f'{name}-normal.png')); ni.image.colorspace_settings.name='Non-Color'; L(ni.outputs[0],nm.inputs['Color'])
    dif,tr,mix,out=N('ShaderNodeBsdfDiffuse'),N('ShaderNodeBsdfTranslucent'),N('ShaderNodeMixShader'),N('ShaderNodeOutputMaterial')
    for b in (dif,tr): L(col.outputs[2],b.inputs['Color']); L(nm.outputs[0],b.inputs['Normal'])
    mix.inputs[0].default_value=.5; L(dif.outputs[0],mix.inputs[1]); L(tr.outputs[0],mix.inputs[2]); L(mix.outputs[0],out.inputs[0])
    return m,col

def export(name,groups):
    """Plain typed arrays: int16 positions and normals, uint16 uv, uint16 indices. No loader library needed on the page."""
    blob=bytearray(); info={'scale':1.0,'parts':{}}
    def put(a):
        while len(blob)%4: blob.append(0)
        o=len(blob); blob.extend(a.tobytes()); return [o,len(a.ravel())]
    for part,obs in groups.items():
        P,Nn,U,I=[],[],[],[]; base=0
        for ob in obs:
            me=ob.data; n=len(me.vertices); p=np.empty(n*3,'f'); me.vertices.foreach_get('co',p); p=p.reshape(-1,3)
            nn=np.empty(n*3,'f'); me.vertices.foreach_get('normal',nn); nn=nn.reshape(-1,3)
            uv=np.zeros((n,2),'f')
            if me.uv_layers:
                li=np.empty(len(me.loops),'i'); me.loops.foreach_get('vertex_index',li); lu=np.empty(len(me.loops)*2,'f'); me.uv_layers[0].data.foreach_get('uv',lu); uv[li]=lu.reshape(-1,2)
                W=int(round((uv[:,0]<1e-6).sum() and n/(uv[:,0]<1e-6).sum()))           # weld the normals across the texture seam
                g=nn.reshape(-1,W,3); m=g[:,0]+g[:,-1]; m/=np.linalg.norm(m,axis=1,keepdims=True); g[:,0]=m; g[:,-1]=m; nn=g.reshape(-1,3)
            me.calc_loop_triangles(); t=np.empty(len(me.loop_triangles)*3,'i'); me.loop_triangles.foreach_get('vertices',t)
            P.append(p); Nn.append(nn); U.append(uv); I.append(t+base); base+=n
        p,nn,uv,ix=map(np.concatenate,(P,Nn,U,I))
        p=p[:,[0,2,1]]*[1,1,-1]; nn=nn[:,[0,2,1]]*[1,1,-1]                                # Blender z-up to three.js y-up
        assert base<65536
        info['parts'][part]={'pos':put((np.clip(p,-1,1)*32767).round().astype('<i2')),'nor':put((nn*32767).round().astype('<i2')),
            'uv':put((np.clip(uv,0,1)*65535).round().astype('<u2')),'ix':put(ix.astype('<u2')),'tris':len(ix)//3}
    (OUT/f'{name}.bin').write_bytes(blob); (OUT/f'{name}.json').write_text(json.dumps(info)); print('EXPORT',name,len(blob),{k:v['tris'] for k,v in info['parts'].items()})

built={}
for name,s in SHAPES.items():
    pap=paper(name,s); hw=hardware(name,s,s['seg']); m,col=washi(name,(.93,.93,.93)); pap.data.materials.append(m)
    for k,obs in hw.items():
        for ob in obs: ob.data.materials.append(MATS[k])
    # Bamboo ribs sit just inside the paper and draw the fine dark lines when it is lit.
    r,z,v=profile(s); ribs=[]
    for i in range(1,s['ribs']):
        rr,zz=np.interp(i/s['ribs'],v,r),np.interp(i/s['ribs'],v,z); w=.0021
        ribs.append(lathe(f'{name}-rib{i}',[(rr-.0035+w*math.cos(a),zz+w*math.sin(a)) for a in np.linspace(0,2*math.pi,6,endpoint=False)],72,True)); ribs[-1].data.materials.append(MATS['lacquer'])
    export(name,{'paper':[pap],**hw})
    built[name]=dict(paper=pap,hw=hw,ribs=ribs,mat=m,col=col)

def show(only):
    for n,b in built.items():
        for ob in [b['paper'],*b['ribs'],*sum(b['hw'].values(),[])]: ob.hide_render=n!=only; ob.hide_viewport=n!=only

# Bake: light that reaches the outside of the paper.
light=bpy.data.lights.new('bulb','POINT'); light.energy=16; light.shadow_soft_size=.045; lo=bpy.data.objects.new('bulb-light',light); lo.location=(0,0,-.03); scene.collection.objects.link(lo)
MATS['bulb'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=0
for b in built.values():
    for ob in b['hw']['bulb']: ob.visible_shadow=False
for name,b in built.items():
    show(name); img=bpy.data.images.new(name+'-lit',2048,2048,float_buffer=True); img.colorspace_settings.name='Non-Color'
    node=b['mat'].node_tree.nodes.new('ShaderNodeTexImage'); node.image=img; b['mat'].node_tree.nodes.active=node
    bpy.ops.object.select_all(action='DESELECT'); b['paper'].select_set(True); bpy.context.view_layer.objects.active=b['paper']
    cy.samples=SPP; scene.render.bake.use_clear=True; scene.render.bake.margin=8
    bpy.ops.object.bake(type='COMBINED',pass_filter={'DIRECT','INDIRECT','DIFFUSE','TRANSMISSION'})
    a=np.empty(2048*2048*4,'f'); img.pixels.foreach_get(a); a=a.reshape(2048,2048,4)[::-1,:,:3].mean(-1)
    np.save(OUT/f'{name}-lit.npy',a); print('BAKED',name,a.min(),np.percentile(a,[5,50,95,99.9]))
    b['mat'].node_tree.nodes.remove(node)

if '--still' in ARGS:
    # A path-traced portrait, the target the real-time version is judged against.
    MATS['bulb'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=30
    scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.02,.008,.006,1)
    light.color=(1,.70,.38); light.energy=9
    scene.render.film_transparent=True; scene.view_settings.view_transform='Standard'; scene.view_settings.look='None'
    cam=bpy.data.cameras.new('cam'); cam.lens=85; co=bpy.data.objects.new('cam',cam); scene.collection.objects.link(co); scene.camera=co
    key=bpy.data.lights.new('rim','AREA'); key.energy=14; key.size=1.2; key.color=(1,.45,.3); ko=bpy.data.objects.new('rim',key); ko.location=(1.4,.9,.9); ko.rotation_euler=(Vector((0,0,0))-ko.location).to_track_quat('-Z','Y').to_euler(); scene.collection.objects.link(ko)
    scene.render.resolution_x=900; scene.render.resolution_y=1200; cy.samples=512; cy.use_denoising=True
    for ob in [built['tall']['paper'],*sum(built['tall']['hw'].values(),[])]: ob.rotation_euler.z=math.radians(-58)  # lettering to the front
    for still,name,tint in (('tall','tall',(.95,.50,.085,1)),('red','round',(.80,.042,.012,1)),('gold','round',(.95,.50,.085,1))):
        show(name); b=built[name]; b['col'].inputs[7].default_value=tint
        co.location=(.9,-3.7,-.55); co.rotation_euler=(Vector((0,0,.06))-co.location).to_track_quat('-Z','Y').to_euler()
        scene.render.filepath=str(OUT/f'still-{still}.png'); bpy.ops.render.render(write_still=True)
bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'lantern.blend'))
