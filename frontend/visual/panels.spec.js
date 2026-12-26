import { expect, test } from '@playwright/test'

for (const viewport of [{width:1440,height:900},{width:390,height:844}]) {
  test(`세대 옵션, 가구 표시, 전기·통신, 마감재를 3D 화면 위에 표시한다 (${viewport.width}px)`,async({page})=>{
    await page.setViewportSize(viewport)
    await page.addInitScript(()=>localStorage.setItem('forest.workspace',
      JSON.stringify({tabIds:['overview','unit-84A'],activeId:'unit-84A'})))
    await page.goto('/')
    const view=page.locator('.unit-view')
    const canvas=view.locator('canvas')
    const button=name=>view.getByRole('button',{name,exact:true})
    await expect(button('세대 옵션')).toBeVisible()
    const bounds=await view.boundingBox()

    await button('세대 옵션').click()
    await view.getByRole('switch',{name:'현관중문'}).check()
    expect(await canvas.boundingBox()).toEqual(bounds)
    expect(await view.locator('.unit-labels').boundingBox()).toEqual(bounds)

    await button('가구 표시').click()
    const panel=view.getByRole('region',{name:'가구와 옵션 설정'})
    await expect(panel.getByRole('group',{name:'표시 방식'}).getByRole('button'))
      .toHaveText(['기본시공','도면 기준','모두 끄기'])
    await expect(panel.getByRole('slider')).toHaveCount(0)
    await expect(panel.getByRole('switch',{name:'거실 소파'})).toHaveCount(0)
    const closet=panel.getByRole('switch',{name:'침실 2 붙박이장'})
    await expect(closet).toBeChecked()
    await button('도면 기준').click()
    await expect(button('도면 기준')).toHaveAttribute('aria-pressed','true')
    await expect(closet).not.toBeChecked()
    expect(await canvas.boundingBox()).toEqual(bounds)
    expect(await view.locator('.unit-labels').boundingBox()).toEqual(bounds)

    const power=button('전기·통신')
    const powerPanel=view.locator('.unit-power')
    const powerButtonBounds=await power.boundingBox()
    const panelBounds=await panel.boundingBox()
    await power.click()
    await expect(powerPanel).toBeVisible()
    await expect(view.locator('.unit-socket-pin:visible').first()).toBeVisible()
    expect(await canvas.boundingBox()).toEqual(bounds)
    expect(await view.locator('.unit-labels').boundingBox()).toEqual(bounds)
    expect(await powerPanel.boundingBox()).toEqual(panelBounds)
    expect(await power.boundingBox()).toEqual(powerButtonBounds)

    await button('마감재').click()
    await expect(powerPanel).toBeHidden()
    await view.getByRole('radio',{name:/광폭 강마루/}).check()
    const mobile=viewport.width<=680
    for (const [name,caption] of [['세대 옵션','옵션'],['마감재','마감재'],['가구 표시','가구']]) {
      const count=name==='가구 표시'?'':'1'
      await expect(button(name)).toHaveText((mobile?caption:'')+count)
      await expect(button(name).locator('svg')).toBeVisible()
    }
    expect(await canvas.boundingBox()).toEqual(bounds)
    await button('실내 탐색').click()
    await expect(view).toHaveAttribute('data-inside','true')
    expect(await canvas.boundingBox()).toEqual(bounds)
    await button('마감재 닫기').click()
    expect(await canvas.boundingBox()).toEqual(bounds)

    await power.click()
    await expect(powerPanel).toBeVisible()
    expect(await canvas.boundingBox()).toEqual(bounds)
    const socket=powerPanel.locator('.unit-material-list button').first()
    await socket.click()
    await expect(socket).toHaveAttribute('aria-pressed','true')
    expect(await canvas.boundingBox()).toEqual(bounds)
    await button('전기·통신 닫기').click()
    expect(await canvas.boundingBox()).toEqual(bounds)

    await button('가구 표시').click()
    await expect(view.getByRole('region',{name:'가구와 옵션 설정'})).toBeVisible()
    await button('기본시공').click()
    await button('마감재').click()
    await expect(view.getByRole('radio',{name:/광폭 강마루/})).toBeChecked()
    await button('가구 표시').click()
    expect(await canvas.boundingBox()).toEqual(bounds)
    await button('가구 표시').click()
    await expect(view.getByRole('region',{name:'가구와 옵션 설정'})).toBeHidden()
    expect(await canvas.boundingBox()).toEqual(bounds)
  })
}
