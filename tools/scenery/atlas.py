"""Pack the four sprays into public/world/leaf.webp (2 x 2, colour bled past the edges so distant leaves keep their colour)."""
import numpy as np,os; from PIL import Image; from scipy import ndimage as nd
H=os.path.dirname(os.path.abspath(__file__))+'/'; o=np.zeros((1024,1024,4),'f4')
for i in range(4):
    a=np.asarray(Image.open(H+f'_spray{i}.png').resize((512,512),Image.BOX)).astype('f4')/255; al=a[...,3].copy(); c=a[...,:3]; j=nd.distance_transform_edt(al<.5,return_indices=True)[1]; c=c[j[0],j[1]]; al[:3]=al[-1:]=0; al[:,:3]=al[:,-3:]=0; al=np.clip(al*1.25,0,1); y,x=divmod(i,2); o[y*512:y*512+512,x*512:x*512+512]=np.dstack([c,al])
    print(i,'cover',(al>.5).mean().round(2),'mean',c[al>.5].mean(0).round(3))
Image.fromarray((o*255).astype('u1')).save(H+'../../public/world/leaf.webp',quality=90,exact=True)
