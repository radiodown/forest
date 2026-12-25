import { expect, test } from '@playwright/test'

// Lighting, materials and framing on the GPU. tools/compare_models.mjs covers
// the geometry of every facility.
const views=['all','signature','art','forest','play','sunken','gate1','pool','court']

test.use({reducedMotion:'reduce'})

for (const view of views) test('단지 3D 화면 · '+view,async({page})=>{
  const problems=[]
  page.on('pageerror',error=>problems.push(error.message))
  page.on('console',message=>{
    if (message.type()==='error' || message.text().includes('THREE.')) problems.push(message.text())
  })
  await page.addInitScript(()=>{
    localStorage.setItem('forest.sidebarWidths',JSON.stringify({desktop:300}))
  })
  await page.goto('/'+(view==='all' ? '' : '?sitePlace='+view)+'#site-3d')
  const canvas=page.locator('.complex-canvas canvas')
  await expect(page.locator('.complex-view .view-zoom')).toBeVisible({timeout:30000})
  // The basement sheets arrive after the first frame.
  await expect(page.locator('.complex-stage .site-preview')).toHaveCount(0)
  await expect(canvas).toHaveAttribute('data-settled','true',{timeout:30000})
  await expect(canvas).toHaveScreenshot('site-'+view+'.png')
  expect(problems).toEqual([])
})

for (const [floor,button] of [['G','지상층'],['B1','B1'],['B2','B2']])
  test('단지 2D 화면 · '+floor,async({page})=>{
    await page.addInitScript(()=>{
      localStorage.setItem('forest.sidebarWidths',JSON.stringify({desktop:300}))
    })
    await page.goto('/#site')
    const map=page.locator('.site-viewer')
    await map.getByRole('button',{name:button,exact:true}).click()
    await page.waitForLoadState('networkidle')
    await page.evaluate(()=>document.fonts.ready)
    await expect(map.locator('.site-map')).toHaveScreenshot('site-plan-'+floor+'.png')
  })
