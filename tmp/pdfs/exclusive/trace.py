from plates import *
for k,v in json.loads((D/'points.json').read_text('utf-8-sig')).items():
  p,w,h,x0,y0,s=get(k)
  z=min(1350/(w*s),660/(h*s))
  points=[pdf.Point(x0+x*s,y0+y*s)*p.derotation_matrix for x,y in v]
  p.draw_polyline(points, color=(0.82,.04,.01),fill=(1,.74,.05),width=1.6/z,fill_opacity=.21,closePath=True)
  p.get_pixmap(clip=[x0-7,y0-4,x0+w*s+7,y0+h*s+3],matrix=pdf.Matrix(z,z)).save(D/(k+'-verify.png'))
