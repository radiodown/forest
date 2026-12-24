import sys,json,math
from pathlib import Path
import pymupdf as pdf
key=sys.argv[1]
src=json.loads(Path('frontend/src/plan/cad/'+key+'.json').read_text())
for mode,d in src.items():
    end=[int(n) for n in sys.argv[2:6]] if len(sys.argv)>2 else [0,0,15,6]
    x,y,r,b=end
    k=int(sys.argv[6]) if len(sys.argv)>6 else 76
    width=(r-x+.5)*k
    height=(b-y+.5)*k
    doc=pdf.open()
    page=doc.new_page(width=width,height=height)
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="{x*1000-250} {y*1000-250} {(r-x)*1000+500} {(b-y)*1000+500}"><g fill="none">'
    for name in ['detail','line','fill','wall']:
        svg+=f'<path d="{d.get(name,"")}" fill="{"#484848" if name=="fill" else "none"}" stroke="{"#999" if name=="detail" else "#171717"}" stroke-width="{42 if name=="wall" else 14}"/>'
    svg+='</g></svg>'
    cad=pdf.open('svg',svg.encode())
    page.show_pdf_page(page.rect,pdf.open('pdf',cad.convert_to_pdf()),0)
    for a in range(x,r+1):
        n=(a-x+.25)*k
        page.draw_line((n,12),(n,height),width=.4,color=(.8,0,0),stroke_opacity=.55)
        page.insert_text((n-3,11),str(a),fontsize=11,color=(.1,.2,.7))
    for a in range(y,b+1):
        n=(a-y+.25)*k
        page.draw_line((12,n),(width,n),width=.4,color=(.8,0,0),stroke_opacity=.55)
        page.insert_text((1,n+4),str(a),fontsize=11,color=(.1,.2,.7))
    page.get_pixmap().save('tmp/pdfs/fitting-'+mode+'.png')
t=next(Path('tmp/pdfs/finish').glob(('192' if key=='197' else key)+'*.txt')).read_text(encoding='utf8')
import re
s=' '.join(line for line in t.splitlines() if '실명 적용부위 가구' in line)
s=re.sub(r'(표면마감|PET시트|PVC시트|KCC|현대L&C|KWH203EMT|YQ2906-G3|A9YA3T|피앤데코|미정|LPM|\s+)+',' ',s)
print(s[:520])
