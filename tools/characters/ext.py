import bpy,json,numpy as np
bpy.ops.wm.open_mainfile(filepath='art/arjun_copy.blend'); out={}
for n in ['skin','red','ivory','eye','brow','lash']:
    o=bpy.data.objects['T_'+n]; me=o.data; me.calc_loop_triangles(); W=np.array(o.matrix_world); nv=len(me.vertices); co=np.empty(nv*3); me.vertices.foreach_get('co',co); co=co.reshape(-1,3)@W[:3,:3].T+W[:3,3]
    P=np.stack([co[:,0],co[:,2],-co[:,1]],1); g=[x.name for x in o.vertex_groups]; w=np.zeros((nv,len(g)),'f4')
    for v in me.vertices:
        for q in v.groups: w[v.index,q.group]=q.weight
    t=np.array([lt.vertices[:] for lt in me.loop_triangles]); l=np.array([lt.loops[:] for lt in me.loop_triangles]); uv=np.empty(len(me.loops)*2); me.uv_layers.active.data.foreach_get('uv',uv); uv=uv.reshape(-1,2)
    out.update({n+'_P':P,n+'_W':w,n+'_T':t,n+'_UV':uv[l],n+'_G':np.array(g)})
    if 'ao' in me.color_attributes:
        A=me.color_attributes['ao']; a=np.empty(len(A.data)*4); A.data.foreach_get('color',a); print(n,'ao',A.domain,A.data_type); out[n+'_AO']=a.reshape(-1,4)[:,0]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=__import__('sys').argv[-1]); a=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]; M=a.matrix_world
J={b.name.split(':')[1]:[round(v,4) for v in ((M@b.head_local).x,(M@b.head_local).z,-(M@b.head_local).y)] for b in a.data.bones}; json.dump(J,open('art/joints.json','w')); np.savez('art/body.npz',**out)
for k,v in J.items():
    if 'Hand' not in k or k.endswith('Hand') or 'Index' in k or 'Thumb' in k: print('J',k,v)
print('G',[str(x) for x in out['skin_G']])
