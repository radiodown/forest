import { expect, test } from '@playwright/test'

for (const viewport of [{width:1440,height:900},{width:390,height:844}]) {
  test(`평면도 레이어를 켜고 꺼도 목록 위치가 유지된다 (${viewport.width}px)`,async({page})=>{
    await page.setViewportSize(viewport)
    await page.emulateMedia({reducedMotion:'reduce'})
    await page.addInitScript(()=>localStorage.setItem('forest.workspace',
      JSON.stringify({tabIds:['overview','plan-84A'],activeId:'plan-84A'})))
    await page.goto('/')
    await page.getByRole('button',{name:'레이어',exact:true}).click()
    const list=page.locator('.plan-view .layer-list')
    const positions=()=>list.evaluate(el=>({
      scrollTop:el.scrollTop,
      rows:Array.from(el.querySelectorAll('button'),button=>button.getBoundingClientRect().top),
    }))
    for (const name of ['공간별 면적','벽체 구분','우물천장·조명·천장 설비','건축 원도']) {
      const button=list.getByRole('button',{name,exact:true})
      await button.evaluate(el=>el.scrollIntoView({block:'center'}))
      const before=await positions()
      const initial=await button.getAttribute('aria-pressed')
      for (const state of [String(initial==='false'),initial]) {
        await button.click()
        await expect(button).toHaveAttribute('aria-pressed',state)
        expect(await positions()).toEqual(before)
      }
    }
  })
}
