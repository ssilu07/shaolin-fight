"""Assemble one character: python build.py monk|dead|boss -> _<kind>.npz (raw parts) and its skin textures."""
import sys; from sculpt import *; from scipy.spatial import cKDTree; from scipy import ndimage as nd; from PIL import Image
# a second argument paints another face over the same body
KIND=sys.argv[1]; K={'villager':'monk','ninja':'monk','butcher':'boss'}.get(KIND,KIND); ALT=len(sys.argv)>2; R=np.random.default_rng(7); OUT=H+'../../public/char/'; os.makedirs(OUT,exist_ok=True)
BN=['hips','spine','chest','neck','head','cL','aL','eL','tL','hL','cR','aR','eR','tR','hR','lL','kL','fL','oL','lR','kR','fR','oR','sash']; bi={n:i for i,n in enumerate(BN)}
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
V3=R.random((24,24,24)); V3=V3.astype('f4'); V3[23]=V3[0]; V3[:,23]=V3[:,0]; V3[:,:,23]=V3[:,:,0] # wraps without a seam
def noise(p,f,o=3): # trilinear value noise, float32 and in chunks to stay quick
    p=np.asarray(p,'f4'); out=np.empty(len(p),'f4')
    def run(k):
        q=p[k:k+262144]; v=0; a=1; t=0
        for i in range(o): v=v+a*nd.map_coordinates(V3,(q.T*np.float32(f*2**i)+np.float32(5.3*i))%23,order=1,output='f4'); t+=a; a*=.55
        out[k:k+262144]=np.clip((v/t-.5)*1.9+.5,0,1)
    list(POOL.map(run,range(0,len(p),262144))); return out
from concurrent.futures import ThreadPoolExecutor
POOL=ThreadPoolExecutor(3)
def bones(P0,W):
    o=np.zeros((len(P0),len(BN)),'f4'); add=lambda n,w:o.__setitem__((slice(None),bi[n]),o[:,bi[n]]+w)
    for i,g_ in enumerate(G):
        w=W[:,i]; s=g_[0]
        if g_=='Hips': add('hips',w)
        elif g_=='Spine': add('spine',w*.8); add('hips',w*.2)
        elif g_=='Spine1': add('spine',w*.4); add('chest',w*.6)
        elif g_=='Spine2': add('chest',w)
        elif g_=='Neck': add('neck',w)
        elif g_=='Head': add('head',w)
        elif 'Hand' in g_: add('h'+s,w)
        elif g_.endswith('Shoulder'): add('c'+s,w)
        elif g_.endswith('ForeArm'): t=ss(.50,.72,np.abs(P0[:,0])); add('t'+s,w*t); add('e'+s,w*(1-t))
        elif g_.endswith('Arm'): add('a'+s,w)
        elif g_.endswith('UpLeg'): add('l'+s,w)
        elif g_.endswith('Leg'): add('k'+s,w)
        elif g_.endswith('Foot'): add('f'+s,w)
        elif g_.endswith('ToeBase'): add('o'+s,w)
    return o
P=body(KIND); BW=bones(P0,W0); parts=[]; PAINT=1 # flat, hand-painted tones as in the film
def clean(P,T,*a):
    u,i=np.unique(T,return_inverse=True); return (P[u],i.reshape(-1,3))+tuple(x[u] for x in a)
def smooth(P,T,n,f=.5,lock=None):
    E=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]); E=np.concatenate([E,E[:,::-1]]); c=np.maximum(np.bincount(E[:,0],minlength=len(P)),1)[:,None]; P=P.copy()
    for _ in range(n):
        m=np.stack([np.bincount(E[:,0],P[E[:,1],k],len(P)) for k in range(P.shape[1])],1)/c; Q=P+(m-P)*f; P=Q if lock is None else np.where(lock[:,None],P,Q)
    return P
hexc=lambda h:np.array([int(h[i:i+2],16)/255 for i in(1,3,5)])
def cloth(name,P,T,C,W,fold=16,dirt=0,uv=None):
    mk=K=='monk'; P=smooth(P,T,5,.5) if mk and name in('robe','skirt','legL','legR') else P # clean, heavy folds
    N=normals(P,T); s=smooth(P,T,4); cav=((s-P)*N).sum(1); C=np.broadcast_to(C,P.shape)*(1-np.clip(cav*fold*(4 if mk else 5),-.08 if mk else -.12,.24 if mk else .36))[:,None]
    C=C*(1-(.03 if mk else .13)*(noise(P,9)-.5)*2)[:,None]*(1-dirt*ss(.55,.9,noise(P+3,6)))[:,None]
    worn=(.35 if mk else 1)*np.clip(-cav*fold*4,0,.16)*(.5+noise(P+11,30)); dust=ss(.62,.12,P[:,1])*(.35+.65*noise(P+5,12)); g_=C.mean(1,keepdims=True)
    C=C+(np.clip(g_*1.25+.10,0,1)*[1.04,1,.92]-C)*worn[:,None]; C=C+(np.array([.50,.42,.32])*(.55+.9*g_)-C)*(dust*(.10 if K=='monk' else .5))[:,None]
    if uv is None:
        a=np.arctan2(P[:,0],P[:,2]+.02)[T]; a=np.where(a-a[:,:1]>np.pi,a-2*np.pi,np.where(a-a[:,:1]<-np.pi,a+2*np.pi,a)); uv=np.stack([a*.16*7,P[:,1][T]*7],2)
    parts.append(dict(name=name,P=P,T=T,UV=uv,C=np.clip(C,0,1),W=W,mat=1)); return N
def loft(rings):
    n=len(rings[0]); p=np.concatenate(rings); f=[]
    for i in range(len(rings)-1):
        for j in range(n): k=(j+1)%n; a,b,c,d=i*n+j,i*n+k,(i+1)*n+k,(i+1)*n+j; f+=[(a,b,c),(a,c,d)]
    return p,np.array(f)
def outward(P,T,c=None):
    c=P.mean(0) if c is None else c; return T if ((normals(P,T)*(P-c)).sum()>0) else T[:,::-1]
def rigid(n,b): w=np.zeros((n,len(BN)),'f4'); w[:,bi[b]]=1; return w
def ball(c,r,seg=8,rings=6):
    t=np.linspace(0,np.pi,rings+1); a=np.arange(seg)/seg*2*np.pi; p,f=loft([np.stack([np.sin(x)*np.sin(a),np.full(seg,np.cos(x)),np.sin(x)*np.cos(a)],1) for x in t]); return p*np.asarray(r)+c,outward(p,f)
tree=cKDTree(P0)
def follow(Q,k=8):
    d,i=tree.query(Q,k); w=1/(d+.004); w/=w.sum(1,keepdims=True); return (BW[i]*w[...,None]).sum(1)
def legw(Q,kn=.525,hip=(.88,1.0),mid=.05):
    o=np.zeros((len(Q),len(BN)),'f4'); y=Q[:,1]; h=ss(*hip,y); k=1-ss(kn-.07,kn+.07,y); L=ss(-mid,mid,Q[:,0]); o[:,bi['hips']]=h
    for s,v in(('L',L),('R',1-L)): o[:,bi['l'+s]]=(1-h)*(1-k)*v; o[:,bi['k'+s]]=(1-h)*k*v
    return o
def skirtw(Q,top=1.0,full=.72,amt=.85):
    o=np.zeros((len(Q),len(BN)),'f4'); k=(1-ss(full,top,Q[:,1]))*amt; L=ss(-.11,.11,Q[:,0]); o[:,bi['hips']]=1-k; o[:,bi['lL']]=k*L; o[:,bi['lR']]=k*(1-L); return o
def tear(P,T,edge_y,depth,holes=.0,seed=0,xs=None):
    c=P[T].mean(1); n=noise(c*[1,.35,1]+seed,14,2); m=c[:,1]>edge_y+depth*ss(.35,.8,n)
    if xs: m&=np.abs(c[:,0])<xs-depth*.6*ss(.35,.8,n)
    if holes: m&=noise(c+7+seed,11,2)<1-holes
    return T[m]
CL=np.load(H+('cloth.npz' if K=='monk' else f'cloth_{K}.npz'))
raw_=lambda n:(lambda p,t:(p,outward(p[np.unique(t)] if 0 else p,t,np.array([0,p[t].mean((0,1))[1],0]))))(CL[n+'_P'].astype(float),CL[n+'_T'])
bulk_=cKDTree(P0); DISP=P-P0
def grow(p,k=10,lift=0.): # cloth simulated on the lean body follows it as it broadens
    q=p.copy(); q[:,1]=np.maximum(q[:,1],.0); d,i=bulk_.query(q,k); w=1/(d+.012); w/=w.sum(1,keepdims=True); return p+(DISP[i]*w[...,None]).sum(1)
get=lambda n,L=CL:(lambda r:(grow(r[0]),r[1]))((lambda p,t:(p,outward(p,t,np.array([0,p[t].mean((0,1))[1],0]))))(L[n+'_P'].astype(float),L[n+'_T']))
# ---------------------------------------------------------------- skin
Tm=T; cy=P0[T].mean(1)[:,1]; cx=np.abs(P0[T].mean(1)[:,0])
keep=~((cy>.40)&(cy<.98)&(cx<.4)) if K=='monk' else ~((cy>.56)&(cy<.96)&(cx<.4))
if K!='dead': keep&=~((cy<.40))
if K=='boss': keep&=~((cy>.40)&(cy<.98)&(cx<.4))
if K=='monk': keep&=~((P0[T].mean(1)[:,0]>.215)&(P0[T].mean(1)[:,0]<.335)&(cy>1.2)) # inside the sleeve
UV=B['skin_UV']; sk=T[keep]
E_=np.unique(np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),1),axis=0); E_=np.concatenate([E_,E_[:,::-1]]); E_=E_[np.argsort(E_[:,0],kind='stable')]; cut_=np.searchsorted(E_[:,0],np.arange(len(P0)+1)); AO=B['skin_AO'].astype(float)
AO=np.array([max(AO[i],np.median(AO[E_[cut_[i]:cut_[i+1],1]])) if cut_[i+1]>cut_[i] else AO[i] for i in range(len(AO))]) # the bake left stray black points
if K=='monk': AO=np.where((P0[:,1]>1.60)&((np.abs(P0[:,0])>.03)|(P0[:,2]<.06))|(P0[:,1]>1.75),1,AO) # it was baked under long hair he no longer has
parts.append(dict(name='skin',P=P,T=sk,UV=UV[keep],C=np.ones_like(P)*(.70+.30*np.clip(AO/.62,0,1))[:,None],W=BW,mat=0))
if K=='monk':
    OR=hexc({'monk':'#f0701a','ninja':'#2b2c33','villager':'#8f7a5c'}[KIND]); FULL=KIND!='monk'; p,t=get('robe'); p,t=clean(p,t); W=follow(p)
    def snug(p,W,r0=.074): # cloth on the upper arm lies close to it, however the arm turns
        k=ss(.25,.75,W[:,[bi[n] for n in('aL','eL','tL')]].sum(1)); d=p[:,1:]-[1.4357,-.0617]; r=np.hypot(*d.T); f=np.minimum(1,(r0+.35*np.minimum(np.maximum(r-r0,0),.02))/np.maximum(r,1e-6)); q=p.copy(); q[:,1:]=p[:,1:]+d*((f-1)*k)[:,None]; return q
    BN_=normals(P,T); near0=cKDTree(P[np.unique(sk)]); id0=np.unique(sk)
    def clear(p,gap=.010): # cloth never sinks into the body under it
        p=p.copy()
        for _ in range(4): d,i=near0.query(p,4); i=id0[i]; e=((p[:,None]-P[i])*BN_[i]).sum(2).min(1); n_=BN_[i].mean(1); n_/=np.linalg.norm(n_,axis=1,keepdims=True); p+=n_*np.where(d[:,0]<.06,np.clip(gap-e,0,.03),0)[:,None]
        return p
    p=clear(snug(p,W),.006); t=t[p[t].mean(1)[:,0]<.225]; p,t,W=clean(p,t,W); cloth('robe',p,t,OR,W,dirt=.0); ROBE=(p,t)
    x_,y_,z_=P0.T; und=(x_>-.215+(y_-1.17)*1.02+np.where(z_<0,.02,0)+.095)&(y_>1.0)&(y_<1.52)&(x_<.345)&~((y_>1.43)&(x_<.125)); und=(y_>1.0)&(np.abs(x_)<(.712 if KIND=='ninja' else .66))&~((y_>(1.505 if KIND=="ninja" else 1.462)+.02*(z_<0))&(np.abs(x_)<.125))&(BW[:,3:5].sum(1)<.5) if FULL else und; q_=parts[0]; in_=und[q_['T']].all(1); t_=q_['T'][in_]; q_['T']=q_['T'][~in_]; q_['UV']=q_['UV'][~in_]
    p_,t_,w_=clean(P+BN_*(.0065 if FULL else .002),t_,BW); p_=smooth(p_,t_,3,.5) if FULL else p_; cloth('under',p_,t_,OR*(1.12 if KIND=='villager' else .93),w_,dirt=.10*FULL) # the body itself in the robe's colour: whatever the folds uncover is cloth, not skin or a hole
    rs=[]; a=np.arange(44)/44*2*np.pi; ar=P[(P0[:,0]>.13)&(P0[:,0]<.42)&(P[:,1]>1.3)]; AXY=np.array([1.4357,-.0617]) # a short sleeve cut to the arm itself, so a punch or a swing stays a clean line
    ang=np.arctan2(ar[:,2]-AXY[1],ar[:,1]-AXY[0]); rad=np.hypot(ar[:,1]-AXY[0],ar[:,2]-AXY[1]); tr=cKDTree(np.stack([np.sin(ang)*.07,np.cos(ang)*.07,ar[:,0]],1)); xs_=np.linspace(.180,.365,17)
    RR=np.array([np.minimum(rad[tr.query(np.stack([np.sin(a)*.07,np.cos(a)*.07,np.full(44,x_)],1),6)[1]].mean(1),.084) for x_ in xs_]); RR=nd.gaussian_filter(RR,(1.2,1.6),mode=('nearest','wrap'))
    for v,x_,r in zip(np.linspace(0,1,17),xs_,RR):
        r=r+.007+.008*ss(0,.25,v)+(.0022*np.sin(a*5+v*2.2)+.0014*np.sin(a*9+1-v*3))*ss(.2,.7,v); hang=np.maximum(0,-np.cos(a))*.010*v; rs.append(np.stack([np.full(44,x_)+.008*np.maximum(0,-np.cos(a))*v,AXY[0]+np.cos(a)*r-hang,AXY[1]+np.sin(a)*r],1))
    p,t=loft(rs); t=outward(p,t,np.array([.3,1.42,-.06])); W=follow(np.stack([np.minimum(p[:,0],.40),p[:,1]*.4+1.4357*.6,p[:,2]*.6-.02],1)); W[:,bi['eL']]*=.35; W[:,bi['tL']]*=0; W[:,bi['aL']]+=1-W.sum(1); e_=ss(.352,.366,p[:,0]); cloth('sleeve',p,t,OR*(1-.30*e_)[:,None],W,dirt=.0)
    p,t=get('skirt'); d_=np.clip((1.0-p[:,1])/.42,0,1); rr=np.hypot(p[:,0]/1.0,(p[:,2]+.006)/.76); ro=np.interp(p[:,1],[.62,.80,.95,1.05],[.232,.222,.196,.172]); an=np.arctan2(p[:,0],(p[:,2]+.006)/.76); b_=np.floor((an+np.pi)/(2*np.pi)*96).astype(int)%96; h_=np.round(p[:,1]/.02).astype(int); m_=np.bincount(h_,rr)/np.maximum(np.bincount(h_),1); rn=ro+np.clip(rr-m_[h_],-.03,.03)*.45; p[:,0]*=rn/rr; p[:,2]=(p[:,2]+.006)*rn/rr-.006; c_=p[t].mean(1); # hangs straight from the belt
    u_=np.clip((.99-c_[:,1])/.4,0,1); t=t[(c_[:,1]>.635+.02*np.sin(c_[:,0]*30))&~((c_[:,2]>0)&(np.abs(c_[:,0]+.035)<.085*u_**1.2-.012))]; p,t=clean(p,t); p[:,1]=np.where(p[:,1]<.668,.645+(p[:,1]-.645)*.0,p[:,1]) # an even hem; a short straight tunic, open in front
    W=skirtw(p); k=(.32*ss(.95,.66,p[:,1]))[:,None]; W=W*(1-k); W[:,bi['sash']]+=k[:,0]; cloth('skirt',p,t,OR*(1-.25*ss(.665,.645,p[:,1]))[:,None],W,dirt=.0)
    for n in('legL','legR'): 
        p,t=get(n); p,t=clean(p,t); s=1 if n[-1]=='L' else -1; y=p[:,1]; cx_=s*np.interp(y,[.33,.93],[.096,.090]); cz_=np.interp(y,[.33,.45,.93],[-.020,-.008,-.004]); dx=p[:,0]-cx_; dz=p[:,2]-cz_; r=np.hypot(dx,dz); h_=np.round(y/.02).astype(int); m_=np.bincount(h_,r)/np.maximum(np.bincount(h_),1)
        rn=np.interp(y,[.33,.36,.42,.52,.66,.80,.95],[.064,.074,.093,.100,.106,.112,.114])+np.clip(r-m_[h_],-.03,.03)*.40; p[:,0]=cx_+dx*rn/np.maximum(r,1e-6); p[:,2]=cz_+dz*rn/np.maximum(r,1e-6) # tapered: room at the thigh, close at the knee, tucked into the wraps
        cloth(n,p,t,OR*np.array([.80,.72,.68]),legw(p,mid=.02),dirt=.0)
    RED=hexc({'monk':'#8c1a24','ninja':'#5e1118','villager':'#4b4a45'}[KIND]); a=np.arange(56)/56*2*np.pi; rs=[]
    q,_=get('robe'); 
    for i,v in enumerate(np.linspace(0,1,15)):
        y=.955+v*.135; b=1+.0; r=.012*abs(np.sin(v*np.pi*3.0))+.004; tilt=.012*np.sin(a+.8); rs.append(np.stack([np.sin(a)*(.200+r-.006*v),y+tilt+.004*np.sin(a*5+v*9),np.cos(a)*(.166+r-.004*v)-.004],1))
    p,t=loft(rs); t=outward(p,t); cloth('sash',p,t,RED,np.stack([1-ss(1.0,1.08,p[:,1])*.6 if n=='hips' else ss(1.0,1.08,p[:,1])*.6 if n=='spine' else np.zeros(len(p)) for n in BN],1).astype('f4'),fold=10)
    p,t=ball([.075,1.02,.172],[.035,.03,.024],12,8); cloth('knot',p,t,RED*.95,rigid(len(p),'hips'))
    for x0,L,wd in((.055,.52,.036),(.10,.44,.032)):
        rs=[]
        for v in np.linspace(0,1,20):
            y=1.01-v*L; w=wd*(.55+.6*min(1,v*3)); u=np.linspace(-1,1,9); z=.196+.035*np.sin(v*1.6)+.007*np.sin(u*5+v*3+x0*60)*min(1,v*4); top=np.stack([x0+.05*v+u*w,np.full(9,y),z],1); bot=top[::-1]-[0,0,.004]; rs.append(np.concatenate([top,bot]))
        p,t=loft(rs); w=rigid(len(p),'sash'); k=ss(1.01,.93,p[:,1]); w=w*k[:,None]; w[:,0]+=1-k; cloth('tail',p,outward(p,t),RED,w)
    # prayer beads: fall round the neck and rest on chest or robe
    rb,rt=ROBE; vis=np.unique(sk); S=np.concatenate([P[vis],rb]); SN=np.concatenate([normals(P,T)[vis],normals(rb,rt)]); ok_=(S[:,1]>1.1)&(np.abs(S[:,0])<.2)&(S[:,1]<1.56); S=S[ok_]; SN=SN[ok_]; near_=cKDTree(S); n=42; WOOD=hexc('#4a2418')
    a=np.linspace(0,2*np.pi,360,endpoint=False); f=(1+np.cos(a))/2; path=np.stack([np.sin(a)*(.098+.016*np.sin(f*np.pi)),1.512-.285*f**1.25,-.115+.34*f**.8],1)
    for k_ in range(6): d,j=near_.query(path,12); nn=SN[j].mean(1); nn/=np.linalg.norm(nn,axis=1,keepdims=True); path=path*.4+(S[j].mean(1)+nn*.014)*.6; path=nd.gaussian_filter1d(path,5,axis=0,mode='wrap')
    L_=np.r_[0,np.cumsum(np.linalg.norm(np.diff(np.r_[path,path[:1]],axis=0),axis=1))]; path=np.stack([np.interp(np.arange(n)/n*L_[-1],L_,np.r_[path[:,k_],path[0,k_]]) for k_ in range(3)],1); print('beads, gap',round(L_[-1]/n,4)) # evenly strung
    for i in range(n if KIND=='monk' else 0):
        q_=path[i]; r=L_[-1]/n*.52*(1.2 if i==0 else 1)
        x,y,z=q_; p,t=ball([x,y,z],[r]*3,8,6); w=rigid(len(p),'chest')*.75; w[:,bi['neck']]+=.25; parts.append(dict(name='bead',P=p,T=t,UV=np.zeros(t.shape+(2,)),C=np.tile(WOOD*(1.5 if i%9==0 else 1),(len(p),1)),W=w,mat=1))
    if FULL: # a hood and mask that leave only the eyes, or a peasant's head cloth, both cut from the head itself
        hy,hz=P0[:,1],P0[:,2]; hd=BW[:,3:5].sum(1)>.55
        reg=((hd|((np.abs(P0[:,0])<.135)&(hy>1.405+.25*np.maximum(0,np.abs(P0[:,0])-.06))))&(hy>1.42)&~((hy>1.684)&(hy<1.7145)&(hz>.055)&(np.abs(P0[:,0])<.066))) if KIND=='ninja' else (hd&(hy>1.728-.62*np.maximum(0,.075-hz).clip(0,.17)))
        p,t,w=clean(P+BN_*.004,T[reg[T].all(1)],BW); p=smooth(p,t,10 if KIND=='ninja' else 16,.55); N_=normals(p,t); fold_=.0022*np.sin(p[:,1]*210+p[:,0]*46+p[:,2]*30)+.0016*np.sin(p[:,1]*95-p[:,2]*70); p=p+N_*(.0060+fold_*(1 if KIND=='ninja' else 1.5))[:,None]
        hv=np.where(reg|hd)[0]; ht=cKDTree(P[hv])
        for _ in range(6): d,i=ht.query(p,6); i=hv[i]; e=((p[:,None]-P[i])*BN_[i]).sum(2).min(1); n_=BN_[i].mean(1); n_/=np.linalg.norm(n_,axis=1,keepdims=True); p=p+n_*np.clip(.0055+.6*np.maximum(fold_,0)-e,0,.02)[:,None]
        q_=parts[0]; deep=reg.copy()
        for _ in range(2): bad=~deep[T].all(1); m_=np.zeros(len(P0),bool); m_[T[bad]]=1; deep&=~m_
        gone=deep[q_['T']].any(1)&reg[q_['T']].all(1); q_['T']=q_['T'][~gone]; q_['UV']=q_['UV'][~gone]; cloth('hood',p,t,(OR*.85 if KIND=='ninja' else hexc('#b9ad92')),w,fold=20,dirt=.12)
        if KIND=='villager':
            c_=np.array([0,1.700,-.095]); p,t=ball(c_,[.030,.024,.022],12,8); cloth('knot2',p,t,hexc('#b9ad92')*.9,rigid(len(p),'head'))
            for sg in(-1,1):
                rs=[]
                for v in np.linspace(0,1,10): u=np.linspace(-1,1,7); top=np.stack([sg*(.010+.030*v)+u*(.010+.012*v),1.698-.10*v+0*u,-.108-.020*np.sin(v*2.2)+.004*np.sin(u*4+v*5)],1); rs.append(np.concatenate([top,top[::-1]-[0,0,.003]]))
                p,t=loft(rs); cloth('tail2',p,outward(p,t),hexc('#b9ad92')*.92,rigid(len(p),'head'))
    eye=dict(w='#cdbba8',i='#1c0d07',r=.0070)
if K!='dead':
    SHOE=hexc('#1b191a'); RAG=hexc('#ead9b4') if K=='monk' else hexc('#6f6c62')
    if KIND!=K: RAG=hexc({'ninja':'#3a3a42','villager':'#a59a80','butcher':'#5d564a'}[KIND]); SHOE=hexc({'ninja':'#17171b','villager':'#4d3a26','butcher':'#2a211b'}[KIND])
    for s,S_ in((1,'Left'),(-1,'Right')):
        A=J[S_+'Leg']; D=J[S_+'Foot']; m=(np.abs(P[:,0]-A[0])<.1)&(P[:,1]<.46); Q=P[m]
        ax=lambda y:A+(D-A)*((A[1]-y)/(A[1]-D[1])); C0=np.array([ax(y) for y in Q[:,1]]); ang=np.arctan2(Q[:,0]-C0[:,0],Q[:,2]-C0[:,2]); rad=1.0*np.hypot(Q[:,0]-C0[:,0],Q[:,2]-C0[:,2]); tr=cKDTree(np.stack([np.sin(ang)*.06,np.cos(ang)*.06,Q[:,1]],1)); a=np.arange(26)/26*2*np.pi; rs=[]
        for y in np.linspace(.075,.415 if K!='monk' else .365,44):
            d,i=tr.query(np.stack([np.sin(a)*.06,np.cos(a)*.06,np.full(26,y)],1),5); r=np.minimum(rad[i].mean(1),.075*BULK[KIND]['Leg']); ph=(y/.034+s*a/(2*np.pi))%1; r=r+.006+.0065*ph; rs.append(ax(y)+np.stack([np.sin(a)*r,np.zeros(26)+.0,np.cos(a)*r],1))
        p,t=loft(rs); w=np.zeros((len(p),len(BN)),'f4'); k=1-ss(.07,.13,p[:,1]); w[:,bi['f'+S_[0]]]=k; w[:,bi['k'+S_[0]]]=1-k; cloth('wrap',p,outward(p,t),RAG,w,fold=14,dirt=.04)
        c=P[T].mean(1); t=T[(c[:,1]<.135)&(c[:,0]*s>0)&(np.abs(c[:,0])<.4)]; p,t,w=clean(P,t,BW); p=smooth(p,t,14,.6); N=normals(p,t); p=p+N*.013; p[:,1]=np.maximum(p[:,1]-.0,.002); col=np.where((p[:,1]<.016)[:,None],hexc('#b9ac90'),SHOE); cloth('shoe',p,t,col,w,fold=4)
if K!='monk':
    boss=K=='boss'; CC=hexc('#38433f') if boss else hexc('#3b373d'); SH=hexc('#4a4438') if KIND=='butcher' else hexc('#3a3135') if boss else hexc('#36313a')
    p,t=get('robe'); t=tear(p,t,.99,.0 if boss else .03,.0 if boss else .07,1,.57 if boss else .33); c_=p[t].mean(1); t=t[~((c_[:,2]>0)&(c_[:,1]<1.50)&(np.abs(c_[:,0])<(.062 if boss else .070)+.022*noise(c_*[0,1,0]+2,26,2)))]; p,t=clean(p,t); W=follow(p); q=p.copy(); q=q+normals(p,t)*(.012 if boss else .006); q[:,[0,2]]*=(1+(.26 if boss else .10)*ss(1.34,1.0,q[:,1]))[:,None]; # straight down from the chest, no waist
    if KIND!='butcher': cloth('coat',q,t,CC,W,dirt=.22) # hangs open over the bare chest
    p,t=get('skirt'); t=tear(p,t,.30 if boss else .84,.22 if boss else .09,.10 if boss else .05,4); c_=p[t].mean(1); t=t[~((c_[:,2]>0)&(np.abs(c_[:,0])<((.075+.10*np.clip(.95-c_[:,1],0,1)) if boss else .085)))]; p,t=clean(p,t)
    if boss: d_=np.clip(.98-p[:,1],0,1); p[:,[0,2]]*=(1.27+.24*d_)[:,None]; p[:,1]-=.20*d_ # to the ankles, and free to swing
    else: p[:,[0,2]]*=1.15
    W=skirtw(p,1.02,.6,.62 if boss else .8)
    if boss: k=(.55*ss(.9,.25,p[:,1]))[:,None]; W=W*(1-k); W[:,bi['sash']]+=k[:,0]
    if KIND!='butcher': cloth('hem',p,t,CC*(np.ones((len(p),3)) if not boss else 1+(np.array([1.25,.72,.80])-1)*(ss(.62,.18,p[:,1])*(.5+.5*noise(p,7)))[:,None]),W,dirt=.25)
    if boss and KIND!='butcher':
        a=np.linspace(-2.55,2.55,33)+np.pi; rs=[np.stack([np.sin(a)*rx,np.full(33,y)+.018*np.cos(a),np.cos(a)*rz-.030],1) for y,rx,rz in((1.475,.125,.105),(1.515,.108,.094),(1.528,.118,.103),(1.500,.146,.126),(1.468,.160,.140))]; p=np.concatenate(rs); t=[]; [t.extend([(i*33+j,i*33+j+1,(i+1)*33+j+1),(i*33+j,(i+1)*33+j+1,(i+1)*33+j)]) for i in range(4) for j in range(32)]; t=np.array(t); cloth('collar',p,outward(p,t,np.array([0,1.49,-.03])),hexc('#66645a'),np.stack([np.full(len(p),.8 if n=='chest' else .2 if n=='neck' else 0) for n in BN],1).astype('f4'))
    for n in('legL','legR'): p,t=get(n,np.load(H+'cloth.npz') if boss else CL); t=t if boss else tear(p,t,.47,.09,.02,9 if n[-1]=='L' else 2); p,t=clean(p,t); cloth(n,(p-[.093*(1 if n[-1]=='L' else -1)*boss,0,0])*(.80 if boss else 1.04)**np.array([1,0,1])+[.093*(1 if n[-1]=='L' else -1)*boss,0,0],t,SH,legw(p,mid=.02),dirt=.5)
    if not boss: p,t=loft([np.stack([np.sin(a_)*r*BULK[KIND]['T'][0]*1.04,np.full(28,y),np.cos(a_)*r*.80*BULK[KIND]['T'][0]-.006],1) for a_ in[np.arange(28)/28*2*np.pi] for y,r in((.955,.176),(.99,.178),(1.03,.166),(1.045,.158))]); cloth('belt',p,outward(p,t),SH*.6,rigid(len(p),'hips'))
    if KIND=='butcher': # leather apron laid over the belly, held by neck and waist straps
        HIDE=hexc('#6b4a30'); ny,nx=46,29; fr_=(P0[:,2]>-.02)&(np.abs(P0[:,0])<.3)&(P0[:,1]>.9)&(P0[:,1]<1.5); F=cKDTree(P[fr_][:,:2]); Fz=P[fr_][:,2]; rs=[]
        for v in np.linspace(0,1,ny):
            y=1.375-.97*v; wd=np.interp(v,[0,.16,.36,.45,1],[.098,.125,.250,.268,.250]); x=np.linspace(-1,1,nx)*wd; yy=np.full(nx,max(y,1.0)); d,i=F.query(np.stack([x,yy],1),14); z=np.sort(Fz[i],1)[:,-5:].mean(1); rs.append(np.stack([x,np.full(nx,y)-.012*np.abs(np.linspace(-1,1,nx))**3*(v>.9),z],1))
        g_=np.array(rs); g_[...,2]=nd.gaussian_filter(g_[...,2],(1.6,1.6),mode='nearest'); vv=np.linspace(0,1,ny)[:,None]; uu=np.linspace(-1,1,nx)[None]; low=np.clip((vv-.40)/.6,0,1); g_[...,2]+=.022+low*.030+low*.016*np.sin(uu*7+vv*2.5)+.004*np.sin(vv*19+uu*3)
        top=g_.reshape(-1,3); t=[]; [t.extend([(i*nx+j,(i+1)*nx+j+1,i*nx+j+1),(i*nx+j,(i+1)*nx+j,(i+1)*nx+j+1)]) for i in range(ny-1) for j in range(nx-1)]; t=np.array(t); t=t if normals(top,t)[:,2].mean()>0 else t[:,::-1]
        W=follow(np.stack([top[:,0],np.maximum(top[:,1],1.0),top[:,2]],1)); k=ss(1.02,.80,top[:,1])[:,None]; W=W*(1-k)+skirtw(top,1.0,.62,.7)*k; stain=ss(.46,.72,noise(top*[1,.7,1]+4,9,3))*ss(1.36,1.05,top[:,1]); HC_=HIDE*(.72+.5*noise(top,14))[:,None]; HC_=HC_+(np.array([.17,.035,.028])-HC_)*(.85*stain)[:,None]; edge=np.maximum(np.abs(np.tile(np.linspace(-1,1,nx),ny))>.93,np.repeat(np.linspace(0,1,ny),nx)>.975); cloth('apron',top,t,HC_*(1-.35*edge)[:,None],W,fold=10,dirt=.1)
        a=np.arange(48)/48*2*np.pi; tor=(P0[:,1]>1.02)&(P0[:,1]<1.10)&(np.abs(P0[:,0])<.3); an=np.arctan2(P[tor][:,0],P[tor][:,2]); rd=np.hypot(P[tor][:,0],P[tor][:,2]); tr_=cKDTree(np.stack([np.sin(an),np.cos(an)],1)); rr=rd[tr_.query(np.stack([np.sin(a),np.cos(a)],1),9)[1]].max(1); rr=nd.gaussian_filter1d(rr,1.5,mode='wrap')+.028
        p,t=loft([np.stack([np.sin(a)*(rr+e),np.full(48,y),np.cos(a)*(rr+e)],1) for y,e in((1.035,-.004),(1.042,.005),(1.078,.005),(1.085,-.004))]); W=follow(p*[.8,1,.8]); cloth('belt2',p,outward(p,t),hexc('#3a281b'),W)
        for sg in(-1,1): # straps over the shoulders
            body_=cKDTree(P); pts=np.array([[sg*.088,1.37,.30],[sg*.100,1.43,.22],[sg*.112,1.49,.08],[sg*.112,1.50,-.06],[sg*.10,1.44,-.22],[sg*.08,1.30,-.28],[sg*.05,1.14,-.26],[sg*.04,1.07,-.24]]); u=np.linspace(0,1,40); q=np.stack([np.interp(u,np.linspace(0,1,8),pts[:,k]) for k in range(3)],1); BNn=normals(P,T)
            for _ in range(8): d,i=body_.query(q,8); n_=BNn[i].mean(1); n_/=np.linalg.norm(n_,axis=1,keepdims=True); q=.35*q+.65*(P[i].mean(1)+n_*.010); q=nd.gaussian_filter1d(q,1.4,axis=0,mode='nearest')
            dr=np.gradient(q,axis=0); sd=np.cross(dr,n_); sd/=np.linalg.norm(sd,axis=1,keepdims=True); rs=[np.stack([q[k]+sd[k]*.019,q[k]+sd[k]*.017+n_[k]*.005,q[k]-sd[k]*.017+n_[k]*.005,q[k]-sd[k]*.019]) for k in range(40)]; p,t=loft(rs); cloth('strap',p,t if (normals(p,t)[np.arange(40)*4+1]*n_).sum()>0 else t[:,::-1],hexc('#4a3322'),follow(p))
    # teeth
    jr=rot([1,0,0],15 if not boss else 10)
    drop=lambda p:(p-HINGE)@jr.T+HINGE; ARC=lambda a,r,y:np.stack([np.sin(a)*(r+.001)-.002,np.full_like(a,y) if np.ndim(y)==0 else y,.099+np.cos(a)*r],1); a=np.linspace(-1.25,1.25,17); rows=[]
    for v in np.linspace(0,1,9): # throat
        q=ARC(a,.0262-.010*np.sin(v*np.pi),1.6355-.021*v); rows.append(q*(1-v)+drop(q)*v)
    p=np.concatenate(rows); t=[]; [t.extend([(i*17+j,i*17+j+1,(i+1)*17+j+1),(i*17+j,(i+1)*17+j+1,(i+1)*17+j)]) for i in range(8) for j in range(16)]; parts.append(dict(name='gum',P=p,T=np.array(t),UV=np.zeros((len(t),3,2)),C=np.tile(hexc('#1c0605'),(len(p),1)),W=rigid(len(p),'head'),mat=2,two=1))
    for up in(1,0):
        a=np.linspace(-1.05,1.05,29); lob=.0011*np.abs(np.sin((a/.17+.5)*np.pi)); y0=1.6350 if up else 1.6150; y1=(1.6293-lob) if up else (1.6212+lob); rs=[ARC(a,.0275,y0),ARC(a,.0288,(y0+y1)/2),ARC(a,.0280,y1)]; p=np.concatenate(rs); p=p if up else drop(p); t=[]
        for i in range(2):
            for j in range(28): t+=[(i*29+j,i*29+j+1,(i+1)*29+j+1),(i*29+j,(i+1)*29+j+1,(i+1)*29+j)]
        parts.append(dict(name='gum',P=p,T=np.array(t),UV=np.zeros((len(t),3,2)),C=hexc('#5a1d1a')*(.45+.8*noise(p*[1,1,1]+up,150))[:,None],W=rigid(len(p),'head'),mat=2,two=1))
        for i in range(12):
            a=(i-5.5)*.172; k=abs(i-5.5); wd=(.0030 if up else .0024) if k<1 else .0025 if k<2 else .0027 if k<3 else .0031; h=(.0043 if up else .0039)*(1+.18*R.normal())*(1.22 if 2<k<3 else 1)
            if R.random()<.13: continue
            p,t=ball([0,0,0],[1,1,1],8,6); p=np.sign(p)*np.abs(p)**np.array([.62,.8,.8]); p=p*[wd,h,.0019]; c=np.array([np.sin(a)*.0296-.002,1.6283 if up else 1.6218,.099+np.cos(a)*.0287])
            tip=(-1 if up else 1); root=np.clip(-p[:,1]*tip/h,-1,1); p=p@rot([0,0,1],R.normal()*8).T@rot([1,0,0],R.normal()*6).T@rot([0,1,0],np.degrees(a)).T+c+[0,tip*.0030,0]; p=p if up else drop(p)
            C_=hexc('#a8946a')*(.62+.45*R.random())*(1-.55*ss(.1,.9,root))[:,None]; C_=C_+(hexc('#3c120c')-C_)*(.55*ss(.35,.8,noise(p,170)))[:,None]
            parts.append(dict(name='tooth',P=p,T=t,UV=np.zeros(t.shape+(2,)),C=C_,W=rigid(len(p),'head'),mat=2))
    # lank hair
    N0=normals(P,T); cand=np.where((BW[:,4]>.9)&(P0[:,1]>1.695)&(P0[:,2]<(.050 if boss else .040)-.35*np.maximum(0,P0[:,1]-1.77)))[0]; HC=hexc('#2b2724') if boss else hexc('#2a2420')
    for lock in range(13 if boss else 17): # nearly bald: a few stray wisps
        v=R.choice(cand); p0=P[v]; o=N0[v]; L=(.050 if boss else .058)*(.5+.8*R.random()); near=cand[np.linalg.norm(P0[cand]-P0[v],axis=1)<.017]; d0=np.array([o[0]*.7,-.25,o[2]*.7-.2]); d0/=np.linalg.norm(d0); bendy=R.normal(size=(9,3))*.075; tint=.65+.8*R.random(); path=[p0+o*.002]; vel=o*1.0+np.array([0,.35,-.35])+R.normal(size=3)*.35
        for k in range(8):
            vel=vel*.93+np.array([0,-1,0])*.07+bendy[k]*1.4; pos=path[-1]+vel/np.linalg.norm(vel)*L/8; e=pos-np.array([0,1.70,.02]); rr=np.sqrt((e[0]/.083)**2+(e[1]/.115)**2+(e[2]/.105)**2)
            if rr<1 and pos[1]>1.60: pos=np.array([0,1.70,.02])+e/rr
            elif pos[1]<1.60 and pos[2]>-.075 and abs(pos[0])<.09 and pos[2]<.05: pos[2]=min(pos[2],-.02)-.012
            path.append(pos)
        path=np.array(path)
        for st in range(2): # strands leave the scalp apart and stick together towards the tip
            w0=R.choice(near); r0=P[w0]+N0[w0]*.0015-path[0]; u=np.linspace(0,1,9); lift=N0[w0]*.004*R.random(); q=path+r0*(1-ss(.0,.75,u))[:,None]*1.0+(R.normal(size=3)*.0045)*u[:,None]*(1.2-u)[:,None]*2+lift*np.sin(u*np.pi)[:,None]; cut=int(6+3*R.random()); q=q[:cut+1]; u=u[:cut+1]/u[cut]
            dr=np.gradient(q,axis=0); sd=np.cross(dr,q-np.array([0,1.68,.02])); sd/=np.linalg.norm(sd,axis=1,keepdims=True)+1e-9; wd=(.0009+.0006*R.random())*(1-u**2.2*.9)*(.55+.45*ss(0,.15,u)); q2=np.stack([q-sd*wd[:,None],q+sd*wd[:,None]],1).reshape(-1,3); f=[]
            for k in range(len(q)-1): f+=[(k*2,k*2+1,k*2+3),(k*2,k*2+3,k*2+2)]
            shade=HC*tint*(.75+.5*R.random()); C_=np.repeat(shade[None]*(.55+.65*ss(0,.4,u))[:,None],2,0); uv=np.stack([np.tile([0,1],len(q))*.12+R.random(),np.repeat(u,2)*1.6],1)[np.array(f)]
            parts.append(dict(name='hair',P=q2,T=np.array(f),UV=uv,C=C_,W=rigid(len(q2),'head'),mat=3))
    eye=dict(w='#1a0a08',i='#ff2a10',r=.0036)
for s in(-1,1): # eyeballs, sat behind the lids
    c=np.array([-.0022+s*.0308,1.6977,.1142-(.0095 if K!='monk' else 0)]); e=B['eye_P']; e=e[e[:,0]*s>0]; rad=.0125; fz=e[:,2].max()-(.0095 if K!='monk' else 0); c[0]=e[:,0].mean(); c[2]=fz-rad; th=np.concatenate([np.linspace(0,eye['r'],8),np.linspace(eye['r']*1.08,rad*.999,8)]); th=np.arcsin(np.minimum(th/rad,1)); an=np.arange(26)/26*2*np.pi; p,t=loft([np.stack([np.sin(q_)*np.sin(an)*rad,np.sin(q_)*np.cos(an)*rad,np.full(26,np.cos(q_)*rad)],1) for q_ in th]); t=outward(p,t); d=np.hypot(p[:,0],p[:,1]); an_=np.arctan2(p[:,0],p[:,1]); pup=eye['r']*(.40 if K!='dead' else .30); ir=eye['r']
    iris=hexc(eye['i'])*(.75+.5*np.abs(np.sin(an_*7+3*s)))[:,None]*(1.5-.75*ss(pup,ir,d))[:,None]; red=ss(.0068,.0120,d)*(.35+.65*np.abs(np.sin(an_*5+1.3*s)))*(.35 if K=='monk' else .85); wh=hexc(eye['w'])*np.ones((len(p),3)); wh=wh+(np.array([.42,.10,.08])-wh)*red[:,None]
    C=np.where((d<pup*1.02)[:,None],np.array([.012]*3) if K=='monk' else np.array([1,.42,.30]),np.where((d<ir*1.01)[:,None],iris*(1-.7*ss(ir*.82,ir,d))[:,None],wh)); C=C*(1-(.62 if K=='monk' else .2)*ss(.0005,.0062,p[:,1]))[:,None]*(1-.25*ss(-.003,-.007,p[:,1]))[:,None]
    parts.append(dict(name='eye',P=p+c,T=t,UV=np.zeros(t.shape+(2,)),C=np.clip(C,0,1),W=rigid(len(p),'head'),mat=2))
if not ALT:
    o={}
    for m in range(4):
        L=[p for p in parts if p['mat']==m]
        if not L: continue
        off=np.cumsum([0]+[len(p['P']) for p in L]); o[f'P{m}']=np.concatenate([p['P'] for p in L]); o[f'T{m}']=np.concatenate([p['T']+a for p,a in zip(L,off)]); o[f'UV{m}']=np.concatenate([p['UV'] for p in L]); o[f'C{m}']=np.concatenate([p['C'][:,:3] if p['C'].ndim==2 else p['C'] for p in L]); o[f'W{m}']=np.concatenate([p['W'] for p in L]); o[f'I{m}']=np.concatenate([np.full(len(p['P']),dict(tooth=1,eye=1,bead=1,hair=1,gum=1).get(p['name'],0)) for p in L])
    np.savez(H+f'_{KIND}.npz',**o); print(KIND,[(m,len(o[f'P{m}']),len(o[f'T{m}'])) for m in range(4) if f'P{m}' in o],{p['name']:len(p['T']) for p in parts if p['name'] not in('bead','tooth','hair','gum')})
if os.environ.get('GEO'): os._exit(0) # GEO=1: shape only, the painted skin is left as it is
# ---------------------------------------------------------------- texture painted from 3D position
S=int(os.environ.get('SIZE',2048)); pos=np.zeros((S,S,3),'f4'); mask=np.zeros((S,S),bool); wm=np.zeros((S,S,6),'f4'); grp=np.stack([BW[:,[0,1,2]].sum(1),BW[:,[5,6,7,8,10,11,12,13]].sum(1),BW[:,[9,14]].sum(1),BW[:,3:5].sum(1),BW[:,15:23].sum(1),normals(P0,T)[:,2]],1)
cf=H+f'_pos{S}.npz'
if os.path.exists(cf): z_=np.load(cf); pos,wm,mask=z_['p'],z_['w'],z_['m']
else:
    for f,u in zip(T,UV):
        q=np.stack([u[:,0]*S,(1-u[:,1])*S],1); x0,y0=np.maximum(np.floor(q.min(0)).astype(int)-1,0); x1,y1=np.minimum(np.ceil(q.max(0)).astype(int)+1,S-1)
        d=(q[1,0]-q[0,0])*(q[2,1]-q[0,1])-(q[2,0]-q[0,0])*(q[1,1]-q[0,1])
        if abs(d)<1e-9 or x1<x0 or y1<y0: continue
        X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5); b=((X-q[0,0])*(q[2,1]-q[0,1])-(q[2,0]-q[0,0])*(Y-q[0,1]))/d; c=((q[1,0]-q[0,0])*(Y-q[0,1])-(X-q[0,0])*(q[1,1]-q[0,1]))/d; m=(b>-.02)&(c>-.02)&(b+c<1.02); yy=Y[m].astype(int); xx=X[m].astype(int); l=np.stack([1-b[m]-c[m],b[m],c[m]],1); pos[yy,xx]=l@P0[f]; wm[yy,xx]=l@grp[f]; mask[yy,xx]=1
    np.savez(cf,p=pos,w=wm,m=mask)
im=Image.open(H+'arjun_skin.png').convert('RGB').resize((S,S),Image.LANCZOS); alb=np.asarray(im).astype('f4')/255; nm=np.asarray(Image.open(H+'arjun_skin_n.png').convert('RGB').resize((S,S),Image.LANCZOS)).astype('f4')/127.5-1
q=pos[mask]; w=wm[mask]; c=alb[mask].astype('f4'); x,y,z=q.T; ax=np.abs(x+.0022); torso,arm,hand,head,leg,nz=w.T; lum=c@[.3,.59,.11]; h=np.zeros(len(q)); sm=lambda f,o=3,off=0:noise(q+off,f,o)
def crease(pts,wd,wig=0,sd=0): # distance to a drawn line on the face, as a soft groove 0..1
    pts=np.array(pts,float); X=np.stack([ax,y+wig*(noise(q+sd,60,2)-.5)],1); best=np.full(len(q),9.); par=np.zeros(len(q))
    for i in range(len(pts)-1):
        A_,B_=pts[i],pts[i+1]; v=B_-A_; t_=np.clip(((X-A_)@v)/(v@v),0,1); d_=np.linalg.norm(X-A_-t_[:,None]*v,axis=1); m_=d_<best; best[m_]=d_[m_]; par[m_]=(i+t_[m_])/(len(pts)-1)
    return np.exp(-(best/wd)**2)*np.sin(np.clip(par,.03,.97)*np.pi)**.6*(head>.5)*(z>.04)
LINES=[([(0,1.7265),(.02,1.7290),(.043,1.7255)],.0011,.004,.7),([(0,1.7365),(.022,1.7392),(.046,1.7350)],.0012,.005,.9),([(0,1.7470),(.02,1.7492),(.040,1.7455)],.0011,.005,.6),([(.0065,1.7035),(.0052,1.7110),(.0070,1.7190)],.0010,.001,.8),([(.0165,1.6680),(.0235,1.6560),(.0290,1.6400),(.0300,1.6290)],.0015,.001,1.0),([(.0275,1.6210),(.0295,1.6120),(.0280,1.6030)],.0012,.001,.5),([(.0170,1.6875),(.0290,1.6842),(.0430,1.6880)],.0011,.001,.8),([(.0190,1.6830),(.0310,1.6795),(.0430,1.6830)],.0012,.002,.4),([(.0490,1.6985),(.0560,1.7040),(.0620,1.7075)],.0008,.001,.7),([(.0495,1.6965),(.0570,1.6975),(.0640,1.6985)],.0008,.001,.7),([(.0485,1.6940),(.0555,1.6905),(.0610,1.6875)],.0008,.001,.6),([(0,1.6055),(.012,1.6065),(.020,1.6045)],.0013,.001,.6)]
def pores(): # skin grain, stretched a little so it does not read as noise
    a_=noise(q*[1,.8,1],520,2); b_=noise(q+3,260,2); return -.00016*ss(.52,.80,a_)-.00014*ss(.5,.85,b_)
bump=lambda c_,s:np.exp(-((ax-c_[0])/s[0])**2/2-((y-c_[1])/s[1])**2/2-((z-c_[2])/s[2])**2/2)
if K=='monk':
    lowf=np.stack([nd.gaussian_filter(alb[...,k]*mask,9)/np.maximum(nd.gaussian_filter(mask.astype('f4'),9),1e-3) for k in range(3)],2)[mask]; det=np.clip(c/np.maximum(lowf,.02),.4,1.7); f=head*(z>.05)
    feat=np.clip(bump((.031,1.697,.12),(.017,.011,.05))*1.5+bump((0,1.650,.14),(.017,.011,.05))*1.6+np.exp(-(ax/.030)**4-((y-1.6262)/.0135)**4)*(z>.08)*1.4+np.exp(-((ax-.078)/.012)**2-((y-1.68)/.035)**2),0,1)*head
    keep_=c/np.median(c[(head>.5)&(z>.09)&(np.abs(y-1.66)<.02)],0); tone=np.array([.860,.560,.350]); blot=1+.05*(sm(16)-.5)+.03*(sm(46,3,4)-.5)
    c=tone*blot[:,None]*(1+(det-1)*np.where(head>.5,.30,.34)[:,None])*(1-feat)[:,None]+tone*np.maximum(np.clip(keep_,.12,1.5),np.where((ax>.045)&(z<.098),.93,0)[:,None])*feat[:,None]
    flush=bump((.046,1.662,.10),(.018,.016,.05))*.8+bump((0,1.657,.15),(.013,.012,.03))*.9+np.exp(-((ax-.080)/.012)**2-((y-1.68)/.03)**2)*.4; c=c*(1-np.clip(flush*head,0,1)[:,None]*np.array([.0,.13,.15])) # blood under cheeks, nose and ears
    c=c*(1-(head*ss(1.715,1.745,y)*.05+head*ss(1.700,1.688,y)*bump((.031,1.688,.12),(.014,.006,.05))*.22))[:,None]*(1-arm*.05-hand*.08)[:,None]
    sun=ss(.5,1,sm(560,1,2))*ss(.4,.9,sm(24,2,6)); c=c*(1-.03*sun*np.clip(head+arm,0,1))[:,None]*[1,1,1]                             # freckles and sun
    gr=sum(k_*crease(pt,wd*1.25,wg,i) for i,(pt,wd,wg,k_) in enumerate(LINES)); gr=np.clip(gr,0,1.2)*.30; h+=-.00075*gr+pores()*.35+.0002*(sm(70,2,8)-.5)*head; c=c*(1-gr[:,None]*np.array([.12,.17,.19]))
    lipm=np.exp(-(ax/.0245)**4-((y-1.6262)/.0085)**4)*head*(z>.1); h+=-.00035*lipm*ss(.5,.8,noise(q*[1,.12,1],420,2)); c=c*(1-lipm[:,None]*np.array([.12,.20,.16])); c*=(1-.5*np.exp(-((y-1.6262)/.0011)**2)*lipm)[:,None]
    ab=np.clip(1-det.mean(1),0,.5)*torso; h+=-.004*ab
    by=1.7050+.0125*np.clip((ax-.010)/.034,0,1)-.006*np.clip((ax-.044)/.016,0,1); br=ss(.007,.011,ax)*(1-ss(.052,.062,ax))*np.exp(-((y-by)/np.interp(ax,[.010,.03,.045,.060],[.0056,.0064,.0056,.0018]))**4)*f; hair_=noise(np.stack([x*np.cos(.5)+y*np.sin(.5)*np.sign(x),(y*np.cos(.5)-ax*np.sin(.5))*.22,z],1),1000,2); c=c*(1-np.clip(br*1.6,0,1)[:,None]*np.array([.93,.93,.92])*(.90+.10*ss(.2,.65,hair_))[:,None]); h+=.0002*br*hair_
    c*=(1-.55*np.exp(-((y-1.7035)/.0016)**2)*ss(.013,.018,ax)*(1-ss(.045,.05,ax))*f)[:,None]                      # lashes
    beard=f*ss(1.658,1.625,y+.10*np.maximum(0,ax-.035))*ss(1.578,1.600,y)*(1-np.exp(-(ax/.027)**4-((y-1.627)/.0105)**4))*(.45+.55*(1-ss(.0,.012,np.abs(ax-.034))*0)); c=c*(1-beard[:,None]*np.array([.17,.13,.08]))*(1-.04*beard*ss(.50,.80,sm(1500,1)))[:,None]; sc=head*ss(1.748,1.754,y+.42*np.maximum(0,.085-z)-.0*z)*(1-np.exp(-((ax-.080)/.014)**2-((y-1.685)/.030)**2))*ss(1.60,1.62,y+.0*z); c=c*(1-sc*(.20+.06*ss(.42,.8,sm(1500,1,5))))[:,None]*(1-sc[:,None]*np.array([.06,.02,-.04]))
    for r_ in range(3): # ordination burns
        dd=np.hypot(ax-.0115,z-(.052-.021*r_))*(y>1.77)+9*(y<=1.77); c=c+(np.array([.80,.62,.52])-c)*(.62*np.exp(-(dd/.0034)**4))[:,None]; h+=-.0005*np.exp(-(dd/.0032)**4)+.0003*np.exp(-((dd-.0042)/.001)**2)
    c*=(1-.30*hand*np.exp(-((np.abs(x)-.86)/.010)**2))[:,None]
else:
    boss=K=='boss'; sd=5.7 if ALT else 0; base=np.array([.530,.555,.475]) if not boss else np.array([.600,.600,.555]); base=np.array([.545,.550,.490]) if ALT else base; d=np.clip(lum/np.median(lum),.35,1.5)**.8; m1=sm(8,4,sd); m2=sm(22,3,4+sd); m3=sm(75,3,2+sd); lay=lambda col,k:c+(np.array(col)-c)*np.clip(k,0,1)[:,None]
    c=base*d[:,None]*(.80+.32*m1)[:,None]*(.93+.14*m3)[:,None]; c=lay([.30,.31,.27],.32*ss(.52,.85,m2)); c=lay([.36,.37,.25],.35*ss(.52,.8,sm(6,3,9+sd))); c=lay([.24,.25,.21],.35*ss(.60,.85,sm(13,4,14+sd)))
    warp=np.stack([sm(9,2,21),sm(9,2,33),sm(9,2,45)],1)*.07
    for fq,wd,k_ in((13,.022,.26),(30,.035,.20)):
        n_=noise(q+warp+sd,fq,1); g_=np.abs(n_-.5); vein=np.exp(-(g_/wd)**2)*ss(.42,.72,sm(7,2,6+fq))*(1-.6*(torso>.5)*(nz<0)); c=c*(1-k_*vein[:,None]*np.array([1,.72,.62])); h+=.0004*vein # vessels under thin skin
    gr=sum(k_*crease(pt,wd*1.7,wg*1.6,i+sd) for i,(pt,wd,wg,k_) in enumerate(LINES)); gr=np.clip(gr,0,1.3); fold=ss(.5,.9,1-np.abs(sm(26,2,7)*2-1))*head*(z>.0); h+=-.0016*gr-.0007*fold+pores()*2.2-.0010*ss(.6,.8,m3); c=c*(1-.42*gr-.10*fold)[:,None]
    ey=bump((.031,1.697,.12),(.0175,.0135,.05))*head; c=lay([.060,.040,.040],.96*np.clip(ey*1.35,0,1)); c=c*(1-.55*bump((.052,1.646,.09),(.017,.024,.05))*head)[:,None]; c=c*(1-.55*bump((0,1.648,.15),(.010,.006,.03))*head)[:,None]
    lp=(1.6262+np.where(y>1.6262,1,-1)*(.0065+.005*(sm(55,2,5+sd)-.5))); torn=np.exp(-(ax/.0300)**4)*np.exp(-(np.abs(y-1.6262)/(.0085+.007*sm(60,3,3+sd)))**3)*head*(z>.07) # lips drawn back and split
    smear=np.exp(-(np.maximum(0,ax-.012)/.016)**2)*np.exp(-(np.maximum(0,np.abs(y-1.624)-.006)/.012)**2)*head*(z>.07)*ss(.30,.66,sm(48,3,sd)); runs=head*(z>.07)*(y<1.624)*np.exp(-(ax/.030)**4)*ss(.50,.66,noise(q*[1,.10,1]+sd,62,2))*ss(1.560,1.60,y); neckr=ss(1.60,1.57,y)*ss(1.44,1.52,y)*(z>.0)*np.exp(-(x/.03)**2)*ss(.52,.66,noise(q*[1,.10,1]+sd,50,2))
    bl=np.clip(smear*.95+runs*.9+neckr*.7+hand*ss(.42,.7,sm(20,3,1))*.75+arm*ss(.66,.8,sm(9,3,3+sd))*.7+torso*ss(.70,.82,sm(7,3,8+sd))*.8+leg*ss(.68,.8,sm(8,3,5))*.6,0,1)*0; c=lay([.20,.045,.030],0*bl); wetc=np.array([.21,.028,.020])*(.45+.9*m2)[:,None]; c=c+(wetc-c)*(bl*.88)[:,None]
    c=lay([.12,.060,.055],torn*.90); h+=-.0012*torn*ss(.4,.8,sm(120,2,3))
    sgn=-1 if ALT else 1; W_=[((.049*sgn,1.652,.085),(.0145,.0185,.05)),((-.028*sgn,1.742,.10),(.017,.0085,.05)),((.10*sgn,1.36,.06),(.030,.042,.09)),((-.05*sgn,1.475,.03),(.020,.018,.06))] # open wounds
    for i,(c_,s_) in enumerate([]):
        e_=np.sqrt(((x-c_[0])/s_[0])**2+((y-c_[1])/s_[1])**2+((z-c_[2])/s_[2])**2)+.75*(sm(70,3,30+i)-.5)+.5*(sm(24,2,31+i)-.5); in_=ss(1.05,.86,e_); rim=np.exp(-((e_-1.08)/.13)**2); meat=np.array([.27,.055,.040])*(.35+1.15*noise(q*[1,.25,1]+i,190,3))[:,None]; meat=np.where((noise(q+i,120,2)>.72)[:,None],np.array([.42,.33,.22]),meat); c=c+(meat-c)*in_[:,None]; c=c*(1-.55*rim)[:,None]; h+=-.0024*in_+.0009*rim-.0012*in_*noise(q*[1,.25,1]+i,190,3)
    sc=head*ss(1.70,1.745,y+.35*np.maximum(0,.05-z)-.1*np.maximum(0,z-.05)); c=c*(1+.16*sc-.16*sc*ss(.62,.75,sm(50,2,5)))[:,None]                                   # what is left of the hair
    c=c*(1+.32*(head>.5)*(1-np.clip(bl,0,1)))[:,None]; c*=(1-.55*(1-ss(.0,.16,y)))[:,None]
    fr=ss(.022,.05,ax)*ss(1.09,1.13,y)*(1-ss(1.36,1.41,y))*(torso>.4); ph=(y+.42*ax*np.sign(nz)*0+.30*np.where(z>0,-(.15-ax)*-1,.10)-.0)/.036; rib=.5+.5*np.sin(ph*2*np.pi); h+=.0055*fr*rib*(1 if not boss else .6); c*=(1-.40*fr*(1-rib))[:,None]
    sp=np.exp(-(x/.012)**2)*(z<0)*(torso>.4); h+=.004*sp*(.5+.5*np.sin(y/.032*2*np.pi)); clv=np.exp(-((y-1.452+.1*ax)/.008)**2)*(z>-.03)*ss(.03,.05,ax)*(1-ss(.15,.17,ax)); h+=.004*clv
    h+=.0008*sm(60,3)+.002*sm(20,2,3)*(1-.6*head); kn=hand*np.exp(-((np.abs(x)-.86)/.012)**2)*(nz>-9); c*=(1-.25*kn)[:,None]
alb[mask]=np.clip(c,0,1); GN=1.0; Hh=np.zeros((S,S)); Hh[mask]=h; idx=nd.distance_transform_edt(~mask,return_indices=True)[1]; alb=alb[idx[0],idx[1]]; Hh=Hh[idx[0],idx[1]]; pp=pos[idx[0],idx[1]]
if 1:
    px=np.linalg.norm(np.gradient(pp,axis=1),axis=2); py=np.linalg.norm(np.gradient(pp,axis=0),axis=2); ok=lambda a:np.clip(a,1.2e-4,4e-3); nm[...,0]+=-np.gradient(Hh,axis=1)/ok(px)*mask*(px<.01)*GN; nm[...,1]+=np.gradient(Hh,axis=0)/ok(py)*mask*(py<.01)*GN
nm[~mask]=nm[idx[0],idx[1]][~mask]; nm/=np.linalg.norm(nm,axis=2,keepdims=True)
Image.fromarray((alb*255).astype('u1')).save(OUT+K+('2' if ALT else '')+'.webp',quality=88); Image.fromarray(((nm+1)*127.5).astype('u1')).save(OUT+K+('2' if ALT else '')+'_n.webp',quality=84)
