"""Judges a finished mp4 from its own pixels and audio: A/V sync per hit, judder, duplicate frames, visual pops."""
import sys, json, subprocess, numpy as np, cv2
V=sys.argv[1]; J=json.load(open('build/judge.json')); W,H=480,270
raw=subprocess.run(['ffmpeg','-loglevel','error','-i',V,'-vf',f'scale={W}:{H}:flags=area','-pix_fmt','rgb24','-f','rawvideo','-'],capture_output=True).stdout
F=np.frombuffer(raw,np.uint8).reshape(-1,H,W,3); n=len(F); print('frames',n)
au=np.frombuffer(subprocess.run(['ffmpeg','-loglevel','error','-i',V,'-ac','1','-ar','48000','-f','f32le','-'],capture_output=True).stdout,np.float32)
# --- impact seen on screen: the frame where the stroke under the sled lights up fastest
vis=[];aud=[]
for h in J['hits']:
    k=h['f']/40*60; cx,cy=int(h['x']*W),int(h['y']*H)
    a=max(0,int(k)-7); seg=[]
    for i in range(a,min(n,a+16)):
        # follow the world point as the camera moves
        c0=J['cam'][min(n-1,int(round(k)))]; c=J['cam'][min(n-1,i)]; dx=(c0[0]-c[0])*c[2]/1920*W; dy=(c0[1]-c[1])*c[2]/1080*H
        x,y=int(cx+dx),int(cy+dy); r=F[i,max(0,y-5):y+6,max(0,x-9):x+10].astype(float); seg.append(r.reshape(-1,3).mean(0) if r.size else np.zeros(3))
    seg=np.array(seg); d=np.abs(np.diff(seg,axis=0)).sum(1); j=int(np.argmax(d))+1; vis.append(((a+j)/60-h['f']/40)*1000)
    t=int(h['f']/40*48000); w=au[max(0,t-3400):t+4800]; e=np.sqrt(np.convolve(np.diff(w,prepend=0)**2,np.ones(240)/240,'same')); le=np.log(e+1e-5); g=le[240:]-le[:-240]; aud.append((np.argmax(g)+120-min(t,3400))/48)
vis=np.array(vis);aud=np.array(aud); d=vis-aud
print('visual impact vs score, ms: median %.0f, p5 %.0f, p95 %.0f, |err|>34ms: %d/%d'%(np.median(vis),*np.percentile(vis,[5,95]),(abs(vis)>34).sum(),len(vis)))
print('visual minus audible onset, ms: median %.0f  IQR %.0f..%.0f'%(np.median(d),*np.percentile(d,[25,75])))
# --- judder: flow of the picture between frames
g=[cv2.cvtColor(f,cv2.COLOR_RGB2GRAY) for f in F]; diff=np.array([np.abs(g[i].astype(np.int16)-g[i-1]).mean() for i in range(1,n)])
dup=[i for i in range(60,n-120) if diff[i-1]<.02]; print('duplicate frames:',len(dup))
med=np.array([np.median(diff[max(0,i-6):i+7]) for i in range(len(diff))]); pop=np.where((diff>med*2.2)&(diff>4))[0]
ht=np.array([h['f']/40 for h in J['hits']]); print('visual pops (frame change >2.2x neighbours):',[(round(p/60,2),round(float(diff[p]),1)) for p in pop])
win=cv2.createHanningWindow((W,H),cv2.CV_32F); res=[]
for i in range(300,n-200,1):
    if i%4: continue
    (x1,y1),r1=cv2.phaseCorrelate(np.float32(g[i-1]),np.float32(g[i]),win); (x2,y2),r2=cv2.phaseCorrelate(np.float32(g[i]),np.float32(g[i+1]),win)
    if min(r1,r2)>.25: res.append((i,np.hypot(x2-x1,y2-y1)*4))
r=np.array(res); print('frame-to-frame change of picture motion, 1080p px: p50 %.2f p95 %.2f p99 %.2f (n=%d)'%(*np.percentile(r[:,1],[50,95,99]),len(r)))
