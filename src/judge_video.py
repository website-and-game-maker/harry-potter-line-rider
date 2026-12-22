"""Judges the finished mp4 from its own pixels and sound.
The sled deck is the only brown thing on screen, so its place is read from every frame and compared with the simulation.
Once picture and simulation are known to agree, a landing is a kink in the sled's path, and it should coincide with a note."""
import sys, json, subprocess, numpy as np
V=sys.argv[1]; J=json.load(open('build/judge.json')); W,H=960,540; cam=np.array(J['cam'])
pr=json.loads(subprocess.run(['ffprobe','-v','error','-show_entries','stream=codec_type,width,height,r_frame_rate,duration','-of','json',V],capture_output=True).stdout)['streams']; print(*[tuple(s.values()) for s in pr],sep='\n')
p=subprocess.Popen(['ffmpeg','-loglevel','error','-i',V,'-vf',f'scale={W}:{H}:flags=area','-pix_fmt','rgb24','-f','rawvideo','-'],stdout=subprocess.PIPE,bufsize=W*H*12)
pos=[];same=[];prev=None;yy,xx=np.mgrid[0:H,0:W]
while True:
    b=p.stdout.read(W*H*3)
    if len(b)<W*H*3: break
    f=np.frombuffer(b,np.uint8).reshape(H,W,3); s=f.astype(np.int16); m=((s[...,0]-s[...,2])>45)&((s[...,1]-s[...,2])>22)
    w=m*(s[...,0]-s[...,2]).astype(np.float32); t=w.sum(); pos.append((float((w*xx).sum()/t),float((w*yy).sum()/t)) if t>200 else (np.nan,np.nan))
    if prev is not None: same.append(np.abs(s[::2,::2]-prev).max()<6)
    prev=s[::2,::2].copy()
n=len(pos); pos=np.array(pos)*2; print('frames',n,'| sled not found in',int(np.isnan(pos).any(1).sum()),'| repeated frames:',[i/60 for i,q in enumerate(same) if q and i<n-1][:12],sum(same))
C=cam[:n]; w=np.stack([(pos[:,0]+1-960)/C[:,2]+C[:,0],(pos[:,1]+1-540)/C[:,2]+C[:,1]],1); S=np.array(J['sled'])[:n]
# does each video frame show the moment it should? slide the simulated path against the one seen in the pixels
ok=~np.isnan(w).any(1); i=np.arange(n); move=np.hypot(*np.gradient(S,axis=0).T); fast=ok&(move>2)
err=lambda lag:np.hypot(*[w[:,k]-np.interp(i-lag,i,S[:,k]) for k in (0,1)]); lags=np.arange(-2,2.01,.05); best=lags[np.argmin([np.median(err(l)[fast]) for l in lags])]; e=err(0)
print('picture vs simulation: lag %.2f frames; sled seen within %.1f units of its simulated place (p50 %.1f, moving %.1f per frame)'%(best,np.nanmax(e[fast]),np.median(e[fast]),np.median(move[fast])))
a=np.zeros((n,2)); a[1:-1]=S[2:]-2*S[1:-1]+S[:-2]
au=np.frombuffer(subprocess.run(['ffmpeg','-loglevel','error','-i',V,'-ac','1','-ar','48000','-f','f32le','-'],capture_output=True).stdout,np.float32)
kick=np.hypot(a[:,0],a[:,1]-.175/2.25); O=range(-6,9); prof={o:[] for o in O}; aud=[]
for h in J['hits']:
    k=round(h['f']*1.5)
    if h.get('air'):
        for o in O: prof[o].append(kick[min(n-1,k+o)])
    t=int(h['f']*1200); s=au[max(0,t-3400):t+4800]; e=np.sqrt(np.convolve(np.diff(s,prepend=0)**2,np.ones(240)/240,'same')); le=np.log(e+1e-5); g=le[240:]-le[:-240]; aud.append((np.argmax(g)+120-min(t,3400))/48)
m={o:float(np.nanmedian(v)) for o,v in prof.items()}; top=max(m,key=m.get)
print('median jolt of the sled around its %d landings, by video frame from the note (1 frame = 16.7 ms):'%len(prof[0]),' '.join('%d:%.2f'%q for q in m.items()))
print('strongest jolt %.0f ms after the written note; audible onset %.0f ms after it (median, IQR %.0f..%.0f)'%(top/60*1000,np.median(aud),*np.percentile(aud,[25,75])))
