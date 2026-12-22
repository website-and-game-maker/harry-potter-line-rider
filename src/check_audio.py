"""Does the mixed audio really sound each melody note on its frame, at its pitch, above the accompaniment?"""
import json, numpy as np, soundfile as sf
from scipy.signal import stft
s=json.load(open('build/score.json')); x,sr=sf.read('build/music.wav'); m=x.mean(1)
hop=120; f,t,Z=stft(m,sr,nperseg=2048,noverlap=2048-hop,boundary=None,padded=False); M=np.abs(Z); t0=1024/sr
off=[];pit=[];secs={}
for h in s['hits']:
    T=h['f']/40; base=440*2**((h['p']-69)/12)
    # energy in the note's own harmonics (any octave used by the arrangement)
    bands=[np.argmin(abs(f-base*k)) for k in (1,2,4) if base*k<9000]
    e=sum(M[b-1:b+2].sum(0) for b in bands); k=np.searchsorted(t,T); seg=np.diff(np.log(e[max(0,k-16):k+22]+1e-5)); seg=np.convolve(seg,[.25,.5,.25],'same')
    j=int(np.argmax(seg))+max(0,k-16); off.append((t[min(j,len(t)-1)]-T)*1000)
    k2=np.searchsorted(t,T+.07); near=sum(M[b-1:b+2,k2].max() for b in bands)/len(bands); alt=np.median([M[np.argmin(abs(f-base*2**(d/12)*2)),k2] for d in (-3.5,-2.5,-1.5,1.5,2.5,3.5)])
    pit.append(near/alt); secs.setdefault(h['sec'],[]).append((off[-1],near/alt))
off=np.array(off); print('note onset minus frame time, ms: median %.1f  p10 %.1f  p90 %.1f'%(np.median(off),*np.percentile(off,[10,90])))
for k,v in secs.items(): v=np.array(v); i=next(z for z in s['sections'] if z['name']==k); a,b=int(i['t0']/40*sr),int(i['t1']/40*sr); print(f"{k:8s} n={len(v):3d} onset {np.median(v[:,0]):6.1f} ms  melody/background {np.median(v[:,1]):5.1f}x  rms {20*np.log10(np.sqrt((m[a:b]**2).mean())):.1f} dB")
