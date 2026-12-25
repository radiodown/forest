import { expect, test } from '@playwright/test'

test('84A 거실 내창을 열어 외창 손잡이를 보고 다시 닫는다',async({page})=>{
  await page.addInitScript(()=>{
    // Keep the camera aspect ratio of the 1082px reference canvas.
    localStorage.setItem('forest.sidebarWidths',JSON.stringify({desktop:300}))
    localStorage.setItem('forest.workspace',JSON.stringify({tabIds:['overview','unit-84A'],activeId:'unit-84A'}))
  })
  await page.goto('/')
  const picker=page.getByLabel('공간 선택',{exact:true})
  await picker.selectOption('거실 창 손잡이')
  const canvas=page.locator('.unit-canvas canvas')
  const toggle=page.locator('.unit-door')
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
  await picker.selectOption('발코니 분합창 손잡이')
  await expect(toggle).toHaveCount(0)
})
