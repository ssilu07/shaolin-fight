"""Blender: thin the meshes out and write public/char/<kind>.bin"""
import bpy,numpy as np,os,sys,json,struct
H=os.path.dirname(os.path.abspath(__file__))+'/'; sys.path.insert(0,H); BUD={'monk':(12000,16500),'dead':(9500,6500),'boss':(9500,13000),'butcher':(9500,12000),'ninja':(9000,15000),'villager':(6000,9000)}
def norm(P,T):
    n=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]); o=np.stack([np.bincount(T.ravel(),np.repeat(n[:,k],3),len(P)) for k in range(3)],1); return o/np.maximum(np.linalg.norm(o,axis=1,keepdims=True),1e-12)
def deci(P,T,UV,C,W,target):
    me=bpy.data.meshes.new('m'); me.from_pydata(P.tolist(),[],T.tolist()); nb=W.shape[1]; u=me.uv_layers.new(name='u'); u.data.foreach_set('uv',UV.reshape(-1).astype('f4')); o=bpy.data.objects.new('m',me); bpy.context.scene.collection.objects.link(o)
    a=me.color_attributes.new('c','FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.concatenate([C,np.ones((len(C),1))],1).reshape(-1).astype('f4'))
    for b in range(nb):
        g=o.vertex_groups.new(name=str(b)); w=W[:,b]
        for i in np.nonzero(w>1e-3)[0]: g.add([int(i)],float(w[i]),'REPLACE')
    if len(T)>target: m=o.modifiers.new('d','DECIMATE'); m.ratio=target/len(T); m.use_collapse_triangulate=True; hg=o.vertex_groups.new(name='h'); [hg.add([int(i)],float(min(1,W[i,4]*1.0)),'REPLACE') for i in np.nonzero(W[:,4]>.02)[0]]; m.vertex_group='h'; m.invert_vertex_group=True; m.vertex_group_factor=2.0
    e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()); q=e.to_mesh(); q.calc_loop_triangles(); n=len(q.vertices); P2=np.empty(n*3); q.vertices.foreach_get('co',P2); C2=np.empty(n*4); q.color_attributes['c'].data.foreach_get('color',C2); W2=np.zeros((n,nb))
    for v in q.vertices:
        for g in v.groups:
            if g.group<nb: W2[v.index,g.group]=g.weight
    T2=np.array([t.vertices[:] for t in q.loop_triangles]); L=np.array([t.loops[:] for t in q.loop_triangles]); U=np.empty(len(q.loops)*2); q.uv_layers['u'].data.foreach_get('uv',U); return P2.reshape(-1,3),T2,U.reshape(-1,2)[L],C2.reshape(-1,4)[:,:3],W2
for K in sys.argv[sys.argv.index('--')+1:]:
    bpy.ops.wm.read_factory_settings(use_empty=True); D=np.load(H+f'_{K}.npz'); head=[]; blob=b''
    for m in range(4):
        if f'P{m}' not in D: head.append(dict(v=0,i=0)); continue
        P,T,UV,C,W,I=[D[f'{k}{m}'] for k in('P','T','UV','C','W','I')]; small=I[T[:,0]]>0; out=[]
        for big,sel in((1,~small),(0,small)):
            if not sel.any(): continue
            u,i=np.unique(T[sel],return_inverse=True); a=(P[u],i.reshape(-1,3),UV[sel],C[u],W[u])
            if big: a=deci(*a,BUD[K][m])
            n=norm(a[0],a[1]); out.append((*a,n))
        vb=[];ib=[];off=0
        for P1,T1,U1,C1,W1,N1 in out:
            key=np.concatenate([T1.reshape(-1,1),np.round(U1.reshape(-1,2)*8192)],1); _,first,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); vi=T1.reshape(-1)[first]; vb.append((P1[vi],N1[vi],U1.reshape(-1,2)[first],C1[vi],W1[vi])); ib.append(inv.reshape(-1)+off); off+=len(vi)
        P,N,U,C,W=[np.concatenate(x) for x in zip(*vb)]; ix=np.concatenate(ib); o=np.argsort(-W,1)[:,:4]; w=np.take_along_axis(W,o,1); w/=np.maximum(w.sum(1,keepdims=True),1e-9); wi=np.round(w*255).astype(int); wi[:,0]+=255-wi.sum(1)
        assert len(P)<65536
        bufs=[P.astype('<f4'),np.pad(np.round(N*127),((0,0),(0,1))).astype('i1'),U.astype('<f4'),np.pad(np.round(np.clip(C,0,1)*255),((0,0),(0,1))).astype('u1'),o.astype('u1'),wi.astype('u1'),ix.astype('<u2')]
        head.append(dict(v=len(P),i=len(ix)))
        for b in bufs: s=b.tobytes(); blob+=s+b'\0'*(-len(s)%4)
    j=json.dumps(head).encode(); j+=b' '*(-len(j)%4); open(H+f'../../public/char/{K}.bin','wb').write(struct.pack('<I',len(j))+j+blob); print('PACK',K,head,len(blob))
