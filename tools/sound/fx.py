# Everything that isn't an engine: knocks, tyres, horns, animals and signals. Expects the recordings as mono 44.1 kHz wavs in src/ (see get.py).
import numpy as np,scipy.signal as S,os
from track import load,SR
rng=np.random.default_rng(23); T=lambda s:np.arange(int(s*SR))/SR
def bp(x,lo,hi,o=2): return S.sosfiltfilt(S.butter(o,[lo,min(hi,21000)],'band',fs=SR,output='sos'),x)
def hp(x,f,o=2): return S.sosfiltfilt(S.butter(o,f,'high',fs=SR,output='sos'),x)
def lp(x,f,o=2): return S.sosfiltfilt(S.butter(o,f,'low',fs=SR,output='sos'),x)
def fade(x,a=.004,b=.03): x=x.copy(); n,m=int(a*SR),int(b*SR); x[:n]*=np.linspace(0,1,n)**2 if n else 1; x[-m:]*=np.linspace(1,0,m)**2; return x
def cut(n,s,e,a=.012,b=.06,h=0): x=load(n)[int(s*SR):int(e*SR)]; x=hp(x,h) if h else x; return fade(x,a,b)
def mix(L,*P):   # (signal, at seconds, gain)
    y=np.zeros(int(L*SR))
    for x,t,g in P: i=int(t*SR); x=x[:len(y)-i]; y[i:i+len(x)]+=x*g
    return y
nm=lambda x,p=.9:x/abs(x).max()*p
def room(x,s=.25,g=.12,bright=3500):   # a little outdoor slap and tail, so nothing sounds pasted on
    n=int(s*SR); ir=rng.normal(size=n)*np.exp(-np.arange(n)/SR/(s/5)); ir=lp(ir,bright); ir[:int(.012*SR)]=0; ir/=np.sqrt((ir**2).sum()); w=S.fftconvolve(np.r_[x,np.zeros(n)],ir)[:len(x)+n]; return np.r_[x,np.zeros(n)]+g*w*3
def modes(L,F,dec,amp,jit=0): 
    t=T(L); y=np.zeros(len(t))
    for f,d,a in zip(F,dec,amp): y+=a*np.sin(2*np.pi*f*t+rng.uniform(0,6.28))*np.exp(-t/d)
    return y
def metal(L,lo,hi,n,d0=.12,tilt=.8):
    F=np.exp(rng.uniform(np.log(lo),np.log(hi),n)); return modes(L,F,d0*(300/F)**.35*rng.uniform(.4,1.6,n),rng.uniform(.3,1,n)*(F/lo)**-tilt)
def burst(L,lo,hi,d,at=.001): t=T(L); return bp(rng.normal(size=len(t)),lo,hi)*np.exp(-t/d)*np.minimum(1,t/at)
def thump(f0,f1,d,L=.4): t=T(L); f=f1+(f0-f1)*np.exp(-t/.02); return np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t/d)*np.minimum(1,t/.002)
def debris(L,n,lo=1500,hi=8000,start=.08):
    y=np.zeros(int(L*SR))
    for _ in range(n):
        t=start+rng.exponential(L*.22); 
        if t<L-.12: c=metal(.1,lo,hi,5,.02,.2); i=int(t*SR); y[i:i+len(c)]+=c*rng.uniform(.15,1)*np.exp(-t/(L*.45))
    return y
OUT={}
def put(n,x,peak=.9): x=x-x.mean(); OUT[n]=fade(nm(x,peak),.0005,.04)
# ---- knocks: body panels, plastic and a low thud
for k in range(3):
    b=mix(.95,(thump(110,48,.09),0,1.1),(burst(.5,120,900,.06),0,.9),(metal(.6,170,2600,46,.11),.003,.085),(burst(.35,1200,7000,.035),.002,.5),(metal(.4,240,3200,24,.07),.05+.03*k,.05),(debris(.85,16+4*k),0,.07)); put(f'crash{k}',room(np.tanh(b*1.5),.3,.1))
    s=mix(.45,(thump(140,70,.045),0,.8),(burst(.3,200,1600,.03),0,.8),(metal(.35,260,3000,26,.06),.002,.06),(burst(.2,1500,6000,.015),.001,.35)); put(f'bump{k}',room(np.tanh(s*1.4),.2,.08),.8)
    sc=mix(.6,(bp(rng.normal(size=int(.5*SR)),900,5200)*np.interp(T(.5),[0,.03,.3,.5],[0,1,.6,0])*(.6+.4*np.sign(np.sin(2*np.pi*(70+20*k)*T(.5)))),0,.5),(metal(.5,500,4200,20,.12,.3),0,.05),(thump(120,60,.05),0,.7),(burst(.2,200,1400,.03),0,.6)); put(f'scrape{k}',room(np.tanh(sc*1.3),.2,.08),.8)
    p=mix(.55,(thump(95,42,.06),0,1.),(burst(.2,90,500,.03),0,.8),(thump(85,46,.05),.085+.012*k,.75),(burst(.2,150,900,.025),.085+.012*k,.5),(metal(.25,420,2600,14,.035),.004,.035),(metal(.25,500,3000,12,.03),.1+.02*k,.03)); put(f'pothole{k}',np.tanh(p*1.4),.9)
# soft hits: coat and jacket thump, and straw
for k in range(2):
    t=mix(.4,(thump(120,62,.05),0,1),(burst(.25,150,1100,.03,.003),0,.7),(burst(.3,900,4200,.06,.006),.01,.16)); put(f'thud{k}',t,.85)
    n=int(.7*SR); g=np.zeros(n); 
    for _ in range(900): i=int(min(n-40,rng.gamma(1.6,.09)*SR)); g[i:i+30]+=rng.normal(size=30)*rng.uniform(.2,1)
    st=mix(.8,(bp(g,1400,8500),0,.9),(burst(.5,300,1500,.09,.004),0,.6),(thump(100,55,.07),0,.9)); put(f'straw{k}',st,.8)
    d=mix(1.1,(metal(1.,150,3400,60,.2,.45),0,.07),(burst(.2,300,3000,.02),0,.6),(metal(.8,190,3000,40,.16,.45),.16+.05*k,.05),(metal(.5,220,3600,30,.12,.4),.37+.07*k,.03),(debris(1.,10,900,5000),0,.05)); put(f'bin{k}',room(d,.25,.08),.8)
# money: paper flutter, no jingle
y=np.zeros(int(.75*SR))
for k in range(16): i=int(rng.uniform(0,.55)*SR); L=int(rng.uniform(.03,.09)*SR); y[i:i+L]+=bp(rng.normal(size=L+400),1800,9000)[:L]*np.hanning(L)*rng.uniform(.3,1)
put('paper',y,.5)
# letting go of a drift: valve hiss over a rising spool
t=T(.75); r=bp(rng.normal(size=len(t)),1800,8500)*np.interp(t,[0,.015,.12,.5,.75],[0,1,.5,.1,0]); w=np.sin(2*np.pi*np.cumsum(np.interp(t,[0,.3,.75],[2300,4200,3300]))/SR+.6*np.cumsum(rng.normal(size=len(t)))/300)*np.interp(t,[0,.2,.75],[0,.13,0]); put('valve',r+w+bp(rng.normal(size=len(t)),120,700)*np.interp(t,[0,.1,.5,.75],[0,.8,.2,0]),.7)
# ---- menus and race signals: soft struck bars
def bar(f,d=.35,a=1): t=T(d*3.2); return a*(np.sin(2*np.pi*f*t)*np.exp(-t/d)+.28*np.sin(2*np.pi*f*3.93*t)*np.exp(-t/(d*.22))+.08*np.sin(2*np.pi*f*9.2*t)*np.exp(-t/(d*.08)))*np.minimum(1,t/.0015)
put('tick',bar(880,.035),.45); put('ok',mix(.7,(bar(587,.12),0,1),(bar(880,.16),.085,1)),.5); put('lap',mix(1.3,(bar(784,.25),0,1),(bar(1175,.32),.11,.9)),.55)
def lamp(f,d): t=T(d+.12); e=np.interp(t,[0,.004,d,d+.12],[0,1,.85,0]); return (np.sin(2*np.pi*f*t)+.35*np.sin(2*np.pi*2*f*t)+.12*np.sin(2*np.pi*3*f*t))*e
put('count',lamp(440,.16),.5); put('go',lamp(880,.5),.55)
put('finish',mix(2.6,*[(bar(f,.5),.13*k,1-.05*k) for k,f in enumerate((523,659,784,1047))],(bar(523,.9),.62,.6),(bar(784,.9),.62,.6),(bar(1319,.7),.62,.5)),.6)
# ---- animals
for k,(n,s,e) in enumerate((('sheep',.52,1.72),('sheep',5.5,7.2),('cattle',99.15,100.0),('cattle',127.5,128.5),('cattle',107.2,108.25))): put(f'sheep{k}',cut(n,s,e,.02,.09,150),.8)
for k,(s,e,q) in enumerate(((107.2,108.25,.46),(83.33,84.4,.44))):
    x=cut('cattle',s,e,.03,.1,120); n=int(len(x)/q); g=1+.10*np.sin(np.pi*np.linspace(0,1,n))**1.0; pos=np.cumsum(g); pos*=(len(x)-1)/pos[-1]; y=np.interp(pos,np.arange(len(x)),lp(x,9000)); y=bp(y,70,2600); tt=np.linspace(0,1,n); y*=np.interp(tt,[0,.12,.75,1],[0,1,.85,0]); put(f'cow{k}',room(y,.35,.08,1500),.85)
for k,(n,s,e) in enumerate((('gull1',.05,3.1),('gull1',6.25,7.35),('gull1',7.85,9.0))): put(f'gull{k}',cut(n,s,e,.03,.1,500),.8)
for k,(s,e) in enumerate(((1.3,3.5),(6.7,9.2),(13.7,16.1),(21.5,23.8))): put(f'bird{k}',cut('blackbird',s,e,.03,.15,1000),.7)
# the Wilhelm scream: all six takes of it from the 1951 session
for k,(s,e) in enumerate(((13.86,14.95),(16.64,17.75),(22.68,23.62),(27.23,28.45),(30.73,32.0),(34.49,35.75))): put(f'scream{k}',cut('wilhelm',s,e,.004,.12,120),.8)
# ---- horns: a held middle to loop, start and end as recorded
def steady(n,s,e,f): return load(n)[int(s*SR):int(e*SR)]
def hold(n,s0,e0,ls,le,L,h=200,x=.03):   # one press of the horn, its steady middle repeated (joined where the wave matches) to last L seconds
    y=hp(load(n),h); head=y[int(s0*SR):int(le*SR)]; w=int(x*SR); lo=int(ls*SR); hi=int(le*SR); ref=y[hi-w:hi]; c=[np.dot(ref,y[lo+i:lo+i+w])/np.linalg.norm(y[lo+i:lo+i+w]) for i in range(int(.012*SR))]; lo+=int(np.argmax(c)); out=head
    f=np.sqrt(np.linspace(0,1,w)); g=np.sqrt(np.linspace(1,0,w))
    while len(out)<L*SR: m=y[lo:hi]; o=out[-w:]*(1-np.linspace(0,1,w))+m[:w]*np.linspace(0,1,w); out=np.r_[out[:-w],o,m[w:]]
    tail=y[hi-w:int(e0*SR)]; out=out[:len(out)]; return fade(np.r_[out[:-w],out[-w:]*np.linspace(1,0,w)+tail[:w]*np.linspace(0,1,w),tail[w:]],.003,.05)
put('horn_polo',room(hold('horn',.5,1.0,.60,.70,.5),.2,.05),.8); put('horn_van',room(hold('horn2cv',8.52,9.2,8.65,9.0,.55),.2,.05),.7); put('horn_old',room(hold('hornnsu',2.82,3.6,2.95,3.35,.55),.2,.05),.7)
# the garage's big horn: a truck's pair of air horns (reeds through a flared bell)
def air(f,d):
    t=T(d+.18); v=f*(1-.05*np.exp(-t/.03))*(1+.002*np.sin(2*np.pi*5.5*t)); ph=np.cumsum(v)/SR; y=sum(np.sin(2*np.pi*k*ph+k*.7)*k**-.75*np.exp(-((k*f-1100)/1700)**2) for k in range(1,28) if k*f<9000); return y*np.interp(t,[0,.025,d,d+.18],[0,1,.95,0])*(1+.04*lp(rng.normal(size=len(t)),60)*8)
put('horn_big',room(np.tanh(.8*nm(mix(1.75,*[(air(f,.18 if k<4 else .75)+air(f*1.26,.18 if k<4 else .75),.2*k,1) for k,f in enumerate((311,370,415,370,466))]))*1.4),.4,.1),.8)
# ignition: the Lada's starter and first bark
put('start',cut('ladago',4.6,6.3,.01,.5,40),.8)
# ================= loops (made in the frequency domain, so they join up exactly)
def cn(L,shape):   # circular noise with a given loudness curve in dB
    n=int(L*SR); f=np.fft.rfftfreq(n,1/SR); X=np.fft.rfft(rng.normal(size=n)); g=np.interp(np.log2(np.maximum(f,1)),np.log2([s[0] for s in shape]),[s[1] for s in shape]); X*=10**(g/20); X[0]=0; y=np.fft.irfft(X,n); return y/np.sqrt((y**2).mean())
def slow(L,f): n=int(L*SR); k=np.fft.rfftfreq(n,1/SR); X=np.fft.rfft(rng.normal(size=n)); X[(k>f)|(k==0)]=0; y=np.fft.irfft(X,n); return y/y.std()
LOOP={}
def lput(n,x,r=.13): x=x/np.sqrt((x**2).mean())*r; LOOP[n]=np.clip(x,-.95,.95)
L=3.2; n=int(L*SR); sq=np.zeros(n)
for f0,a in ((742,1),(828,.8),(1010,.55)):   # rubber sticking and slipping: a few wandering squeals, never quite in tune
    cyc=round(f0*L); dev=slow(L,7)*16+slow(L,40)*5; ph=2*np.pi*(cyc*np.arange(n)/n+np.cumsum(dev-dev.mean())/SR); am=np.clip(.75+.3*slow(L,5)+.18*slow(L,45),0.05,2); sq+=a*am*(np.sin(ph)+.45*np.sin(2*ph+.5)+.3*np.sin(3*ph+1)+.12*np.sin(4*ph))
lput('skid',sq/sq.std()*.75+cn(L,[(20,-40),(300,-8),(900,0),(2600,-3),(6000,-12),(16000,-34)])*(.42+.1*slow(L,30)))
lput('road',cn(3.6,[(20,-24),(45,-6),(110,0),(320,-5),(800,-9),(1500,-14),(4000,-27),(12000,-44)])*(1+.1*slow(3.6,12)))
g=np.zeros(int(3*SR)); K=5200; ix=rng.integers(0,len(g),K); 
for i in ix: d=rng.integers(20,110); np.add.at(g,(i+np.arange(d))%len(g),rng.normal(size=d)*np.exp(-np.arange(d)/(d/4))*rng.pareto(2.2)*.4)
X=np.fft.rfft(g); f=np.fft.rfftfreq(len(g),1/SR); X*=10**(np.interp(np.log2(np.maximum(f,1)),np.log2([20,200,900,2800,7000,15000]),[-40,-10,0,2,-6,-20])/20); g=np.fft.irfft(X,len(g)); g=np.tanh(g/g.std()*.6)/.6; lput('grass',g/g.std()*.55+cn(3,[(20,-20),(50,0),(140,-2),(400,-12),(1500,-26),(8000,-40)])*(1+.3*slow(3,14))*.9)
lput('air',cn(4,[(20,-30),(90,-6),(250,0),(700,-3),(1600,-9),(4000,-18),(12000,-36)])*(1+.16*slow(4,3)))
b=cn(2.6,[(20,-22),(55,0),(160,1),(420,-4),(1100,-10),(3000,-16),(9000,-28)]); lput('roar',np.tanh(b*(1+.35*slow(2.6,28))*.9)+.18*cn(2.6,[(20,-60),(2500,-30),(3300,0),(3900,0),(5000,-30),(9000,-60)]))
w=cn(9,[(20,-40),(120,-6),(300,0),(700,-4),(1500,-12),(4000,-26),(12000,-44)]); lput('wind',w*np.clip(1+.45*slow(9,.5),.25,3),.1)   # (a breeze, coming and going)
# a middle to the low hits (tyre slap, suspension, coat), so phones and laptop speakers have something to play
for k in range(3):
    x=OUT[f'pothole{k}']; j=.085+.012*k; m=mix(len(x)/SR,(nm(burst(.2,260,1300,.028)),.001,.95),(nm(metal(.25,420,2600,14,.035)),.004,.38),(nm(burst(.2,280,1500,.024)),j,.68),(nm(metal(.25,500,3000,12,.03)),j+.015,.3)); put(f'pothole{k}',np.tanh((x+m[:len(x)])*1.1),.92)
for k in range(2):
    x=OUT[f'thud{k}']; m=mix(len(x)/SR,(nm(burst(.25,260,1200,.035,.002)),0,.75),(nm(burst(.3,900,3600,.05,.005)),.012,.14)); put(f'thud{k}',np.tanh((x+m[:len(x)])*1.1),.88)
if __name__=='__main__':
    for k,v in OUT.items(): np.save(f'fx/{k}.npy',v.astype(np.float32))
    for k,v in LOOP.items(): np.save(f'fx/L_{k}.npy',v.astype(np.float32))
    print(len(OUT),'one-shots',round(sum(map(len,OUT.values()))/SR,1),'s;',len(LOOP),'loops')
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
    N=[k for k in OUT if k[-1] not in '1234']+['L_'+k for k in LOOP]; fig,ax=plt.subplots(6,7,figsize=(24,17))
    for a,k in zip(ax.flat,N):
        x=LOOP[k[2:]] if k[:2]=='L_' else OUT[k]; f,t,Z=S.spectrogram(S.resample_poly(x,1,3),SR/3,nperseg=512,noverlap=400); a.pcolormesh(t,f,10*np.log10(Z+1e-12),vmin=-95,vmax=-40,cmap='magma'); a.set_title(k)
    plt.tight_layout(); plt.savefig('fx.png',dpi=48)
