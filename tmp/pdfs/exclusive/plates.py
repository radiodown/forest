from pathlib import Path
import pymupdf as m, sys,json
sys.path.insert(0,'tools')
from extract_plans import *
D=Path('tmp/pdfs/exclusive')
def get(key):
  _,_,w,h,x0,y0,_=FLOORS[key]
  if key in BASIC:
    x0,b,scale=BASIC[key]; s=72/25.4/scale; y0=b-h*s
  elif key=='197':s=72/25.4/300
  elif key=='84B':x0,y0,s=500.74,261.5,(803.4-500.74)/w
  else:x0,y0,s=104.5,312.5,72/25.4/100
  if key=='197':p=floor(210)[21]
  else:p=pdf.open(next(DATA.glob('* (*)/'+key+'*.pdf')))[0]
  return p,w,h,x0,y0,s
def draw(k,z=1,cut=0,pageIndex=0):
  p,w,h,x,y,s=get(k)
  if pageIndex:
    doc=m.open(next(DATA.glob('* (*)/'+k+'*.pdf')));p=doc[pageIndex]
  clip=[x-cut,y-cut,x+w*s+cut,y+h*s+cut] if cut else p.rect
  p.get_pixmap(clip=clip,matrix=m.Matrix(z,z)).save(D/(k+'-src'+str(pageIndex)+'.png'))
if __name__=='__main__':
  for k in sys.argv[1:]:draw(k)

