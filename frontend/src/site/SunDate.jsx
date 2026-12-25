import { useId, useLayoutEffect, useRef, useState } from 'react'
import { IconButton } from '../Controls.jsx'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'

const pad = n => String(n).padStart(2,'0')
const daysInMonth = (year,month) => new Date(year,month,0).getDate()
const years = Array.from({length:201},(_,i)=>1900+i)
const months = Array.from({length:12},(_,i)=>1+i)

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year,month,day]=value.split('-').map(Number)
  return year>=1900 && year<=2100 && month>=1 && month<=12 && day>=1 && day<=daysInMonth(year,month)
}

function Calendar({date,onSelect}) {
  const [year,month]=date.split('-').map(Number)
  const [view,setView]=useState(new Date(year,month-1,1))
  const y=view.getFullYear(), m=view.getMonth()+1
  const move=delta=>setView(new Date(y,m-1+delta,1))
  return <>
    <div className="sun-calendar-nav">
      <IconButton label="이전 달" text="이전" icon={ChevronLeft} size={16} disabled={y===1900 && m===1} onClick={()=>move(-1)}/>
      <select aria-label="연도" value={y} onChange={e=>setView(new Date(+e.target.value,m-1,1))}>
        {years.map(n=><option key={n} value={n}>{n}년</option>)}
      </select>
      <select aria-label="월" value={m} onChange={e=>setView(new Date(y,+e.target.value-1,1))}>
        {months.map(n=><option key={n} value={n}>{n}월</option>)}
      </select>
      <IconButton label="다음 달" text="다음" icon={ChevronRight} size={16} disabled={y===2100 && m===12} onClick={()=>move(1)}/>
    </div>
    <div className="sun-calendar-days">
      {Array.from('일월화수목금토',day=><span key={day}>{day}</span>)}
      {Array.from({length:daysInMonth(y,m)},(_,i)=>{
        const value=y+'-'+pad(m)+'-'+pad(i+1)
        return <button key={value} style={i===0?{gridColumnStart:view.getDay()+1}:undefined}
          aria-label={y+'년 '+m+'월 '+(i+1)+'일'} aria-pressed={value===date}
          onClick={()=>onSelect(value)}>{i+1}</button>
      })}
    </div>
  </>
}

export default function SunDate({date,onChange}) {
  const id=useId()
  const field=useRef(null)
  const popup=useRef(null)
  const [open,setOpen]=useState(false)
  const [draft,setDraft]=useState(null)

  // The analysis panel scrolls independently. Keep the top-layer calendar above its field.
  useLayoutEffect(()=>{
    if (!open) return
    function position() {
      const {top,right}=field.current.getBoundingClientRect()
      const panel=popup.current
      panel.style.bottom=window.innerHeight-top+6+'px'
      panel.style.maxHeight=Math.max(0,top-14)+'px'
      panel.style.setProperty('--field-right',right+'px')
    }
    position()
    window.addEventListener('resize',position)
    window.addEventListener('scroll',position,true)
    return ()=>{
      window.removeEventListener('resize',position)
      window.removeEventListener('scroll',position,true)
    }
  },[open])

  return <div className="sun-date" ref={field}>
    <input aria-label="일조 날짜" value={draft??date} placeholder="YYYY-MM-DD" maxLength={10}
      aria-haspopup="dialog" aria-expanded={open} aria-controls={id}
      onPointerDown={e=>{ if (e.pointerType==='touch') e.preventDefault() }}
      onClick={()=>popup.current.showPopover()}
      onChange={e=>{
        const value=e.target.value
        setDraft(value)
        if (validDate(value)) onChange(value)
      }}
      onBlur={()=>setDraft(null)}
      onKeyDown={e=>{
        if (e.key==='ArrowDown') {
          e.preventDefault()
          popup.current.showPopover()
        }
        if (e.key==='Enter' || e.key==='Escape') {
          setDraft(null)
          popup.current.hidePopover()
        }
      }}/>
    <IconButton label="일조 달력" text="달력" icon={CalendarDays} size={15} popoverTarget={id}/>
    <div id={id} ref={popup} className="sun-calendar" role="dialog" aria-label="날짜 선택"
      popover="auto" onBeforeToggle={e=>setOpen(e.newState==='open')}>
      {open && <Calendar key={date} date={date} onSelect={value=>{
        onChange(value)
        popup.current.hidePopover()
      }}/>}
    </div>
  </div>
}
