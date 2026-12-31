"""Tileable stone, wood and leaf textures plus the mountain panorama, all computed here."""
import numpy as np, sys, os; from scipy import ndimage as nd; from PIL import Image
O=os.path.dirname(os.path.abspath(__file__))+'/../public/world/'; os.makedirs(O,exist_ok=True)
def fbm(S,f,o,r,gain=.55,aspect=(1,1)):
    v=np.zeros((S,S),'f4'); a=1;t=0
    for i in range(o):
        n=(max(1,int(f*aspect[0]*2**i)),max(1,int(f*aspect[1]*2**i)))
        if max(n)>S//2: break
        g=r.random(n).astype('f4'); y=np.arange(S)*n[0]/S; x=np.arange(S)*n[1]/S; yy,xx=np.meshgrid(y,x,indexing='ij'); v+=a*nd.map_coordinates(g,[yy,xx],order=1 if i>4 else 3,mode='grid-wrap'); t+=a; a*=gain
    v=(v-v.mean())/v.std(); return v
def nrm(h,k): N=np.stack([-(np.roll(h,-1,1)-np.roll(h,1,1))*k,(np.roll(h,-1,0)-np.roll(h,1,0))*k,np.ones_like(h)],2); return N/np.linalg.norm(N,axis=2,keepdims=True)
def save(n,a,q=84): Image.fromarray((np.clip(a,0,1)*255).astype('u1')).save(O+n+'.webp',quality=q)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); col=lambda h:np.array([int(h[i:i+2],16)/255 for i in(1,3,5)],'f4')
def stone(name,rows,lo,hi,base,seed,moss,dirt_,S=1024):
    r=np.random.default_rng(seed); yy,xx=np.mgrid[:S,:S].astype('f4'); warp=fbm(S,6,4,r)*3.2; warp2=fbm(S,6,4,r)*3.2; X=(xx+warp)%S; Y=(yy+warp2)%S; h=S/rows; row=(Y//h).astype(int)%rows; dist=np.full((S,S),1e9,'f4'); idn=np.zeros((S,S),int); tilt=np.zeros((S,S),'f4'); k=0
    for j in range(rows):
        cuts=[0]; 
        while cuts[-1]<S: cuts.append(cuts[-1]+h*r.uniform(lo,hi))
        cuts=np.array(cuts)*S/cuts[-1]; o=r.uniform(0,S); m=row==j; x=(X[m]-o)%S; y=Y[m]-j*h; i=np.clip(np.searchsorted(cuts,x,side='right')-1,0,len(cuts)-2); a=x-cuts[i]; b=cuts[i+1]-x; c=y; d=h-y; q=np.minimum(np.minimum(a,b),np.minimum(c,d)); cr=11; u=np.maximum(cr-np.minimum(a,b),0); v=np.maximum(cr-np.minimum(c,d),0); q=np.minimum(q,cr-np.hypot(u,v)); dist[m]=q; idn[m]=k+i; g=r.normal(size=(2,len(cuts))); tilt[m]=(g[0][i]*(a/(a+b)-.5)+g[1][i]*(c/h-.5)); k+=len(cuts)
    rn=r.random((k,4)).astype('f4')[idn]; fine=fbm(S,40,5,r,.75); mid=fbm(S,9,5,r); big=fbm(S,3,4,r); pits=ss(1.9,2.6,fbm(S,70,3,r,.8))*.5; j=ss(1.0,4.5,dist+fine*.8)
    crackn=np.abs(fbm(S,5,5,r,.6)); crack=(1-ss(.0,.045,crackn))*ss(.90,.95,rn[...,2])*j; H=j*1.0+.5*ss(4,26,dist)+tilt*.35+.10*fine+.16*mid-.5*pits-.7*crack
    c=base[None,None]*(1+(rn[...,:1]-.5)*.20)*(1+np.stack([rn[...,1]-.5,(rn[...,1]-.5)*.35,-(rn[...,1]-.5)*.7],2)*.07); c=c*(1+.045*mid+.035*fine+.03*big)[...,None]*(1-.26*pits-.42*crack)[...,None]; stain=ss(.3,1.8,fbm(S,4,5,r)); c=c*(1-.13*stain[...,None]*np.array([.8,.95,1.1])); li=ss(1.1,1.7,fbm(S,11,5,r,.7)); c=c+(col('#a9a68c')-c)*(.38*li)[...,None]
    edge=ss(16,2,dist); c=c*(1-.16*edge)[...,None]; dirt=dirt_*(1+.25*fine)[...,None]; mo=np.clip(ss(-.4,1.1,fbm(S,5,5,r)+moss)*ss(13,0,dist-fine*3-mid*3),0,1); mg=(col('#7b8159')*np.clip(1+.16*fine+.12*mid,.5,1.6)[...,None]); c=dirt+(c-dirt)*j[...,None]; c=c+(mg-c)*(mo*.72)[...,None]; H=H+mo*(.35+.12*fine)
    N=nrm(nd.gaussian_filter(H,.8,mode='wrap')*3.0,.5); ao=np.clip(1-.45*(nd.gaussian_filter(H,7,mode='wrap')-H),.45,1.1); c=c*ao[...,None]; save(name,c); rough=.78-.10*mid*.5+.15*mo; N8=np.dstack([(N[...,0]+1)/2,(N[...,1]+1)/2,(N[...,2]+1)/2]); save(name+'_n',N8,86)
def detail(S=512):
    r=np.random.default_rng(5); f=fbm(S,20,5,r,.7); m=fbm(S,5,5,r); gr=fbm(S,3,6,r,.7,(1,22)); d=np.stack([.5+.10*f+.10*m,.5+.15*gr+.03*f,.5+.17*m],2); save('detail',d,88)
def leaves(S=512):
    r=np.random.default_rng(9); A=np.zeros((S,S),'f4'); L=np.zeros((S,S),'f4'); yy,xx=np.mgrid[:S,:S].astype('f4'); N=np.zeros((S,S,2),'f4')
    for t in range(9):
        a0=t/9*6.28+r.normal()*.3; x=y=S/2; px,py=x,y
        for i in range(13):
            x+=np.cos(a0)*17; y+=np.sin(a0)*17; a0+=r.normal()*.14; d=np.hypot(xx-x,yy-y); s=d<2.2; A[s]=1; L[s]=.35
            for sd in(-1,1):
                a=a0+sd*(.75+r.normal()*.25); ln=(26+r.random()*13)*(1-.25*i/13); wd=ln*.24; cx=x+np.cos(a)*ln*.55; cy=y+np.sin(a)*ln*.55
                if not(ln<cx<S-ln and ln<cy<S-ln): continue
                x0,x1,y0,y1=int(cx-ln),int(cx+ln),int(cy-ln),int(cy+ln); X=xx[y0:y1,x0:x1]-cx; Y=yy[y0:y1,x0:x1]-cy; u=(X*np.cos(a)+Y*np.sin(a))/(ln*.55); v=(-X*np.sin(a)+Y*np.cos(a))/wd; w=np.clip(1-u*u,0,1)**.75*(1-.25*u); m=(np.abs(u)<1)&(np.abs(v)<w); sh=(.72+.28*r.random())*(1-.22*(v>0))*(1-.35*np.exp(-(v/.09)**2)*0+.22*np.exp(-(v/.10)**2)); A[y0:y1,x0:x1][m]=1; L[y0:y1,x0:x1][m]=(sh*np.ones_like(X))[m]
    i=nd.distance_transform_edt(A<.5,return_indices=True)[1]; L=L[i[0],i[1]]; im=np.dstack([L*1.0,L,L*.86,A]); Image.fromarray((np.clip(im,0,1)*255).astype('u1')).save(O+'leaf.webp',quality=88)
def panorama_painted(W=4096,H=1024): # replaced by tools/scenery, kept for reference
    r=np.random.default_rng(31); hz=800; yy=np.arange(H,dtype='f4')[:,None]; u=np.arange(W,dtype='f4'); sx=W*.22
    def n1(f,o,sd):
        q=np.random.default_rng(sd); v=np.zeros(W,'f4');a=1
        for i in range(o): k=int(f*2**i); v+=a*nd.map_coordinates(q.random(k).astype('f4')-.5,[u*k/W],order=3,mode='grid-wrap'); a*=.5
        return v
    def n2(fx,fy,o,sd,g=.55):
        q=np.random.default_rng(sd); v=np.zeros((H,W),'f4');a=1
        for i in range(o):
            kx,ky=int(fx*2**i),int(fy*2**i)+2
            if kx>W//3: break
            b=nd.zoom(q.random((ky,kx)).astype('f4')-.5,1); v+=a*nd.map_coordinates(b,np.broadcast_arrays(yy*(ky-1)/H,u[None]*kx/W),order=1,mode='grid-wrap'); a*=g
        return v
    t=np.clip(yy/hz,0,1); dsun=np.abs((u-sx+W/2)%W-W/2)/W; glow=np.exp(-(dsun/.13)**2)[None]; sky=col('#6f9fbd')*(1-t[...,None])**1.0+col('#d9e0d6')*t[...,None]; sky=np.broadcast_to(sky,(H,W,3)).copy(); sky+=(col('#ffe6b8')-sky)*(glow*(.25+.6*t**2))[...,None]
    cl=n2(10,14,7,2)+.35*n2(30,40,5,3); c=ss(.02,.42,cl+.12*(t-.4))*ss(0,.2,t); lit=np.clip(.5+2.2*(cl-np.roll(cl,-10,0)),0,1); cc=col('#c3cdd2')+(col('#fff4e0')-col('#c3cdd2'))*lit[...,None]; sky+=(cc-sky)*(c*.78)[...,None]
    img=sky; tex=n2(420,150,5,8,.72); fol=n2(160,50,5,9,.7); streak=n2(110,9,5,10,.62)
    for li,(n,lo,hi,wl,wh,haze) in enumerate([(26,240,430,60,130,.82),(24,260,520,80,180,.68),(19,230,520,110,240,.58),(26,70,190,160,340,.40)]):
        top=np.zeros(W,'f4'); shade=np.zeros(W,'f4')
        for i in range(n):
            c0=((i+r.uniform(-.45,.45))/n)*W; w=r.uniform(wl,wh); h=r.uniform(lo,hi)*(1 if r.random()<.75 else .55); d=(u-c0+W/2)%W-W/2; s=d/w*2+n1(60,4,li*100+i)*.35; p=h*np.clip(1-np.abs(s)**r.uniform(2.6,5),0,1)**r.uniform(.42,.7); m=p>top; top=np.where(m,p,top); shade=np.where(m,s,shade)
        top=np.maximum(top,40+30*n1(9,3,50+li))+ (n1(90,6,70+li)*26+n1(700,2,90+li)*7)*(.4+.6*(top>60)); y0=hz+20-top; mask=ss(-1.0,1.0,yy-y0); dep=(yy-y0)/np.maximum(top,1)
        gy=.45*(np.roll(tex,-3,0)-np.roll(tex,3,0))+.55*(np.roll(fol,-6,0)-np.roll(fol,6,0)); sd=np.where(((u-sx+W/2)%W-W/2)>0,-1,1); L=np.clip(.52+.42*np.clip(shade*sd,-1,1)[None]+1.5*gy+.45*streak,0,1.25); rock=ss(.06,.34,1.25*streak+.30*(np.abs(shade)[None]-.45)+.25*fol*0)*(dep>.03); green=col('#1f3a1e')+(col('#8c9a4c')-col('#1f3a1e'))*np.clip(L*.8+.34*tex+.28*fol,0,1)[...,None]; rk=col('#4b4d48')+(col('#cdbf9f')-col('#4b4d48'))*np.clip(L*.95+.2*tex,0,1)[...,None]; c=green+(rk-green)*(rock*.72)[...,None]
        air=col('#a9c6c8')+(col('#f3e3c2')-col('#a9c6c8'))*(glow*.8)[...,None]; f=np.clip(haze+.55*ss(.35,1.1,(yy-(hz-190+li*25))/190)+.25*n2(9,16,4,40+li)*ss(.2,.8,(yy-(hz-260))/260),0,1); c=c+(air-c)*f[...,None]; img=img+(c-img)*mask[...,None]
    fl=col('#cfdcd6')+(col('#f3e3c2')-col('#cfdcd6'))*(glow*.6)[...,None]; k=ss(hz-90,hz+15,yy)*np.clip(.9+.5*n2(12,20,4,77),0,1); k=np.maximum(k,ss(hz-5,hz+35,yy)); img=img+(np.broadcast_to(fl,img.shape)-img)*k[...,None]; save('valley',img,86); print('sky top',(img[:4].mean((0,1))*255).round(),'low',(img[-4:].mean((0,1))*255).round())
J={'floor':lambda:stone('floor',6,1.0,2.1,col('#dcd5c4'),4,-.8,col('#a2977c')),'wall':lambda:stone('wall',7,1.1,2.4,col('#bcb9ac'),12,-.2,col('#7d7864')),'detail':detail} # leaf and valley now come from tools/scenery
for a in sys.argv[1:]: J[a]()
