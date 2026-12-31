"""Tileable earth, forest floor, thatch, planks and mud plaster for the village and the forest -> public/world/*.webp"""
import numpy as np,os,sys; from scipy import ndimage as nd; from PIL import Image
from concurrent.futures import ProcessPoolExecutor
O=os.path.dirname(os.path.abspath(__file__))+'/../../public/world/'; S=1024
def fbm(f,o,r,g=.55,asp=(1,1)):
    v=np.zeros((S,S),'f4'); a=1; Y,X=np.meshgrid(np.arange(S),np.arange(S),indexing='ij')
    for i in range(o):
        n=(max(1,int(f*asp[0]*2**i)),max(1,int(f*asp[1]*2**i)))
        if max(n)>S//2: break
        v+=a*nd.map_coordinates(r.random(n).astype('f4'),[Y*n[0]/S,X*n[1]/S],order=1 if i>3 else 3,mode='grid-wrap'); a*=g
    return (v-v.mean())/v.std()
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def save(n,c,H,k,q=84):
    H=nd.gaussian_filter(H,.7,mode='wrap'); N=np.stack([-(np.roll(H,-1,1)-np.roll(H,1,1))*k,(np.roll(H,-1,0)-np.roll(H,1,0))*k,np.ones_like(H)],2); N/=np.linalg.norm(N,axis=2,keepdims=True); ao=np.clip(1-.35*(nd.gaussian_filter(H,6,mode='wrap')-H),.5,1.12)
    Image.fromarray((np.clip(c*ao[...,None],0,1)*255).astype('u1')).save(O+n+'.webp',quality=q); Image.fromarray(((N+1)*127.5).astype('u1')).save(O+n+'_n.webp',quality=80)
def stamp(H,C,A,n,size,shape,col,r,lift): # scatter small solid things: pebbles, fallen leaves, straws
    for i in range(n):
        s=size[0]+(size[1]-size[0])*r.random()**2; asp=shape*(.75+.5*r.random()); a=r.random()*np.pi; w=int(s*1.3)+2; cx,cy=r.integers(0,S,2); y,x=np.mgrid[-w:w+1,-w:w+1].astype('f4'); u=(x*np.cos(a)+y*np.sin(a))/s; v=(-x*np.sin(a)+y*np.cos(a))/(s*asp)
        d=u*u+v*v if shape>.5 else np.abs(v)/np.maximum(1-u*u,1e-3)**1.1+(np.abs(u)>1)*9; k=ss(1.02,.82,d); iy=(cy+np.arange(-w,w+1))%S; ix=(cx+np.arange(-w,w+1))%S; ii=np.ix_(iy,ix); c=np.array(col[r.integers(len(col))])*(.72+.5*r.random()); lit=1+.14*(-u*np.cos(a)-v*np.sin(a)) if shape>.5 else 1-.25*np.exp(-(v/.12)**2)
        C[ii]=C[ii]*(1-k[...,None])+(c*np.asarray(lit)[...,None])*k[...,None]; H[ii]=np.maximum(H[ii]*(1-k)+(H[ii]*.35+lift*s*np.sqrt(np.clip(1-np.minimum(d,1),0,1)))*k,H[ii]*(1-k)+.0)
        sh=ss(1.5,1.0,(u-.25)**2+(v-.35)**2 if shape>.5 else d*.7)*(1-k)*.32; C[ii]*=1-sh[...,None]
def dirt():
    r=np.random.default_rng(1); b=fbm(3,6,r); m=fbm(14,5,r,.6); f=fbm(90,3,r,.8); H=.7*b+.5*m+.22*f; C=np.array([.46,.36,.25])*(1+.09*b+.07*m+.07*f)[...,None]; C=C*(1-.18*ss(.3,1.6,fbm(5,4,r))[...,None]*[.8,1,1.15]); stamp(H,C,None,620,(2.5,15),.8,[(.50,.45,.38),(.42,.38,.33),(.56,.50,.42)],r,.10); stamp(H,C,None,260,(8,22),.05,[(.58,.48,.27),(.42,.33,.18)],r,.02); save('dirt',C,H,.75)
def litter():
    r=np.random.default_rng(2); b=fbm(4,6,r); f=fbm(80,3,r,.8); H=.7*b+.2*f; C=np.array([.23,.185,.12])*(1+.12*b+.10*f)[...,None]; mo=ss(.3,1.5,fbm(4,5,r))[...,None]; C=C*(1-mo*.8)+np.array([.20,.25,.09])*(1+.15*f)[...,None]*mo*.8; stamp(H,C,None,2300,(14,34),.10,[(.52,.43,.24),(.42,.33,.17),(.33,.25,.13),(.45,.42,.22),(.60,.52,.32)],r,.035); stamp(H,C,None,90,(4,13),.8,[(.40,.38,.34)],r,.10); save('litter',C,H,.8)
def thatch():
    r=np.random.default_rng(3); g=fbm(90,3,r,.7,(.05,1)); g2=fbm(200,2,r,.7,(.03,1)); warp=fbm(5,4,r); Y=np.arange(S)[:,None]; rows=6; ph=((Y+warp*9+fbm(60,2,r,.6,(.1,1))*7)*rows/S)%1; H=1.1*g+.5*g2+2.6*ss(0,1,ph); C=np.array([.50,.40,.24])*(1+.17*g+.10*g2+.06*warp)[...,None]*(1-.50*ss(.12,.0,ph)-.16*ss(1,.4,ph)*0)[...,None]; C=C*(1-ss(.4,1.7,fbm(4,5,r))[...,None]*[.22,.18,.10]); save('thatch',C,H,.55)
def planks():
    r=np.random.default_rng(4); n=8; w=S/n; X=np.arange(S)[None]; Y=np.arange(S)[:,None]; id_=(X//w).astype(int); d=np.minimum(X%w,w-X%w); t=r.random((n,3)); warp=fbm(4,4,r,.5,(.5,1))*6; g=np.zeros((S,S),'f4'); base=fbm(120,3,r,.75,(.025,1)); g=base; ring=np.sin((X%w/w-.5)*24*(1+.5*t[id_,0])+fbm(3,4,r,.5,(1.2,1))*3.2); H=.55*g+.25*ring+2.2*ss(0,6,d); C=np.array([.40,.29,.19])*(1+.10*g+.07*ring+(t[id_,1]-.5)*.34)[...,None]*(1-.62*ss(4.5,0,d+0*Y))[...,None]; C=C*(1-ss(.5,1.8,fbm(6,4,r))[...,None]*[.16,.13,.05]); save('planks',C,H,.55)
def plaster():
    r=np.random.default_rng(5); b=fbm(3,6,r); m=fbm(18,5,r,.6); f=fbm(120,2,r,.8); cr=np.abs(fbm(5,5,r,.6)); crack=(1-ss(0,.035,cr))*ss(-.2,.8,fbm(3,3,r)); off=ss(1.0,1.25,fbm(4,6,r,.6)); H=.4*b+.35*m+.15*f-1.6*crack-1.8*off; C=np.array([.70,.62,.49])*(1+.045*b+.04*m+.03*f)[...,None]; C=C*(1-.42*crack)[...,None]; C=C*(1-off[...,None])+np.array([.47,.35,.23])*(1+.10*m+.08*f)[...,None]*off[...,None]; stamp(H,C,None,420,(6,20),.05,[(.62,.52,.32),(.50,.40,.25)],r,.02); save('plaster',C,H,.55)
if __name__=='__main__':
    with ProcessPoolExecutor(5) as p: fs=[p.submit(f) for f in(dirt,litter,thatch,planks,plaster)]; [f.result() for f in fs]
    im=[np.asarray(Image.open(O+n+'.webp').resize((380,380))) for n in('dirt','litter','thatch','planks','plaster')]; Image.fromarray(np.concatenate(im,1)).save(sys.argv[1])
