"""Sky, clouds, distance haze and valley mist round the rendered mountains -> public/world/valley.webp"""
import numpy as np,os,sys; from scipy import ndimage as nd; from PIL import Image
H=os.path.dirname(os.path.abspath(__file__))+'/'; ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); z=np.load(H+'_pano.npz'); C=z['rgb'][...,:3].astype('f4')[:,::-1]; A=np.clip(z['a'].astype('f4')[:,::-1],0,1); D=z['dep'].astype('f4')[:,::-1]; h,w=A.shape; C=C/np.maximum(A,1e-3)[...,None]*(A>0)[...,None]
az=(np.arange(w)+.5)/w*2*np.pi; v=(196.7-(np.arange(h)+.5)/h*270)/190; V=v[:,None]*np.ones((1,w)); el=np.arctan(V); X=np.sin(az)[None]*np.ones((h,1)); Z=np.cos(az)[None]*np.ones((h,1)) # game axes
L3=[np.random.default_rng(s).random((64,64,64)).astype('f4') for s in range(3)]
def n3(p,o,s=0,g=.55):
    v_=0;a=1;t=0
    for i in range(o): v_=v_+a*nd.map_coordinates(L3[(s+i)%3],[(q*2**i+7.7*i)%64 for q in p],order=1,mode='grid-wrap',output='f4'); t+=a; a*=g
    return (v_/t-.5)*2
sun=np.array([-15,0,13.]); sun/=np.linalg.norm(sun); se=np.radians(38); cs=(X*sun[0]+Z*sun[2])*np.cos(el)*np.cos(se)+np.sin(el)*np.sin(se); lin=lambda c:np.array(c,'f4')
up=np.clip(np.sin(el),0,1)[...,None]; sky=lin([.66,.82,.84])+(lin([.155,.40,.62])-lin([.66,.82,.84]))*(1-np.exp(-up*3.4)); sky=sky+lin([.55,.42,.26])*(np.exp((cs-1)*5)*.45)[...,None]
# cumulus layer seen in perspective, lit from the sun side, over high thin cloud
def layer(H_,sc,seed,lo,hi,oc): 
    t=H_/np.maximum(np.sin(el)+.045,.045); px,pz=X*np.cos(el)*t/sc,Z*np.cos(el)*t/sc; wq=n3([px*.6,pz*.6,px*0+seed],3,1)*.5; f=lambda dx,dz:n3([px+wq+dx,pz-wq*.6+dz,px*0+seed*3.1],oc,seed%3); d0=f(0,0); d1=f(sun[0]*.10,sun[2]*.10); return ss(lo,hi,d0),np.clip(.62+1.5*(d0-d1)-.40*ss(lo+.10,hi+.35,d0),0,1),t
c1,l1,t1=layer(5200,5200,5,.02,.42,4); c1=c1*.34*ss(.02,.25,el)
c2,l2,t2=layer(1500,1250,2,.10,.30,7); c2=c2*ss(.045,.16,el); sky=sky+(lin([.80,.82,.85])-sky)*c1[...,None]; cc=lin([.40,.46,.55])+(lin([1.0,.955,.88])-lin([.40,.46,.55]))*l2[...,None]; cc=cc+(lin([.66,.71,.75])-cc)*(1-np.exp(-t2/16000))[...,None]; sky=sky+(cc-sky)*(c2*.92)[...,None]
# air between here and each slope
air=lin([.40,.66,.70])+(lin([.80,.70,.52])-lin([.44,.56,.68]))*(np.exp((cs-1)*2.6)*.75)[...,None]; Dm=np.where(D>0,D,3e4); y=np.sin(el)*Dm; c=C*2.15; ext=np.exp(-Dm[...,None]/lin([9500,8600,7600])); c=c*ext+air*(1-ext)
P=[X*np.cos(el)*Dm/900,y/420,Z*np.cos(el)*Dm/900]; wis=n3(P,5,2); hz=lambda yb,H_:np.exp(-np.maximum(y-yb,0)/H_); dens=(hz(-250,95)*1.0+.55*ss(.05,.5,wis)*hz(60,130))*(1+.8*wis); fog=1-np.exp(-np.clip(dens,0,None)*np.minimum(Dm,9000)/1500*.50); fc=lin([.66,.84,.85])+(lin([.98,.88,.70])-lin([.66,.84,.85]))*(np.exp((cs-1)*2.6)*.7)[...,None]; fc=fc*(1+.10*n3([X*6,V*22,Z*6],5,1))[...,None]; c=c+(fc-c)*np.clip(fog,0,1)[...,None]
img=sky+(c-sky)*A[...,None]; b=ss(-.015,-.115,V+.02*n3([X*3,V*8,Z*3],4,0)); b=np.maximum(b,ss(-.15,-.20,V)); low=lin([.62,.80,.80]); img=img+((fc*(1-ss(-.10,-.3,V))[...,None]+low*ss(-.10,-.3,V)[...,None])-img)*b[...,None]
aces=lambda x:np.clip((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0,1); im=aces(np.clip(img,0,None)**1.10*.82)**(1/2.2); g=im@lin([.3,.59,.11]); im=np.clip(g[...,None]+(im-g[...,None])*1.22,0,1); k=int(h*.012); im[:k]=im[:k].mean((0,1))+(im[:k]-im[:k].mean((0,1)))*np.linspace(0,1,k)[:,None,None]
o=Image.fromarray((im*255+np.random.default_rng(1).random(im.shape)*.9).clip(0,255).astype('u1')); o.save(sys.argv[1] if len(sys.argv)>1 else H+'../../public/world/valley.webp',quality=88); hx=lambda q:'#%02x%02x%02x'%tuple(int(x*255) for x in q); print('top',hx(im[:3].mean((0,1))),'bottom',hx(im[-3:].mean((0,1))))
