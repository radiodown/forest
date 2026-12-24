from pathlib import Path
from base64 import b64encode
from json import dumps
from playwright.sync_api import sync_playwright
from PIL import Image,ImageStat
base=Path(__file__).parent
out=Path("output/kitchen")
shots={}
for unit in ("84A","84B"):
    source=base/("before-"+unit+"-kitchen.png")
    shots[unit+'-before']=source
    for view in ['kitchen','fridge','basic']+(['appliances'] if unit=='84A' else []):
        shots[unit+'-'+view]=out/(unit+'-'+view+'.png')
    for image in [source,shots[unit+'-kitchen']]:
        pic=Image.open(image)
        print(image, pic.size)
        if unit=='84A':
            print('exposed cabinet-end pixel spread',ImageStat.Stat(pic.crop((274,263,312,315))).stddev[:3])
        else: print('wall junction luminance',ImageStat.Stat(pic.crop((680,214,696,341)).convert('L')).mean)
html=(base/'kitchen.html').read_text('utf8').replace('__SHOTS__',dumps({k:'data:image/png;base64,'+b64encode(p.read_bytes()).decode('ascii') for k,p in shots.items()}))
doc=out/'84A-84B.html'
doc.write_text(html,'utf8')
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    page=browser.new_page(viewport={'width':1220,'height':875})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(doc.resolve().as_uri())
    def click(label):
        page.get_by_role('button',name=label,exact=True).click()
    def wait_picture():
        page.wait_for_function("document.querySelector('#latest').complete && document.querySelector('#latest').naturalWidth>0")
        assert page.evaluate("document.body.scrollWidth<=innerWidth")
    wait_picture()
    page.screenshot(path=str(base/'compare-preview.png'),full_page=True)
    for label,value in [('수정 전',100),('수정 후',0)]:
        click(label)
        assert int(page.locator('#split').input_value())==value
    r=page.locator('.photo').bounding_box()
    page.mouse.click(r['x']+.4*r['width'],r['y']+.8*r['height'])
    assert int(page.locator('#split').input_value())==40
    click('냉장고장')
    wait_picture()
    click('냉장고 켜기')
    wait_picture()
    click('84B')
    wait_picture()
    assert not page.locator('#appliance').is_visible()
    page.set_viewport_size({'width':360,'height':780})
    click('확장형 전후')
    wait_picture()
    page.screenshot(path=str(base/'compare-phone.png'),full_page=True)
    for label in ['비확장형','84A','확장형 전후','냉장고장']:
        click(label)
        wait_picture()
    assert not errors,errors
    print('ok',doc.stat().st_size)
    browser.close()
