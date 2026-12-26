import { expect, test } from '@playwright/test'

// Building a model blocks the page. The new screen and its loading sign have
// to be drawn first, or a tap seems to do nothing for a second or two.
test('3D 화면은 먼저 열리고 로딩 표시가 보인 다음에 모델을 만든다',async({page})=>{
  await page.addInitScript(()=>{
    localStorage.setItem('forest.workspace',
      JSON.stringify({tabIds:['overview','site-3d','unit-84B','unit-84A'],activeId:'overview'}))
    let sign
    window.builds=[]
    function tick() {
      const text=document.querySelector('.view-loading')?.textContent
      // Runs after this frame has been drawn.
      setTimeout(()=>{ sign=text })
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
    const getContext=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(type,...rest) {
      const context=getContext.call(this,type,...rest)
      if (type==='webgl2' && !this.dataset.counted) {
        this.dataset.counted=true
        window.builds.push(sign ?? null)
      }
      return context
    }
  })
  await page.goto('/')
  const tab=id=>page.locator('[id="tab-'+id+'"]')
  const sign=page.locator('.view-loading')
  async function built(text,act) {
    await page.evaluate(()=>{ window.builds.length=0 })
    await act()
    await expect.poll(()=>page.evaluate(()=>window.builds)).toEqual([text])
    await expect(sign).toHaveCount(0)
  }
  await built('단지 3D를 불러오는 중…',()=>tab('site-3d').click())
  await built('84B 3D를 불러오는 중…',()=>tab('unit-84B').click())
  // The code is there by now, so that building starts at once.
  await built('84A 3D를 불러오는 중…',()=>tab('unit-84A').click())

  const view=page.locator('.unit-view:visible')
  await built('84A 3D를 불러오는 중…',()=>view.getByRole('radio',{name:'비확장'}).click())
  await expect(view.locator('canvas')).toHaveCount(1)
  await view.getByRole('button',{name:'실내 탐색',exact:true}).click()
  await expect(view).toHaveAttribute('data-inside','true')
})

test('지하층에서 연 단지 3D도 지상을 만들기 전에 로딩 표시를 보인다',async({page})=>{
  const problems=[]
  page.on('pageerror',error=>problems.push(error.message))
  await page.goto('/?sitePlace=b1#site-3d')
  const stage=page.locator('.complex-stage')
  const canvas=stage.locator('canvas')
  await expect(stage.locator('.view-zoom')).toBeVisible()
  await expect(stage.locator('.view-loading')).toHaveCount(0)
  await stage.evaluate(el=>{
    window.signs=[]
    new MutationObserver(()=>{
      const text=el.querySelector('.view-loading')?.textContent
      if (text) window.signs.push(text)
    }).observe(el,{childList:true,subtree:true})
  })
  await stage.getByRole('button',{name:'전체 보기',exact:true}).click()
  await expect.poll(()=>page.evaluate(()=>window.signs[0])).toBe('지상을 불러오는 중…')
  await expect(stage.locator('.view-loading')).toHaveCount(0)
  await expect(canvas).toHaveAttribute('data-settled','true')
  await expect(stage.locator('.complex-labels button:visible').first()).toBeVisible()
  expect(problems).toEqual([])
})

// Setting the size of a canvas clears it, even if the size stays the same.
test('로딩 표시가 사라진 다음에는 품질을 바꿔도 빈 화면이 보이지 않는다',async({page})=>{
  await page.addInitScript(()=>{
    localStorage.setItem('forest.workspace',
      JSON.stringify({tabIds:['overview','site-3d','unit-84A'],activeId:'overview'}))
    const cleared=new Set()
    window.blank=[]
    const size=Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype,'width')
    Object.defineProperty(HTMLCanvasElement.prototype,'width',{...size,set(value) {
      size.set.call(this,value)
      if (this.dataset.quality) cleared.add(this)
    }})
    const context=WebGL2RenderingContext.prototype
    for (const name of ['drawArrays','drawElements']) {
      const draw=context[name]
      context[name]=function(...args) {
        cleared.delete(this.canvas)
        draw.apply(this,args)
      }
    }
    function tick() {
      // Runs after this frame has been drawn.
      setTimeout(()=>{
        for (const {isConnected,clientWidth,ariaLabel} of cleared)
          if (isConnected && clientWidth && !document.querySelector('.view-loading')) window.blank.push(ariaLabel)
      })
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  await page.goto('/')
  const open=async id=>{
    await page.locator('[id="tab-'+id+'"]').click()
    const canvas=page.locator(id==='site-3d'?'.complex-canvas canvas':'.unit-canvas canvas')
    await expect(canvas).toHaveAttribute('data-settled','true')
    await expect(page.locator('.view-loading')).toHaveCount(0)
  }
  await open('site-3d')
  await open('unit-84A')
  await page.getByLabel('공간 선택',{exact:true}).selectOption('거실')
  await page.getByRole('button',{name:'화면 설정',exact:true}).click()
  await page.getByRole('switch',{name:'고품질 모드',exact:true}).click()
  await open('unit-84A')
  await expect(page.locator('.unit-canvas canvas')).toHaveAttribute('data-quality','high')
  expect(await page.evaluate(()=>window.blank)).toEqual([])
})
