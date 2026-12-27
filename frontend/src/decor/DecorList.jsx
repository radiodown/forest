import { useState } from 'react'
import { Copy, Pencil, Plus, Trash2, TriangleAlert, X } from 'lucide-react'
import { Dialog, IconButton } from '../Controls.jsx'
import { catalog, checked, families, groups, memberOf, members } from './catalog.js'
import { lookOf, makerOf, sizeText, won } from './format.js'
import './decor.css'

// Renderings of our own models, see README.md.
const pictures=import.meta.glob('./pictures/*.webp',{eager:true,query:'?url&no-inline',import:'default'})
export const pictureOf=(id,look)=>pictures[`./pictures/${id}-${look}.webp`]

const problems={wall:'벽이나 붙박이 가구와 겹침',item:'다른 가구와 겹침',door:'문이 열리는 자리',loose:'벽걸이 TV를 걸 벽이 아님'}
export const problemText=found=>found.map(id=>problems[id]).join(' · ')

function LayoutBar({decor}) {
  const {set,layout,edit}=decor
  const [renaming,setRenaming]=useState(false), [asking,setAsking]=useState(false)
  return <div className="decor-layouts">
    {renaming
      ? <form onSubmit={e=>{ e.preventDefault(); edit.layout('rename',{name:new FormData(e.currentTarget).get('name')}); setRenaming(false) }}>
        <input name="name" aria-label="배치안 이름" defaultValue={layout.name} maxLength={24} autoFocus
          onFocus={e=>e.target.select()} onKeyDown={e=>{ if (e.key==='Escape') setRenaming(false) }}/>
        <button>저장</button>
      </form>
      : <select aria-label="배치안" value={layout.id} onChange={e=>edit.layout('switch',{id:Number(e.target.value)})}>
        {set.list.map(l=><option key={l.id} value={l.id}>{l.name} ({l.items.length})</option>)}
      </select>}
    {!renaming && <>
      <IconButton label="배치안 이름 변경" text="이름" icon={Pencil} size={15} onClick={()=>setRenaming(true)}/>
      <IconButton label="이 배치안 복사" text="복사" icon={Copy} size={15} onClick={()=>edit.layout('new',{copy:true})}/>
      <IconButton label="빈 배치안 추가" text="추가" icon={Plus} size={16} onClick={()=>edit.layout('new')}/>
      <IconButton label="배치안 삭제" text="삭제" icon={Trash2} size={15} disabled={set.list.length===1 && !layout.items.length}
        onClick={()=>layout.items.length ? setAsking(true) : edit.layout('drop')}/>
    </>}
    {asking && <Dialog title="배치안 삭제" onClose={()=>setAsking(false)}>
      <p>'{layout.name}'에 놓은 가구 {layout.items.length}개를 지웁니다. 되돌릴 수 없습니다.</p>
      <div className="decor-confirm">
        <button onClick={()=>setAsking(false)}>취소</button>
        <button className="danger" onClick={()=>{ setAsking(false); edit.layout('drop') }}>삭제</button>
      </div>
    </Dialog>}
  </div>
}

// The size of a member of a family, and which way it stands. `pick` gets
// what has been chosen.
export function Variants({product:{family,cells,way},pick}) {
  const {sizes,unit,turns,ways}=families[family]
  return <>
    <div className="decor-cells" role="group" aria-label={sizes}>
      {[...new Set(members(family).map(([,p])=>p.cells))].map(c=><button key={c} aria-label={c+unit} aria-pressed={c===cells} onClick={()=>pick(c,way)}>{c}</button>)}
    </div>
    {ways && <div className="decor-ways" role="group" aria-label={turns}>
      {ways.map(w=><button key={w} disabled={!way} aria-pressed={w===way} onClick={()=>pick(cells,w)}>{w}</button>)}
    </div>}
  </>
}

function Product({first,add,disabled}) {
  const {family}=catalog[first]
  // What the visitor has chosen stays, even if another size comes without it.
  const [wanted,setWanted]=useState({cells:catalog[first].cells,way:catalog[first].way})
  const id=family ? memberOf(family,wanted.cells,wanted.way) : first, product=catalog[id]
  const looks=Object.entries(product.looks), look=product.looks[wanted.look] ? wanted.look : looks[0][0]
  const {name,price}=product.looks[look]
  const colours=looks.length>1 && <div className="decor-looks" role="group" aria-label={product.name+' 색상'}>
    {looks.map(([key,l])=><button key={key} aria-label={l.name} title={l.name} aria-pressed={key===look}
      style={{background:l.chip}} onClick={()=>setWanted({...wanted,look:key})}/>)}
  </div>
  return <li className="decor-product">
    <button className="decor-add" disabled={disabled} onClick={()=>add(id,look)} aria-label={makerOf(product)+' '+name+' 추가'}>
      <img src={pictureOf(id,look)} alt="" width="76" height="76" loading="lazy"/>
      <span>
        <strong>{makerOf({maker:product.maker,name:families[family]?.name ?? product.name})}</strong>
        <small className="measurement">{sizeText(product)}</small>
        <small>{looks.length>1 ? name : won(price)}</small>
        {looks.length>1 && <small className="decor-price">{won(price)}</small>}
      </span>
      <Plus size={16} aria-hidden="true"/>
    </button>
    {family ? <div className="decor-options">
      <Variants product={product} pick={(cells,way)=>setWanted({...wanted,cells,way:way ?? wanted.way})}/>
      {colours}
    </div> : colours}
  </li>
}

function Placed({decor}) {
  const {layout:{items},selected,wrong,edit}=decor
  const rows=items.filter(item=>catalog[item.product])
  const prices=rows.map(item=>lookOf(catalog[item.product],item.look).price)
  const total=prices.reduce((sum,p)=>sum+(p ?? 0),0), unknown=prices.filter(p=>p==null).length
  if (!rows.length) return <p className="decor-hint">아직 놓은 가구가 없습니다. 위의 '가구 추가'에서 제품을 누르면 어울리는 빈자리에 놓입니다.</p>
  return <>
    <ul className="decor-placed">
      {rows.map(item=>{
        const product=catalog[item.product], look=lookOf(product,item.look), found=wrong[item.id]
        return <li key={item.id} aria-current={item.id===selected}>
          <button onClick={()=>edit.select(item.id===selected ? null : item.id)}>
            <i style={{background:look.chip}}/>
            <span>{makerOf(product)}<small>{found ? <em><TriangleAlert size={11}/>{problemText(found)}</em> : look.name}</small></span>
            <small className="decor-price">{look.price==null ? '—' : won(look.price)}</small>
          </button>
          <IconButton label={product.name+' 빼기'} text="빼기" icon={X} size={14} onClick={()=>edit.remove(item.id)}/>
        </li>
      })}
    </ul>
    <div className="decor-total">
      <span>합계 {rows.length}개</span><strong>{won(total)}</strong>
      <small>{checked.replaceAll('-','.')}에 확인한 온라인 가격 · 배송비 별도{unknown>0 && ` · 가격 미확인 ${unknown}개 제외`}</small>
    </div>
  </>
}

export default function DecorList({decor,onAdd}) {
  const [group,setGroup]=useState('sofa'), [tab,setTab]=useState('add')
  const {layout,ready,edit,tools,wrong}=decor
  function add(product,look) {
    const item=tools.current?.spot(product,look)
    if (!item) return
    edit.add(item)
    onAdd?.()
  }
  const troubled=layout.items.filter(item=>wrong[item.id]).length
  return <aside id="explorer" className="decor-list" aria-label="집꾸미기">
    <header><h2>집꾸미기</h2></header>
    <LayoutBar decor={decor}/>
    <div className="decor-tabs" role="group" aria-label="목록">
      <button aria-pressed={tab==='add'} onClick={()=>setTab('add')}>가구 추가</button>
      <button aria-pressed={tab==='placed'} onClick={()=>setTab('placed')}>놓은 가구 {layout.items.length}{troubled>0 && <b title={`확인할 가구 ${troubled}개`}>{troubled}</b>}</button>
    </div>
    {tab==='add' && <div className="decor-groups" role="group" aria-label="가구 종류">
      {groups.map(([id,name])=><button key={id} aria-pressed={id===group} onClick={()=>setGroup(id)}>{name}</button>)}
    </div>}
    <div className="decor-scroll">
      {tab==='add' ? <ul key={group}>
        {Object.entries(catalog).filter(([id,p])=>p.group===group && (!p.family || families[p.family].first===id)).map(([id])=>
          <Product key={id} first={id} add={add} disabled={!ready}/>)}
      </ul> : <Placed decor={decor}/>}
      <p className="decor-notice">이케아·아르테미데·와피데일·KEF·LEAK·삼성전자·LG전자의 공식 앱이 아닙니다. 각 회사가 공개한 제품 치수로 직접 만든 모형이며, 쿠션 볼륨처럼 공개되지 않은 부분은 사진으로 추정했습니다. 구매 전에 제품 페이지에서 치수와 가격을 확인하세요.</p>
    </div>
  </aside>
}
