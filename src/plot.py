"""Contact sheet of a track, for choosing between seeds. One row per stretch of music, all rows at the same scale."""
import json,sys
from PIL import Image,ImageDraw
t=json.load(open(sys.argv[1])); F=t['frames']; rows=int(sys.argv[3]) if len(sys.argv)>3 else 9; n=min(len(F),5040); per=n//rows+1; k=.62; W=2400
R=[]
for r in range(rows):
    a,b=r*per,min(n-1,(r+1)*per); xs=[f['PEG'][0] for f in F[a:b]]; ys=[f['PEG'][1] for f in F[a:b]]; R.append((a,b,min(xs)-60,max(xs)+60,min(ys)-40,max(ys)+40))
K=[min(k,W/(x[3]-x[2]),420/(x[5]-x[4])) for x in R]; H=[int((x[5]-x[4])*q)+10 for x,q in zip(R,K)]
im=Image.new('RGB',(W,sum(H)),'white'); d=ImageDraw.Draw(im); y=0
for (a,b,x0,x1,y0,y1),q,h in zip(R,K,H):
    T=lambda p:((p[0]-x0)*q,y+5+(p[1]-y0)*q)
    if a==0 and 'intro' in t: d.line([T(p) for p in t['intro']],fill=(0,0,0),width=2)
    for s in t['strokes']:
        if a<=s['f']<b: d.line([T(p) for p in s['pts']],fill=(200,30,30) if s.get('flip') else (0,0,0) if s.get('coil') is None else (20,90,200),width=2)
    d.line([T(f['PEG']) for f in F[a:b]],fill=(170,200,170)); d.text((4,y+4),f"{a/40:.0f}s",fill=(0,120,0)); y+=h; d.line([(0,y-1),(W,y-1)],fill=(220,220,220))
im.save(sys.argv[2])
