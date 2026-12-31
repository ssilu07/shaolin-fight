"""Mountains round the temple: ridged noise, then worn down by running water. Writes _near.npz / _far.npz (x east, y north = the bell, z up, metres)."""
import numpy as np, os, sys; from scipy import ndimage as nd
H=os.path.dirname(os.path.abspath(__file__))+'/'; ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def lattice(seed): return np.random.default_rng(seed).random((256,256)).astype('f4')
def vn(L,x,y): return nd.map_coordinates(L,[y%256,x%256],order=3,mode='grid-wrap',prefilter=False)*2-1
def ridged(X,Y,seed,oct=8,gain=.5):
    v=0;a=1;t=0;w=1
    for i in range(oct):
        L=lattice(seed+i); n=(1-np.abs(vn(L,X*2**i+i*17.3,Y*2**i+i*9.1))*2.2); n=np.clip(n,0,1)**1.6*w; w=np.clip(n*1.7,.25,1); v=v+a*n; t+=a; a*=gain
    return v/t
def fbm(X,Y,seed,oct=5,gain=.5):
    v=0;a=1;t=0
    for i in range(oct): v=v+a*vn(lattice(seed+i),X*2**i+i*31.7,Y*2**i+i*5.3); t+=a; a*=gain
    return v/t
def erode(h,cell,drops,steps,seed,k=.32,cap=5.5):
    n=h.shape[0]; h=h.astype('f8')/cell; r=np.random.default_rng(seed); flow=np.zeros(n*n)
    for b in range(drops):
        m=36000; x=r.uniform(2,n-3,m); y=r.uniform(2,n-3,m); dx=np.zeros(m); dy=np.zeros(m); s=np.zeros(m); w=np.ones(m); v=np.ones(m)
        for t in range(steps):
            i=x.astype(int); j=y.astype(int); fx=x-i; fy=y-j; q=j*n+i; f=h.ravel(); a,b_,c,d=f[q],f[q+1],f[q+n],f[q+n+1]
            gx=(b_-a)*(1-fy)+(d-c)*fy; gy=(c-a)*(1-fx)+(d-b_)*fx; z=a*(1-fx)*(1-fy)+b_*fx*(1-fy)+c*(1-fx)*fy+d*fx*fy
            dx=dx*.12-gx*.88; dy=dy*.12-gy*.88; l=np.hypot(dx,dy)+1e-9; dx/=l; dy/=l; nx=np.clip(x+dx,1,n-3); ny=np.clip(y+dy,1,n-3); i2=nx.astype(int); j2=ny.astype(int); u=nx-i2; o=ny-j2; q2=j2*n+i2
            z2=f[q2]*(1-u)*(1-o)+f[q2+1]*u*(1-o)+f[q2+n]*(1-u)*o+f[q2+n+1]*u*o; dz=z2-z; c_=np.maximum(-dz,.02)*v*w*cap; dep=np.where(dz>0,np.minimum(dz,s),np.where(s>c_,(s-c_)*.25,0)); er=np.where((dz<=0)&(s<=c_),np.minimum((c_-s)*k*.3,-dz*.35),0); ch=np.clip(dep-er,-.25,.25); s=s-ch; W=[(1-fx)*(1-fy),fx*(1-fy),(1-fx)*fy,fx*fy]
            idx=np.concatenate([q,q+1,q+n,q+n+1]); h+=np.clip(np.bincount(idx,np.concatenate([g*ch for g in W]),n*n),-.12,.12).reshape(n,n); flow+=np.bincount(q,w,n*n); v=np.sqrt(np.clip(v*v-dz*1.0,0,9)); w*=.975; x,y=nx,ny
    return h*cell,flow.reshape(n,n)
def up(h,n): return nd.zoom(h,n/h.shape[0],order=3)[:n,:n]
HERO=[(-40,2350,880),(33,2750,1090),(-13,4300,1180),(11,5000,1230),(58,2150,640),(-72,2600,1010),(82,3300,1240),(108,2500,820),(-104,3300,1220),(140,2700,960),(-138,2350,760),(178,3300,1130),(-160,4400,1300),(20,3500,760),(-27,3300,800),(-55,4200,1250),(48,4200,1220),(158,4400,1250),(-88,4700,1290),(97,4800,1300)]
def peaks(X,Y,far,seed):
    r=np.random.default_rng(seed); k=1 if not far else 3.4; q=k*.9; x=X+q*(430*fbm(X/1500/k,Y/1500/k,seed+1)+150*fbm(X/420/k,Y/420/k,seed+9)); y=Y+q*(430*fbm(X/1500/k+40,Y/1500/k,seed+21)+150*fbm(X/420/k+40,Y/420/k,seed+29)); L=[]
    if not far:
        L=[(np.sin(np.radians(a))*d,np.cos(np.radians(a))*d,z*1.12) for a,d,z in HERO]+[(np.sin(np.radians(a+o))*d*1.06,np.cos(np.radians(a+o))*d*1.06,z*q) for a,d,z in HERO for o,q in((9,.78),(-7,.55))]
        for i in range(120): a=r.uniform(-np.pi,np.pi); d=r.uniform(1500,5600); L.append((np.sin(a)*d,np.cos(a)*d,d*np.tan(np.radians(r.uniform(-2,13)))))
    else:
        for i in range(300): a=(i*2.399)%6.283; d=r.uniform(7500,21000); L.append((np.sin(a)*d,np.cos(a)*d,d*np.tan(np.radians(r.uniform(4,10.5 if d<14000 else 9)))))
    B=-430; h=np.full(X.shape,-9e9); acc=np.zeros(X.shape)
    for px,py,z in L:
        A=z-B; dx=x-px; dy=y-py; t=r.uniform(0,np.pi); el=r.uniform(1,1.5); u=(dx*np.cos(t)+dy*np.sin(t))/el; v=-dx*np.sin(t)+dy*np.cos(t); rad=min(A*r.uniform(.42,.62),r.uniform(480,760)*k); d=np.hypot(u,v)/rad; p=A*(1-np.clip(d,0,1)**r.uniform(1.5,2.2))**r.uniform(.85,1.05)+A*.13*np.exp(-d*d*.3) # limestone towers: sheer sides, rounded tops
        acc+=np.expm1(np.clip(p/(38*k),0,80)); 
    return B+38*k*np.log(acc+1)
def talus(h,cell,T,it): # loose slopes slump to the angle they can hold; hard rock keeps its cliffs
    for _ in range(it):
        d=np.zeros_like(h)
        for ax in(0,1):
            g=np.diff(h,axis=ax); t=(T[1:]+T[:-1])/2 if ax==0 else (T[:,1:]+T[:,:-1])/2; e=np.sign(g)*np.maximum(np.abs(g)-t*cell,0)*.22
            if ax==0: d[:-1]+=e; d[1:]-=e
            else: d[:,:-1]+=e; d[:,1:]-=e
        h=h+d
    return h
def build(n,span,seed,far):
    m=n//4; c=np.linspace(-span/2,span/2,m,dtype='f4'); X,Y=np.meshgrid(c,c); k=3.4 if far else 1; h=peaks(X,Y,far,seed); rel=np.clip((h+430)/900,0,1.4); h=h+(ridged(X/900/k+3,Y/900/k,seed+60,4)-.35)*330*k**.7*(.25+rel); h,f0=erode(h,span/(m-1),9,60,seed,.42); print('coarse',h.max().round())
    c=np.linspace(-span/2,span/2,n,dtype='f4'); X,Y=np.meshgrid(c,c); D=np.hypot(X,Y); h=up(h,n); cell=span/(n-1); rel=np.clip((h+430)/900,0,1.4)
    h=h+(ridged(X/330/k,Y/330/k,seed+80,5)-.35)*150*k**.7*(.2+rel)
    if not far:
        st=115*(1+.5*fbm(X/900,Y/900,seed+90,3)); u=h/st+.35*fbm(X/260,Y/260,seed+92,3); q=u-np.floor(u); amt=.28*ss(-.05,.35,fbm(X/800,Y/800,seed+97,3))*ss(.25,.6,rel); h=h+amt*st*(ss(.38,.70,q)-q) # hard beds stand out as cliffs in places
    h,flow=erode(h,cell,8,46,seed+1); h=nd.gaussian_filter(h,.5); hard=ss(.36,.66,ridged(X/620/k+7,Y/620/k,seed+140,4)+.35*fbm(X/140/k,Y/140/k,seed+150,4)-.30+.10*rel); h=nd.gaussian_filter(talus(h,cell,1.7+2.0*hard,60),.8)
    if not far: sl=np.hypot(*np.gradient(h,cell)); h=h+(ridged(X/75.,Y/75.,seed+120,4)-.4)*15*ss(.8,1.5,sl); h=np.minimum(h,-170+np.maximum(0,D-520)*1.6)
    e=8; h=np.pad(h[e:-e,e:-e],e,mode='edge')
    np.savez(H+('_far' if far else '_near')+'.npz',h=h.astype('f4'),flow=flow.astype('f4'),span=span); el=np.degrees(np.arctan2(h,D)); print('far' if far else 'near',h.min().round(),h.max().round(),'max elevation by azimuth',[int(el[(np.abs(np.arctan2(X,Y)-a)<.2)&(D>600)].max()) for a in np.arange(-3,3.1,.6)])
if __name__=='__main__': build(1150,11500,5,False) if sys.argv[1]=='near' else build(800,44000,23,True)
