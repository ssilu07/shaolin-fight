"""Shape the shared human body: closed hands for the monk, gaunt clawed bodies for the dead."""
import numpy as np, json, os
H=os.path.dirname(os.path.abspath(__file__))+'/'
B=np.load(H+'body.npz'); J={k:np.array(v) for k,v in json.load(open(H+'joints.json')).items()}
G=[g.split(':')[1] for g in B['skin_G']]; W0=B['skin_W']/B['skin_W'].sum(1,keepdims=True); T=B['skin_T']; P0=B['skin_P']
def normals(P,T):
    n=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]); o=np.zeros_like(P)
    for i in range(3): np.add.at(o,T[:,i],n)
    return o/np.maximum(np.linalg.norm(o,axis=1,keepdims=True),1e-12)
def rot(axis,deg):
    a=np.array(axis,float); a/=np.linalg.norm(a); t=np.radians(deg); K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]]); return np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K
def hands(P,curl,thumb,spread=0,jitter=0,seed=0):
    r=np.random.default_rng(seed); out=P.copy(); acc=np.zeros_like(P); tot=np.zeros(len(P))
    for s,S in((1,'Left'),(-1,'Right')):
        for f in('Index','Middle','Ring','Pinky','Thumb'):
            M=np.eye(4)
            for k in(1,2,3):
                n=f'{S}Hand{f}{k}'
                if n not in G: continue
                j=J[n]
                if f=='Thumb': R=rot([thumb[k-1][0]*1.0,thumb[k-1][1]*s,thumb[k-1][2]*s],thumb[k-1][3])if s>0 else rot([thumb[k-1][0],-thumb[k-1][1],-thumb[k-1][2]],thumb[k-1][3])
                else:
                    sp={'Index':1,'Middle':.3,'Ring':-.4,'Pinky':-1}[f]*spread; R=rot([0,0,1],-s*(curl[k-1]+r.normal()*jitter))
                    if k==1: R=R@rot([0,1,0],-s*sp)
                L=np.eye(4); L[:3,:3]=R; L[:3,3]=j-R@j; M=M@L; w=W0[:,G.index(n)]; acc+=w[:,None]*(P@M[:3,:3].T+M[:3,3]); tot+=w
    return out*(1-tot[:,None])+acc
SEG={'Arm':('Arm','ForeArm'),'ForeArm':('ForeArm','Hand'),'Hand':('Hand','HandMiddle1'),'UpLeg':('UpLeg','Leg'),'Leg':('Leg','Foot')}
def thin(P,sc):
    d=np.zeros_like(P)
    for s in('Left','Right'):
        for k,(a,b) in SEG.items():
            A=J[s+a]; D=J.get(s+b,A+[.1,0,0])-A; D=D/np.linalg.norm(D); q=P-A; rad=q-(q@D)[:,None]*D; d+=W0[:,G.index(s+k)][:,None]*rad*(sc[k]-1)
        w=sum(W0[:,G.index(n)] for n in G if n.startswith(s+'HandI') or n.startswith(s+'HandM') or n.startswith(s+'HandR') or n.startswith(s+'HandP')); 
    for k in('Hips','Spine','Spine1','Spine2','LeftShoulder','RightShoulder'):
        w=W0[:,G.index(k)]; y=P[:,1]; f=np.interp(y,[1.0,1.12,1.25,1.4,1.48],sc['T']); d[:,0]+=w*P[:,0]*(f-1); d[:,2]+=w*(P[:,2]+.02)*(f-1)
    n=W0[:,G.index('Neck')]; d[:,0]+=n*P[:,0]*(sc['Neck']-1); d[:,2]+=n*(P[:,2]+.0)*(sc['Neck']-1); return P+d
g=lambda P,c,s:np.exp(-(((P-np.array(c))/np.array(s))**2).sum(1)/2)
LIP=1.6262; HINGE=np.array([0,1.662,.03])
def face(P,jaw,k=1):
    N=normals(P,T); hw=W0[:,G.index('Head')]+W0[:,G.index('Neck')]; Q=P.copy(); ax=np.abs(P[:,0]+.002); S=np.stack([ax,P[:,1],P[:,2]],1)
    w=g(S,(.031,1.697,.118),(.017,.0125,.03)); Q[:,2]-=.0095*w*k                                     # sockets
    Q[:,2]+=.0035*g(S,(.030,1.7175,.125),(.02,.005,.03))*k                                            # brow ridge
    c=g(S,(.052,1.648,.085),(.018,.02,.035)); Q-=N*(.0105*c*k)[:,None]                               # cheeks
    Q+=N*(.004*g(S,(.055,1.680,.09),(.015,.007,.03))*k)[:,None]; Q-=N*(.006*g(S,(.066,1.73,.07),(.02,.02,.03))*k)[:,None]
    Q[:,2]-=.007*g(S,(0,1.655,.152),(.010,.008,.02))*k                                              # nose tip eaten back
    up=np.where(np.abs(P[:,1]-LIP)<.0035,N[:,1]>0,P[:,1]<LIP); fr=np.clip((P[:,2]-.03)/.05,0,1)
    edge=np.clip((.031-ax)/.022,0,1); soft=np.clip((LIP+.012-P[:,1])/.024,0,1); low=np.clip((P[:,1]-1.545)/.035,0,1)*np.clip(hw*1.5,0,1)
    jw=(edge*up+(1-edge)*soft)*np.clip((P[:,2]-.0)/.07,0,1)*low; R=rot([1,0,0],jaw); q=(Q-HINGE)@R.T+HINGE; Q=Q+(q-Q)*jw[:,None]
    lips=np.clip((.030-ax)/.012,0,1)*(P[:,2]>.112)*np.exp(-((P[:,1]-LIP)/.0075)**2); Q[:,1]+=np.where(up,-1,1)*.006*lips*k; Q[:,2]-=.0035*lips*k
    return Q
FIST=dict(curl=(74,98,58),thumb=((1,0,0,38),(0,1,-.6,-18),(0,.8,-1,48)))
CLAW=dict(curl=(16,34,30),thumb=((1,.2,0,-14),(0,1,0,14),(0,1,0,20)),spread=9,jitter=9)
# the film's builds: a broad, thick-necked monk, stocky dead, and an abbot like a wall
BULK={'monk':{'Arm':1.14,'ForeArm':1.10,'Hand':1.0,'UpLeg':1.04,'Leg':1.02,'T':[1.0,1.02,1.10,1.17,1.12],'Neck':1.18},'ninja':{'Arm':1.0,'ForeArm':1.0,'Hand':1.0,'UpLeg':1.0,'Leg':1.0,'T':[.98,.98,1.02,1.06,1.05],'Neck':1.05},'villager':{'Arm':.94,'ForeArm':.95,'Hand':1.0,'UpLeg':.98,'Leg':.97,'T':[1.0,1.0,1.0,1.0,1.0],'Neck':1.0},'butcher':{'Arm':1.50,'ForeArm':1.42,'Hand':1.22,'UpLeg':1.26,'Leg':1.24,'T':[1.42,1.56,1.52,1.40,1.24],'Neck':1.55},'dead':{'Arm':.97,'ForeArm':.95,'Hand':1.05,'UpLeg':.95,'Leg':.95,'T':[1.0,1.0,1.04,1.08,1.06],'Neck':1.06},'boss':{'Arm':1.36,'ForeArm':1.3,'Hand':1.16,'UpLeg':1.2,'Leg':1.2,'T':[1.2,1.22,1.26,1.3,1.2],'Neck':1.42}}
def square(P): # wide jaw, strong chin, straight heavy brow
    S=np.stack([np.abs(P[:,0]+.002),P[:,1],P[:,2]],1); Q=P.copy(); s=np.sign(P[:,0]+.002)
    Q[:,0]+=s*(.0075*g(S,(.055,1.625,.05),(.018,.022,.035))+.0035*g(S,(.026,1.595,.10),(.014,.014,.03))); Q[:,1]-=.004*g(S,(0,1.590,.115),(.03,.014,.03)); Q[:,2]+=.0045*g(S,(0,1.592,.125),(.022,.012,.03))+.0035*g(S,(.028,1.716,.125),(.024,.006,.03)); return Q
def body(kind):
    if kind in('monk','ninja'): return square(thin(hands(P0,**FIST),BULK[kind]))
    if kind=='villager': return thin(hands(P0,curl=(18,22,14),thumb=((1,.2,0,-4),(0,1,0,8),(0,1,0,8))),BULK[kind])
    P=hands(P0,**FIST) if kind=='butcher' else hands(P0,**CLAW,seed=3)
    P=thin(P,BULK[kind])
    return face(P,15 if kind=='dead' else 10)
if __name__=='__main__':
    np.savez(H+'_view.npz',**{k:body(k) for k in('monk','dead','boss')},T=T)
