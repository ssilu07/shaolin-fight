KIND=__import__('sys').argv[-1]
import bpy,bmesh,numpy as np,mathutils,sys
from mathutils.bvhtree import BVHTree
D=np.load('art/body.npz'); P=D['skin_P']; T=D['skin_T']; G=[g.split(':')[1] for g in D['skin_G']]; W=D['skin_W']
b2=lambda p:np.stack([p[:,0],-p[:,2],p[:,1]],1); g2=lambda p:np.stack([p[:,0],p[:,2],-p[:,1]],1)
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
def mesh(n,p,f):
    m=bpy.data.meshes.new(n); m.from_pydata(b2(np.asarray(p)).tolist(),[],[list(map(int,q)) for q in f]); o=bpy.data.objects.new(n,m); sc.collection.objects.link(o); return o
def tube(rings,seg): # rings: (cx,y,cz,rx,rz)
    a=np.arange(seg)/seg*2*np.pi; p=[]; f=[]
    rings=list(rings); flip=rings[0][1]>rings[-1][1]
    for cx,y,cz,rx,rz in rings: p+= [(cx+np.sin(t)*rx,y,cz+np.cos(t)*rz) for t in a]
    for i in range(len(rings)-1):
        for j in range(seg): k=(j+1)%seg; f.append((i*seg+j,i*seg+k,(i+1)*seg+k,(i+1)*seg+j))
    if flip: f=[q[::-1] for q in f]
    return np.array(p),f
lerp=np.interp
# collider: skin plus a pelvis and thighs where the source body is hidden
bodyo=mesh('body',P,T); pel,pf=tube([(0,y,z,rx,rz) for y,z,rx,rz in [(1.06,-.005,.148,.108),(.98,-.01,.165,.12),(.9,-.012,.172,.128),(.82,-.012,.15,.115)]],24); mesh('pel',pel,pf)
for s in(-1,1):
    q,qf=tube([(s*lerp(y,[.5,.92],[.095,.088]),y,-.005,lerp(y,[.5,.92],[.058,.076]),lerp(y,[.5,.92],[.063,.085])) for y in np.linspace(.92,.5,8)],18); mesh('th',q,qf)
cols={n:bpy.data.collections.new(n) for n in('cr','cs','cl')}
for o in list(sc.collection.objects):
    for k,c in cols.items():
        if (k=='cr' and o.name[:3] in('bod','pel')) or (k=='cs' and o.name[:3] in('pel','th','th.')) or (k=='cl' and o.name[:2] in('th','bo')): c.objects.link(o)
    m=o.modifiers.new('c','COLLISION'); o.collision.thickness_outer=.006; o.collision.cloth_friction=12
# robe: the torso surface itself, cut on the diagonal, carried over the left shoulder and down the upper arm
rng=np.random.default_rng(3); BOSS=KIND=='boss'
Q=P.copy(); x,y,z=P.T; jag=lambda u,k:(np.interp(u*k%16,np.arange(17),np.append(rng_t:=np.array([.1,.9,.3,1,.2,.6,0,.8,.4,1,.15,.7,.05,.95,.35,.6]),.1)))
hem=.985; sl=(.60 if BOSS else .36)-.05*jag(z*9+3+(x>0)*2,6); front=(np.abs(x)<(.022 if BOSS else .05+.03*jag(y,31)))&(z>0)
keep=(y>hem)&(np.abs(x)<sl)&(W[:,[i for i,g in enumerate(G) if g in('Neck','Head')]].sum(1)<.35)&~((y>1.47)&(np.abs(x)<.06))&~front
F=T[keep[T].all(1)]; 
bm=bmesh.new(); vs={}; 
for v in np.unique(F): vs[v]=bm.verts.new(b2(P[v:v+1])[0])
for f in F:
    try: bm.faces.new([vs[i] for i in f])
    except ValueError: pass
bmesh.ops.join_triangles(bm,faces=bm.faces[:],angle_face_threshold=1,angle_shape_threshold=1.5)
comp=[]; seen=set() # keep the biggest island
for v in bm.verts:
    if v in seen: continue
    st=[v]; c=[]; seen.add(v)
    while st:
        u=st.pop(); c.append(u)
        for e in u.link_edges:
            w=e.other_vert(u)
            if w not in seen: seen.add(w); st.append(w)
    comp.append(c)
big=max(comp,key=len); bmesh.ops.delete(bm,geom=[v for c in comp if c is not big for v in c],context='VERTS')
for _ in range(7): bmesh.ops.smooth_vert(bm,verts=[v for v in bm.verts],factor=.5,use_axis_x=True,use_axis_y=True,use_axis_z=True)
bm.normal_update()
for v in bm.verts:
    arm=max(0,min(1,(abs(v.co.x)-.2)/.18)); v.co+=v.normal*((.022 if BOSS else .012)+(.034 if BOSS else .018)*arm)
    if arm>0: v.co.z-=.035*arm
bmesh.ops.subdivide_edges(bm,edges=bm.edges[:],cuts=1,use_grid_fill=True,smooth=.2)
m=bpy.data.meshes.new('robe'); bm.to_mesh(m); robe=bpy.data.objects.new('robe',m); sc.collection.objects.link(robe); print('robe verts',len(m.vertices))
N=72 if BOSS else 60; bot=.30 if BOSS else .84; k=np.arange(N)/N*2*np.pi; R=36 if BOSS else 14
rows=np.linspace(1.05,bot,R); sk,sf=tube([(0,yy,-.006,lerp(yy,[.3,.9,1.05],[.34,.205,.172]),lerp(yy,[.3,.9,1.05],[.29,.165,.134])) for yy in rows],N)
fold=np.tile(np.sin(k*9)+.6*np.sin(k*15+1),R)*np.repeat(np.linspace(0,1,R),N)*.014; sk[:,0]+=np.tile(np.sin(k),R)*fold; sk[:,2]+=np.tile(np.cos(k),R)*fold
g=int(N*.03)+1; sf=[q for q in sf if not any((v%N)<g or (v%N)>N-g for v in q)]  # open front
skirt=mesh('skirt',sk,sf); legs=[]
for s in(-1,1):
    yy=np.linspace(1.0,.44,30); rr=lerp(yy,[.44,.6,.8,1.0],[.108,.112,.112,.1]); q,qf=tube([(s*lerp(v,[.33,.93],[.098,.09]),v,-.004,a,a*1.08) for v,a in zip(yy,rr)],44); legs.append(mesh('leg',q,qf))
def cloth(o,pin,grow,col,k,frames_mass=.35,bend=.6):
    vg=o.vertex_groups.new(name='pin')
    for v in o.data.vertices:
        w=pin(v.co.x,v.co.z,-v.co.y)
        if w>0: vg.add([v.index],w,'REPLACE')
    m=o.modifiers.new('cl','CLOTH'); s=m.settings; s.quality=6; s.mass=frames_mass; s.tension_stiffness=s.compression_stiffness=k; m.collision_settings.collection=cols[col]; s.shear_stiffness=6; s.bending_stiffness=bend; s.vertex_group_mass='pin'; s.shrink_min=-grow; s.air_damping=3; s.pin_stiffness=1; m.collision_settings.distance_min=.007; m.collision_settings.collision_quality=3
cloth(robe,lambda x,y,z:1 if y<1.02 else (.9 if y>1.462 and abs(x)<.17 else 0),.08,'cr',18)
cloth(skirt,lambda x,y,z:1 if y>1.01 else 0,.03,'cs',30,.3,.8)
for l in legs: cloth(l,lambda x,y,z:1 if y>.86 else 0,.06,'cl',45,.22,1.2)
sc.frame_start=1; sc.frame_end=36; dg=bpy.context.evaluated_depsgraph_get()
for f in range(1,37): sc.frame_set(f)
out={}
for o,n in [(robe,'robe'),(skirt,'skirt'),(legs[0],'legR'),(legs[1],'legL')]:
    e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me=e.to_mesh(); me.calc_loop_triangles(); p=np.array([v.co[:] for v in me.vertices]); out[n+'_P']=g2(p); out[n+'_T']=np.array([t.vertices[:] for t in me.loop_triangles]); print(n,p.min(0).round(2),p.max(0).round(2),len(p))
np.savez('art/cloth_'+KIND+'.npz',**out)
sc.render.engine='BLENDER_WORKBENCH'; sh=sc.display.shading; sh.light='STUDIO'; sh.color_type='OBJECT'; sh.show_cavity=True; sh.show_shadows=True
for o in sc.collection.objects: o.color=(.12,.12,.15,1) if o.name[:4] in('robe','skir','leg','leg.') else (.7,.5,.36,1)
cd=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cd); sc.collection.objects.link(co); sc.camera=co; cd.type='ORTHO'; cd.ortho_scale=1.75; sc.render.resolution_x=600; sc.render.resolution_y=700
for i,d in enumerate([(0.25,-1,.1),(-.7,-1,.1),(.3,1,.1)]):
    d=mathutils.Vector(d).normalized(); co.location=mathutils.Vector((0,0,.95))+d*4; co.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler(); sc.render.filepath=bpy.path.abspath(__import__('os').getcwd())+f'/art/{KIND}{i}.png'; bpy.ops.render.render(write_still=True)
