import { expect, test } from '@playwright/test'

test.use({reducedMotion:'reduce'})

function qualityControls(page) {
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',message=>{
    if (message.type()==='error' || message.text().includes('THREE.')) errors.push(message.text())
  })
  return {
    settings:page.getByRole('button',{name:'화면 설정',exact:true}),
    toggle:page.getByRole('switch',{name:'고품질 모드',exact:true}),
    errors,
  }
}

test('고품질 모드를 바꿔도 방과 수동 시야각을 유지하고 이동을 멈추면 해상도를 복원한다',async({page})=>{
  const {settings,toggle,errors}=qualityControls(page)
  await page.addInitScript(()=>localStorage.setItem('forest.workspace',
    JSON.stringify({tabIds:['overview','unit-84A'],activeId:'unit-84A'})))
  await page.goto('/')
  const canvas=page.locator('.unit-canvas canvas')
  const tab=page.locator('#tab-unit-84A')
  const picker=page.getByLabel('공간 선택',{exact:true})
  const lens=page.getByRole('button',{name:'시야각',exact:true})
  const slider=page.getByRole('slider',{name:'시야각'})
  const ready=async()=>{
    await expect(canvas).toHaveAttribute('data-scenery','ready')
    await expect(canvas).toHaveAttribute('data-settled','true')
  }
  await picker.selectOption('거실')
  await lens.click()
  await slider.fill('70')
  await lens.click()
  await ready()
  await expect(canvas).toHaveAttribute('data-quality','standard')
  const original=await canvas.elementHandle()
  const before=await canvas.screenshot()
  await settings.click()
  await expect(toggle).not.toBeChecked()
  await toggle.check()
  await tab.click()
  await expect(canvas).toHaveAttribute('data-quality','high')
  await ready()
  expect(await canvas.evaluate((el,previous)=>el===previous,original)).toBe(true)
  await expect(picker).toHaveValue('거실')
  await lens.click()
  await expect(slider).toHaveValue('70')
  await lens.click()
  expect((await canvas.screenshot()).equals(before)).toBe(false)
  const size=()=>canvas.evaluate(el=>el.width)
  const sharp=await size()
  await canvas.focus()
  await page.keyboard.down('ArrowLeft')
  try {
    await expect.poll(size).toBeLessThan(sharp)
  } finally {
    await page.keyboard.up('ArrowLeft')
  }
  await ready()
  expect(await size()).toBe(sharp)
  await page.getByRole('button',{name:'창밖 풍경'}).click()
  await settings.click()
  await toggle.uncheck()
  await tab.click()
  await expect(canvas).toHaveAttribute('data-quality','standard')
  await expect(canvas).toHaveAttribute('data-scenery','off')
  await expect(canvas).toHaveAttribute('data-settled','true')
  expect(errors).toEqual([])
})

test('집꾸미기 조명은 저녁에도 화면 설정의 고품질 모드를 따른다',async({page})=>{
  const {settings,toggle,errors}=qualityControls(page)
  await page.setViewportSize({width:1024,height:720})
  await page.addInitScript(()=>{
    localStorage.setItem('forest.decorQuality','true')
    localStorage.setItem('forest.showScenery','false')
  })
  await page.goto('/#decor')
  const canvas=page.locator('.unit-canvas canvas')
  const evening=page.getByRole('button',{name:'저녁 조명'})
  await expect(canvas).toHaveAttribute('data-quality','standard')
  await expect(page.getByRole('button',{name:'고품질 조명'})).toHaveCount(0)
  await page.getByRole('group',{name:'가구 종류'}).getByRole('button',{name:'조명'}).click()
  await page.getByRole('button',{name:/^Artemide 톨로미오 플로어 .* 추가$/}).click()
  await page.getByRole('button',{name:'선택 해제'}).click()
  await page.getByRole('button',{name:'실내 탐색'}).click()
  await evening.click()
  await expect(canvas).toHaveAttribute('data-settled','true')
  await expect(canvas).toHaveAttribute('data-quality','standard')
  for (const high of [true,false]) {
    await settings.click()
    await expect(toggle).toHaveAccessibleDescription(/집꾸미기 조명/)
    await toggle.setChecked(high)
    await page.locator('#tab-decor').click()
    await expect(canvas).toHaveAttribute('data-quality',high?'high':'standard')
    await expect(canvas).toHaveAttribute('data-settled','true')
    await expect(evening).toHaveAttribute('aria-pressed','true')
  }
  expect(errors).toEqual([])
})

test('좁은 화면에서도 선택을 저장하고 다시 열면 단지 3D에 반영한다',async({page})=>{
  await page.setViewportSize({width:320,height:720})
  const {settings,toggle,errors}=qualityControls(page)
  await page.goto('/')
  await settings.click()
  await expect(toggle).toBeInViewport({ratio:1})
  await expect(toggle).toHaveAccessibleDescription(/이동/)
  await toggle.check()
  await page.reload()
  await expect(toggle).toBeChecked()
  await page.locator('#tab-site-3d').click()
  const site=page.locator('.complex-canvas canvas')
  await expect(site).toHaveAttribute('data-quality','high')
  await expect(site).toHaveAttribute('data-settled','true')
  await settings.click()
  await toggle.uncheck()
  await page.locator('#tab-site-3d').click()
  await expect(site).toHaveAttribute('data-quality','standard')
  await expect(site).toHaveAttribute('data-settled','true')
  expect(errors).toEqual([])
})

test('고품질 조경과 야간 창밖 보기에서 모두 렌더링을 끝낸다',async({page})=>{
  const {errors}=qualityControls(page)
  await page.addInitScript(()=>localStorage.setItem('forest.highQuality','true'))
  await page.goto('/?sitePlace=signature#site-3d')
  const site=page.locator('.complex-canvas canvas')
  const button=name=>page.getByRole('button',{name,exact:true})
  await expect(site).toHaveAttribute('data-settled','true')
  await button('전체 보기').click()
  await expect(site).toHaveAttribute('data-settled','true')
  await button('그림자').click()
  await page.getByLabel('한국 시각',{exact:true}).press('Home')
  await expect(page.locator('.complex-sun output')).toHaveText('00:00')
  await button('동 정보').click()
  await button('창밖 보기').click()
  const canvas=page.locator('.unit-canvas canvas')
  await expect(canvas).toHaveAttribute('data-quality','high')
  await expect(canvas).toHaveAttribute('data-scenery','ready')
  await expect(canvas).toHaveAttribute('data-settled','true')
  expect(errors).toEqual([])
})

test('창밖을 불러오는 도중 품질을 전환해도 최신 설정으로 마무리한다',async({page})=>{
  const {settings,toggle,errors}=qualityControls(page)
  const image=Promise.withResolvers()
  await page.route(url=>url.pathname.endsWith('/surroundings-inner.webp') && !url.searchParams.has('import'),
    route=>image.resolve(route),{times:1})
  await page.addInitScript(()=>localStorage.setItem('forest.workspace',
    JSON.stringify({tabIds:['overview','unit-84B'],activeId:'unit-84B'})))
  await page.goto('/')
  const canvas=page.locator('.unit-canvas canvas')
  await page.getByLabel('공간 선택',{exact:true}).selectOption('거실')
  const request=await image.promise
  await expect(canvas).toHaveAttribute('data-scenery','loading')
  await settings.click()
  await toggle.check()
  await page.locator('#tab-unit-84B').click()
  await expect(canvas).toHaveAttribute('data-quality','high')
  await request.continue()
  await expect(canvas).toHaveAttribute('data-scenery','ready')
  await expect(canvas).toHaveAttribute('data-settled','true')
  expect(errors).toEqual([])
})

test('고품질 단지에서 커서를 움직여도 강조한 동 밖의 조명은 그대로 둔다',async({page})=>{
  const {errors}=qualityControls(page)
  await page.addInitScript(()=>{
    localStorage.setItem('forest.highQuality','true')
    // Let the check read the canvas between frames.
    const getContext=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(type,options) {
      return getContext.call(this,type,type==='webgl2' ? {...options,preserveDrawingBuffer:true} : options)
    }
  })
  await page.goto('/#site-3d')
  const canvas=page.locator('.complex-canvas canvas')
  const marked=page.locator('[data-building][data-hover="true"]')
  await expect(canvas).toHaveAttribute('data-settled','true')
  await canvas.evaluate(el=>{
    const small=document.createElement('canvas')
    small.width=96
    small.height=60
    const ctx=small.getContext('2d',{willReadFrequently:true})
    const read=()=>{
      ctx.clearRect(0,0,96,60)
      ctx.drawImage(el,0,0,96,60)
      return ctx.getImageData(0,0,96,60).data
    }
    const rest=read()
    window.changed=[]
    function compare() {
      const now=read()
      let cells=0
      for (let i=0;i<rest.length;i+=4) if ([0,1,2].some(c=>Math.abs(now[i+c]-rest[i+c])>3)) cells++
      window.changed.push(cells/(96*60))
      requestAnimationFrame(compare)
    }
    compare()
  })
  const {width,height}=await canvas.boundingBox()
  let highlighted=0
  for (let i=0;i<=20;i++) {
    await canvas.hover({position:{x:width*(.25+.025*i),y:height*.5}})
    await page.waitForTimeout(80)
    highlighted+=await marked.count()
  }
  expect(highlighted).toBeGreaterThan(5)
  await page.mouse.move(0,0)
  await expect(marked).toHaveCount(0)
  await expect(canvas).toHaveAttribute('data-settled','true')
  await expect.poll(()=>page.evaluate(()=>window.changed.at(-1))).toBe(0)
  const changed=await page.evaluate(()=>window.changed)
  expect(Math.max(...changed)).toBeGreaterThan(0)
  expect(Math.max(...changed)).toBeLessThan(.08)
  expect(errors).toEqual([])
})

test.describe('고해상도 화면',()=>{
  // On this display the canvas size in pixels is not a whole number, so that
  // copies of the finished picture could also end up slightly stretched.
  test.use({deviceScaleFactor:2})

  for (const place of ['all','sunken']) {
    test('고품질 단지는 시점을 움직일 때와 멈춘 뒤의 화면이 같다 · '+place,async({page})=>{
      const {errors}=qualityControls(page)
      await page.addInitScript(()=>{
        localStorage.setItem('forest.highQuality','true')
        const getContext=HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext=function(type,options) {
          return getContext.call(this,type,type==='webgl2' ? {...options,preserveDrawingBuffer:true} : options)
        }
      })
      await page.goto('/?sitePlace='+place+'#site-3d')
      const canvas=page.locator('.complex-canvas canvas')
      await expect(canvas).toHaveAttribute('data-settled','true')
      const {brightness,cells}=await canvas.evaluate(async el=>{
        const small=document.createElement('canvas')
        small.width=280
        small.height=170
        const ctx=small.getContext('2d',{willReadFrequently:true})
        const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve)))
        const read=()=>{
          ctx.clearRect(0,0,280,170)
          ctx.drawImage(el,0,0,280,170)
          return ctx.getImageData(0,0,280,170).data
        }
        // Turn there and back, then keep every frame until the view rests.
        for (const key of ['ArrowLeft','ArrowRight']) {
          el.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}))
          await frame()
        }
        const frames=[read()]
        do {
          await frame()
          frames.push(read())
        } while (el.dataset.settled!=='true')
        const rest=frames.at(-1), size=rest.length/4
        const differences=frames.map(now=>{
          let sum=0, changed=0
          for (let i=0;i<rest.length;i+=4) {
            sum+=now[i+1]-rest[i+1]
            if ([0,1,2].some(c=>Math.abs(now[i+c]-rest[i+c])>8)) changed++
          }
          return [Math.abs(sum/size),changed/size]
        })
        return {brightness:Math.max(...differences.map(d=>d[0])),cells:Math.max(...differences.map(d=>d[1]))}
      })
      expect(brightness).toBeLessThan(.5)
      expect(cells).toBeLessThan(.06)
      expect(errors).toEqual([])
    })
  }
})
