"""Renders each instrument stem with FluidSynth, places it in a synthesised concert hall, and masters to build/music.wav."""
import json, subprocess, glob, os, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np, soundfile as sf
from scipy.signal import fftconvolve, butter, sosfilt, sosfiltfilt
SR=48000; SF=os.environ.get('SOUNDFONT','/usr/share/sounds/sf3/MuseScore_General_Full.sf3')
score=json.load(open('build/score.json')); LEN=int((score['frames']/40+3)*SR)
rng=np.random.default_rng(3)
#            level dB, pan (-1 left), reverb send, highpass
MIX=dict(celesta=(0,-.18,.42,180),glock=(-9,.3,.5,400),harp=(-3,-.45,.42,60),strings=(-5,0,.45,70),trem=(-5,.1,.5,50),
  pizz=(-3,.25,.4,60),violins=(-1,-.4,.42,170),viola=(-6,.18,.42,110),cello=(-5,.42,.4,60),cb=(-3,.5,.3,28),
  horn=(-2,-.25,.55,70),trumpet=(-6,.28,.5,150),trombone=(-7,.38,.48,60),tuba=(-8,.42,.42,35),timp=(-3,.05,.5,30),
  flute=(-5,-.08,.5,200),oboe=(-6,.08,.45,200),clarinet=(-7,-.12,.45,120),bassoon=(-3,.14,.45,60),choir=(-4,0,.65,120),perc=(-4,0,.45,30))
def render(m):
    o=m[:-4]+'.wav'
    subprocess.run(['fluidsynth','-ni','-q','-R','0','-C','0','-g','0.5','-r',str(SR),'-O','float','-T','wav','-F',o,SF,m],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    return o
mids=sorted(glob.glob('build/stems/*.mid'))
if '--mix-only' not in sys.argv:
    with ThreadPoolExecutor(4) as ex: list(ex.map(render,mids))
def hall(T=2.3):
    n=int(T*1.5*SR); t=np.arange(n)/SR; out=np.zeros((n,2))
    for lo,hi,rt,g in ((30,250,1.15,.8),(250,1000,1.05,1),(1000,3500,.9,.85),(3500,8000,.55,.5),(8000,15000,.32,.22)):
        sos=butter(2,[lo,hi],'bandpass',fs=SR,output='sos')
        out+=g*sosfilt(sos,rng.standard_normal((n,2)),axis=0)*np.exp(-6.91*t/(T*rt))[:,None]
    out*=np.clip(t/.035,0,1)[:,None]**1.5
    out/=np.sqrt((out**2).sum()/2)
    for k in range(14):
        d=int((.011+.006*k+rng.uniform(0,.004))*SR); out[d,k%2]+=.16*.86**k*rng.choice([-1,1])
    pre=int(.018*SR); return np.vstack([np.zeros((pre,2)),out])
IR=hall()
dry=np.zeros((LEN,2)); send=np.zeros((LEN,2)); stats={}
def place(x,name):
    lv,pan,rv,hp=MIX[name]
    x=sosfilt(butter(2,hp,'highpass',fs=SR,output='sos'),x,axis=0)
    a=np.abs(x).max(1); act=a>a.max()*.05
    rms=np.sqrt((x[act]**2).mean()) if act.any() else 1
    x=x/max(rms,1e-6)*.05*10**(lv/20)
    m=x.mean(1); sd=(x[:,0]-x[:,1])/2; th=(pan+1)*np.pi/4
    return np.stack([m*np.cos(th)*1.41+sd*.6,m*np.sin(th)*1.41-sd*.6],1),rv
for m in mids:
    name=os.path.basename(m)[:-4]; x,_=sf.read(m[:-4]+'.wav',always_2d=True)
    y=np.zeros((LEN,2)); n=min(LEN,len(x)); y[:n]=x[:n]
    y,rv=place(y,name); dry+=y*(1-rv*.35); send+=y*rv
for c in json.load(open('build/cymswell.json')):     # rolled suspended cymbal
    n=int(c['d']/40*SR); t=np.linspace(0,1,n); nz=rng.standard_normal((n+SR//2,2))
    nz=sosfilt(butter(2,[2500,14000],'bandpass',fs=SR,output='sos'),nz,axis=0)
    env=np.concatenate([t**2.6,np.exp(-np.arange(SR//2)/(SR*.12))]); s=int(c['t']/40*SR)
    y=nz*env[:,None]*.075*c['v']/110; e=min(LEN,s+len(y)); dry[s:e]+=y[:e-s]; send[s:e]+=y[:e-s]*.5
wet=np.stack([fftconvolve(send[:,c],IR[:,c])[:LEN] for c in (0,1)],1)
mix=dry+wet*.8
# air + a little warmth, then a gentle bus compressor and look-ahead limiter
hi=sosfilt(butter(1,6500,'highpass',fs=SR,output='sos'),mix,axis=0); mix+=.25*hi
env=np.sqrt(sosfiltfilt(butter(1,3,'lowpass',fs=SR,output='sos'),(mix**2).mean(1)).clip(1e-9))
thr=.11; g=np.where(env>thr,(env/thr)**(-.42),1); mix*=g[:,None]
quiet=np.where(env<.045,(env.clip(.004)/.045)**(-.22),1); mix*=quiet[:,None]
from scipy.ndimage import minimum_filter1d, uniform_filter1d
def limit(x,c):
    pk=np.abs(x).max(1); need=np.minimum(1,c/np.maximum(pk,1e-9)); w=int(.006*SR)
    return x*uniform_filter1d(minimum_filter1d(need,w*2+1),w)[:,None]
fade=np.ones(LEN); f=int(3.2*SR); fade[-f:]=np.cos(np.linspace(0,np.pi/2,f))**1.5; mix*=fade[:,None]
gain=1.0
for _ in range(4):
    y=limit(mix*gain,.84); sf.write('build/music.wav',y,SR,subtype='PCM_24')
    r=subprocess.run(['ffmpeg','-hide_banner','-nostats','-i','build/music.wav','-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True).stderr
    I=float(r.split('Integrated loudness:')[1].split('I:')[1].split('LUFS')[0]); gain*=10**((-14.5-I)/20)
    if abs(I+14.5)<.3: break
print('LUFS',I); print(r.split('Summary:')[1])
