import { expect, test } from '@playwright/test'

async function open84A(page,tab) {
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',message=>{if (message.type()==='error') errors.push(message.text())})
  await page.addInitScript(id=>{
    localStorage.setItem('forest.workspace',JSON.stringify({tabIds:['overview',id],activeId:id}))
    localStorage.setItem('forest.showScenery','false')
  },tab+'-84A')
  await page.goto('/')
  const view=page.locator('.'+tab+'-view')
  const button=name=>view.getByRole('button',{name,exact:true})
  const select=(name,id)=>view.getByLabel(name,{exact:true}).selectOption(id)
  const toggle=name=>view.getByRole('switch',{name,exact:true}).check()
  const open=async section=>{
    await button('세대 옵션').click()
    await view.locator('summary').filter({hasText:section}).click()
  }
  const watch=async (name,room)=>{
    await button(name+' 보기').click()
    await expect(view.locator('#paid-panel')).toBeHidden()
    await expect(view).toHaveAttribute('data-inside','true')
    await expect(view.getByLabel('공간 선택',{exact:true})).toHaveValue(room)
    await expect(view.locator('canvas')).toHaveAttribute('data-settled','true')
  }
  return {view,button,select,toggle,open,watch,errors}
}

test('전기쿡탑과 하부 오븐, 식기세척기, 후드의 가까이 보기와 마감표를 연결한다',async({page})=>{
  const {view,button,select,toggle,open,watch,errors}=await open84A(page,'unit')
  const kitchen='주방 가전·설비'
  await open(kitchen)
  await expect(button('오븐 보기')).toHaveCount(0)
  await toggle('주방특화')
  await select('식기세척기','die6')
  await select('전기쿡탑','hybrid')
  await expect(view.getByText(/LG BEY3GSBIE/)).toBeVisible()
  await watch('전기쿡탑','주방')
  await open(kitchen)
  await select('전기쿡탑','white')
  await watch('오븐','주방')
  await open(kitchen)
  await watch('식기세척기','주방')
  await button('세대 옵션').click()
  await watch('렌지후드','주방')
  await button('마감재').click()
  const schedule=view.locator('.unit-materials .unit-finishes')
  await schedule.locator('summary').click()
  for (const code of ['BEI3ANHLBIE','NQ36A6555CK','DIE6PT','열풍건조','HOOD-I'])
    await expect(schedule).toContainText(code)
  await expect(schedule).not.toContainText('BEY3GSBIE')
  expect(errors).toEqual([])
})

test('작은 화면에서 실별 모델명을 선택해 실내기와 욕실 가전을 확인한다',async({page})=>{
  await page.setViewportSize({width:390,height:844})
  const {view,select,toggle,open,watch,errors}=await open84A(page,'unit')
  const section='에어컨·생활설비'
  await open(section)
  await select('시스템 에어컨','3-0')
  await select('전동커튼','basic')
  await toggle('현관도어 오토클로저')
  await toggle('각실제어 환기시스템')
  await toggle('욕실팬')
  await toggle('욕실비데')
  await view.getByText('설치 위치와 모델명',{exact:true}).click()
  await expect(view.locator('.paid-air')).toContainText('RNQ0161K2UP')
  await watch('침실 2 실내기','침실 2')
  await open(section)
  await watch('거실 에어컨','거실')
  await open(section)
  await watch('욕실팬','욕실 1')
  await open(section)
  await watch('일체형 비데','욕실 1')
  await open(section)
  await watch('전동커튼 구동부','거실')
  await open(section)
  await watch('환기구','거실')
  await open(section)
  await watch('오토클로저','현관')
  expect(errors).toEqual([])
})

test('평면도에서 세 가지 화구와 식기세척기 품번을 변경하고 기본형으로 복원한다',async({page})=>{
  const {view,button,select,open,errors}=await open84A(page,'plan')
  await open('주방 가전·설비')
  const hob=view.locator('[data-installation="cooktop"]')
  const dishwasher=view.locator('[data-installation="dishwasher"]')
  for (const [id,code] of [['hybrid','BEY3GSBIE'],['white','BEI3ANHLBIE'],['black','BEI3ASB4BIE']]) {
    await select('전기쿡탑',id)
    await expect(hob.locator('title')).toContainText(code)
    await expect(hob.locator('circle')).toHaveCount(id==='hybrid'?1:0)
  }
  await expect(button('전기쿡탑 보기')).toHaveCount(0)
  await select('식기세척기','die5')
  await expect(dishwasher.locator('title')).toContainText('DIE5PT')
  await select('식기세척기','die6')
  await expect(dishwasher.locator('title')).toContainText('DIE6PT')
  await button('선택 초기화').click()
  await expect(hob).toHaveCount(0)
  await expect(dishwasher).toHaveCount(0)
  expect(errors).toEqual([])
})
