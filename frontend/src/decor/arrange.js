import { Matrix4, Ray, Raycaster, Vector3 } from 'three'
import { roomAt } from '../plan/pointInRoom.js'
import { catalog } from './catalog.js'
import { aligned, clear, footprint, freeSpot, gaps, hang, normal, passage, resized, riders, roomOf, silhouette, snap, support, surroundings, trouble } from './fit.js'

const rad=Math.PI/180, svgns='http://www.w3.org/2000/svg'
const typing='input:not([type="range"]):not([type="checkbox"]):not([type="radio"]),textarea,select,dialog,[role="menu"],[role="tab"],[contenteditable="true"]'

// Pick, drag and turn furniture in the picture of a home. The viewer passes
//   host, canvas   its elements
//   ray(event)     a raycaster through the pointer
//   now()          {plan, model, camera, inside, width, height, eye, focus, options}
//   redraw()       after anything has moved
// options.decor holds {items, selected, edit}. What the visitor has done goes
// back through edit, and returns as new items.
export function arranger({host,canvas,ray,now,redraw},furniture) {
  const events=new AbortController()
  const on=(target,type,handler)=>target.addEventListener(type,handler,{signal:events.signal,capture:true})
  const decor=()=>now().options.decor
  const items=()=>decor().items.filter(item=>catalog[item.product])
  const live=()=>items().map(item=>furniture.placed.get(item.id)?.item ?? item)
  const selected=()=>live().find(item=>item.id===decor().selected)
  let around=null, aroundOf, drag=null, tap=null, settling=0, cost=20

  // Doors do not matter here: the space they swing through is always kept.
  function home() {
    const {model,plan}=now()
    const key=model.root.children.filter(m=>m.visible && !m.name.startsWith('decor/')).length
    if (aroundOf?.model!==model || aroundOf.key!==key) {
      around=surroundings(model,plan.mirrored)
      aroundOf={model,key}
    }
    return around
  }

  const flip=x=>{ const {plan}=now(); return plan.mirrored ? plan.width-x : x }
  const point=new Vector3()
  function toScreen(x,y,z) {
    const {camera,width,height}=now()
    point.set(flip(x),y,z).project(camera)
    return [(point.x+1)*width/2,(1-point.y)*height/2]
  }
  const caster=new Raycaster()
  // The spot of the plan under a point of the picture.
  function fromScreen(px,py,y) {
    const {camera,width,height}=now()
    caster.setFromCamera({x:2*px/width-1,y:1-2*py/height},camera)
    const {origin,direction}=caster.ray
    if (Math.abs(direction.y)<.02) return null
    const t=(y-origin.y)/direction.y
    if (t<=0 || (now().inside && t>16000)) return null
    return [flip(origin.x+direction.x*t),origin.z+direction.z*t]
  }
  const local=event=>{ const box=canvas.getBoundingClientRect(); return [event.clientX-box.left,event.clientY-box.top] }

  function pick(event) {
    const caster=ray(event), meshes=[...furniture.placed.values()].map(piece=>piece.mesh)
    const hit=caster.intersectObjects(meshes,false)[0]
    if (!hit) return null
    // Something of the home itself may be in front.
    const {model}=now()
    const rest=model.root.children.filter(m=>m.visible && !m.name.startsWith('decor/') && m.material===meshOf(model))
    return caster.intersectObjects(rest,false)[0]?.distance<hit.distance-15 ? null : hit.object.userData.item
  }
  // Quicker, for the shape of the pointer: only the box around each piece.
  const inverse=new Matrix4(), beam=new Ray()
  function under(event) {
    const {ray:way}=ray(event)
    for (const [id,{mesh}] of furniture.placed) {
      beam.copy(way).applyMatrix4(inverse.copy(mesh.matrixWorld).invert())
      if (beam.intersectsBox(mesh.geometry.boundingBox)) return id
    }
  }
  // Glass does not hide what is behind it.
  const meshOf=model=>model.root.children.find(m=>m.name==='shell/base')?.material

  // Bring the light up to date while dragging, but never so often that the
  // movement itself becomes uneven.
  function settle(last) {
    if (!last && performance.now()<settling) return
    const began=performance.now()
    furniture.settle()
    cost=performance.now()-began
    settling=performance.now()+Math.max(90,cost*5)
  }

  const inHome=item=>roomOf(now().plan,item)!=null
  // The same movement for everything that stands on the piece.
  function carry(item,from,group) {
    const turned=((item.turn ?? 0)-(from.turn ?? 0))*rad, c=Math.cos(turned), s=Math.sin(turned)
    return [item,...group.map(o=>{
      const [u,v]=[o.x-from.x,o.z-from.z]
      return {...o,x:item.x+u*c+v*s,z:item.z-u*s+v*c,turn:normal((o.turn ?? 0)+turned/rad)}
    })]
  }
  const tidy=n=>Math.round(n*10)/10
  function commit(list,{id:own,...change}={}) {
    decor().edit.place(Object.fromEntries(list.map(({id,x,z,y=0,turn=0})=>
      [id,{x:tidy(x),z:tidy(z),y,turn:normal(turn),...(id===own ? change : {})}])))
  }

  function begin(event,id,mode) {
    const from=live().find(item=>item.id===id)
    const [px,py]=local(event), [cx,cy]=toScreen(from.x,from.y ?? 0,from.z)
    drag={id,mode,from,group:riders(from,live()),pointer:event.pointerId,start:[px,py],offset:[px-cx,py-cy],moved:false,list:null}
    canvas.setPointerCapture(event.pointerId)
    canvas.focus({preventScroll:true})
    event.preventDefault()
    event.stopImmediatePropagation()
  }
  function dragged(event) {
    const {from,group,start,offset,mode}=drag, [px,py]=local(event)
    if (!drag.moved && Math.hypot(px-start[0],py-start[1])<4) return
    drag.moved=true
    const others=live().filter(item=>item.id!==from.id && !group.some(o=>o.id===item.id))
    let next
    if (mode==='turn') {
      const at=fromScreen(px,py,from.y ?? 0)
      if (!at) return
      let turn=Math.atan2(at[0]-from.x,at[1]-from.z)/rad
      const square=Math.round(turn/90)*90
      turn=!event.shiftKey && Math.abs(turn-square)<7 ? square : event.shiftKey ? Math.round(turn) : Math.round(turn/5)*5
      next={...from,turn:normal(turn)}
    } else {
      const at=fromScreen(px-offset[0],py-offset[1],from.y ?? 0)
      if (!at) return
      next={...from,x:Math.round(at[0]),z:Math.round(at[1])}
      if (!event.altKey) next=snap(catalog[from.product].hung ? hang(next,home()) : next,others,home())
      if (!inHome(next)) return
      next.y=support(next,others)
    }
    drag.list=carry(next,from,group)
    furniture.preview(drag.list)
    settle()
    redraw()
  }
  function finish(cancel) {
    const {list,from,group,moved,pointer}=drag
    drag=null
    if (canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer)
    if (!list) return moved
    if (cancel) {
      furniture.preview([from,...group])
      settle(true)
      redraw()
    } else {
      // The new items bring the light up to date.
      commit(list)
    }
    return true
  }

  on(host,'pointerdown',event=>{
    if (!event.isPrimary || event.button!==0 || drag) return
    const {selected:chosen,edit}=decor()
    if (event.target.closest?.('.decor-handle')) return begin(event,chosen,'turn')
    if (event.target!==canvas) return
    const id=pick(event)
    tap={id,at:local(event)}
    // Indoors, a drag looks around unless it starts on the selected piece.
    if (id!=null && (!now().inside || id===chosen)) {
      if (id!==chosen) edit.select(id)
      begin(event,id,'move')
    }
  })
  on(host,'pointermove',event=>{
    if (drag?.pointer===event.pointerId) {
      event.stopImmediatePropagation()
      dragged(event)
      return
    }
    if (tap && Math.hypot(local(event)[0]-tap.at[0],local(event)[1]-tap.at[1])>=5) tap=null
    if (event.buttons || event.pointerType!=='mouse' || event.target!==canvas) return
    const id=under(event)
    if (id==null) return
    canvas.style.cursor=now().inside && id!==decor().selected ? 'pointer' : 'move'
    event.stopPropagation()
  })
  on(host,'pointerup',event=>{
    if (drag?.pointer===event.pointerId) {
      event.stopImmediatePropagation()
      finish(false)
    } else if (tap && event.isPrimary) decor().edit.select(tap.id ?? null)
    tap=null
  })
  on(host,'pointercancel',event=>{ if (drag?.pointer===event.pointerId) finish(true); tap=null })

  // Which way along the plan is right, left, up or down in the picture.
  function direction(dx,dy) {
    const item=selected(), [cx,cy]=toScreen(item.x,0,item.z)
    let best, most=-Infinity
    for (const [u,v] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const [x,y]=toScreen(item.x+u*200,0,item.z+v*200), n=Math.hypot(x-cx,y-cy) || 1
      const match=((x-cx)*dx+(y-cy)*dy)/n
      if (match>most) { most=match; best=[u,v] }
    }
    return best
  }
  on(window,'keydown',event=>{
    if (!host.clientWidth || event.defaultPrevented || event.isComposing || event.target.closest?.(typing)) return
    const {edit}=decor(), {code,shiftKey}=event, command=event.ctrlKey || event.metaKey
    if (drag && code==='Escape') finish(true)
    else if (command && code==='KeyZ') shiftKey ? edit.redo() : edit.undo()
    else if (command && code==='KeyY') edit.redo()
    else if (!selected()) return
    else if (command && code==='KeyD') own.copy()
    else if (command || event.altKey) return
    else if (code==='Delete' || code==='Backspace') edit.remove(decor().selected)
    else if (code==='KeyR') own.turn(shiftKey ? -90 : 90)
    else if (code==='Escape') edit.select(null)
    else if (code.startsWith('Arrow') && (event.target===canvas || event.target===document.body)) {
      const [u,v]=direction(...{ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[code])
      own.nudge(u*(shiftKey ? 100 : 10),v*(shiftKey ? 100 : 10))
    } else return
    event.preventDefault()
    event.stopImmediatePropagation()
  })

  // The outline of the selected piece, the free space around it and a handle
  // to turn it by, drawn over the picture.
  const layer=document.createElementNS(svgns,'svg')
  layer.setAttribute('class','decor-layer')
  layer.setAttribute('aria-hidden','true')
  host.append(layer)
  const make=(name,cls)=>{ const el=document.createElementNS(svgns,name); el.setAttribute('class',cls); layer.append(el); return el }
  const outline=make('path','decor-outline'), stem=make('path','decor-stem')
  const spans=Array.from({length:4},()=>({line:make('path','decor-gap'),box:make('rect','decor-gap-box'),text:make('text','decor-gap-text')}))
  const handle=make('circle','decor-handle')
  const knob=matchMedia('(pointer: coarse)').matches ? 13 : 10
  handle.setAttribute('r',knob)

  // A line on the floor, without the part behind the eye.
  function line(a,b,y) {
    const {camera}=now(), near=camera.isPerspectiveCamera ? -60 : Infinity
    const p=new Vector3(flip(a[0]),y,a[1]).applyMatrix4(camera.matrixWorldInverse)
    const q=new Vector3(flip(b[0]),y,b[1]).applyMatrix4(camera.matrixWorldInverse)
    if (p.z>near && q.z>near) return null
    if (p.z>near) p.lerp(q,(p.z-near)/(p.z-q.z))
    else if (q.z>near) q.lerp(p,(q.z-near)/(q.z-p.z))
    const {width,height}=now()
    return [p,q].map(v=>{ v.applyMatrix4(camera.projectionMatrix); return [(v.x+1)*width/2,(1-v.y)*height/2] })
  }
  const path=pairs=>pairs.filter(Boolean).map(([a,b])=>`M${a.map(tidy)}L${b.map(tidy)}`).join('')
  let reported=''
  const own={
    // After every picture.
    draw() {
      const item=selected()
      layer.style.display=item ? '' : 'none'
      if (!item) return
      const {width,height}=now(), y=item.y ?? 0, shape=silhouette(item,now().plan.mirrored,12), others=live()
      const wrong=trouble(item,others,home())
      layer.dataset.wrong=wrong.some(w=>w!=='door') ? 'true' : wrong.length ? 'door' : ''
      outline.setAttribute('d',path(shape.map((p,i)=>line(p,shape[(i+1)%shape.length],y+3))))
      // The handle stands before the front, and never so close that it covers
      // a small piece.
      const half=footprint(item).d/2, a=(item.turn ?? 0)*rad, before=k=>[item.x+Math.sin(a)*k,item.z+Math.cos(a)*k]
      const stick=line(before(half),before(half+(now().inside ? 220 : 300)),y+3)
      for (const part of [stem,handle]) part.style.display=stick ? '' : 'none'
      if (stick) {
        const [[u,v],[p,q]]=stick, long=Math.hypot(p-u,q-v) || 1, k=Math.max(1,(knob+9)/long)
        stick[1]=[u+(p-u)*k,v+(q-v)*k]
        stem.setAttribute('d',path([stick]))
        handle.setAttribute('cx',stick[1][0])
        handle.setAttribute('cy',stick[1][1])
      }
      const free=y>0 && !catalog[item.product].hung || !aligned(item.turn ?? 0) && !footprint(item).round ? [] : gaps(item,others,home())
      spans.forEach(({line:el,box,text},i)=>{
        const g=free[i], ends=g && !g.open && g.gap>=15 && line(g.from,g.to,y+3)
        for (const part of [el,box,text]) part.style.display=ends ? '' : 'none'
        if (!ends) return
        el.setAttribute('d',path([ends]))
        // Too narrow to walk through, but wide enough to try.
        const tight=g.gap<passage && g.gap>150
        for (const part of [el,box,text]) part.dataset.tight=tight
        text.textContent=(g.gap/10).toFixed(g.gap<100 ? 1 : 0)+' cm'
        // In the middle of the line, but never over the piece itself.
        const w=text.textContent.length*6.6+10, [[u,v],[p,q]]=ends, long=Math.hypot(p-u,q-v) || 1
        const out=Math.max(long/2,Math.abs(p-u)/long*w/2+Math.abs(q-v)/long*9+5)/long
        const x=Math.min(width-30,Math.max(30,u+(p-u)*out)), z=Math.min(height-14,Math.max(14,v+(q-v)*out))
        text.setAttribute('x',x); text.setAttribute('y',z)
        box.setAttribute('x',x-w/2); box.setAttribute('y',z-9); box.setAttribute('width',w); box.setAttribute('height',18)
      })
    },
    // Tell the list where the pieces are, and which are in a wrong place.
    check() {
      const all=live(), found={wrong:Object.fromEntries(all.flatMap(item=>{
        const wrong=trouble(item,all,home())
        return wrong.length ? [[item.id,wrong]] : []
      })),rooms:Object.fromEntries(all.map(item=>[item.id,roomOf(now().plan,item)]))}, text=JSON.stringify(found)
      if (text===reported) return
      reported=text
      decor().edit.report(found)
    },
    // Where a new piece would go: in the room of the visitor, near what they
    // look at, or in the room where it usually stands.
    spot(product,look) {
      const {plan,inside,eye,focus}=now()
      const near=inside ? [eye.x+Math.sin(eye.yaw)*2200,eye.z-Math.cos(eye.yaw)*2200] : null
      return freeSpot(product,look,live(),home(),plan,inside ? {room:roomAt(plan,eye.x,eye.z) ?? focus,near} : {})
    },
    // Positive is to the left, as seen from above.
    turn(by) {
      const from=selected()
      if (!from) return
      const all=live(), next=clear({...from,turn:normal((from.turn ?? 0)+(now().plan.mirrored ? -by : by))},home())
      commit(carry(next,from,riders(from,all)))
    },
    // Another member of the same family.
    swap(product) {
      const from=selected()
      if (from) commit(resized(from,product,live(),home()),{id:from.id,product})
    },
    nudge(dx,dz) {
      const from=selected(), next={...from,x:from.x+dx,z:from.z+dz}
      if (!inHome(next)) return
      next.y=support(next,live())
      commit(carry(next,from,riders(from,live())))
    },
    copy() {
      const from=selected()
      if (!from) return
      const all=live(), {w}=footprint(from), a=(from.turn ?? 0)*rad
      const {id,...rest}=from
      let next=null
      for (const side of [1,-1]) {
        const beside={...rest,x:tidy(from.x+side*(w+2)*Math.cos(a)),z:tidy(from.z-side*(w+2)*Math.sin(a))}
        beside.y=support(beside,all)
        if (inHome(beside) && !trouble(beside,all,home()).length) { next=beside; break }
      }
      next??={...freeSpot(from.product,from.look,all,home(),now().plan,{room:roomOf(now().plan,from)}),
        ...(from.flip ? {flip:true} : {})}
      decor().edit.add(next)
    },
    dispose() {
      events.abort()
      layer.remove()
    },
  }
  return own
}
