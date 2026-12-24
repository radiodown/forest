from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
 p=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,reduced_motion='reduce')
 p.on('pageerror',lambda e:print('error',e))
 p.route('**/B1-*.json',lambda route:route.abort(),times=1)
 p.goto(sys.argv[1]+'?sitePlace=b1#site-3d')
 retry=p.get_by_role('button',name='다시 시도',exact=True)
 retry.wait_for(timeout=7500)
 print('retry',p.locator('.complex-stage .site-preview').inner_text())
 retry.click()
 for key in ['b1','b2']:
  if key=='b2':p.locator('.complex-place select').select_option('b2')
  p.locator('.complex-stage .site-preview').wait_for(state='hidden')
  p.wait_for_timeout(750)
  print(key,p.locator('.complex-labels button[hidden]').all_text_contents())
  print(p.locator('.complex-labels button:visible').evaluate_all('ns=>ns.map(n=>[n.innerText,n.offsetWidth,n.getBoundingClientRect().x,n.getBoundingClientRect().y])'))
 b.close()
