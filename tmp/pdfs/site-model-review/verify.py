from playwright.sync_api import sync_playwright
from pathlib import Path
import sys,time
base=sys.argv[1]
out=Path('output/site-3d')
tmp=Path(__file__).parent
errors=[]
def init(mobile=False):
 p=b.new_page(viewport={'width':390,'height':844} if mobile else {'width':1900,'height':1140},is_mobile=mobile,has_touch=mobile,reduced_motion='reduce')
 p.on('pageerror',lambda error:print('pageerror',error,flush=True) or errors.append(str(error)))
 p.on('console',lambda m:print('log',m.text[:300],flush=True) or errors.append(m.text[:220]) if m.type=='error' else None)
 p.on('requestfailed',lambda r:print('failed',r.url[:110],r.failure,flush=True))
 return p
def stable(p):
 p.locator('.complex-canvas canvas').wait_for(timeout=20000)
 p.locator('.complex-stage .site-preview').wait_for(state='hidden',timeout=16000)
 p.evaluate('() => new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))')
 assert p.locator('.complex-stage .site-preview').count()==0,p.url
 assert p.locator('.complex-toolbar').evaluate('n=>n.scrollWidth<=n.clientWidth+1')
def choose(p,key):
 p.locator('.complex-place select').select_option(value=key)
 p.wait_for_url(lambda s:'sitePlace='+key in s if key else 'sitePlace' not in s)
 stable(p)
def capture(p,key):
 p.screenshot(clip=p.locator('.complex-stage').bounding_box(),path=out/(key+'.png'))
def button(p,name):
 p.get_by_role('button',name=name,exact=True).click()
 stable(p)
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
 p=init()
 sheet=[]
 p.on('response',lambda r:sheet.append(r.url.rsplit('/',1)[-1]) if '.json' in r.url else None)
 print('open',base,flush=True)
 p.goto(base+'#site-3d')
 p.wait_for_timeout(2800)
 print(p.url,p.locator('body').inner_text()[:420],flush=True)
 stable(p)
 print('opened',base,p.url,sheet,flush=True)
 assert not any(x.startswith(('B1-','B2-','G-')) for x in sheet),sheet
 labels=p.locator('.complex-labels button:visible')
 print('G labels',labels.count(),flush=True)
 assert labels.count()==25
 p.screenshot(path=out/'overview.png')
 options=p.locator('.complex-place select option').evaluate_all('a=>a.map(o=>o.value).filter(Boolean)')
 assert len(options)==31 and len(set(options))==31,options
 for key in options:
  choose(p,key)
  if key in ['b1','b2']:
   print(key,labels.count(),flush=True)
   assert labels.count()==25
   assert p.get_by_role('button',name='그림자',exact=True).count()==0
  else: assert labels.count()==0,key
  if key in ('pool','court','ramp','storage','b1','b2','lobby','play','daycare2','library','gate1','gate2','gate3','sunken','signature','parking1','west','cafe','daycare','bikes','recycle','arcade','fitness','health','golf'):
   capture(p,key)
  if key in ('daycare','lobby','gate2'):
   p.set_viewport_size({'width':1536,'height':940})
   stable(p)
   p.screenshot(clip=p.locator('.complex-stage').bounding_box(),path=tmp/('after-'+key+'.png'))
   p.set_viewport_size({'width':1900,'height':1140})
   stable(p)
  print(key,flush=True)
 choose(p,'b1')
 p.locator('[data-building="214"]').click()
 stable(p)
 assert p.locator('.complex-stats strong').inner_text()=='214동'
 assert 'sitePlace=b1' in p.url and labels.count()==0
 p.screenshot(clip=p.locator('.complex-stage').bounding_box(),path=tmp/'entry214.png')
 button(p,'지하 2층')
 assert 'sitePlace=b2' in p.url
 button(p,'확대')
 assert 'sitePlace=b2' in p.url
 button(p,'전체 보기')
 assert labels.count()==25 and 'sitePlace' not in p.url
 button(p,'그림자')
 assert p.locator('.complex-sun').is_visible()
 choose(p,'pool')
 assert not p.locator('.complex-sun').is_visible()
 button(p,'전체 보기')
 assert p.locator('.complex-sun').is_visible()
 button(p,'그림자 설정 닫기')
 print('layers requested',sheet,flush=True)
 p.set_viewport_size({'width':1536,'height':940})
 p.locator('select[aria-label="단지 3D 동 목록"]').select_option('216')
 stable(p)
 button(p,'동 확대')
 p.screenshot(clip=p.locator('.complex-stage').bounding_box(),path=tmp/'after-building.png')
 line=p.locator('select[aria-label="호 라인 및 타입"]')
 opt=next(o for o in line.locator('option').all() if o.inner_text().startswith('4호'))
 line.select_option(opt.get_attribute('value'))
 p.locator('select[aria-label="세대 층"]').select_option('16')
 stable(p)
 assert p.locator('.complex-pin:visible').inner_text()=='1604호'
 p.screenshot(path=out/'216-1604.png')
 p.close()
 p=init(True)
 p.goto(base+'?sitePlace=pool#site-3d')
 stable(p)
 assert p.locator('.complex-place select').input_value()=='pool'
 for key in ['b1','b2','storage','sunken','lobby','play','gate2','daycare2']:
  choose(p,key)
  if key in ['b1','b2']:assert p.locator('.complex-labels button:visible').count()==25
  p.screenshot(path=tmp/('mobile-'+key+'.png'))
  print('mobile',key,flush=True)
 button(p,'전체 보기')
 assert p.locator('.complex-labels button:visible').count()>10
 p.close()
 b.close()
 assert not errors,errors
 print('PASS',len(options),'places and 9 mobile views, ground, floors, units, sunlight, return. No browser errors.')
