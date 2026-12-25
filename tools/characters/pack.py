# One sheet per character: 16 rows (directions) x 13 columns (12 steps + standing), cut to the box all of them need
import os, sys
from PIL import Image
OUT=sys.argv[1]; H=200; SPAN=1.7   # as in studio.py, for cells of 200 px
for n in ('gopher','puppy'):
    cells={}
    for d in range(16):
        for f in range(13):
            for k in (f,f-1):
                p=f'{n}/cell-{d*13+k:03d}.png'
                if os.path.exists(p): cells[d,f]=Image.open(p).convert('RGBA'); break
    miss=208-len(cells)
    boxes=[im.getchannel('A').point(lambda v:255 if v>6 else 0).getbbox() for im in cells.values()]
    l,t=min(b[0] for b in boxes)-2,min(b[1] for b in boxes)-2; r,b=max(x[2] for x in boxes)+2,max(x[3] for x in boxes)+2
    for name,k in ((n,100*SPAN/200),(f'{n}-small',50*SPAN/200)):              # 100 or 50 px for a unit
        w,h=round((r-l)*k),round((b-t)*k); W=Image.new('RGBA',(w*13,h*16))
        for (d,f),im in cells.items(): W.paste(im.resize((w,h),Image.LANCZOS,box=(l,t,r,b)),(f*w,d*h))
        W.save(f'{OUT}/architecture-{name}.webp',quality=70,method=6,alpha_quality=80)
        print(name,'missing',miss,'cell',w,h,os.path.getsize(f'{OUT}/architecture-{name}.webp')//1024,'KB',W.size)
    u=SPAN/200
    print(n,f'cell: {{ width: {(r-l)*u:.3f}, height: {(b-t)*u:.3f}, x: {(100-l)*u:.3f}, y: {(200*.74-t)*u:.3f} }}')
