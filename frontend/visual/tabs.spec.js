import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'

test.use({reducedMotion:'reduce'})

// The browser rounds the gradient behind the canvas differently from time to
// time. Put a plain colour there, and leave out the edge, where both blend.
const canvasOnly=readFileSync(new URL('canvas-only.css',import.meta.url),'utf8')+
  '.complex-view, .complex-view *, .unit-view { background: gray !important; }'
async function picture(canvas) {
  const {x,y,width,height}=await canvas.boundingBox()
  return canvas.page().screenshot({style:canvasOnly,clip:{x:x+2,y:y+2,width:width-4,height:height-4}})
}

// window.builds counts the 3D views that were made, window.draws what they draw.
async function start(page,tabIds,preferences={}) {
  await page.addInitScript(({tabIds,preferences})=>{
    localStorage.setItem('forest.workspace',JSON.stringify({tabIds:['overview','site-3d',...tabIds],activeId:'overview'}))
    for (const [key,value] of Object.entries(preferences)) localStorage.setItem('forest.'+key,value)
    window.builds=window.draws=0
    const {getContext}=HTMLCanvasElement.prototype
    HTMLCanvasElement.prototype.getContext=function(type,...rest) {
      if (type==='webgl2') window.builds++
      return getContext.call(this,type,...rest)
    }
    const context=WebGL2RenderingContext.prototype
    for (const name of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']) {
      const draw=context[name]
      context[name]=function(...args) {
        window.draws++
        draw.apply(this,args)
      }
    }
  },{tabIds,preferences})
  await page.goto('/')
  const view=page.locator('.unit-view:visible'), home=view.locator('canvas')
  return {
    view,home,
    site:page.locator('.complex-canvas canvas'),
    room:view.getByLabel('공간 선택',{exact:true}),
    button:name=>page.getByRole('button',{name,exact:true}),
    open:id=>page.locator('[id="tab-'+id+'"]').click(),
    counts:()=>page.evaluate(()=>[window.builds,window.draws]),
    clear:()=>page.evaluate(()=>{ window.builds=window.draws=0 }),
    async finished(canvas) {
      if (canvas===home) await expect(canvas).toHaveAttribute('data-scenery','ready')
      await expect(canvas).toHaveAttribute('data-settled','true')
      await expect(page.locator('.view-loading')).toHaveCount(0)
    },
  }
}

for (const highQuality of [false,true]) {
  test('3D 탭은 다른 탭에 다녀와도 다시 만들지 않고 떠날 때 화면 그대로 보여 준다'+(highQuality?' (고품질)':''),async({page})=>{
    const app=await start(page,['plan-84A','unit-84A'],{highQuality})
    const {site,home,room,button,open,finished}=app
    await open('site-3d')
    await finished(site)
    await site.press('ArrowLeft')
    await finished(site)
    const siteBefore=await picture(site)
    await open('unit-84A')
    await room.selectOption('거실')
    await button('시야각').click()
    await page.getByRole('slider',{name:'시야각'}).fill('70')
    await home.press('KeyD')
    await finished(home)
    const homeBefore=await picture(home)

    await open('plan-84A')
    // These keys belong to the plan now.
    for (const key of ['KeyW','KeyA','KeyF','Escape']) await page.keyboard.press(key)
    await app.clear()
    for (const [id,canvas,before] of [['site-3d',site,siteBefore],['unit-84A',home,homeBefore]]) {
      await open(id)
      expect(await page.locator('.view-loading').count()).toBe(0)
      expect((await picture(canvas)).equals(before)).toBe(true)
      await finished(canvas)
    }
    await expect(room).toHaveValue('거실')
    // Each finished picture was kept, and only had to be put back.
    expect(await app.counts()).toEqual([0,2])
  })
}

test('단지 3D에서 바꾼 시각과 창밖 보기를 이미 열린 세대에 반영한다',async({page})=>{
  const app=await start(page,['unit-84A'])
  const {view,site,home,room,button,open,finished}=app
  await open('unit-84A')
  await room.selectOption('거실')
  await finished(home)
  const morning=await picture(home)
  await open('site-3d')
  await finished(site)
  await button('그림자').click()
  await page.getByLabel('한국 시각',{exact:true}).press('Home')
  await expect(page.locator('.complex-sun output')).toHaveText('00:00')
  await app.clear()
  await open('unit-84A')
  await expect(room).toHaveValue('거실')
  await finished(home)
  expect((await picture(home)).equals(morning)).toBe(false)
  expect((await app.counts())[0]).toBe(0)

  // First another home of the same type, then the one that is open already.
  for (const builds of [1,0]) {
    await room.selectOption('주방')
    await open('site-3d')
    await app.clear()
    await button('창밖 보기').click()
    await expect(view.locator('.unit-outlook')).toContainText('추정 풍경')
    await finished(home)
    expect((await app.counts())[0]).toBe(builds)
  }
})

test('메모리가 넉넉하지 않으면 마지막 두 3D만 유지하고 탭을 닫으면 바로 비운다',async({page})=>{
  await page.addInitScript(()=>Object.defineProperty(Navigator.prototype,'deviceMemory',{value:8}))
  const app=await start(page,['unit-84A','unit-84B'])
  const {site,home,open,finished}=app
  const views=page.locator('.complex-view, .unit-view')
  await open('site-3d')
  await finished(site)
  for (const id of ['unit-84A','unit-84B']) {
    await open(id)
    await expect(home).toHaveAttribute('data-settled','true')
    await expect(views).toHaveCount(2)
  }
  await expect(page.locator('.complex-view')).toHaveCount(0)
  await page.getByRole('button',{name:'84A 3D 탭 닫기'}).click()
  await expect(views).toHaveCount(1)
  await page.getByRole('button',{name:'84B 3D 탭 닫기'}).click()
  await expect(views).toHaveCount(0)
})

test('숨은 동안 브라우저가 그래픽 메모리를 회수해도 돌아오면 다시 만든다',async({page})=>{
  const app=await start(page,['unit-84A'])
  const {site,home,room,open,finished}=app
  await open('site-3d')
  await finished(site)
  await open('unit-84A')
  await room.selectOption('주방')
  await finished(home)
  await open('overview')
  await page.evaluate(()=>{
    for (const canvas of document.querySelectorAll('canvas[data-quality]'))
      canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()
  })
  await app.clear()
  await open('site-3d')
  await finished(site)
  await open('unit-84A')
  await finished(home)
  await expect(room).toHaveValue('주방')
  await expect(page.getByRole('button',{name:'다시 시도'})).toHaveCount(0)
  expect((await app.counts())[0]).toBe(2)
})
