"""Score for the video. Every time value is an integer number of Line Rider physics frames (1 frame = 25 ms),
so a note can be hit by the sled with zero rounding error.

Melody: John Williams, "Hedwig's Theme". Orchestration, fills, bridge, build-up and coda are this project's own.
Writes build/score.json (consumed by the track builder and renderer) and build/stems/*.mid."""
import json, os, random
import mido
random.seed(7)
FRAME_TICKS = 48               # 960 ppq @ 120bpm -> 1920 ticks/s -> 48 ticks per 25 ms frame
N = {'C':0,'C#':1,'Db':1,'D':2,'D#':3,'Eb':3,'E':4,'F':5,'F#':6,'Gb':6,'G':7,'G#':8,'Ab':8,'A':9,'A#':10,'Bb':10,'B':11}
def p(s): return N[s[:-1]] + 12*(int(s[-1])+1)
notes=[]; hits=[]; sections=[]; cc=[]

def add(inst,t,d,pitch,vel,human=0):
    j = random.uniform(-human,human) if human else 0
    notes.append(dict(i=inst,t=t+j,d=d,p=pitch,v=max(1,min(127,int(vel+(random.uniform(-4,4) if human else 0))))))
def hit(t,pitch,strength=1.0,kind='note',section=None):
    hits.append(dict(f=int(t),p=pitch,s=strength,k=kind,sec=section))
def swell(inst,t0,t1,a,b):
    n=max(2,int((t1-t0)/3))
    for k in range(n+1): cc.append((inst,t0+(t1-t0)*k/n,int(a+(b-a)*k/n)))

A = "B4 1|E5 1.5|G5 .5|F#5 1|E5 2|B5 1|A5 3|F#5 3|E5 1.5|G5 .5|F#5 1|D#5 2|F5 1|B4 5|B4 1|E5 1.5|G5 .5|F#5 1|E5 2|B5 1|D6 2|C#6 1|C6 2|G#5 1|C6 1.5|B5 .5|A#5 1|A#4 2|G5 1|E5 5"
B = "G5 1|B5 2|G5 1|B5 2|G5 1|C6 2|B5 1|A#5 2|F#5 1|G5 1.5|B5 .5|A#5 1|A#4 2|B4 1|B5 5|G5 1|B5 2|G5 1|B5 2|G5 1|D6 2|C#6 1|C6 2|G#5 1|C6 1.5|B5 .5|A#5 1|A#4 2|G5 1|E5 5"
parse=lambda s:[(p(x.split()[0]),float(x.split()[1])) for x in s.split('|')]
A,B=parse(A),parse(B)
CH={'Em':'E G B','Am':'A C E','B7':'B D# A','B':'B D# F#','G':'G B D','C':'C E G','C7':'C E A#','Fm':'F G# C','F#':'F# A# C#','F7':'F A D#','Am6':'A C F#','D#o':'D# F# A','D':'D F# A','F':'F A C','F#m':'F# A C#'}
CA=['Em','Em','Am6','D#o','Em','F7','B','B7','Em','Em','G','Fm','Am','C7','Em','Em']
CB=['Em','Em','C','F#','Em','F#','B','B7','Em','Em','G','Fm','Am','C7','Em','Em']
def tones(ch,lo,hi,tr=0):
    pcs=[(N[x]+tr)%12 for x in CH[ch].split()]
    return [m for m in range(lo,hi+1) if m%12 in pcs]
def root(ch,octv,tr=0): return N[CH[ch].split()[0]]+12*(octv+1)+tr

def melody(phrase,t0,e,parts,tr=0,sec='',strength=1.0):
    """t0 = downbeat of bar 1; the first note is a pickup before it."""
    t=t0-phrase[0][1]*e
    for k,(m,d) in enumerate(phrase):
        beat=((t-t0)/e)%3
        acc = 10 if beat==0 else (-4 if d<1 else 0)
        for inst,octv,v in parts: add(inst,t,d*e*(1.0 if d>.5 else 1.1),m+tr+12*octv,v+acc)
        hit(t,m+tr,strength*(1.15 if beat==0 else .85 if d<1 else 1),'mel',sec)
        t+=d*e
def fill(t0,e,chord,tr,parts,sec,start=2,n=3,step=1,up=True,do_hit=True):
    ts=tones(chord,76,100,tr); ts=ts if up else ts[::-1]
    for k in range(n):
        t=t0+(start+k*step)*e
        for inst,octv,v in parts: add(inst,t,e*2,ts[k%len(ts)]+12*octv,v-3*k)
        if do_hit: hit(t,ts[k%len(ts)],.7,'fill',sec)
def pad(chs,t0,e,tr,inst,lo,hi,v,bars=1):
    k=0
    while k<len(chs):
        j=k
        while j+1<len(chs) and chs[j+1]==chs[k]: j+=1
        for m in tones(chs[k],lo,hi,tr): add(inst,t0+k*3*e,(j-k+1)*3*e*1.03,m,v,.4)
        k=j+1
def section(name,t0,t1,e): sections.append(dict(name=name,t0=int(t0),t1=int(t1),e=e))

# ---------- 0. Intro: shimmer, the owl arrives ----------
t=0; e=14; bar=3*e
T=t; t1=T+5*bar
for m in (64,71,76): add('trem',T,5*bar,m,46)
swell('trem',T,T+3*bar,30,95); swell('trem',T+3*bar,t1,95,60)
add('cb',T,5*bar,40,50); swell('cb',T,T+2*bar,40,100)
for k,(b,m) in enumerate([(0,88),(1.5,95),(3,91),(4.5,100),(6,98),(7.5,95),(9,92),(10.5,88)]):
    add('harp',T+b*e,3*e,m-12,58-k,.0); add('glock',T+b*e,3*e,m,30)
section('intro',T,t1,e)
# ---------- 1. Theme A, celesta alone over held strings (parchment) ----------
T=t1; t1=T+16*bar
melody(A,T,e,[('celesta',1,92),('celesta',0,70)],sec='A1',strength=.9)
fill(T+6*bar,e,'B',0,[('harp',0,58)],'A1',2,3,do_hit=False); fill(T+14*bar,e,'Em',0,[('harp',0,58)],'A1',2,3,do_hit=False)
pad(CA,T,e,0,'strings',52,68,40); swell('strings',T,T+8*bar,60,85); swell('strings',T+8*bar,T+12*bar,85,105); swell('strings',T+12*bar,t1,105,75)
for k in range(8,16): add('cb',T+k*bar,bar*.95,root(CA[k],1),52,.3)
for k in range(8,16): add('harp',T+k*bar,bar,root(CA[k],3),50,.3)
section('A1',T,t1,e)
# ---------- 2. Theme B, pizzicato + clarinet/flute (train) ----------
T=t1; t1=T+16*bar
melody(B,T,e,[('celesta',1,88),('flute',0,74),('clarinet',-1,62)],sec='B1')
fill(T+6*bar,e,'B7',0,[('harp',0,62),('glock',0,44)],'B1',2,3,do_hit=False); fill(T+14*bar,e,'Em',0,[('harp',0,62)],'B1',2,3,up=False)
pad(CB,T,e,0,'strings',52,71,46); swell('strings',T,T+8*bar,75,90); swell('strings',T+8*bar,t1,90,112)
for k in range(16):
    add('pizz',T+k*bar,e,root(CB[k],2),74,.3)
    up=tones(CB[k],55,72)
    for q in (1,2):
        for m in up[:3]: add('pizz',T+k*bar+q*e,e*.8,m,52,.3)
    if k>=8: add('horn',T+k*bar,bar*.95,root(CB[k],3),50,.3)
section('B1',T,t1,e)
# ---------- 3. Run: strings race upward into LUMOS ----------
e=12; bar=36; T=t1; t1=T+4*bar
scale=[p(x) for x in 'E4 F#4 G4 A4 B4 C5 D#5 E5 F#5 G5 A5 B5 C6 D#6 E6 F#6 G6 A6 B6'.split()]
idx=[0,1,2,1,2,3, 2,3,4,3,4,5, 5,6,7,8,9,10, 10,11,12,13,14]
for k,i in enumerate(idx):
    tt=T+k*e//2; v=66+k*2
    add('violins',tt,8,scale[i]+12,v); add('violins',tt,8,scale[i],v-6)
    if k%2==0: add('flute',tt,8,scale[i]+12,v-6)
    hit(tt,scale[i],.55+.25*(k%3==0),'run','run')
for k in range(4):
    add('strings',T+k*bar,bar,40+[0,0,3,7][k],70); add('strings',T+k*bar,bar,52+[0,0,3,7][k],70)
    add('timp',T+k*bar,20,40,70+10*k)
swell('strings',T,t1,60,120)
for k in range(24): add('timp',T+2*bar+k*3,6,47-12+0,36+k*3)
add('cymswell',T+bar*1.5,2.5*bar,60,100)
section('run',T,t1,e)
# ---------- 4. Theme A, horns + racing strings (night, Hogwarts) ----------
def runs(chs,T,e,tr,inst,v,lo=64):
    for b,c in enumerate(chs):
        ts=tones(c,lo,lo+22,tr)
        for k in range(6):
            i=[0,1,2,3,2,1][k] if b%2==0 else [3,2,1,2,3,4][k]
            add(inst,T+(b*6+k)*e/2,e*.55,ts[min(i,len(ts)-1)]+(1 if False else 0),v+(8 if k==0 else 0),.25)
T=t1; t1=T+16*bar
melody(A,T,e,[('horn',-1,104),('horn',0,84),('celesta',1,80),('trumpet',-1,58)],sec='A2',strength=1.15)
fill(T+6*bar,e,'B',0,[('glock',0,66),('harp',0,70)],'A2',2,3,do_hit=False); fill(T+14*bar,e,'Em',0,[('glock',0,66),('harp',0,70)],'A2',2,3)
runs(CA,T,e,0,'violins',58,71); runs(CA,T,e,0,'viola',50,59)
pad(CA,T,e,0,'strings',48,67,60); swell('strings',T,T+4*bar,95,95); swell('strings',T+4*bar,t1,95,118)
for k in range(16):
    add('cb',T+k*bar,bar*.9,root(CA[k],1),78,.2); add('cello',T+k*bar,bar*.9,root(CA[k],2),74,.2)
    if k%2==0: add('timp',T+k*bar,24,40 if CA[k] in('Em','C','Am','C7','G') else 35,78)
add('perc',T,60,49,104); add('perc',T,30,36,100); add('perc',T+8*bar,60,49,84)
section('A2',T,t1,e)
# ---------- 5. Theme B, soaring strings (Great Hall -> Quidditch) ----------
T=t1; t1=T+16*bar
melody(B,T,e,[('violins',0,104),('violins',1,96),('celesta',1,70),('oboe',0,64),('flute',1,60)],sec='B2',strength=1.15)
fill(T+6*bar,e,'B7',0,[('glock',0,66),('harp',0,72)],'B2',2,3,do_hit=False); fill(T+14*bar,e,'Em',0,[('glock',0,60),('harp',0,66)],'B2',2,3,up=False)
pad(CB,T,e,0,'strings',48,67,66); swell('strings',T,t1,100,122)
pad(CB,T,e,0,'horn',52,64,58)
for k in range(16):
    r=root(CB[k],2); add('cb',T+k*bar,bar*.9,r-12,80,.2)
    ts=tones(CB[k],43,67)
    for q in range(6): add('cello',T+(k*6+q)*e/2,e*.55,ts[[0,1,2,3,2,1][q]],58+(10 if q==0 else 0),.2)
    if k%4==0: add('timp',T+k*bar,24,40,80)
    for q in (1,2): add('pizz',T+k*bar+q*e,e,ts[2]+12,56,.2)
add('perc',T,60,49,84); add('perc',T+8*bar,60,49,90)
section('B2',T,t1,e)
# ---------- 6. Dementors: original dark bridge ----------
e=14; bar=42; T=t1; t1=T+8*bar
for m in (40,41,47,52,53): add('trem',T,8*bar,m,64)
swell('trem',T,T+2*bar,40,90); swell('trem',T+2*bar,T+6*bar,90,75); swell('trem',T+6*bar,t1,75,127)
add('choir',T,4*bar,64,60); add('choir',T,4*bar,70,54); add('choir',T+4*bar,4*bar,65,66); add('choir',T+4*bar,4*bar,71,60); swell('choir',T,t1,50,115)
seq=[(0,'E5',2),(2,'A#4',1),(3,'F5',3),(6,'E5',1.5),(7.5,'G5',.5),(8,'F#5',1),(9,'C5',3),(12,'F5',1.5),(13.5,'G#5',.5),(14,'G5',1),(15,'C#5',3),(18,'B5',1.5),(19.5,'A#5',.5),(20,'A5',1),(21,'G#5',2)]
for b,n,d in seq:
    m=p(n); add('bassoon',T+b*e,d*e,m-24,88); add('horn',T+b*e,d*e,m-24,70); add('celesta',T+b*e,d*e*1.5,m+12,66)
    hit(T+b*e,m,.9 if d>=1 else .75,'dark','dark')
for k in range(8): add('timp',T+k*bar,24,40-(k%2),52+4*k); add('perc',T+k*bar,24,36,60)
section('dark',T,t1,e)
# ---------- 7. Patronus build ----------
e=12; bar=36; T=t1; t1=T+8*bar
chs=['Em','F','F#m','G','Am','B','C','D']
for k,c in enumerate(chs):
    r=root(c,4)
    if r<64: r+=12
    r0=[64,65,66,67,69,71,72,74][k]; v=76+5*k
    third=tones(c,r0+1,r0+12)[0]
    if k<7:
        for b,m,d in ((0,r0,1.5),(1.5,third,.5),(2,third-1,1)):
            tt=T+k*bar+b*e
            add('violins',tt,d*e,m+12,v); add('horn',tt,d*e,m-12,v-4); add('celesta',tt,d*e,m+12,v-10)
            if k>3: add('trumpet',tt,d*e,m,v-14)
            hit(tt,m,.9 if d>=1 else .75,'mel','build')
    else:
        for b in range(5):
            tt=T+k*bar+b*e//2; m=[74,78,81,84,86][b]
            add('violins',tt,8,m,112); add('trumpet',tt,8,m-12,92); add('horn',tt,8,m-12,100); hit(tt,m,.8,'run','build')
    pad([c],T+k*bar,e,0,'strings',48,67,60+5*k)
    add('cb',T+k*bar,bar*.95,root(c,1),84); add('trombone',T+k*bar,bar*.9,root(c,2),60+5*k)
swell('strings',T,t1,70,127)
for k in range(48): add('timp',T+4*bar+k*3,6,38+(0 if k<24 else 0),30+int(k*1.7))
add('cymswell',t1-3*bar,3*bar,60,115)
section('build',T,t1,e)
# ---------- 8. Finale: full orchestra, up a minor third, fastest ----------
e=10; bar=30; tr=3; T=t1; t1=T+16*bar
melody(A[1:],T+0,e,[],tr) if False else None
hits_before=len(hits)
FA=[(A[0][0],0.0)]+A[1:]   # pickup is covered by the build's last run
t=T
for m,d in A[1:]:
    beat=((t-T)/e)%3; acc=8 if beat==0 else 0
    for inst,o,v in (('trumpet',0,98),('horn',-1,112),('violins',1,104),('violins',0,96),('celesta',1,76),('trombone',-1,74),('glock',1,56)):
        add(inst,t,d*e,m+tr+12*o,v+acc)
    hit(t,m+tr,1.3 if beat==0 else 1.0,'mel','A3'); t+=d*e
fill(T+6*bar,e,'B',tr,[('glock',0,80),('trumpet',-1,74)],'A3',2,3,do_hit=False); fill(T+14*bar,e,'Em',tr,[('glock',0,80),('trumpet',-1,74)],'A3',2,3,do_hit=False)
runs(CA,T,e,tr,'flute',74,79); runs(CA,T,e,tr,'viola',70,62)
pad(CA,T,e,tr,'strings',48,72,78); swell('strings',T,t1,115,127); pad(CA,T,e,tr,'choir',60,76,64); swell('choir',T,t1,95,120)
for k in range(16):
    add('cb',T+k*bar,bar*.9,root(CA[k],1,tr),98); add('trombone',T+k*bar,bar*.8,root(CA[k],2,tr),84); add('tuba',T+k*bar,bar*.8,root(CA[k],1,tr)+(12 if root(CA[k],1,tr)<30 else 0),84)
    add('timp',T+k*bar,20,43 if k%4<2 else 38,92); add('perc',T+k*bar,20,36,84)
    if k%2==1: add('timp',T+k*bar+2*e,16,38,74)
for k in (0,4,8,12): add('perc',T+k*bar,60,49 if k%8==0 else 57,112)
section('A3',T,t1,e)
# ---------- 9. Cadence ----------
e=12; bar=36; T=t1; t1=T+6*bar
hitsq=[(0,'C',0),(3,'Fm',0),(6,'B7',0),(7.5,'B7',0),(9,'Em',0)]
for b,c,_ in hitsq:
    d=3 if b!=6 and b!=7.5 else 1.5
    if b==9: d=7
    tt=T+b*e; top=tones(c,74,90,tr)
    for m in tones(c,48,80,tr): add('strings',tt,d*e*.95,m,100)
    for m in tones(c,55,72,tr): add('horn',tt,d*e*.9,m,96)
    for m in tones(c,67,80,tr)[:3]: add('trumpet',tt,d*e*.9,m,96)
    add('violins',tt,d*e,top[-1],110); add('cb',tt,d*e,root(c,1,tr),104); add('trombone',tt,d*e*.9,root(c,2,tr),98); add('tuba',tt,d*e*.9,root(c,2,tr),90)
    add('timp',tt,24,43 if c=='Em' else 38,104); add('perc',tt,60,49,100); add('perc',tt,30,36,104)
    hit(tt,top[-1],1.4,'mel','cadence')
swell('strings',T+9*e,t1,120,40); swell('horn',T+9*e,t1,120,30); swell('violins',T+9*e,t1,120,40); swell('trumpet',T+9*e,t1,115,20); swell('trombone',T+9*e,t1,115,20); swell('cb',T+9*e,t1,120,50); swell('tuba',T+9*e,t1,110,20)
for k,m in enumerate(tones('Em',79,103,tr)[::-1][:6]):
    tt=T+(12+k)*e if k<5 else None
    if tt: add('harp',tt,3*e,m,72-5*k); add('glock',tt,3*e,m,48-4*k)
section('cadence',T,t1,e)
# ---------- 10. Coda: celesta alone again, credits ----------
e=14; bar=42; T=t1; t1=T+16*bar
for i in ('strings',): cc.append((i,T,60))
coda=[(m,d) for m,d in A[1:12]]
add('celesta',T-e,e,A[0][0]+tr+12,70); hit(T-e,A[0][0]+tr,.8,'mel','coda')
t=T
for m,d in coda:
    add('celesta',t,d*e,m+tr+12,84); add('celesta',t,d*e,m+tr,60); hit(t,m+tr,.85,'mel','coda'); t+=d*e
pad(CA[:6]+['B7','B7'],T,e,tr,'strings',55,70,36); swell('strings',T,T+8*bar,60,75)
for k in range(8): add('harp',T+k*bar,bar,root((CA[:6]+['B7','B7'])[k],3,tr),48)
fill(T+6*bar,e,'B7',tr,[('harp',0,52)],'coda',2,3)
t=T+8*bar
for m,d in ((p('E5'),1.5),(p('G5'),.5),(p('F#5'),1),(p('E5'),3),(p('B5'),3),(p('E6'),9)):
    add('celesta',t,d*e*1.5,m+tr+12,78 if d<9 else 66); add('glock',t,d*e*1.5,m+tr+(12 if d<9 else 0),30); hit(t,m+tr,.85,'mel','coda'); t+=d*e
pad(['Em']*5,T+8*bar,e,tr,'strings',55,79,38); swell('strings',T+8*bar,T+11*bar,75,85); swell('strings',T+11*bar,T+13*bar,85,25)
add('cb',T+8*bar,5*bar,31,50); swell('cb',T+8*bar,T+11*bar,80,80); swell('cb',T+11*bar,T+13*bar,80,20)
section('coda',T,t1,e)

# tidy the hit list: unique frames, sorted
hits.sort(key=lambda h:(h['f'],-h['s'])); uniq=[]
for h in hits:
    if uniq and h['f']==uniq[-1]['f']: continue
    uniq.append(h)
hits=uniq
json.dump(dict(fps=40,frames=int(t1),sections=sections,hits=hits,notes=sorted(notes,key=lambda n:n['t'])),open('build/score.json','w'))

PROG=dict(celesta=8,glock=9,harp=46,strings=48,trem=44,pizz=45,violins=48,viola=48,cello=48,cb=43,horn=60,trumpet=56,trombone=57,tuba=58,timp=47,flute=73,oboe=68,clarinet=71,bassoon=70,choir=52)
os.makedirs('build/stems',exist_ok=True)
for inst in sorted({n['i'] for n in notes}):
    if inst=='cymswell': continue
    ch=9 if inst=='perc' else 0
    ev=[(0,0,mido.Message('program_change',channel=ch,program=PROG.get(inst,0)))]
    for i,tt,v in cc:
        if i==inst: ev.append((tt,1,mido.Message('control_change',channel=ch,control=11,value=max(0,min(127,v)))))
    for n in notes:
        if n['i']!=inst: continue
        ev.append((max(0,n['t']),3,mido.Message('note_on',channel=ch,note=n['p'],velocity=n['v'])))
        ev.append((max(0,n['t'])+n['d']-.2,2,mido.Message('note_off',channel=ch,note=n['p'])))
    ev.sort(key=lambda x:(x[0],x[1]))
    mf=mido.MidiFile(ticks_per_beat=960); tk=mido.MidiTrack(); mf.tracks.append(tk); last=0
    for tt,_,m in ev:
        a=round(tt*FRAME_TICKS); tk.append(m.copy(time=a-last)); last=a
    mf.save(f'build/stems/{inst}.mid')
json.dump([dict(t=n['t'],d=n['d'],v=n['v']) for n in notes if n['i']=='cymswell'],open('build/cymswell.json','w'))
for s in sections: print(s, round(s['t0']/40,2),'s')
g=[b['f']-a['f'] for a,b in zip(hits,hits[1:])]
print('frames',t1,'=',t1/40,'s; hits',len(hits),'gaps min/max',min(g),max(g), 'notes',len(notes))
