"""Quick contact sheet of a track, for choosing between seeds."""
import json,sys
from PIL import Image,ImageDraw
tr=json.load(open(sys.argv[1])); st=tr['start']; F=tr['frames']; rows=8; n=len(F); per=n//rows+1
W=2400; H=260; im=Image.new('RGB',(W,H*rows),'white'); d=ImageDraw.Draw(im)
for r in range(rows):
    a,b=r*per,min(n-1,(r+1)*per); xs=[f['PEG'][0] for f in F[a:b]]; ys=[f['PEG'][1] for f in F[a:b]]
    x0,x1,y0,y1=min(xs)-20,max(xs)+20,min(ys)-30,max(ys)+30; k=min(W/(x1-x0),(H-14)/(y1-y0)); T=lambda p:((p[0]-x0)*k,r*H+7+(p[1]-y0)*k)
    for s in tr['strokes']:
        if a<=s['f']-st<b: d.line([T(p) for p in s['pts']],fill=(200,30,30) if s['loop'] else (0,0,0),width=2)
    d.line([T(p) for p in zip(xs,ys)],fill=(90,150,255)); d.text((4,r*H+2),f"{(a+st)/40:.0f}s {tr['strokes'][0]['sec']}",fill=(0,120,0))
im.save(sys.argv[2])
