import { useMemo, useState } from 'react'
import {
  CopyPlus, ExternalLink, FlipHorizontal2, Lightbulb, LightbulbOff, Moon, Redo2, RotateCcw, RotateCw, Trash2, TriangleAlert, Undo2, X,
} from 'lucide-react'
import { IconButton } from '../Controls.jsx'
import UnitViewer from '../unit/UnitViewer.jsx'
import { catalog, families, memberOf } from './catalog.js'
import { problemText, Variants } from './DecorList.jsx'
import { normal } from './fit.js'
import { lampText, lookOf, sizeText, won } from './format.js'
import { furnishing } from './furnish.js'
import { maxLamps } from './lampLight.js'
import './decor.css'

function ItemPanel({item,decor,mobile}) {
  const {edit,tools,wrong,rooms}=decor, product=catalog[item.product], look=lookOf(product,item.look), found=wrong[item.id]
  const turn=Math.round(normal(item.turn)), on=item.on!==false
  // Lights that are on, up to and including this one.
  const lit=decor.layout.items.filter(i=>catalog[i.product]?.lamp && i.on!==false), before=lit.slice(0,lit.indexOf(item)+1)
  const beams=before.reduce((sum,i)=>sum+(catalog[i.product].beams ?? 1),0)
  const colours=Object.keys(product.looks).length>1 && <div className="decor-choices" role="radiogroup" aria-label="색상">
    {Object.entries(product.looks).map(([key,l])=><button key={key} role="radio" aria-checked={l===look} title={l.name} aria-label={l.name}
      style={{'--chip':l.chip}} onClick={()=>{ if (l!==look) edit.change(item.id,{look:key}) }}/>)}
  </div>
  return <section className="unit-panel decor-item" aria-label="선택한 가구">
    <header>
      <h2>{product.maker} {families[product.family]?.name ?? product.name}</h2>
      <IconButton label="선택 해제" text="닫기" icon={X} size={17} onClick={()=>edit.select(null)}/>
    </header>
    <p className="measurement">{sizeText(product)}{rooms[item.id] && ' · '+rooms[item.id]}{product.lamp && <><br/>{lampText(product)}</>}</p>
    {found && <p className="decor-warning" role="status"><TriangleAlert size={14}/>{problemText(found)}</p>}
    {beams>maxLamps && <p className="decor-warning" role="status"><Lightbulb size={14}/>조명은 {maxLamps}개까지 켜집니다. {before.some(i=>catalog[i.product].beams) && '위아래를 함께 비추는 조명은 2개로 셉니다. '}다른 조명을 끄세요.</p>}
    {product.family ? <div className="decor-options">
      <Variants product={product} pick={(cells,way)=>{
        const next=memberOf(product.family,cells,way)
        if (next!==item.product) tools.current?.swap(next)
      }}/>
      {colours}
    </div> : colours}
    <p className="decor-look">{look.name}<strong>{won(look.price)}</strong></p>
    <div className="decor-turn" role="group" aria-label="배치">
      <IconButton label="왼쪽으로 90° 돌리기" text={mobile?'왼쪽 90°':'왼쪽 90° 회전'} icon={RotateCcw} onClick={()=>tools.current?.turn(90)}/>
      <label><input type="number" min="0" max="355" step="5" value={turn} aria-label="회전 각도"
        onChange={e=>{ if (Number.isFinite(e.target.valueAsNumber)) edit.change(item.id,{turn:normal(e.target.valueAsNumber)}) }}/>°</label>
      <IconButton label="오른쪽으로 90° 돌리기" text={mobile?'오른쪽 90°':'오른쪽 90° 회전'} icon={RotateCw} onClick={()=>tools.current?.turn(-90)}/>
      <span/>
      {product.lamp && <IconButton label={on?'조명 끄기':'조명 켜기'} text={on?'끄기':'켜기'} icon={on?Lightbulb:LightbulbOff}
        aria-pressed={on} onClick={()=>edit.change(item.id,{on:!on})}/>}
      {product.flips && <IconButton label="좌우 반전" text={mobile?'반전':'좌우 반전'} icon={FlipHorizontal2}
        aria-pressed={!!item.flip} onClick={()=>edit.change(item.id,{flip:!item.flip})}/>}
      <IconButton label="복제" icon={CopyPlus} onClick={()=>tools.current?.copy()}/>
      <IconButton label="삭제" icon={Trash2} onClick={()=>edit.remove(item.id)}/>
    </div>
    {product.hung && <label className="decor-height">화면 아래쪽 높이
      <input type="number" min="10" max={Math.floor(230-product.size[2]/10)} step="1" value={Math.round(item.y/10)}
        onChange={e=>{ if (e.target.validity.valid && e.target.value) edit.change(item.id,{y:e.target.valueAsNumber*10}) }}/>cm</label>}
    {product.about && <p className="decor-about">{product.about}</p>}
    <p className="decor-source">{product.maker==='IKEA' ? <>제품번호 {look.article}
      <a href={'https://www.ikea.com/kr/ko/p/'+look.page+'/'} target="_blank" rel="noreferrer">제품 페이지<ExternalLink size={11}/></a></> : <>{product.maker==='Artemide' ? '제조사 품번' : '모델명'} {look.article}</>}</p>
  </section>
}

export default function DecorView({decor,siteLight,highQuality,mobile,...props}) {
  const {layout,selected,edit,link,evening,setEvening,canUndo,canRedo}=decor
  const {items}=layout, item=items.find(i=>i.id===selected && catalog[i.product])
  const scene=useMemo(()=>({open:furnishing,items,ceiling:!evening,selected,edit}),[items,evening,selected,edit])
  const {date,minutes}=siteLight.current
  const light=useMemo(()=>({current:evening ? {date,minutes:1215} : {date,minutes}}),[evening,date,minutes])
  const [coach,setCoach]=useState(true)
  return <UnitViewer {...props} {...decor.view} mobile={mobile} siteLight={light} highQuality={highQuality}
    decor={{scene,link,
      buttons:<>
        <IconButton label="실행 취소" text="취소" caption={mobile && '취소'} icon={Undo2} disabled={!canUndo} onClick={edit.undo}/>
        <IconButton label="다시 실행" text="재실행" caption={mobile && '재실행'} icon={Redo2} disabled={!canRedo} onClick={edit.redo}/>
        <IconButton label="저녁 조명" text="저녁" caption={mobile && '저녁'} icon={Moon} tooltip="저녁 조명 · 천장등을 끄고 놓은 조명만 켜기" aria-pressed={evening}
          onClick={()=>setEvening(!evening)}/>
      </>,
      panel:item && <ItemPanel item={item} decor={decor} mobile={mobile}/>,
      hint:inside=>!item && (evening && !inside
        ? <p className="decor-coach" role="status">저녁 조명은 방 안에 들어가면 보입니다.</p>
        : evening && !items.some(i=>catalog[i.product]?.lamp && i.on!==false)
        ? <p className="decor-coach" role="status">켜진 조명이 없습니다. 목록의 '조명'에서 하나 놓아 보세요.</p>
        : coach && items.length>0 && <p className="decor-coach">가구를 끌어 옮기고, 누르면 돌리거나 색을 바꿀 수 있습니다.
          <button aria-label="도움말 닫기" onClick={()=>setCoach(false)}><X size={13}/></button></p>),
    }}/>
}
