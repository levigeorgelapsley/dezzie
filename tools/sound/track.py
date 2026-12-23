import numpy as np,scipy.signal as S
from scipy.io import wavfile
def load(n): r,x=wavfile.read(f'src/{n}.wav'); return x.astype(np.float64)
SR=44100
def track(x,lo,hi,hop=0.03,win=0.28,H=10,jump=0.05,half=0.35):
    """firing frequency over time: harmonic sum on a whitened spectrum, smoothest path through the candidates"""
    d=10; r=SR//d; y=S.resample_poly(x,1,d); n=int(win*r); h=int(hop*r); N=16384; w=np.hanning(n)
    T=np.arange(0,len(y)-n,h); F=np.exp(np.arange(np.log(lo),np.log(hi),0.01)); fr=np.fft.rfftfreq(N,1/r); O=[]
    for t in T:
        m=np.log(abs(np.fft.rfft(y[t:t+n]*w,N))+1e-7); k=int(60/(fr[1])); m=m-S.savgol_filter(m,2*(k//2)+1,1); m=np.clip(m,-1.5,4)
        s=np.zeros(len(F))
        for j in range(1,H+1): s+=np.interp(F*j,fr,m,right=0)*j**-0.35
        for j in range(1,H): s-=half*np.interp(F*(j+.5),fr,m,right=0)*j**-0.35   # (punish an octave too low)
        O.append(s)
    O=np.array(O); P=O[0].copy(); B=[]; J=int(jump/0.01)+1; pen=np.abs(np.arange(-J,J+1))*0.25
    for o in O[1:]:
        c=np.full((2*J+1,len(F)),-1e9)
        for q in range(-J,J+1):
            a=np.roll(P,q); 
            if q>0:a[:q]=-1e9
            if q<0:a[q:]=-1e9
            c[q+J]=a-pen[q+J]
        b=c.argmax(0); B.append(b); P=c.max(0)+o
    i=int(P.argmax()); path=[i]
    for b in B[::-1]: i=i-(b[i]-J); path.append(i)
    path=np.array(path[::-1]); return T/r+win/2,F[path],O[np.arange(len(path)),path]
