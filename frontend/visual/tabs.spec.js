import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'

test.use({reducedMotion:'reduce'})

// The browser rounds the gradient behind the canvas differently from time to
// time. Put a plain colour there, and leave out the edge, where both blend.
const canvasOnly=readFileSync(new URL('canvas-only.css',import.meta.url),'utf8')+
  '.complex-view, .complex-view *, .unit-view { background: gray !important; }'+
  // On a phone the tabs float over the view.
  '.titlebar, .titlebar * { visibility: hidden !important; }'
async function picture(canvas) {
  const {x,y,width,height}=await canvas.boundingBox()
  return canvas.page().screenshot({style:canvasOnly,clip:{x:x+2,y:y+2,width:width-4,height:height-4}})
}

// The canvas may be scaled or built anew, which rounds a few pixels differently.
async function expectSame(page,a,b) {
  const different=await page.evaluate(async pictures=>{
    const [a,b]=await Promise.all(pictures.map(async data=>{
      const image=await createImageBitmap(await (await fetch('data:image/png;base64,'+data)).blob())
      const context=new OffscreenCanvas(image.width,image.height).getContext('2d')
      context.drawImage(image,0,0)
      return context.getImageData(0,0,image.width,image.height).data
    }))
    return a.length===b.length ? a.filter((n,i)=>Math.abs(n-b[i])>4).length : Infinity
  },[a.toString('base64'),b.toString('base64')])
  expect(different).toBeLessThan(30)
}

// window.builds counts the 3D views that were made, window.draws what they draw.
// While window.held is a list, afterPaint() puts its tasks there.
async function start(page,tabIds,preferences={}) {
  await page.addInitScript(({tabIds,preferences})=>{
    localStorage.setItem('forest.workspace',JSON.stringify({tabIds:['overview','site-3d',...tabIds],activeId:'overview'}))
    for (const [key,value] of Object.entries(preferences)) localStorage.setItem('forest.'+key,value)
    window.builds=window.draws=0
    const {setTimeout}=window
    window.setTimeout=(task,delay,...rest)=>window.held && delay===undefined ? window.held.push(task) : setTimeout(task,delay,...rest)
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
  const view=page.locator('.unit-view:visible'), home=view.locator('canvas[data-quality]')
  const lastPicture=page.locator('.last-picture:visible')
  return {
    view,home,lastPicture,
    site:page.locator('.complex-canvas canvas[data-quality]'),
    viewers:page.locator('canvas[data-quality]'),
    // What a tab shows before its view is there.
    async before(id,check) {
      await page.evaluate(()=>{ window.held=[] })
      await this.open(id)
      await expect.poll(()=>page.evaluate(()=>window.held.length)).toBeGreaterThan(0)
      await check()
      await page.evaluate(()=>{
        const {held}=window
        window.held=null
        for (const task of held) task()
      })
    },
    room:view.getByLabel('공간 선택',{exact:true}),
    button:name=>page.getByRole('button',{name,exact:true}),
    open:id=>page.locator('[id="tab-'+id+'"]').click(),
    counts:()=>page.evaluate(()=>[window.builds,window.draws]),
    clear:()=>page.evaluate(()=>{ window.builds=window.draws=0 }),
    async finished(canvas) {
      if (canvas===home && await view.getAttribute('data-inside')==='true')
        await expect(canvas).toHaveAttribute('data-scenery','ready')
      await expect(canvas).toHaveAttribute('data-settled','true')
      await expect(page.locator('.view-loading')).toHaveCount(0)
      await expect(lastPicture).toHaveCount(0)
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

for (const highQuality of [false,true]) {
  test('밀려난 3D는 마지막 화면만 남기고 돌아오면 그 화면 뒤에서 같은 자리로 다시 만든다'+(highQuality?' (고품질)':''),async({page})=>{
    const app=await start(page,['unit-84A','unit-84B'],{highQuality})
    const {view,site,home,room,button,open,finished}=app
    await open('site-3d')
    await finished(site)
    await button('동 확대').click()
    await finished(site)
    const siteBefore=await picture(site)
    await open('unit-84A')
    await room.selectOption('거실')
    // To the right-hand window, which nothing but the viewer knows to be open.
    await home.evaluate(el=>{
      for (const [code,steps] of [['KeyD',40],['KeyW',122]])
        for (let i=0;i<steps;i++)
          for (const type of ['keydown','keyup']) el.dispatchEvent(new KeyboardEvent(type,{code,bubbles:true}))
    })
    await expect(view.locator('.unit-door')).toContainText('내창 열기')
    await page.keyboard.press('f')
    await expect(view.locator('.unit-door')).toContainText('내창 닫기')
    await finished(home)
    const homeBefore=await picture(home)
    await open('unit-84B')
    await finished(home)

    for (const [id,canvas,before] of [['site-3d',site,siteBefore],['unit-84A',home,homeBefore]]) {
      await expect(app.viewers).toHaveCount(2)
      await app.before(id,async()=>{
        await expect(page.locator('.view-loading:not(.late)')).toHaveCount(0)
        await expectSame(page,await picture(app.lastPicture),before)
      })
      await finished(canvas)
      await expectSame(page,await picture(canvas),before)
    }
    await expect(view.locator('.unit-door')).toContainText('내창 닫기')
    await expect(app.viewers).toHaveCount(2)
  })
}

test('돌아오자마자 움직이면 마지막 화면을 걷고 바로 따라 움직인다',async({page})=>{
  const app=await start(page,['unit-84A','unit-84B'])
  const {site,home,room,open,finished,lastPicture}=app
  await open('unit-84A')
  await room.selectOption('거실')
  await finished(home)
  const before=await picture(home)
  await open('site-3d')
  await finished(site)
  await open('unit-84B')
  await finished(home)
  await app.before('unit-84A',async()=>{
    await expect(lastPicture).toHaveCount(1)
    await page.keyboard.down('KeyW')
  })
  await page.keyboard.up('KeyW')
  await page.keyboard.down('KeyW')
  await expect(lastPicture).toHaveCount(0)
  expect(await home.getAttribute('data-settled')).toBe('false')
  await page.waitForTimeout(200)
  await page.keyboard.up('KeyW')
  await finished(home)
  expect((await picture(home)).equals(before)).toBe(false)
})

test('떠나 있는 동안 다른 층이나 동, 창밖 보기를 고르면 이전 화면을 보여 주지 않는다',async({page})=>{
  const app=await start(page,['plan-84A','unit-84A','unit-84B'])
  const {view,site,home,room,button,open,finished,lastPicture}=app
  const outdated=async()=>{
    await expect(lastPicture).toHaveCount(0)
    await expect(page.locator('.view-loading:not(.late)')).toBeVisible()
  }
  await open('site-3d')
  await finished(site)
  await open('unit-84A')
  await room.selectOption('주방')
  await finished(home)
  await open('unit-84B')
  await finished(home)
  // The site is asleep now.
  await open('overview')
  await page.getByRole('button',{name:/^201동/}).first().click()
  await app.before('site-3d',outdated)
  await finished(site)
  await expect(page.locator('.complex-labels [aria-pressed=true]')).toHaveAttribute('data-building','201')
  // And now the first home.
  await open('plan-84A')
  await page.getByLabel('층',{exact:true}).selectOption({index:5})
  await app.before('unit-84A',outdated)
  await finished(home)
  await expect(room).toHaveValue('주방')

  await open('unit-84B')
  await finished(home)
  await open('site-3d')
  await finished(site)
  await button('창밖 보기').click()
  await expect(lastPicture).toHaveCount(0)
  await expect(view.locator('.unit-outlook')).toContainText('추정 풍경')
})

test('탭을 닫으면 바로 비우고 밀려난 3D는 다시 볼 때까지 만들지 않는다',async({page})=>{
  const app=await start(page,['unit-84A','unit-84B','unit-113'])
  const {home,open,finished,viewers}=app
  const pictures=page.locator('.last-picture'), close=id=>page.getByRole('button',{name:id+' 3D 탭 닫기'}).click()
  for (const id of ['unit-84A','unit-84B','unit-113']) {
    await open(id)
    await finished(home)
  }
  await expect(viewers).toHaveCount(2)
  await expect(pictures).toHaveCount(1)
  await open('overview')
  await app.clear()
  await close('113')
  await close('84B')
  await expect(viewers).toHaveCount(0)
  await expect(pictures).toHaveCount(1)
  expect(await app.counts()).toEqual([0,0])
  await close('84A')
  await expect(pictures).toHaveCount(0)
})

test.describe('터치 기기',()=>{
  test.use({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  test('3D 하나만 유지하고 나머지는 떠나는 즉시 마지막 화면으로 바꾼다',async({page})=>{
    const app=await start(page,['unit-84A','unit-84B'])
    const {home,room,open,finished}=app
    await open('unit-84A')
    await room.selectOption('주방')
    await finished(home)
    const before=await picture(home)
    await open('unit-84B')
    await expect(app.viewers).toHaveCount(1)
    await finished(home)
    await app.before('unit-84A',async()=>expectSame(page,await picture(app.lastPicture),before))
    await finished(home)
    await expect(room).toHaveValue('주방')
    await expectSame(page,await picture(home),before)
    await expect(app.viewers).toHaveCount(1)
  })
})

// The phone layout sets a display of its own, which must not outdo `hidden`.
for (const [name,viewport] of [['세로',{width:390,height:844}],['가로',{width:844,height:390}]])
  test.describe('휴대폰 '+name,()=>{
    test.use({viewport,isMobile:true,hasTouch:true})
    test('단지 3D를 떠나면 고른 탭만 화면에 남는다',async({page})=>{
      const {site,open,finished}=await start(page,['plan-84B','unit-84B'])
      const workspace=page.locator('#workspace')
      const shown=workspace.locator(':scope > :visible')
      for (const [id,view] of [['plan-84B','plan-view'],['overview','site-plan-panel'],['unit-84B','unit-view']]) {
        await open('site-3d')
        await finished(site)
        await expect(shown).toHaveClass(['complex-view'])
        await open(id)
        await expect(shown).toHaveClass([view])
        expect((await shown.boundingBox()).y).toBe((await workspace.boundingBox()).y)
      }
    })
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
