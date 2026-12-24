from playwright.sync_api import sync_playwright
import sys,time
from pathlib import Path
names=sys.argv[1:]
out=Path(__file__).parent
mobile='mobile' in names
prod=next((v for v in names if v.startswith('http')),None)
url=prod or 'http://localhost:5173/#site-3d'
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
 p=b.new_page(viewport={'width':390,'height':844} if mobile else {'width':1536,'height':940},is_mobile=mobile,has_touch=mobile,reduced_motion='reduce')
 p.on('console',lambda m:print(m.type,m.text[:400],flush=True) if m.type in ('warning','error') else None)
 p.on('pageerror',lambda e:print(e,flush=True))
 start=time.time()
 p.goto(url)
 p.wait_for_selector('.complex-labels button:visible',timeout=25000)
 print('ready',time.time()-start,flush=True)
 p.wait_for_timeout(380)
 for tag in names:
  if tag in ('mobile',prod):continue
  if tag in ['all','building','top']:
   p.get_by_role('button',name={'all':'전체 보기','top':'위에서','building':'동 확대'}[tag],exact=True).click()
  else:
   p.locator('.complex-place select').select_option(value=tag)
  p.wait_for_timeout(420)
  p.evaluate('() => new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))')
  file=out/(('mobile-' if mobile else '')+tag+'.png')
  if mobile or tag in ('all','top'):
   p.screenshot(path=file)
  else:p.screenshot(clip=p.locator('.complex-stage').bounding_box(),path=file)
  print(tag,round(time.time()-start,2),flush=True)
 b.close()
