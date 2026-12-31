import numpy as np,sys; from PIL import Image
o=Image.new('RGB',(2000,1500),(150,170,190))
for i,n in enumerate(('_near','_far')):
    z=np.load(n+'.npz'); h=z['h']; c=z['span']/(len(h)-1); gy,gx=np.gradient(h,c); N=np.stack([-gx,-gy,np.ones_like(h)],2); N/=np.linalg.norm(N,axis=2,keepdims=True); L=np.clip(N@np.array([-.55,.5,.67]),0,1); o.paste(Image.fromarray((L*255).astype('u1')[::-1]).resize((1000,1000)),(1000*i,0))
for i in range(4): a=Image.open(f'_spray{i}.png').resize((500,500)); o.paste(a.convert('RGB'),(500*i,1000),a.split()[3])
o.save(sys.argv[1])
