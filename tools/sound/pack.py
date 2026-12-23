"""Lays every clip end to end in three mp3s and writes clips.js. usage: pack.py <game's sound folder>"""
import numpy as np,sys,os,subprocess,scipy.signal as S
from scipy.io import wavfile
from track import SR,load
import fx
DEST=sys.argv[1]; MARK=.1; PAD=.07
one=dict(fx.OUT); loops=dict(fx.LOOP); ex=lambda n:os.path.exists(f'src/{n}.wav')
from fx import *
def events(n,th=9,mn=.12,h=.02):
    x=load(n); k=int(h*SR); e=20*np.log10(np.sqrt((x[:len(x)//k*k].reshape(-1,k)**2).mean(1))+1e-7); fl=np.median(e); on=e>fl+th; o=[]; i=0
    while i<len(on):
        if on[i]:
            j=i
            while j<len(on) and on[j:j+5].any(): j+=1
            if (j-i)*h>=mn: o.append((i*h,(j-i)*h,float(e[i:j].max()),float(fl)))
            i=j
        i+=1
    return o
def seamless(x,L,w=.6):   # a stretch of a real recording made to loop, by fading its end into its start
    n=int(L*SR); m=int(w*SR); y=x[:n].copy(); a=np.linspace(0,1,m); y[:m]=y[:m]*np.sqrt(a)+x[n:n+m]*np.sqrt(1-a); return y
if ex('scrap'):   # real scrap metal in the crashes, a real cupboard door in the knocks
    E=sorted([e for e in events('scrap',7,.1)],key=lambda e:-e[2]); print('scrap',[(round(a,2),round(b,2),round(c)) for a,b,c,d in E[:14]])
    for k in range(3):
        s,l=E[k%len(E)][:2]; r_=hp(load('scrap')[int(max(0,s-.01)*SR):int((s+min(1.1,max(l,.5)))*SR)],160); r_=fade(nm(r_),.002,.25); one[f'crash{k}']=nm(mix(1.35,(one[f'crash{k}'],0,1),(r_,.012,.55)))
if ex('cabinet'):
    E=sorted(events('cabinet',7,.05),key=lambda e:-e[2]); print('cabinet',[(round(a,2),round(b,2),round(c)) for a,b,c,d in E[:14]])
    for k in range(3):
        s,l=E[k%len(E)][:2]; r_=fade(nm(hp(load('cabinet')[int(max(0,s-.005)*SR):int((s+.4)*SR)],140)),.001,.2); one[f'bump{k}']=nm(mix(.62,(one[f'bump{k}'],0,1),(r_,.004,.4)),.8); 
        if k<2: one[f'bin{k}']=nm(mix(1.35,(one[f'bin{k}'],0,1),(r_,.0,.8)),.8)
sp=nm(mix(1.5,(thump(90,38,.12),0,1),(burst(.9,250,2600,.16,.01),0,1),(burst(1.2,1200,8000,.3,.05),.04,.45)))
if ex('splash'):
    E=sorted(events('splash',6,.15),key=lambda e:-e[2]); print('splash',[(round(a,2),round(b,2),round(c)) for a,b,c,d in E[:10]]); s=E[0][0]; r_=load('splash')[int(max(0,s-.03)*SR):int((s+1.5)*SR)]; sp=nm(mix(1.7,(sp,0,.8),(fade(nm(r_),.004,.4),.02,1)))
one['splash']=fade(sp,.001,.2)
if ex('penguin'):
    E=sorted(events('penguin',9,.25),key=lambda e:-e[2]); print('penguin',[(round(a,2),round(b,2),round(c)) for a,b,c,d in E[:10]])
    for k in range(2): s,l=E[k][:2]; one[f'penguin{k}']=nm(cut('penguin',max(0,s-.03),s+min(l+.1,1.6),.02,.1,250),.8)
if ex('cheer'): one['cheer']=nm(fade(load('cheer')[int(.0*SR):int(7.*SR)],.15,2.2),.7)
lp_=lambda x,r=.13:np.clip(x/np.sqrt((x**2).mean())*r,-.95,.95)
if ex('pebble'): loops['sea']=lp_(seamless(hp(load('pebble'),280,3)[int(4.5*SR):],17,1.5),.1)
if not ex('cheer') or not ex('pebble'): print('*** some recordings still missing')
ct=lambda n:n.startswith(('gull','penguin','horn_old','bin'))
G={'fx':dict(url='sound/fx.mp3'),'donegal':dict(url='sound/donegal.mp3',map='donegal'),'capetown':dict(url='sound/capetown.mp3',map='capetown')}
def where(n):
    if n.startswith('e_'): return 'capetown' if n.split('_')[1] in('beetle','lada') else 'donegal'
    if n.startswith(('sheep','cow','bird','straw','horn_polo','horn_van','paper')): return 'donegal'
    if n.startswith(('penguin','horn_old','bin')): return 'capetown'
    return 'fx'
items={'L_'+k:(v,1) for k,v in loops.items()}; items|={k:(v,0) for k,v in one.items() if k!='start'}
for f in sorted(os.listdir('loops')):
    if f.startswith('F_'): _,n,h=f[:-4].split('_'); items[f'e_{n}_{h}']=(np.load('loops/'+f).astype(float),1)
buf={g:[np.zeros(int(.35*SR))] for g in G}; pos={g:int(.35*SR) for g in G}; clips={}
for g in G: buf[g][0][int(MARK*SR)]=.95; buf[g][0][int(MARK*SR)+1]=-.5
for n in sorted(items):
    x,loop=items[n]; g=where(n)
    if loop: p=int(PAD*SR); y=np.r_[x[-p:],x,x[:p]]; a=pos[g]+p
    else: y=x; a=pos[g]
    clips[n]=[g,round(a/SR,6),round(len(x)/SR,6)]; y=np.r_[y,np.zeros(int(.05*SR))]; buf[g].append(y); pos[g]+=len(y)
os.makedirs(DEST,exist_ok=True); tot=0
for g in G:
    y=np.concatenate(buf[g]); wavfile.write('pack.wav',SR,(np.clip(y,-1,1)*32767).astype(np.int16)); subprocess.run(['ffmpeg','-v','error','-y','-i','pack.wav','-c:a','libmp3lame','-q:a','5' if g=='fx' else '5','-ac','1','-map_metadata','-1',f'{DEST}/{g}.mp3'],check=True); s=os.path.getsize(f'{DEST}/{g}.mp3'); tot+=s; print(g,round(len(y)/SR,1),'s',s//1024,'KB')
print('total',tot//1024,'KB',len(clips),'clips')
with open(DEST+'/clips.js','w',encoding='utf8',newline='\n') as f:
    f.write("// made by tools/sound/pack.py: which file each clip is in, where it starts and how long it lasts (seconds). L_ and e_ clips loop.\n")
    f.write("export const MARK = %s;   // where the click that lines each file up is\nexport const FILES = {\n"%MARK+''.join("  %s: { url: '%s'%s },\n"%(g,d['url'],", map: '%s'"%d['map'] if 'map' in d else '') for g,d in G.items())+"};\nexport const CLIPS = {\n"+''.join("  %s: ['%s', %s, %s],\n"%(n,*c) for n,c in clips.items())+"};\n")
