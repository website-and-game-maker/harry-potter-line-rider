"""The title and credits as single pen strokes (Hershey plotter fonts), so they can be drawn with ordinary Line Rider lines."""
import json
from HersheyFonts import HersheyFonts
TEXT=[('title','scripts',52,"Hedwig's Theme"),('sub','futural',13,'a Line Rider track, inspired by DoodleChaos'),
 ('c1','futural',15,'Inspired by the Line Rider videos of DoodleChaos'),
 ('c2','futural',15,'Line Rider was created by Boštjan Čadež (fšk)'),
 ('c3','futural',15,"\"Hedwig's Theme\" by John Williams"),
 ('c4','futural',11,'physics: lr-core by David Lu')]
CARON={'š':'s','č':'c','ž':'z','Č':'C'}
def width(h,s): return max([q[0] for l in h.lines_for_text(s) for q in l],default=0)
out={}
for key,font,size,text in TEXT:
    h=HersheyFonts(); h.load_default_font(font); h.normalize_rendering(size)
    plain=''.join(CARON.get(c,c) for c in text); L=[(a,b) for a,b in h.lines_for_text(plain)]
    top=max(p[1] for p in [q for l in h.lines_for_text('H') for q in l]); base=min(p[1] for p in [q for l in h.lines_for_text('H') for q in l])
    for i,c in enumerate(text): # a caron is two short strokes over the letter
        if c in CARON:
            x0=width(h,plain[:i]+'.')if i else 0; g=[q for l in h.lines_for_text(plain[:i+1]) for q in l]; old=[q for l in h.lines_for_text(plain[:i]) for q in l]; g=g[len(old):]
            cx=(min(q[0] for q in g)+max(q[0] for q in g))/2; y=max(q[1] for q in g)+size*.12; w=size*.13; L+=[((cx-w,y+size*.16),(cx,y)),((cx,y),(cx+w,y+size*.16))]
    mx=max(q[0] for l in L for q in l); out[key]={'width':round(mx,2),'size':size,'lines':[[round(a[0],2),round(base-a[1],2),round(b[0],2),round(base-b[1],2)] for a,b in L if a!=b]}
json.dump(out,open('build/letters.json','w')); print({k:(v['width'],len(v['lines'])) for k,v in out.items()})
