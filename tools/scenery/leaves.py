"""Blender: four real sprays (two broadleaf, pine, shrub) photographed flat on into _spray<i>.png"""
import bpy,numpy as np,os,math
H=os.path.dirname(os.path.abspath(__file__))+'/'; r=np.random.default_rng(4)
def frame(d):
    d=d/np.linalg.norm(d); a=np.cross(d,[0,0,1]) if abs(d[2])<.95 else np.cross(d,[1,0,0]); a/=np.linalg.norm(a); return d,a,np.cross(a,d)
class M:
    def __init__(s): s.v=[];s.f=[];s.c=[];s.m=[]
    def tube(s,p,rad,col):
        b=len(s.v); p=np.array(p); n=len(p)
        for i in range(n):
            d,a,c=frame(p[min(i+1,n-1)]-p[max(i-1,0)]); q=rad*(1-.75*i/n)
            for k in range(5): t=k*1.2566; s.v.append(p[i]+(a*math.cos(t)+c*math.sin(t))*q); s.c.append(col)
        for i in range(n-1):
            for k in range(5): s.f.append((b+i*5+k,b+i*5+(k+1)%5,b+(i+1)*5+(k+1)%5,b+(i+1)*5+k)); s.m.append(1)
    def leaf(s,p,d,up,L,W,col):
        d=d/np.linalg.norm(d); a=np.cross(d,up); a/=np.linalg.norm(a)+1e-9; n=np.cross(a,d); b=len(s.v); st=[(0,.06),(.22,.74),(.45,1),(.7,.72),(.9,.28),(1,.02)]
        for t,w in st:
            c=p+d*L*t-n*L*.16*t*t
            for k in(-1,0,1): s.v.append(c+a*k*w*W*.5+n*abs(k)*w*W*.13); s.c.append(np.array(col)*(1.12 if k==0 else 1))
        for i in range(5):
            for k in range(2): s.f.append((b+i*3+k,b+i*3+k+1,b+i*3+k+4,b+i*3+k+3)); s.m.append(0)
    def needle(s,p,d,L,w,col):
        d,a,c=frame(d); b=len(s.v); t=r.uniform(0,3.14); a=a*math.cos(t)+c*math.sin(t); s.v+=[p-a*w,p+a*w,p+d*L]; s.c+=[np.array(col)*.75,np.array(col)*.75,np.array(col)*1.15]; s.f.append((b,b+1,b+2)); s.m.append(0)
def curve(p,d,L,n,bend,rise=0):
    q=[np.array(p,float)]; d=np.array(d,float); d/=np.linalg.norm(d)
    for i in range(n): d=d+r.normal(size=3)*bend*[1,1,.6]+[0,0,rise]; d/=np.linalg.norm(d); q.append(q[-1]+d*L/n)
    return q
def broad(o,L0,leafL,ratio,base,dens,wide): # grows along +y, camera looks down z
    main=curve([0,-.98,0],[r.normal()*.05,1,0],1.62,16,.04); o.tube(main,.016,(.16,.11,.07))
    for i in range(1,17):
        for sd in(-1,1):
            if r.random()<.06: continue
            t=i/16; tw=curve(main[i],[sd*(1.05+r.random()*.4),.75+r.random()*.5,r.normal()*.55],wide*(1-.55*abs(t-.35))*(.75+.4*r.random()),6,.11); o.tube(tw,.007,(.20,.15,.08))
            for k in range(1,7):
                for q in range(dens):
                    a=np.array(tw[k])-tw[k-1]; a/=np.linalg.norm(a); s2=1 if q%2 else -1; side=np.array([-a[1],a[0],0])*s2; d=a*.7+side*(.55+.5*r.random())+[0,0,r.normal()*.55]+[0,-.10,0]; young=max(0,(k-4)/2)*r.random(); g=.62+.62*r.random(); col=(np.array(base)*(1-young)+np.array([.30,.36,.07])*young)*g*[1+.18*r.normal(),1,1]
                    if r.random()<.02: col=np.array([.38,.24,.06])*g
                    o.leaf(np.array(tw[k])+a*r.uniform(-.03,.03),d,np.array([r.normal()*.5,r.normal()*.5,1]),leafL*(.7+.5*r.random()),leafL*ratio,np.clip(col,.01,1))
def pine(o):
    main=curve([0,-.98,0],[0,1,0],1.6,12,.03); o.tube(main,.018,(.17,.10,.06))
    for i in range(1,13):
        for sd in(-1,1):
            tw=curve(main[i],[sd*1.0,.85+r.random()*.4,r.normal()*.3],.80*(1-.6*abs(i/12-.3))*(.7+.45*r.random()),6,.09,.0); o.tube(tw,.008,(.20,.12,.07))
            for k in range(2,7):
                a=np.array(tw[k])-tw[k-1]; a/=np.linalg.norm(a); g0=.7+.5*r.random()
                for q in range(70): d=a*(.35+.9*r.random())+r.normal(size=3)*.62; o.needle(np.array(tw[k])-a*r.random()*.09,d,.105+.055*r.random(),.0032,np.array([.075,.135,.045])*g0*(.7+.6*r.random())*[1+.2*r.random(),1,1])
def build(i):
    o=M(); [lambda:broad(o,1,.100,.52,(.105,.185,.040),4,.86),lambda:broad(o,1,.082,.62,(.130,.195,.045),5,.80),lambda:pine(o),lambda:broad(o,1,.125,.30,(.095,.165,.050),4,.80)][i](); return o
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.render.engine='CYCLES'; S.cycles.samples=40; S.cycles.use_denoising=False; S.render.film_transparent=True; S.render.resolution_x=S.render.resolution_y=1024; S.view_settings.view_transform='Standard'; S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.80,.90,1,1); w.node_tree.nodes['Background'].inputs[1].default_value=1.15
L=bpy.data.lights.new('s','SUN'); L.energy=3.0; L.color=(1,.94,.82); L.angle=.05; lo=bpy.data.objects.new('s',L); lo.rotation_euler=(math.radians(-38),math.radians(-14),0); S.collection.objects.link(lo)
c=bpy.data.cameras.new('c'); c.type='ORTHO'; c.ortho_scale=2.0; co=bpy.data.objects.new('c',c); co.location=(0,0,5); S.collection.objects.link(co); S.camera=co
def mat(name,trans):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree; n.nodes.clear(); out=n.nodes.new('ShaderNodeOutputMaterial'); at=n.nodes.new('ShaderNodeVertexColor'); at.layer_name='c'; b=n.nodes.new('ShaderNodeBsdfPrincipled'); b.inputs['Roughness'].default_value=.5; n.links.new(at.outputs[0],b.inputs['Base Color'])
    if trans: t=n.nodes.new('ShaderNodeBsdfTranslucent'); mx=n.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value=.38; n.links.new(at.outputs[0],t.inputs[0]); n.links.new(b.outputs[0],mx.inputs[1]); n.links.new(t.outputs[0],mx.inputs[2]); n.links.new(mx.outputs[0],out.inputs[0])
    else: n.links.new(b.outputs[0],out.inputs[0])
    return m
A,Bk=mat('leaf',1),mat('wood',0)
for i in range(4):
    o=build(i); me=bpy.data.meshes.new('m'); me.from_pydata([tuple(map(float,v)) for v in o.v],[],o.f); a=me.color_attributes.new('c','FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.concatenate([np.array(o.c),np.ones((len(o.c),1))],1).ravel().astype('f4')); me.materials.append(A); me.materials.append(Bk); me.polygons.foreach_set('material_index',o.m); ob=bpy.data.objects.new('m',me); S.collection.objects.link(ob); S.render.filepath=H+f'_spray{i}.png'; bpy.ops.render.render(write_still=True); bpy.data.objects.remove(ob); print('SPRAY',i,len(o.f))
