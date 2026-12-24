import atlas from './finishes.json' with { type:'json' }

// The schedule lists the tile size, not the laying direction. Dimensions
// below are horizontal × vertical (or X × Z) in mm in the unmirrored plan.
export const tileSize = {
  entryTile:[600,600], bathTile:[300,300], balconyTile:[200,200],
  bathWide:[600,300], bathTall:[300,600], backsplash:[600,300], artWall:[1200,600],
  slab1000:[1000,3000], slab1200:[1200,2780],
  kitchen1000:[3000,1000], kitchen1620:[3240,1620], kitchen1500:[3000,1500], kitchen1200:[3000,1200],
  top1620:[3240,1620], top1600:[3200,1600],
}

export function sample(code,kind='plain') {
  const {index,color}=atlas.cells[code]
  return [color,kind,index,code]
}

const compact = {
  paper:['BC6322-2','88263-6','4250-1','10362-3'],
  entry:'IR BOLD WHITE', trim:'YQ2906-G3', cabinet:'KWH203EMT',
  splash:'IR PALCO WHITE', top:'ST-012',
  ceramic:'BIANCO LASA', art:'BIANCO LASA', stone:'LV563',
  upper:'지정 프로스트 유리', backsplash:'kitchen1000',
}
const medium = {
  paper:['360-2','88244-6','C5200-1','10348-7'],
  entry:'IR VILLY WHITE', trim:'P1MK5T', cabinet:'KAEL8-SR',
  splash:'IR SAND IVORY', top:'LV562',
  ceramic:'LAMINAM CALCE BIANCO', art:'MAXFINE LAVICA PEARL', stone:'LV562',
  upper:'PN54001PUK', backsplash:'kitchen1620',
}
const large = {
  paper:['4240-3','7085-18','10450-5','BC6327-2'],
  entry:'IR CROBA WHITE', trim:'YQ4801-L8', cabinet:'NCAC1-SR',
  splash:'IR SAND IVORY', top:'LV562',
  ceramic:'ALASKA WHITE', art:'UNIQUE TRAVERTINE MINIMAL WHITE', stone:'LV562',
  upper:'지정 브론즈 유리', backsplash:'kitchen1500',
}

// plan.key omits the -P suffix. The 192-P and 197-P schedules are shared.
const schedules = {
  '63':[compact,1], '74':[compact,1], '84A':[medium,1], '84B':[medium,1], '84C':[medium,1],
  '99':[large,1], '113':[large,2], '152':[large,2], '171':[large,2], '192':[large,3], '197':[large,3],
}

export const productName = code=>({
  'ST-012':'ST-012 스노우브릭', LV562:'LV562 브라운헤이즈', LV563:'LV563 미스티 헤이즈',
}[code] ?? code)

// The panel and GPU share these choices. Slot names refer to applications,
// since the same PET or stone can occur on several independent surfaces.
function finishChoices(key,spec,base,penthouse) {
  const small=spec===compact
  const floorPage=penthouse?8:9
  const wallPage=key==='171'?5:6
  const kitchenPage=penthouse?6:7
  const ceramic=penthouse?'SLATE ALASKA':spec.ceramic
  const option=(id,label,detail,paints)=>({id,label,detail,paints})
  const basic=(label,detail,...keys)=>option('basic',label,detail,
    Object.fromEntries(keys.map(k=>[k,base[k]])))
  const art=sample(spec.art,spec===large?'slab1200':'slab1000')
  const groups=[
    {id:'floor',title:'바닥 마감',room:'거실',page:floorPage,items:[
      basic('강마루','기본 폭 · 지정 색상 및 패턴','wood'),
      option('wide','광폭 강마루','넓은 폭 · 지정 색상 및 패턴',{
        wood:sample('광폭 강마루 '+(small?'63':spec===medium?'84':'99'),'wideOak'),
      }),
    ]},
    {id:'living',title:small?'거실 아트월':'거실 아트월 · 소파 뒷벽',room:'거실',page:wallPage,items:[
      basic('아트월 타일','IR ESTONA BIANCO'+(small?'':' · 뒷벽은 벽지'),...(small?['art']:['art','sofaWall'])),
      option('ceramic','대형 세라믹',spec.art,small?{art}:{art,sofaWall:art}),
    ]},
    {id:'kitchen',title:'주방 벽 · 상판',room:'주방',page:wallPage===kitchenPage?wallPage:wallPage+'–'+kitchenPage,items:[
      basic('타일 · '+(small?'인조대리석':'엔지니어드 스톤'),spec.splash+' / '+productName(spec.top),'splash','top'),
      option('stone','엔지니어드 스톤',productName(spec.stone),{
        splash:sample(spec.stone,'stone'),...(small?{top:sample(spec.stone,'stone')}:{}),
      }),
      option('ceramic','세라믹',ceramic,{
        splash:sample(ceramic,penthouse?'kitchen1200':spec.backsplash),
        top:sample(ceramic,spec===large?'top1600':'top1620'),
      }),
    ]},
  ]
  // 171-P has no special upper door in its furniture table.
  if (key!=='171') {
    const upper=penthouse?'CLEAR REFLECTIVE GLASS':spec.upper
    const lower=spec===large && !penthouse
    groups.push({
      id:'doors',title:lower?'주방 상부장 · 하부장':'주방 상부장',room:'주방',
      page:penthouse||key==='84B'?3:lower?'3–4':4,items:[
        basic(penthouse?'멜라민 도어':'PET 도어',base.upperDoor[3],'upperDoor'),
        option('special','주방 특화',upper+(lower?' / PN2003PUK':''),{
          upperDoor:sample(upper,spec===medium?'sheet':'cabinetGlass'),
          ...(spec===medium?{upper:sample(upper,'sheet')}:{}),
          ...(lower?{lowerDoor:sample('PN2003PUK','sheet')}:{}),
        }),
      ],
    })
  }
  const panel=sample(spec.trim,'wallPanel')
  groups.push({id:'hall',title:'현관 · 복도'+(small?' · 소파 뒷벽':''),room:'현관',page:floorPage,items:[
    basic('실크 벽지',spec.paper[0],'hallWall'),
    option('sheet','PVC 시트 패널',spec.trim,small?{hallWall:panel,sofaWall:panel}:{hallWall:panel}),
  ]})
  return groups
}

export function finishes({key,paid={},selection:options={}},selection={}) {
  const [spec,wideBath]=schedules[key]
  const penthouse=['152','171','192','197'].includes(key)
  const [living,storage,master,bedroom]=spec.paper.map(code=>sample(code,'wall'))
  const trim=sample(spec.trim,'sheet')
  const cabinet=sample(spec.cabinet,'sheet')
  const pantry=spec===large && !penthouse ? sample('KAEA2-SR','sheet') : cabinet
  const lower=penthouse ? sample('멜라민 하부장','sheet') : cabinet
  // 171-P lists PET for locally made kitchen doors and only specifies
  // Hi-melamine for the base, refrigerator and tall units.
  const upper=key==='171' ? sample('KAEA2-SR','sheet') :
    penthouse ? sample('멜라민 상부장','sheet') : cabinet
  const entry=sample(spec.entry,'entryTile')
  const natural=sample('지정 천연석','stone')
  const ceiling=sample('R82187-2','wall')
  const bathTile=sample('IR SPO WHITE','bathTile')
  const balconyTile=sample('NDD8454','balconyTile')
  const paint=sample('YA541')
  const base={
    wood:sample('강마루 '+(spec===compact?key:spec===medium?'84':'99'),'oak'),
    art:sample('IR ESTONA BIANCO','artWall'), sofaWall:living, hallWall:living,
    top:sample(spec.top,'stone'), splash:sample(spec.splash,'backsplash'),
    upper, upperDoor:upper, lowerDoor:lower,
  }
  const groups=finishChoices(key,spec,base,penthouse)
  const installed={
    doors:(paid.kitchen || (options.kitchen && (!penthouse || key==='152'))) && 'special',
    kitchen:options.worktop,
    living:options.living && 'ceramic',
    hall:options.hall && 'sheet',
    floor:options.floor,
  }
  if (options.floor) {
    // Representative colors sampled from the two swatches on PDF page 42.
    const [label,hex]=options.floor==='misty' ? ['미스티 그레이','#d9ccc1'] : ['켄챠 그레이','#c4bab2']
    groups[0].items.push({id:options.floor,label,detail:'동화자연마루 · 161 × 1,215 mm',paints:{wood:[hex,'wideOak',-1,label]}})
  }
  const slots={...base}
  for (const group of groups) {
    // An applied option takes precedence over an independent finish sample.
    group.installed=Boolean(installed[group.id])
    const id=installed[group.id] || selection[group.id]
    group.active=group.items.find(item=>item.id===id) ?? group.items[0]
    Object.assign(slots,group.active.paints)
  }
  for (const name of Object.keys(slots)) slots[name]=[...slots[name],name]
  // The kitchen package includes engineered stone at the display even
  // with the standard 74 worktop. A ceramic selection covers the niche.
  const displayStone=key==='74' && groups.find(g=>g.id==='kitchen').active.id!=='ceramic'
    ? sample(spec.stone,'stone') : slots.top
  slots.displayStone=[...displayStone.slice(0,4),'displayStone']
  const {wood,hallWall}=slots
  function room(name) {
    if (name.startsWith('욕실')) {
      const wide=name==='욕실 '+wideBath
      const code=spec===large ? (wide?'IR FAMIA WH':'IR BAMBOO IV') : (wide?'EL 36LG':'EL 7036')
      return {floor:bathTile,wall:sample(code,wide?'bathWide':'bathTall'),ceiling:['#f5f6f7','abs']}
    }
    if (/발코니|다용도실|실외기실/.test(name))
      return {floor:balconyTile,wall:paint,ceiling:paint,skirt:sample('HB0180')}
    if (name.endsWith('현관')) return {floor:entry,wall:options.hall?living:hallWall,ceiling,skirt:natural}
    let wall=name==='복도'?hallWall:living
    if (/팬트리|드레스룸|수납공간/.test(name)) wall=storage
    if (/침실|알파룸|멀티룸|스터디룸/.test(name) && !name.includes('드레스룸')) wall=bedroom
    if (name==='침실 1' || (penthouse && name==='알파룸') ||
        (['192','197'].includes(key) && name==='침실 4')) wall=master
    return {floor:wood,wall,ceiling,skirt:trim}
  }
  return optionFinishes({key,paid},{
    room,groups,...slots,ceiling,trim,cabinet,natural,bathTile,
    hood:[spec===large?'#a78b73':'#bec0bd','metal'],
    window:sample(spec===large?'YQ4801-L8':'YQ2906-G3','sheet'),
    pantry,lower,tall:key==='113'?pantry:lower,
  })
}

// The wall-backed dressing system is specific to the paid floor plan.
export function optionFinishes({key,paid},basic) {
  const large=key==='99'||key==='113'
  const compact=key==='63'||key==='74'
  const result={...basic}
  if ((paid.dress || paid.dress4) && ['152','171','192','197'].includes(key)) {
    result.shelf=sample('YQ4801-L8','sheet')
    result.backing=sample('KAEA2-SR','sheet')
  } else if (paid.dress) {
    result.shelf=sample(large?'YQ1807-J3':compact?'A9YA3T':'P1MK5T','sheet')
    result.backing=sample(large?'SM1-TNG405':compact?'2470SCL':'A35-328','sheet')
  }
  return result
}
