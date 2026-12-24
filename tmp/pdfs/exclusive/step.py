from plates import *
doc=m.open('output/pdf/forest-area-plans.pdf')
for idx in [2,7,8,9,10,11]:
 p=doc[idx]
 print(idx+1,len(p.get_text()),'환산' in p.get_text(),len(p.get_drawings()))
 if idx in (2, 10):
    p.get_pixmap(clip=m.Rect(190,110,620,222),matrix=m.Matrix(1.45,1.45)).save(D/('labels%d.png'%idx))
print([(a['kind'],a.get('uri')) for a in doc[0].get_links()])
