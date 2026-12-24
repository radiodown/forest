from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch()
 p=b.new_page(viewport={'width':1200,'height':850})
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.set_default_timeout(12000)
 for key in ['84B','74','197-P']:
    p.add_init_script("""localStorage.setItem('forest.areaScale','true');localStorage.setItem('forest.workspace',JSON.stringify({tabIds:['overview','unit-%s'],activeId:'unit-%s'}))"""%(key,key))
    p.goto('http://localhost:5173/')
    p.wait_for_function("!!document.querySelector('.unit-labels button')?.style.left")
    print(key,p.locator('.unit-labels button').first.get_attribute('title'), flush=True)
    p.get_by_role('button',name='발코니 확장',exact=True).click()
    p.wait_for_function("!!document.querySelector('.unit-labels button')?.style.left")
    print(key,p.locator('.unit-labels button').first.get_attribute('title'), flush=True)
 assert not errors, errors
 b.close()
