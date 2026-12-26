import { expect, test } from '@playwright/test'

test.use({isMobile:true,hasTouch:true,reducedMotion:'reduce',viewport:{width:390,height:844}})

const phones=[{width:390,height:844},{width:320,height:568},{width:568,height:320},{width:844,height:390}]

async function checkTools(page,viewport) {
  const dock=page.locator('.viewer-dock')
  const zoom=page.getByRole('group',{name:'확대 및 축소'})
  const home=page.locator('.titlebar .path')
  await expect(home).toBeInViewport({ratio:1})
  for (const name of ['동','호 라인','층']) {
    await expect(home.getByRole('combobox',{name,exact:true})).toHaveCSS('appearance','none')
  }
  await expect(page.getByRole('radiogroup',{name:'발코니 확장 여부'})).toHaveCount(1)
  await expect(dock).toBeInViewport({ratio:1})
  await expect(zoom).toBeInViewport({ratio:1})
  const a=await dock.boundingBox(), b=await zoom.boundingBox()
  expect(a.x+a.width).toBeLessThan(b.x)
  expect(a.y+a.height).toBe(b.y+b.height)
  expect(viewport.height-a.y-a.height).toBeLessThanOrEqual(10)
  expect(await home.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true)
  const path=await home.boundingBox()
  expect(path.y+path.height).toBeLessThanOrEqual(viewport.width>viewport.height?44:88)
  const buttons=dock.locator('button[data-caption]')
  for (const item of await buttons.all()) {
    await expect(item).toHaveText(/.+/)
    await item.tap({trial:true})
  }
  return {a,b}
}

test('모바일 도면의 면적, 옵션, 레이어는 도면과 하단 도구 위치를 유지한다',async({page})=>{
  await page.goto('/')
  const drawing=page.locator('.drawing')
  const button=name=>page.getByRole('button',{name,exact:true})
  await expect(drawing).toBeVisible()
  await page.evaluate(()=>document.fonts.ready)
  for (const viewport of phones) {
    await page.setViewportSize(viewport)
    const {a,b}=await checkTools(page,viewport)
    await expect(button('도면 기준 및 면적')).toHaveCount(0)
    const viewBox=await drawing.getAttribute('viewBox')
    const area=page.locator('.area-summary')
    await expect(area).toBeHidden()
    for (const [name,selector] of [['면적 요약','.area-summary'],['세대 옵션','.paid-panel'],['레이어','.layer-dropdown']]) {
      await button(name).tap()
      const panel=page.locator('.plan-view '+selector)
      await expect(panel).toBeVisible()
      const rect=await panel.boundingBox()
      expect(rect.y+rect.height).toBeLessThan(a.y)
      expect(rect.x+rect.width).toBeLessThan(b.x)
      expect(await drawing.getAttribute('viewBox')).toBe(viewBox)
      expect(await page.locator('.viewer-dock').boundingBox()).toEqual(a)
      expect(await page.locator('.plan-view .view-zoom').boundingBox()).toEqual(b)
    }
    await button('레이어').tap()
  }
  await page.setViewportSize({width:320,height:568})
  await button('줄자').tap()
  await page.touchscreen.tap(150,240)
  await page.touchscreen.tap(204,300)
  await expect(page.locator('.measure-hint')).toContainText('mm')
  const hint=await page.locator('.measure-hint').boundingBox()
  const actions=await page.locator('.measure-actions').boundingBox()
  expect(hint.x+hint.width).toBeLessThan(actions.x)
  await button('마지막 측정 취소').tap()
  await expect(drawing.locator('[data-measurement]')).toHaveCount(0)
})

test('폭이 긴 도면도 전체 치수가 화면에 들어오고 확대하면 세부 표기가 늘어난다',async({page})=>{
  await page.setViewportSize({width:320,height:568})
  await page.addInitScript(()=>localStorage.setItem('forest.workspace',
    JSON.stringify({tabIds:['overview','plan-197-P'],activeId:'plan-197-P'})))
  await page.goto('/')
  const names=page.locator('.room-names text')
  const sizes=page.locator('.plan-dimensions text')
  await expect(sizes).toHaveCount(2)
  await expect(names).toContainText(['거실','주방'])
  for (const size of await sizes.all()) await expect(size).toBeInViewport({ratio:1})
  const before=await names.count()
  const zoom=page.getByRole('button',{name:'확대',exact:true})
  for (let i=0;i<7;i++) await zoom.tap()
  expect(await names.count()).toBeGreaterThan(before)
  expect(await sizes.count()).toBeGreaterThan(2)
})

test('모바일 세대 3D에서 공간 선택과 옵션을 화면 하단에서 바로 쓴다',async({page})=>{
  await page.goto('/')
  await page.locator('.switch-unit-view').tap()
  const canvas=page.locator('.unit-canvas canvas')
  const button=name=>page.getByRole('button',{name,exact:true})
  await expect(button('가구 표시')).toBeVisible()
  await page.evaluate(()=>document.fonts.ready)
  await expect(page.locator('.unit-labels').getByText('팬트리 1')).toBeHidden()
  await button('확대').tap()
  await button('확대').tap()
  await expect(page.locator('.unit-labels').getByText('팬트리 1')).toBeVisible()
  await button('시점 초기화').tap()
  for (const viewport of phones) {
    await page.setViewportSize(viewport)
    const {a,b}=await checkTools(page,viewport)
    const nav=page.locator('.unit-navigation')
    await expect(nav).toBeInViewport({ratio:1})
    const rooms=await nav.boundingBox()
    expect(rooms.y).toBeGreaterThan(viewport.height/2)
    expect(rooms.x+rooms.width<a.x || rooms.y+rooms.height<a.y).toBe(true)
    const bounds=await canvas.boundingBox()
    const plus=await button('확대').boundingBox()
    await button('마감재').tap()
    await expect(page.locator('.unit-materials')).toBeInViewport({ratio:1})
    expect(await page.locator('.unit-view .view-zoom').boundingBox()).toEqual(b)
    await button('실내 탐색').tap()
    const slider=page.getByRole('slider',{name:'시야각'})
    await expect(slider).toBeHidden()
    await button('시야각').tap()
    await expect(slider).toBeInViewport({ratio:1})
    await slider.tap({trial:true})
    await button('시야각').tap()
    await expect(slider).toBeHidden()
    await expect(page.locator('.move-pad')).toBeInViewport({ratio:1})
    expect(await canvas.boundingBox()).toEqual(bounds)
    expect(await button('확대').boundingBox()).toEqual(plus)
    await button('마감재 닫기').tap()
    await page.getByLabel('공간 선택',{exact:true}).selectOption('욕실 1')
    await expect(page.locator('.unit-rooms label span')).toHaveText('욕실 1')
    await button('입체 평면도').tap()
  }
})
