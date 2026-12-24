page.set_viewport_size({'width':360,'height':770})
page.reload()

page.wait_for_selector('.unit-mode')
shot('b-mobile-v2')
def check():
    print(page.locator('.unit-labels button').evaluate_all("""els => {let c=els[0].parentElement.getBoundingClientRect();return els.map(el=>{let a=el.getBoundingClientRect(); return [el.textContent,Math.floor(a.x-c.x),Math.floor(c.right-a.right),getComputedStyle(el).visibility]}).filter(a=>a[1]<0 || a[2]<0 || a[3]=='hidden')}"""))
check()
page.get_by_label('동',exact=True).select_option("202")
shot('b-mobile-flip')
check()
page.get_by_label('발코니 확장 여부',exact=True).select_option('basic')
shot('b-mobile-basic')
check()
