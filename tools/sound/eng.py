from track import *
import sys
from scipy.io import wavfile
rng=np.random.default_rng(5)
# source stretches: (recording, start, end, lowest and highest firing rate there)
SRC={'polo':[('polo',33.3,37.2,28,70),('polo',38.3,42.8,24,90),('polo',44,46,28,70)],'micra':[('lupo',8.5,54,34,75)],
'subaru':[('subaru',270,285.6,55,190),('subaru',289,296,85,130),('subaru',302,308,75,130),('subaru',317.2,321,75,135),('subaru',323.5,333.5,115,210)],
'tractor':[('tractor',2,26,22,48)],'van':[('vanstart',11,30,17,28),('vandrive',4,37,20,42)],
'beetle':[('beetle',9.3,27.5,25,60),('beetle',28,33,38,60),('beetle',40.4,45,25,34)],'lada':[('ladastop',18.8,27.3,25,75),('ladago',10.7,14.9,52,140),('ladago',15.9,19.4,78,160)]}
LAD={'polo':[27,40,60,90,135],'micra':[27,40,60,90,135],'subaru':[28,42,64,96,145,200],'tractor':[24,36,54,80],'van':[24,36,54,82],'beetle':[27,40,60,90,130],'lada':[28,42,64,96,145]}
HP={'subaru':45}
def marks(x,s,lo,hi):
    t,f,q=track(x,lo,hi); lp=S.sosfiltfilt(S.butter(3,500,'low',fs=SR,output='sos'),x); p=[int(t[0]*SR)]; fr=[]; ok=[]
    F=lambda n:np.interp(n/SR,t,f); Q=lambda n:np.interp(n/SR,t,q)
    w=int(SR/F(p[0])); a=p[0]+int(np.argmax(abs(lp[p[0]:p[0]+w]))); p=[a]
    while p[-1]+3.2*SR/F(p[-1])<min(len(x),t[-1]*SR):
        P=SR/F(p[-1]); h=int(P*.55); c=p[-1]; e=int(P*.13); n0=int(c+P); r=lp[max(0,c-h):c+h]
        if c-h<0: p.append(n0); continue
        best=max(range(-e,e+1,2),key=lambda d:np.dot(r,lp[n0+d-h:n0+d+h])/(np.linalg.norm(lp[n0+d-h:n0+d+h])+1e-9)-0.4*(d/P)**2*10); p.append(n0+best)
    return np.array(p),np.array([F(v) for v in p]),np.array([Q(v) for v in p])
def bank(name):
    B=[]
    for n,s,e,lo,hi in SRC[name]:
        x=load(n)[int((s-.3)*SR):int((e+.3)*SR)]; x=S.sosfiltfilt(S.butter(2,HP.get(name,22),'high',fs=SR,output='sos'),x); p,f,q=marks(x,s,lo,hi); B.append((x,p,f,q))
    return B
def loop(B,F0,secs=2.0,run=16):
    N=max(48,int(round(secs*F0/run))*run); P=SR/F0; L=int(round(N*P)); P=L/N; C=[]
    for b,(x,p,f,q) in enumerate(B):
        for i in range(2,len(p)-run-3):
            g=f[i:i+run+1]; sp=np.diff(p[i-1:i+run+2])/(SR/f[i:i+run+2]); 
            if len(sp)<run or p[i-1]<SR/20 or p[i+run+1]+SR/15>len(x): continue
            seg=x[p[i]:p[i+run]]; rms=np.sqrt((seg**2).mean()); cr=abs(seg).max()/rms
            C.append((abs(np.log(g.mean()/F0))*6+abs(np.log(g[-1]/g[0]))*.8-q[i:i+run].mean()*.12+max(0,cr-5)*.5,b,i,rms))
    C.sort(key=lambda c:c[0]); best=C[0]; pick=[]
    for c in C:
        if c[0]>best[0]+1.2: break
        if all(c[1]!=o[1] or abs(c[2]-o[2])>=run*.75 for o in pick): pick.append(c)
        if len(pick)>=N//run: break
    seq=[pick[k%len(pick)] for k in range(N//run)]
    if len(pick)<N//run: rng.shuffle(seq)
    out=np.zeros(L); wsum=np.zeros(L); k=0
    for c in seq:
        x,p,f,q=B[c[1]]
        for j in range(run):
            m=p[c[2]+j]; ps=SR/f[c[2]+j]; h=int(min(ps,P*1.6)); h=max(h,int(P)); g=x[m-h:m+h] if m>=h else None
            if g is None or len(g)<2*h: k+=1; continue
            w=np.hanning(2*h); pos=(int(round(k*P))+np.arange(-h,h))%L; np.add.at(out,pos,g*w/c[3]*.1); np.add.at(wsum,pos,w); k+=1
    out/=np.maximum(wsum,.35); e=np.sqrt(S.fftconvolve(np.r_[out,out,out]**2,np.ones(int(SR*.18))/int(SR*.18),'same'))[L:2*L]; out*=(.1/np.maximum(e,.02))**.7
    return out*.1/np.sqrt((out**2).mean()),len(pick),best[0]
if __name__=='__main__':
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
    A=sys.argv[1:] or list(SRC); fig,ax=plt.subplots(len(A),1,figsize=(18,3*len(A)))
    for a,n in zip(np.atleast_1d(ax),A):
        B=bank(n); R=[]
        for f in LAD[n]:
            y,k,s=loop(B,f); np.save(f'loops/{n}_{f}.npy',y.astype(np.float32)); R.append(y); sp=abs(np.fft.rfft(y*1.0))**2; fr=np.fft.rfftfreq(len(y),1/SR); harm=sum(sp[np.argmin(abs(fr-j*f/2))] for j in range(1,60))/sp[(fr<60*f/2)].sum()
            print(n,f,'chunks',k,'score %.2f'%s,'harmonic %.2f'%harm,'centroid %d'%((sp*fr).sum()/sp.sum()),'crest %.1f'%(abs(y).max()/.1),'seam %.3f'%abs(y[0]-y[-1]),flush=True)
        y=np.concatenate(R); ff,tt,Z=S.spectrogram(S.resample_poly(y,1,8),SR/8,nperseg=1024,noverlap=768); a.pcolormesh(tt,ff,10*np.log10(Z+1e-12),vmin=-85,vmax=-35,cmap='magma',rasterized=True); a.set_ylabel(n)
    plt.tight_layout(); plt.savefig('eng.png',dpi=65)
