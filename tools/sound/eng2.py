import numpy as np,scipy.signal as S,sys,os
from eng import LAD,SR
rng=np.random.default_rng(11)
C=np.array([31.5*2**(k/2) for k in range(18)]); C=C[C<12000]   # half-octave bands
# the way each exhaust is tuned: cylinders, pipe length (m), silencer cutoff, resonance, how rough, how much of the layer, unevenness of the beat
CAR={'polo':dict(cyl=3,pipe=2.9,lp=850,g=.62,rough=.16,mix=1.5,odd=.0),'micra':dict(cyl=4,pipe=2.5,lp=1000,g=.58,rough=.14,mix=1.4,odd=.02),'subaru':dict(cyl=4,pipe=2.2,lp=1300,g=.7,rough=.2,mix=1.7,odd=.10),
'tractor':dict(cyl=4,pipe=1.3,lp=900,g=.5,rough=.22,mix=1.1,odd=.02),'van':dict(cyl=4,pipe=2.7,lp=800,g=.55,rough=.2,mix=1.15,odd=.02),'beetle':dict(cyl=4,pipe=.9,lp=2200,g=.6,rough=.26,mix=1.25,odd=.05),'lada':dict(cyl=4,pipe=2.4,lp=1200,g=.62,rough=.2,mix=1.4,odd=.03)}
GEN=np.interp(np.log2(C),np.log2([30,60,120,250,500,1000,2000,4000,8000,12000]),[-10,-4,-2,-4,-7,-11,-16,-23,-32,-40])   # a car heard from a few metres behind
def bandlev(y):
    P=abs(np.fft.rfft(y))**2; f=np.fft.rfftfreq(len(y),1/SR); return np.array([10*np.log10(P[(f>=c/2**.25)&(f<c*2**.25)].sum()+1e-9) for c in C])
def eq(y,db):
    f=np.fft.rfftfreq(len(y),1/SR); g=np.interp(np.log2(np.maximum(f,1)),np.log2(C),db); g[f<20]=-60; return np.fft.irfft(np.fft.rfft(y)*10**(g/20),len(y))
def level(y,amt=.85):
    """evens out how each band wanders through the loop (circular, so the join stays clean)"""
    n=2048; L=len(y); Y=np.r_[y[-8*n:],y,y[:8*n]]; f,t,Z=S.stft(Y,SR,nperseg=n,noverlap=n*3//4); G=np.ones(Z.shape); prev=None; B=[]
    for c in C: 
        m=(f>=c/2**.25)&(f<c*2**.25); m=m if m.any() else (abs(f-c)==abs(f-c).min()); e=(abs(Z[m])**2).mean(0); e=np.convolve(np.pad(e,6,'edge'),np.hanning(13)/np.hanning(13).sum(),'valid'); B.append(np.clip(-5*np.log10(e/ e.mean()+1e-6)*2*amt,-10,14))
    B=np.array(B); D=np.array([np.interp(np.log2(np.maximum(f,1)),np.log2(C),B[:,k]) for k in range(B.shape[1])]).T
    _,o=S.istft(Z*10**(D/20),SR,nperseg=n,noverlap=n*3//4); return o[8*n:8*n+L]
def exhaust(L,N,p):
    """firing pulses through a pipe and silencer; everything wraps round so the loop has no seam"""
    P=L/N; cy=1+rng.normal(0,p['rough']*.55,p['cyl']); off=rng.normal(0,.012,p['cyl'])+p['odd']*np.array([1,-1]*4)[:p['cyl']]*(p['cyl']%2==0)
    y=np.zeros(L); no=rng.normal(size=L); d=int(min(.02*SR,P*1.3)); t=np.arange(d)/SR; pu=(1-np.exp(-t/.0009))*np.exp(-t/.0032)*np.hanning(2*d)[d:]; nz=(1-np.exp(-t/.0006))*np.exp(-t/.0045)*np.hanning(2*d)[d:]
    for k in range(N):
        a=max(.3,cy[k%p['cyl']]*(1+rng.normal(0,p['rough']*.5))); i=(int(round((k+off[k%p['cyl']]+rng.normal(0,.006))*P))+np.arange(d))%L; np.add.at(y,i,a*(pu+.33*nz*no[i]))
    f=np.fft.rfftfreq(L,1/SR); w=2j*np.pi*f; T=2*p['pipe']/480; lp=1/(1+1j*f/1800); H=1/(1+p['g']*lp*np.exp(-w*T)); H2=1/(1-.35*lp*np.exp(-w*T*.37)); M=1/(1+1j*f/p['lp'])/(1+(1j*f/(p['lp']*2.6))); R=(1j*f/90)/(1+1j*f/90)
    return np.fft.irfft(np.fft.rfft(y)*H*H2*M*R,L)
def build(n):
    p=CAR[n]; Y=[np.load(f'loops/{n}_{f}.npy').astype(float) for f in LAD[n]]; X=np.log2(np.array(LAD[n],float)); E=np.array([bandlev(y)-10*np.log10((y**2).sum()*len(y)/2) for y in Y])
    own=E.mean(0); w=.6 if n=='subaru' else .35; out=[]
    fit=np.array([np.polyval(np.polyfit(X,E[:,b],1) if len(X)>2 else [0,own[b]],X) for b in range(len(C))]).T; sl=np.clip((fit-own),-6,6)
    for k,(f,y) in enumerate(zip(LAD[n],Y)):
        tgt=(1-w)*(own+sl[k])+w*(GEN+ (X[k]-X.mean())*np.interp(np.log2(C),[5,8,11,14],[-1.5,0,2.2,3])); y=level(y); 
        for _ in range(2): y=eq(y,np.clip(tgt-(bandlev(y)-10*np.log10((y**2).sum()*len(y)/2)),-24,24))
        y/=np.sqrt((y**2).mean()); N=int(round(len(y)/SR*f)); e=exhaust(len(y),N,p); e=eq(e,np.interp(np.log2(C),[4.9,6,9,14],[2,0,0,3])); e/=np.sqrt((e**2).mean())
        z=y+p['mix']*e; z=z/np.sqrt((z**2).mean())*.12; z=np.tanh(z*1.6)/1.6; out.append(z); np.save(f'loops/F_{n}_{f}.npy',z.astype(np.float32))
        P=abs(np.fft.rfft(z))**2; fr=np.fft.rfftfreq(len(z),1/SR); m=fr<3000; hb=np.zeros(len(fr),bool)
        for j in range(1,int(3000/(f/p['cyl']*1))): hb|=abs(fr-j*f/1)<1.1
        en=np.sqrt(S.fftconvolve(np.r_[z,z]**2,np.ones(4410)/4410,'same'))[4410:-4410]
        print(n,f,'len %.2f'%(len(z)/SR),'tonal %.2f'%(P[hb].sum()/P[m].sum()),'centroid %d'%((P*fr).sum()/P.sum()),'crest %.1f'%(abs(z).max()/np.sqrt((z**2).mean())),'wobble %.1f dB'%(20*np.log10(en.max()/en.min())))
    return out
if __name__=='__main__':
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
    A=list(CAR); fig,ax=plt.subplots(len(A),1,figsize=(18,2.5*len(A)))
    for a,n in zip(ax,A):
        y=np.concatenate(build(n)); ff,tt,Z=S.spectrogram(S.resample_poly(y,1,8),SR/8,nperseg=1024,noverlap=768); a.pcolormesh(tt,ff,10*np.log10(Z+1e-12),vmin=-80,vmax=-32,cmap='magma',rasterized=True); a.set_ylabel(n)
    plt.tight_layout(); plt.savefig('eng2.png',dpi=65)
