import { expect, test } from '@playwright/test'

test.beforeEach(async({page})=>{
  await page.addInitScript(()=>{
    // Keep the camera aspect ratio of the 1082px reference canvas.
    localStorage.setItem('forest.sidebarWidths',JSON.stringify({desktop:300}))
    localStorage.setItem('forest.workspace',JSON.stringify({tabIds:['overview','unit-84A'],activeId:'unit-84A'}))
  })
  await page.goto('/')
})

test('창밖 풍경을 불러오는 중에 끄고 다시 켜도 거실 시점이 유지된다',async({page})=>{
  const canvas=page.locator('.unit-canvas canvas')
  const toggle=page.getByRole('button',{name:'창밖 풍경'})
  const image=Promise.withResolvers()
  await page.route('**/surroundings-inner.webp',route=>image.resolve(route),{times:1})
  await expect(toggle).toHaveCount(0)
  await page.getByLabel('공간 선택',{exact:true}).selectOption('거실')
  const request=await image.promise
  await expect(toggle).toHaveAttribute('aria-pressed','true')
  await toggle.click()
  await expect(canvas).toHaveAttribute('data-scenery','off')
  await request.continue()
  await page.waitForLoadState('networkidle')
  await expect(canvas).toHaveAttribute('data-settled','true')
  await expect(canvas).toHaveAttribute('data-scenery','off')
  await toggle.press('Space')
  await expect(canvas).toHaveAttribute('data-scenery','ready')
  await expect(canvas).toHaveAttribute('data-settled','true')
  await expect(canvas).toHaveScreenshot('84A-거실.png')
})

test('창밖 풍경을 끄면 방을 바꾸거나 새로고침해도 꺼져 있고 창밖 보기로 다시 켤 수 있다',async({page})=>{
  const canvas=page.locator('.unit-canvas canvas')
  const toggle=page.getByRole('button',{name:'창밖 풍경'})
  const picker=page.getByLabel('공간 선택',{exact:true})
  await picker.selectOption('거실')
  await expect(canvas).toHaveAttribute('data-scenery','ready')
  await toggle.click()
  await expect(canvas).toHaveAttribute('data-scenery','off')
  await picker.selectOption('주방')
  await expect(toggle).toHaveAttribute('aria-pressed','false')
  await page.setViewportSize({width:320,height:650})
  await page.reload()
  await picker.selectOption('거실')
  await expect(toggle).toBeInViewport({ratio:1})
  await expect(toggle).toHaveAttribute('aria-pressed','false')
  await expect(canvas).toHaveAttribute('data-scenery','off')
  await page.locator('#tab-site-3d').click()
  await page.getByRole('button',{name:'동 정보',exact:true}).click()
  await page.getByRole('button',{name:'창밖 보기'}).click()
  await expect(toggle).toHaveAttribute('aria-pressed','true')
  await expect(page.locator('.unit-outlook')).toContainText('추정 풍경')
  await toggle.click()
  await expect(page.locator('.unit-outlook')).toBeHidden()
  await expect(canvas).toHaveAttribute('data-scenery','off')
})

test('같은 자리에서 창밖 풍경을 다시 켜고 꺼도 장면을 새로 그리지 않고 움직이면 새로 그린다',async({page})=>{
  const canvas=page.locator('.unit-canvas canvas')
  const toggle=page.getByRole('button',{name:'창밖 풍경'})
  const picker=page.getByLabel('공간 선택',{exact:true})
  await page.evaluate(()=>{
    window.draws=0
    const {drawElements}=WebGL2RenderingContext.prototype
    WebGL2RenderingContext.prototype.drawElements=function(...args) {
      window.draws++
      return drawElements.apply(this,args)
    }
  })
  async function change(scenery) {
    await page.evaluate(()=>{window.draws=0})
    await toggle.click()
    await expect(canvas).toHaveAttribute('data-scenery',scenery)
    // A drawn view settles after some 400 ms.
    await page.waitForTimeout(700)
    await expect(canvas).toHaveAttribute('data-settled','true')
    return page.evaluate(()=>window.draws)
  }
  await picker.selectOption('거실')
  await expect(canvas).toHaveAttribute('data-scenery','ready')
  await expect(canvas).toHaveAttribute('data-settled','true')
  expect(await change('off')).toBeGreaterThan(20)
  for (const scenery of ['ready','off','ready','off']) expect(await change(scenery)).toBeLessThan(5)
  await picker.selectOption('침실 1')
  await expect(canvas).toHaveAttribute('data-settled','true')
  expect(await change('ready')).toBeGreaterThan(20)
})

test('84A 거실 내창을 열어 외창 손잡이를 보고 다시 닫는다',async({page})=>{
  const picker=page.getByLabel('공간 선택',{exact:true})
  await picker.selectOption('거실')
  const canvas=page.locator('.unit-canvas canvas')
  const toggle=page.locator('.unit-door')
  // Walk to the right-hand pane. Send each tap within one frame so the
  // distance in the screenshot is independent of the renderer's frame rate.
  await canvas.evaluate(el=>{
    for (const [code,steps] of [['KeyD',40],['KeyW',122]]) {
      for (let i=0;i<steps;i++) {
        el.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true}))
        el.dispatchEvent(new KeyboardEvent('keyup',{code,bubbles:true}))
      }
    }
  })
  await expect(toggle).toContainText('내창 열기')
  await page.waitForLoadState('networkidle')
  await page.keyboard.press('f')
  await expect(toggle).toContainText('내창 닫기')
  await expect(canvas).toHaveAttribute('data-scenery','ready')
  await expect(canvas).toHaveAttribute('data-settled','true')
  await expect(canvas).toHaveScreenshot('84A-거실-내창-열림.png')
  await toggle.click()
  await expect(toggle).toContainText('내창 열기')
  // The centre of this view hits the glass, just beside the lever.
  await canvas.click()
  await expect(toggle).toContainText('내창 닫기')
  await picker.selectOption('발코니')
  await expect(toggle).toHaveCount(0)
})
