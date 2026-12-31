import bpy,numpy as np,mathutils,os
H=os.path.dirname(os.path.abspath(__file__))+'/'; D=np.load(H+'_view.npz'); bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
O={}
for k in('monk','dead','boss'):
    p=D[k]; m=bpy.data.meshes.new(k); m.from_pydata(np.stack([p[:,0],-p[:,2],p[:,1]],1).tolist(),[],D['T'].tolist()); m.shade_smooth(); o=bpy.data.objects.new(k,m); sc.collection.objects.link(o); O[k]=o
bpy.ops.mesh.primitive_cylinder_add(radius=.016,depth=.4,location=(.838,.045,1.393),rotation=(np.pi/2,0,0)); rod=bpy.context.object; rod.color=(.5,.25,.1,1)
sc.render.engine='BLENDER_WORKBENCH'; sh=sc.display.shading; sh.light='STUDIO'; sh.color_type='OBJECT'; sh.show_cavity=True; sh.show_shadows=True
cd=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cd); sc.collection.objects.link(co); sc.camera=co; cd.type='ORTHO'; sc.render.resolution_x=sc.render.resolution_y=500
V=[('monk',(.84,.05,1.4),(.2,-.6,-1),.24),('monk',(.84,.05,1.4),(1,-.5,.3),.24),('dead',(0,0,1.67),(0,-1,0),.32),('dead',(0,0,1.67),(1,-.9,0),.32),('dead',(0,0,.95),(.3,-1,0),2),('monk',(.84,.05,1.4),(0,-1,-.15),.24),('dead',(.8,0,1.42),(.2,-1,.6),.4),('monk',(.84,.05,1.4),(-.6,-.6,.7),.24)]
for i,(k,c,d,s) in enumerate(V):
    for n,o in O.items(): o.hide_render=n!=k
    rod.hide_render=k!='monk'; d=mathutils.Vector(d).normalized(); cd.ortho_scale=s; co.location=mathutils.Vector(c)+d*3; co.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler(); sc.render.filepath=H+f'_v{i}.png'; bpy.ops.render.render(write_still=True)
