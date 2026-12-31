"""A draught ox modelled as smoothly joined flesh over a skeleton (metres, facing +z) -> public/char/ox.bin, same layout as the people."""
import numpy as np,os,json,struct; from skimage import measure; from scipy import ndimage as nd
H=os.path.dirname(os.path.abspath(__file__))+'/'; h=.021
ax=[np.arange(-.62,.62,h),np.arange(-.06,1.98,h),np.arange(-1.35,1.75,h)]; G=np.stack(np.meshgrid(*ax,indexing='ij'),-1).astype('f4'); S=[]
# bones: 0 body 1 neck 2 head | 3+2i thigh, 4+2i shin for FL FR BL BR | 11 tail
def cap(a,b,ra,rb,bone,sq=(1,1,1)):
    a,b,sq=map(lambda v:np.array(v,'f4'),(a,b,sq)); p=(G-a)/sq; d=(b-a)/sq; t=np.clip((p@d)/(d@d),0,1); S.append((np.linalg.norm(p-t[...,None]*d,axis=-1)-(ra+(rb-ra)*t),bone))
def ell(c,r,bone):
    c,r=np.array(c,'f4'),np.array(r,'f4'); q=(G-c)/r; k=np.linalg.norm(q,axis=-1); S.append(((k-1)*r.min()*np.clip(k,.6,1.5)**-.0,bone))
ell((0,1.08,.05),(.37,.40,.80),0); ell((0,1.14,.62),(.32,.42,.36),0); ell((0,1.18,-.66),(.33,.34,.34),0); ell((0,.98,.05),(.36,.36,.60),0)      # barrel, shoulders, rump
ell((0,1.52,.60),(.13,.20,.24),0); cap((0,1.40,.35),(0,1.42,-.70),.13,.12,0)                                                                      # hump and spine
for s in(-1,1): ell((s*.20,1.36,-.62),(.12,.10,.16),0); ell((s*.24,1.10,.60),(.13,.32,.22),0); ell((s*.22,1.02,-.68),(.15,.30,.25),0)               # hips, shoulder blades, thighs
cap((0,1.28,.80),(0,1.40,1.18),.215,.150,1,(.85,1,1)); cap((0,1.02,.84),(0,1.20,1.14),.07,.05,1,(.45,1.6,1))                                          # neck and dewlap
cap((0,1.42,1.22),(0,1.17,1.55),.135,.088,2,(.92,1,1)); ell((0,1.13,1.575),(.092,.078,.075),2); ell((0,1.45,1.23),(.150,.115,.13),2)                 # head and muzzle
for s in(-1,1):
    ell((s*.105,1.375,1.33),(.035,.045,.05),2); cap((s*.13,1.46,1.18),(s*.31,1.42,1.13),.045,.020,2,(1,1,.55)); cap((s*.10,1.54,1.20),(s*.24,1.66,1.20),.036,.026,2); cap((s*.24,1.66,1.20),(s*.28,1.86,1.25),.026,.008,2)
LEG=[]
for i,(s,z,bk) in enumerate([(1,.62,0),(-1,.62,0),(1,-.70,1),(-1,-.70,1)]):
    x=s*.19; u,l=3+2*i,4+2*i
    if not bk: cap((x,.98,z),(x,.55,z+.02),.115,.062,u); ell((x,.52,z+.03),(.058,.065,.062),l); cap((x,.50,z+.02),(x,.16,z+.01),.045,.040,l); LEG+=[(x,.95,z),(x,.52,z+.02)]
    else: cap((x,.98,z+.03),(x,.66,z+.10),.150,.085,u); cap((x,.66,z+.10),(x,.50,z-.09),.080,.052,l); ell((x,.51,z-.10),(.045,.065,.055),l); cap((x,.49,z-.09),(x,.16,z-.04),.045,.040,l); LEG+=[(x,.98,z),(x,.64,z+.08)]
    zz=z+(.01 if not bk else -.04); ell((x,.14,zz+.01),(.050,.040,.055),l); cap((x,.09,zz+.025),(x,.03,zz+.045),.050,.066,l,(1,1,1.1))
cap((0,1.34,-.95),(0,1.05,-1.10),.034,.022,11); cap((0,1.05,-1.10),(0,.62,-1.10),.022,.018,11); ell((0,.55,-1.10),(.035,.12,.035),11)
D=np.stack([d for d,_ in S]); k=.045; m=D.min(0); F=m-k*np.log(np.exp(-(D-m)/k).sum(0)); F=np.where(G[...,1]<.0,np.maximum(F,-G[...,1]),F); F=nd.gaussian_filter(F,.6)
P,T,_,_=measure.marching_cubes(F,0,spacing=(h,)*3); P=P+[a[0] for a in ax]; T=T[:,::-1]
def nrm(P,T): n=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]); o=np.stack([np.bincount(T.ravel(),np.repeat(n[:,j],3),len(P)) for j in range(3)],1); return o/np.maximum(np.linalg.norm(o,axis=1,keepdims=True),1e-12)
N=nrm(P,T); 
if (N*(P-P.mean(0))).sum()<0: T=T[:,::-1]; N=-N
E=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]); E=np.concatenate([E,E[:,::-1]]); c=np.bincount(E[:,0],minlength=len(P))[:,None]
for f in(.5,-.52,.5,-.52): P=P+(np.stack([np.bincount(E[:,0],P[E[:,1],j],len(P)) for j in range(3)],1)/c-P)*f
idx=(P-[a[0] for a in ax])/h; W=np.zeros((len(P),12)); V=np.stack([nd.map_coordinates(d,idx.T,order=1,mode='nearest') for d,_ in S],1)
for j,(_,b) in enumerate(S): W[:,b]=np.maximum(W[:,b],np.exp(-(V[:,j]-V.min(1))/.028))
for i in range(4): W[P[:,1]>1.02,3+2*i:5+2*i]*=np.exp(-(P[P[:,1]>1.02,1]-1.02)/.06)[:,None]
W/=W.sum(1,keepdims=True); N=nrm(P,T); r=np.random.default_rng(3); n3=nd.gaussian_filter(r.random((64,64,64)),1.2,mode='wrap'); n3=(n3-n3.mean())/n3.std(); ns=lambda f:nd.map_coordinates(n3,(P*f).T%63,order=1)
x,y,z=P.T; base=np.array([.36,.25,.16]); C=base*(1+.07*ns(9)+.05*ns(26))[:,None]; mx=lambda k,col:C+(np.array(col)-C)*np.clip(k,0,1)[:,None]; st=lambda a,b,v:np.clip((v-a)/(b-a),0,1)
C=mx(st(1.0,.72,y)*.55*(np.abs(x)<.4),[.46,.35,.24]); C=mx(st(.55,.2,y)*.5,[.17,.12,.08]); C=mx(st(.115,.085,y),[.06,.05,.045]); C=mx((W[:,2]>.5)*st(1.47,1.53,z)*st(1.27,1.2,y),[.10,.07,.06]); C=mx((W[:,2]>.5)*np.exp(-((np.abs(x)-.118)**2+(y-1.375)**2+(z-1.345)**2)/.0009)*1.6,[.015,.01,.01])
horn=(np.abs(x)>.13)*(y>1.565)*(W[:,2]>.5); C=mx(horn*1.,[.62,.55,.42]); C=mx(horn*st(1.74,1.86,y),[.12,.10,.08]); C=mx((W[:,11]>.6)*st(.72,.62,y),[.08,.06,.05]); C=mx((W[:,0]>.5)*st(1.42,1.6,y)*.4,[.20,.14,.10]); C*=(1-.28*st(.1,-.7,N[:,1]))[:,None]
C=np.clip(C,0,1); o=np.argsort(-W,1)[:,:4]; w=np.take_along_axis(W,o,1); w/=w.sum(1,keepdims=True); wi=np.round(w*255).astype(int); wi[:,0]+=255-wi.sum(1); assert len(P)<65536,len(P)
UV=np.stack([(x+z)*3,y*3],1); bufs=[P.astype('<f4'),np.pad(np.round(N*127),((0,0),(0,1))).astype('i1'),UV.astype('<f4'),np.pad(np.round(np.clip(C*(1+.10*ns(60)[:,None])*1.12,0,1)*255),((0,0),(0,1))).astype('u1'),o.astype('u1'),wi.astype('u1'),T.reshape(-1).astype('<u2')]
blob=b''.join(b.tobytes()+b'\0'*(-len(b.tobytes())%4) for b in bufs); j=json.dumps([dict(v=len(P),i=T.size)]).encode(); j+=b' '*(-len(j)%4); open(H+'../../public/char/ox.bin','wb').write(struct.pack('<I',len(j))+j+blob); print('ox',len(P),len(T),len(blob)); print('LEG',LEG)
