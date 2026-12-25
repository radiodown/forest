import { expect, test } from '@playwright/test'

// 84A covers every kind of surface. The others exercise the separate
// lighting branches of 84B and of the plans built from their drawings.
const views={
  '84A':['거실','주방','현관','침실 1','욕실 1'],
  '84B':['거실','주방','복도'],
  '113':['거실','주방'],
}

for (const [type,rooms] of Object.entries(views)) {
  test(type+' 세대 3D 화면',async({page})=>{
    const problems=[]
    page.on('pageerror',error=>problems.push(error.message))
    page.on('console',message=>{
      if (message.type()==='error' || message.text().includes('THREE.')) problems.push(message.text())
    })
    await page.addInitScript(id=>{
      // Match the 1082px canvas of the scene baselines regardless of the sidebar default.
      localStorage.setItem('forest.sidebarWidths',JSON.stringify({desktop:300}))
      localStorage.setItem('forest.workspace',JSON.stringify({tabIds:['overview',id],activeId:id}))
    },'unit-'+type)
    await page.goto('/')
    const canvas=page.locator('.unit-canvas canvas')
    const picker=page.getByLabel('공간 선택',{exact:true})
    // A resting view gathers more samples. Compare the finished picture.
    // Indoors, the view from the windows arrives a moment later.
    const settled=async inside=>{
      if (inside) await expect(canvas).toHaveAttribute('data-scenery','ready')
      await expect(canvas).toHaveAttribute('data-settled','true')
    }
    await expect(picker).toBeVisible({timeout:30000})
    // The finish photographs arrive after the first frame.
    await page.waitForLoadState('networkidle')
    await settled()
    await expect.soft(canvas).toHaveScreenshot(type+'-overview.png')
    for (const room of rooms) {
      await picker.selectOption(room)
      await expect(page.locator('.unit-view')).toHaveAttribute('data-inside','true')
      await settled(true)
      await expect.soft(canvas).toHaveScreenshot(type+'-'+room.replace(' ','-')+'.png')
    }
    expect(problems).toEqual([])
  })
}
