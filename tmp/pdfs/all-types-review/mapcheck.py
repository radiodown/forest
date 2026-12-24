from pathlib import Path
import sys, json, subprocess,base64
sys.path.insert(0,'tmp/pdfs/exclusive')
from vector import *
from playwright.sync_api import sync_playwright
A=Path('tmp/pdfs/all-types-review')
v=json.loads((A/'input.json').read_text('utf8'))
def mm(n):return round(n*1000000)
# Each segment is anchored on the outside edge, progress along a face.
# h = rear, f = front, v = right.
coords={
'63':[('f',0,9100),('h',4145,0),('h',11290,995)],
'74':[('f',0,9965),('h',6250,0,0,985)],
'84A':[('f',0,10305),('h',4180,1200,1200,0,0)],
'84B':[('f',0,15500),('v',10655,8760),('v',5460,10675),('v',0,8365)],
'84C':[('f',0,11600),('v',0,12660),('h',9835,2675)],
'99':[('f',0,10485),('h',4545,0)],
'113':[('f',0,10865),('h',5210,0,0,860),('f',15915,10865)],
'152':[('f',3380,10305),('f',12260,10305),('f',22035,10305),('h',0,0,0,0,1200),('h',18465,1200,0)],
'171':[('f',2950,10485),('f',13330,10485),('f',24035,10485),('h',0,0),('h',20475,0)],
'192':[('f',6255,10865),('f',14710,10865),('f',29565,10865),('h',6255,0),('h',26695,0,0,860),('f',44590,10865),('h',48275,1940)],
'197':[('f',6255,10865),('f',14710,10865),('f',29565,10865),('h',6255,0),('h',26695,0,0,860),('v',4280,51300)],
}
def sections(k):
 for f, (o,offset,*ends) in zip(v[k]['faces'],coords[k],strict=True):
    for j,(width,depth,*contact) in enumerate(f['sections']):
        e=ends[min(j,len(ends)-1)]
        if o=='f':rect=(offset,e-depth,offset+width,e)
        if o=='h':rect=(offset,e,offset+width,e+depth)
        if o=='v':rect=(e-depth,offset,e,offset+width)
        yield (f['name'],j,o,rect, contact[0] if contact else width)
        offset+=width

def render(k,l,t,r,b,ww,overlay=True,stroke=17):
 p,w,h,x,y,s=get(k)
 dx,dy=dxy.get(k,(0,0));x+=dx*s;y+=dy*s
 z=ww/((r-l)*s)
 pix=p.get_pixmap(clip=(x+l*s,y+t*s,x+r*s,y+b*s),matrix=m.Matrix(z,z))
 X,Y=(pix.x/z-x)/s,(pix.y/z-y)/s
 W,H=pix.width/z/s,pix.height/z/s
 pic=base64.b64encode(pix.tobytes('png')).decode()
 xml=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{l} {t} {r-l} {b-t}" width="{ww}" height="{(b-t)*ww/(r-l)}"><image x="{X}" y="{Y}" width="{W}" height="{H}" href="data:image/png;base64,{pic}" preserveAspectRatio="none"/>'
 if overlay:
    xy=lambda ps:' '.join(f'{a},{b}' for a,b in ps)
    polys=lambda ps:'M'+'L'.join(f'{a} {b}' for a,b in ps)+'Z'
    xml+=f'<path d="{"".join(polys(p) for p in v[k]["rings"])}" fill="#0878a0" fill-opacity=".075" fill-rule="evenodd" stroke="#03709e" stroke-width="{stroke}"/>'
    for n,j,o,(xa,ya,xb,yb),contact in sections(k):
        color='#e45316' if contact else '#ba1659'
        xml+=f'<rect x="{xa}" y="{ya}" width="{xb-xa}" height="{yb-ya}" stroke="{color}" stroke-width="{stroke}" fill="{color}" fill-opacity=".12"/>'
    for ring in v[k]['cutoutRings']+v[k]['rings'][1:]:
        xml+=f'<polygon points="{xy(ring)}" stroke="#a12077" stroke-width="{stroke}" fill="#a12077" fill-opacity=".25"/>'
 return xml+'</svg>'

if __name__=='__main__':
 with sync_playwright() as pw:
    browser=pw.chromium.launch()
    page=browser.new_page(viewport={'width':2000,'height':1800})
    for k in sys.argv[1:] or FLOORS:
        print(k)
        w,h=FLOORS[k][2:4]
        ww=min(1890,int(w*.083))
        page.set_content('<style>*{margin:0}</style>'+render(k,-240,-240,w+240,h+240,ww,stroke=max(w/780,23)))
        page.locator('svg').screenshot(path=str(A/('mark'+k+'.png')))
    browser.close()
