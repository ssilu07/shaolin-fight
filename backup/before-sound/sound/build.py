"""Voices and blows, built from scratch: python build.py -> public/snd/bank.bin (16 bit, 24 kHz).
Shouts use a glottal pulse train through moving formants. Pitch paths, lengths and tone balance were measured from the reference film; none of its audio is used."""
import numpy as np, scipy.signal as sg, json, os
H=os.path.dirname(os.path.abspath(__file__)); SR=48000; OUT=24000; R=np.random.default_rng(11); BANK={}
ramp=lambda pts,n:np.interp(np.linspace(0,1,n),*zip(*pts))
def lp(x,f,o=2): return sg.sosfilt(sg.butter(o,f,fs=SR,output='sos'),x)
def hp(x,f,o=2): return sg.sosfilt(sg.butter(o,f,'high',fs=SR,output='sos'),x)
def bp(x,a,b,o=2): return sg.sosfilt(sg.butter(o,[a,b],'band',fs=SR,output='sos'),x)
def reson(x,F,Bw,G,blk=240):
    """Parallel formants whose centre, width and level move in time. F,Bw,G: lists of per-sample curves."""
    y=np.zeros(len(x))
    for f,b,g in zip(F,Bw,G):
        z=np.zeros(2)
        for i in range(0,len(x),blk):
            r=np.exp(-np.pi*b[i]/SR); c=2*r*np.cos(2*np.pi*f[i]/SR); a0=(1-r)*np.sqrt(1-2*r*np.cos(4*np.pi*f[i]/SR)+r*r)
            s,z=sg.lfilter([a0],[1,-c,r*r],x[i:i+blk],zi=z); y[i:i+blk]+=s*g[i]
    return y
def glottis(f0,rough=0,sub=0,oq=.55,jit=.012,shim=.06):
    """Derivative of the flow through the folds. rough: chaotic periods, sub: every other pulse weaker (a growl)."""
    n=len(f0); src=np.zeros(n); opened=np.zeros(n); t=0.; k=0
    while t<n-2:
        T=SR/f0[int(t)]*(1+R.normal()*(jit+rough*.13)); A=(1+R.normal()*(shim+rough*.35))*(1-(sub if k%2 else 0)); m=int(max(6,T)); i=int(t); u=np.arange(m)/T
        o=np.where(u<oq*.7,np.sin(np.pi*u/(oq*.7*2))**2,np.where(u<oq,np.cos(np.pi*(u-oq*.7)/(oq*.3*2)),0)); j=min(n-i,m); src[i:i+j]+=np.diff(o,prepend=0)[:j]*A*T; opened[i:i+j]=o[:j]; t+=max(6,T); k+=1
    return src,opened
V=dict(a=(850,1250,2650,3500,4300),A=(760,1150,2500,3400,4200),i=(330,2250,2950,3600,4400),e=(560,1850,2600,3500,4300),o=(520,900,2450,3300,4100),u=(380,820,2300,3200,4000))
def voice(dur,f0,vow,amp,h=.06,breath=.12,rough=0,sub=0,drive=1.6,size=1.,tilt=5200,gains=(1,.85,.55,.4,.2),wide=1.):
    """f0, amp: [(place 0..1, value)]. vow: [(place, vowel)]. h: seconds of breath before the folds catch. size<1 is a bigger throat."""
    n=int(dur*SR); F0=ramp(f0,n)*(1+.012*np.sin(np.arange(n)/SR*2*np.pi*6.5+R.random()*6)); w=lp(R.normal(size=n),30); F0*=1+w/(abs(w).max()+1e-9)*(.02+.06*rough)
    s,o=glottis(F0,rough,sub); nz=hp(R.normal(size=n),700); on=np.clip((np.arange(n)/SR-h*.55)/(.018+h*.4),0,1)
    x=lp(s,tilt)*on*.9+nz*(breath*(.25+.9*o)+rough*.25*o)*.55+nz*.55*np.clip(1-np.arange(n)/SR/max(h,.001),0,1)*(h>.01)
    F=[ramp([(p,V[v][k]*size) for p,v in vow],n) for k in range(5)]; Bw=[np.full(n,b*wide) for b in(110,130,190,260,340)]; G=[np.full(n,g) for g in gains]
    y=reson(x,F,Bw,G)+.05*x; y*=ramp(amp,n); y/=abs(y).max()+1e-9; y=np.tanh(y*drive*(1+rough))/np.tanh(drive*(1+rough)); return hp(y,110)
def room(x,wet=.13,t=.38,pre=.012,dark=4200):
    n=int(t*3*SR/2); ir=R.normal(size=n)*np.exp(-np.arange(n)/SR*6.9/t); ir=lp(ir,dark); ir[:int(pre*SR)]=0; ir/=np.sqrt((ir**2).sum()); y=np.concatenate([x,np.zeros(n//2)]); return y+wet*sg.fftconvolve(y,ir)[:len(y)]
def eq(x,env,k=.7,cap=9):
    """Pull the tone balance towards a measured one (dB in 250 Hz steps from 250 Hz up)."""
    f=np.fft.rfftfreq(len(x),1/SR); S=np.fft.rfft(x); own=np.array([20*np.log10(np.sqrt((abs(S[(f>=a)&(f<a+250)])**2).mean())+1e-9) for a in range(250,250+250*len(env),250)]); own-=own.max(); g=np.clip((np.array(env)-own)*k,-cap,cap); g-=g.mean(); return np.fft.irfft(S*10**(np.interp(f,375+250*np.arange(len(env)),g)/20),len(x))
def add(name,x,peak=.9,fade=.02):
    x=np.asarray(x,float); e=np.where(abs(x)>abs(x).max()*.004)[0][-1]+1; x=x[:e]; k=min(len(x),int(fade*SR)); x[-k:]*=np.linspace(1,0,k)**2; x=sg.resample_poly(x,1,2); BANK.setdefault(name,[]).append(x/abs(x).max()*peak)
# ---------- the monk: short, high, thrown from the belly ----------
E_A=[-5,-9,0,-14,-9,-12,-18,-14,-18,-14,-16,-22,-18,-22,-22,-24,-32]; E_B=[-2,-5,0,-7,-3,-5,-8,-12,-11,-11,-13,-18,-16,-21,-26,-27,-34]; E_C=[0,-12,-13,-11,-8,-20,-31,-24,-21,-15,-23,-31,-32,-25,-21,-24,-33]; E_E=[0,-5,-5,-7,-6,-13,-21,-17,-12,-17,-19,-21,-18,-15,-16,-21,-25]
SH=[(0,.25),(.12,.9),(.55,1),(.8,.75),(1,0)]
kiai=[(.30,[(0,430),(.12,456),(.45,412),(.8,372),(1,330)],[(0,'a'),(1,'A')],E_A,.05,.05),  # HAA
 (.36,[(0,335),(.25,369),(.6,436),(.82,459),(1,425)],[(0,'i'),(.22,'e'),(.42,'a'),(1,'a')],E_B,.015,.12), # YAAH, climbing
 (.19,[(0,445),(.35,425),(.7,360),(1,290)],[(0,'e'),(.3,'A'),(1,'o')],E_C,.03,0),       # HUP
 (.23,[(0,376),(.35,438),(.75,412),(1,350)],[(0,'i'),(.25,'a'),(1,'A')],E_C,.03,.04),     # HYA
 (.34,[(0,405),(.3,390),(.7,325),(1,262)],[(0,'a'),(.6,'A'),(1,'o')],E_E,.045,.10),       # HAAH, falling
 (.20,[(0,400),(.5,392),(1,325)],[(0,'e'),(1,'e')],E_C,.05,0),                              # HEH
 (.26,[(0,350),(.4,470),(1,390)],[(0,'u'),(.3,'a'),(1,'a')],E_A,.02,.06)]                   # WAH
for d,f,v,env,h,ro in kiai: add('kiai',room(eq(voice(d,f,v,SH,h=h,rough=ro,drive=2.0),env)))
for d,f,v in((.62,[(0,330),(.2,400),(.6,470),(.85,455),(1,350)],[(0,'i'),(.12,'e'),(.25,'a'),(1,'a')]),(.55,[(0,360),(.3,445),(.7,430),(1,280)],[(0,'a'),(.7,'a'),(1,'A')])): add('kiaiBig',room(eq(voice(d,f,v,[(0,.2),(.1,.8),(.45,1),(.8,.85),(1,0)],h=.03,rough=.18,drive=2.6),E_B),.2,.6))
for d,f,v in((.24,[(0,300),(.2,330),(1,190)],'A'),(.20,[(0,270),(.3,285),(1,170)],'o'),(.30,[(0,340),(.15,365),(1,200)],'e')): add('pain',room(voice(d,f,[(0,v),(1,'o')],[(0,.5),(.1,1),(.5,.6),(1,0)],h=.012,rough=.22,breath=.3,drive=1.8)))
add('strain',room(voice(.75,[(0,190),(.4,235),(.8,250),(1,215)],[(0,'u'),(.5,'e'),(1,'e')],[(0,0),(.15,.7),(.6,1),(1,0)],h=.01,rough=.45,sub=.3,breath=.2)))
add('fallen',room(voice(1.05,[(0,360),(.2,390),(.6,270),(1,150)],[(0,'a'),(.5,'A'),(1,'o')],[(0,.4),(.08,1),(.5,.7),(1,0)],h=.03,rough=.25,breath=.3),.25,.8))
# ---------- the dead: torn folds, two throats at once ----------
G_=[-2,-1,0,-4,-9,-12,-15,-20,-21,-15,-15,-21,-24,-27,-25,-27,-29]; Z_=[0,-3,-1,-2,-3,-4,-7,-9,-12,-9,-10,-11,-15,-16,-18,-21,-20]
def corpse(d,f,vow,amp,rough=.7,sub=.5,size=.92,env=G_,low=.5,breath=.35,trem=23,**k):
    a=voice(d,f,vow,amp,h=0,rough=rough,sub=sub,size=size,breath=breath,drive=2.4,wide=1.35,**k); b=voice(d,[(p,q*low) for p,q in f],vow,amp,h=0,rough=min(1,rough*1.2),sub=.6,size=size*.88,breath=.2,drive=2.5,wide=1.3); t=np.arange(len(a))/SR; g=1-.34*(.5+.5*np.sin(2*np.pi*trem*t+3*lp(R.normal(size=len(t)),4)*40)); return eq((a+.75*b)*g,env,.8,11)
for d,f0,f1,v in((.75,112,150,'oAo'),(1.05,95,82,'uoA'),(.62,127,176,'AeA'),(.9,140,105,'eAu'),(1.2,88,120,'uAo'),(.5,150,130,'Aoo')): add('groan',room(corpse(d,[(0,f0),(.55,f1),(1,f0*.8)],[(0,v[0]),(.5,v[1]),(1,v[2])],[(0,0),(.18,.7),(.6,1),(1,0)]),.18,.5),.8)
for d,pk in((.62,540),(.5,470),(.72,590)): add('shriek',room(corpse(d,[(0,pk*.72),(.25,pk),(.6,pk*.86),(1,pk*.6)],[(0,'e'),(.3,'a'),(1,'A')],[(0,.2),(.2,.75),(.65,1),(1,0)],rough=.62,sub=.35,size=.98,env=Z_,low=.25,breath=.6,tilt=8000),.2,.5))
for d,f0 in((.26,210),(.22,165),(.32,240),(.24,185)): add('gasp',room(corpse(d,[(0,f0*1.25),(.2,f0*1.35),(1,f0*.6)],[(0,'a'),(1,'o')],[(0,.7),(.1,1),(.5,.5),(1,0)],rough=.55,env=Z_)),.85)
for d,f0 in((.95,230),(1.2,175),(.8,280)): add('die',room(corpse(d,[(0,f0*1.2),(.15,f0*1.35),(.5,f0*.85),(1,f0*.35)],[(0,'a'),(.5,'A'),(1,'u')],[(0,.6),(.08,1),(.4,.75),(1,0)],rough=.6,env=Z_),.24,.7),.85)
# ---------- the abbot: the same, from a chest twice the size ----------
B_=[0,-4,-1,-8,-5,-7,-11,-15,-13,-12,-9,-19,-21,-24,-27,-28,-28]
for d,f in((1.7,[(0,150),(.2,225),(.55,240),(1,95)]),(1.35,[(0,205),(.3,236),(.7,180),(1,90)])): add('roar',room(corpse(d,f,[(0,'o'),(.2,'a'),(.7,'A'),(1,'o')],[(0,.1),(.12,.85),(.5,1),(1,0)],rough=.6,sub=.5,size=.74,env=B_,low=.5,trem=17),.35,1.2,dark=2800))
for d,f in((.7,98),(.55,120),(.85,84)): add('snarl',room(corpse(d,[(0,f),(.5,f*1.3),(1,f*.8)],[(0,'e'),(.5,'e'),(1,'A')],[(0,.1),(.25,.9),(.7,1),(1,0)],rough=.75,sub=.6,size=.76,env=B_,trem=26),.25,.7))
# ---------- blows ----------
T=lambda d:np.arange(int(d*SR))/SR
decay=lambda t,k,a=.0008:np.exp(-t/k)*np.clip(t/a,0,1)
def drop(d,f0,f1,k,sw=.03): t=T(d); return np.sin(2*np.pi*np.cumsum(f1+(f0-f1)*np.exp(-t/sw))/SR)*decay(t,k)
def nz(d,a,b,k,at=.0006): t=T(d); return bp(R.normal(size=len(t)),a,b)*decay(t,k,at)
def mode(d,fs,ks,gs): t=T(d); return sum(np.sin(2*np.pi*f*t+R.random()*6)*np.exp(-t/k)*g for f,k,g in zip(fs,ks,gs))
norm=lambda x:x/abs(x).max()
def mix_(*ps): n=max(int(o*SR)+len(x) for x,g,o in ps); y=np.zeros(n); [y.__setitem__(slice(int(o*SR),int(o*SR)+len(x)),y[int(o*SR):int(o*SR)+len(x)]+x*g) for x,g,o in ps]; return y
sat=lambda x,k=2.2:np.tanh(norm(x)*k)
def staff(j): f=R.uniform(.9,1.12); return mode(.2,[410*f,980*f,1720*f,2690*f,3900*f],[.030,.022,.014,.009,.006],[1,.8,.6,.4,.3]) # ash wood rings short and dry
for j in range(5): add('hit',room(sat(mix_((norm(nz(.05,1500,9500,.007)),.9,0),(norm(staff(j)),.55,.001),(drop(.24,235*R.uniform(.88,1.12),88,.055),1,.002),(norm(nz(.16,180,1100,.035)),.7,.002)),2.0),.16,.35))
for j in range(3): add('heavy',room(sat(mix_((norm(nz(.07,1200,9500,.010)),.9,0),(norm(staff(j)),.4,.001),(drop(.5,190,52,.13),1.2,.002),(norm(nz(.26,110,800,.06)),.9,.003),(norm(nz(.10,700,3200,.02)),.4,.020)),2.6),.24,.5))
for j in range(3): add('kick',room(sat(mix_((drop(.4,170*R.uniform(.9,1.1),58,.10),1.2,0),(norm(nz(.2,160,1300,.04)),.9,0),(norm(nz(.05,1800,7000,.008)),.45,0)),2.2),.18,.4))
for j in range(3): add('thud',room(sat(mix_((drop(.35,105,46,.09),1,0),(norm(nz(.22,90,700,.05)),.8,.002),(norm(nz(.3,900,4200,.07)),.13,.03),(drop(.2,90,50,.05),.45,.09+.03*j)),1.6),.14,.35),.75)
def whoosh(d,f,wd,peak=.55,rush=1.):
    n=int(d*SR); u=np.arange(n)/n; c=np.exp(-((u-peak)/.20)**2); x=R.normal(size=n); y=np.zeros(n); z1=np.zeros(4)
    for i in range(0,n,384): fc=f*(.45+.75*c[i]); s,z1=sg.lfilter(*sg.butter(2,[fc/wd,min(fc*wd,20000)],'band',fs=SR),x[i:i+384],zi=z1); y[i:i+384]=s
    return y*c**1.4*rush*np.sin(np.pi*u)**.5
for f,d in((1250,.20),(1500,.17),(1050,.23),(1750,.16)): add('swing',mix_((norm(whoosh(d,f,1.5)),1,0),(norm(whoosh(d,f*.4,1.7)),.5,0)),.55)
for f,d in((700,.34),(850,.30)): add('sweep',mix_((norm(whoosh(d,f,1.8,.6)),1,0),(norm(whoosh(d,f*.35,1.8,.6)),.8,0),(norm(whoosh(d,f*3.2,1.4,.62)),.25,0)),.65)
tw=[(norm(whoosh(.085,f,1.35,.5)),g,o) for o,f,g in((0,1700,.7),(.10,2050,.85),(.19,1500,.75),(.30,1900,1),(.41,2150,.9),(.49,1600,.8))]; add('twirl',mix_(*tw),.5) # the staff turning in the hands: two whips a turn
for j in range(3): t=T(.16); add('cloth',sg.lfilter([1],[1,-.3],bp(R.normal(size=len(t)),350,2600))*np.exp(-((t-.05)/.03)**2)*(1+.8*np.sin(2*np.pi*R.uniform(38,55)*t)),.35)
def crack(j): p=[(norm(nz(.03,1200,9000,.004)),R.uniform(.4,1),R.random()**2*.16) for _ in range(16)]; p+=[(norm(mode(.12,[620*f,1450*f,2300*f],[.02,.014,.009],[1,.7,.5])),R.uniform(.3,.8),R.random()*.35) for f in R.uniform(.8,1.7,9)]; return p
add('wood',room(sat(mix_((drop(.3,230,85,.06),1,0),*crack(0)),2.2),.18,.4)); add('wood',room(sat(mix_((drop(.3,200,75,.06),1,0),*crack(1)),2.2),.18,.4))
def splash():
    p=[(norm(nz(.5,180,1500,.12,.01)),1,0),(norm(nz(1.1,900,7500,.30,.03)),.7,.03),(drop(.3,150,55,.08),.8,0)]
    for _ in range(60): f=R.uniform(420,2100); t=T(.07); p.append((np.sin(2*np.pi*(f*t+f*3.2*t*t))*np.exp(-t/.016)*np.clip(t/.002,0,1),R.uniform(.03,.16),.08+R.random()**1.6*1.1))
    return mix_(*p)
add('splash',room(splash(),.2,.6)); add('stone',room(sat(mix_((drop(.55,120,36,.16),1.3,0),(norm(nz(.4,80,900,.09)),1,0),(norm(nz(.5,1200,6000,.10)),.25,.01)),2.6),.3,.7))
# the great bell: partials and decay read off the film, each split in two so it beats
t=T(6.0); P=[(61,.35,5),(105,.45,6),(136,.55,6),(174,1,3.4),(246,.45,4),(323,.24,2.4),(410,.22,3),(431,.3,2.6),(542,.62,3.2),(626,.33,2.4),(791,.31,1.8),(1113,.2,1.2),(1174,.26,1.2),(1330,.18,.9),(1720,.12,.6),(2240,.08,.4)]
g=sum(a*np.exp(-t*3.2/d)*(np.sin(2*np.pi*f*t)+.7*np.sin(2*np.pi*f*(1+.35/f*1.7)*t+1)) for f,a,d in P); g[:int(.012*SR)]*=np.linspace(0,1,int(.012*SR)); add('gong',room(mix_((g/abs(g).max(),1,0),(norm(nz(.12,300,3500,.02)),.45,0),(drop(.4,120,60,.1),.6,0)),.3,1.6),.95,.8)
# ---------- pack ----------
if __name__=='__main__':
    d=H+'/../../public/snd/'; os.makedirs(d,exist_ok=True); head={}; blob=[]; at=0
    for k,L in BANK.items():
        head[k]=[]
        for x in L: s=(np.clip(x,-1,1)*32767).astype('<i2'); head[k].append([at,len(s)]); blob.append(s); at+=len(s)
    j=json.dumps(dict(rate=OUT,snd=head),separators=(',',':')).encode(); j+=b' '*(-len(j)%4); open(d+'bank.bin','wb').write(len(j).to_bytes(4,'little')+j+np.concatenate(blob).tobytes()); print({k:(len(v),round(sum(len(x) for x in v)/OUT,2)) for k,v in BANK.items()},round(at*2/1024),'KB')
