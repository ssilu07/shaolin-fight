"""Blender: a bamboo spray and a dead-grass tuft, photographed flat on like tools/scenery/leaves.py -> public/world/bamboo.webp (two halves of one atlas)."""
import re,os
H=os.path.dirname(os.path.abspath(__file__))+'/'; src=open(H+'../scenery/leaves.py',encoding='utf8').read(); head,tail=src.split('def broad('); setup=tail[tail.index("bpy.ops.wm.read_factory_settings"):tail.index('for i in range(4):')]
exec(head.replace("os.path.abspath(__file__)","H")); H=os.path.dirname(os.path.abspath(__file__))+'/'
def spray(o):
    main=curve([0,-.98,0],[.05,1,0],1.5,12,.05,-.0); o.tube(main,.010,(.22,.24,.08))
    for i in range(1,13):
        for sd in(-1,1):
            tw=curve(main[i],[sd*(.9+.5*r.random()),.55+.5*r.random(),r.normal()*.4],.62*(1-.5*abs(i/12-.35))*(.7+.5*r.random()),5,.10); o.tube(tw,.0045,(.25,.27,.09))
            for k in range(1,6):
                for q in range(3):
                    a=np.array(tw[k])-tw[k-1]; a/=np.linalg.norm(a); side=np.array([-a[1],a[0],0])*(1 if q%2 else -1); g=.6+.7*r.random(); col=np.array([.13,.21,.045])*g if r.random()>.07 else np.array([.36,.29,.09])*g
                    o.leaf(np.array(tw[k]),a*.8+side*(.25+.6*r.random())+[0,-.30-.3*r.random(),r.normal()*.5],np.array([r.normal()*.5,r.normal()*.5,1]),.27*(.65+.5*r.random()),.033,np.clip(col,.01,1))
def grass(o):
    for i in range(420):
        x=r.normal()*.30; L=.5+1.15*r.random(); d=np.array([x*1.2+r.normal()*.3,1.5,r.normal()*.4]); g=.55+.7*r.random(); col=(np.array([.26,.22,.09]) if r.random()<.5 else np.array([.13,.17,.05]))*g; p=curve([x,-1.0,r.normal()*.1],d,L,1,.0); o.leaf(np.array(p[0]),d+[r.normal()*.25,0,0],np.array([0,0,1]),L,.026,np.clip(col,.01,1))
exec(setup); exec(src[src.index('def mat(name'):src.index('for i in range(4):')]) if 'def mat(name' not in setup else None
S.cycles.samples=24; S.render.threads_mode='FIXED'; S.render.threads=6
for i,f in enumerate((spray,grass)):
    o=M(); f(o); me=bpy.data.meshes.new('m'); me.from_pydata([tuple(map(float,v)) for v in o.v],[],o.f); a=me.color_attributes.new('c','FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.concatenate([np.array(o.c),np.ones((len(o.c),1))],1).ravel().astype('f4')); me.materials.append(A); me.materials.append(Bk); me.polygons.foreach_set('material_index',o.m); ob=bpy.data.objects.new('m',me); S.collection.objects.link(ob); S.render.filepath=H+f'_b{i}.png'; bpy.ops.render.render(write_still=True); bpy.data.objects.remove(ob); print('SPRAY',i,len(o.f))
