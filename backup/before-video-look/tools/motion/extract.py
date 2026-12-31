# Blender: read recorded FBX clips and save joint positions and turns per frame.  blender -b --factory-startup -P extract.py -- <folder with Anim_*.fbx>
import bpy, sys, glob, os, numpy as np
src = sys.argv[sys.argv.index('--') + 1]; here = os.path.dirname(os.path.abspath(__file__)); out = {}
J = 'Hips Spine Spine1 Spine2 Neck Head HeadTop_End LeftShoulder LeftArm LeftForeArm LeftHand LeftHandMiddle1 LeftHandIndex1 LeftHandPinky1 RightShoulder RightArm RightForeArm RightHand RightHandMiddle1 RightHandIndex1 RightHandPinky1 LeftUpLeg LeftLeg LeftFoot LeftToeBase LeftToe_End RightUpLeg RightLeg RightFoot RightToeBase RightToe_End'.split()
C = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], float)  # z up to y up; the fighter then faces +z
for f in sorted(glob.glob(os.path.join(src, 'Anim_*.fbx'))):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=f)
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); a = bpy.data.actions[0]; lo, hi = map(int, a.frame_range); P = []; R = []
    pb = [arm.pose.bones.get('mixamorig:' + j) for j in J]
    rest = np.array([np.array((arm.matrix_world @ b.bone.matrix_local).to_3x3().normalized()) for b in pb])
    for k in range(lo, hi + 1, 2):
        bpy.context.scene.frame_set(k); M = np.array([np.array(arm.matrix_world @ b.matrix) for b in pb]); m = M[:, :3, :3]; m = m / np.linalg.norm(m, axis=1, keepdims=True)
        P.append(M[:, :3, 3] @ C.T); R.append(C @ (m @ np.transpose(rest, (0, 2, 1))) @ C.T)  # turn away from the rest (T) pose
    n = os.path.basename(f)[5:-4]; out[n + '_p'] = np.array(P, np.float32); out[n + '_r'] = np.array(R, np.float32); print('CLIP', n, len(P))
out['joints'] = np.array(J); np.savez_compressed(os.path.join(here, '_raw.npz'), **out)
