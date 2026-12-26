import { RingGeometry } from 'three'
import { fridgeHeight } from '../plan/fridgeLayout.js'
import { ceilingHeightFor } from '../plan/ceilingLayout.js'
import { alongWall, paint as p } from './geometry.js'

const cut=1050, plinth=65, shadow='#292725', gasket='#151518'

// u follows the plan axis, v goes into the cabinet from its front. Split
// continuous faces exactly at the cutaway, without a joint at eye level.
function section({base,upper},{vertical,reverse},[x,z,w,d]) {
  const length=vertical?d:w, depth=vertical?w:d
  const place=alongWall({x,z,vertical,depth,flip:vertical===reverse})
  function box(u,v,y,width,thickness,height,paint) {
    const top=y+height
    if (y<cut) place(base,u,v,y,width,thickness,Math.min(top,cut)-y,paint)
    if (top>cut) place(upper,u,v,Math.max(cut,y),width,thickness,top-Math.max(cut,y),paint)
  }
  function touch(u) {
    const side=vertical===reverse?1:-1
    const face=(side>0?depth:0)+side*.6
    const mark=new RingGeometry(8,10,32).rotateY(vertical?side*Math.PI/2:reverse?Math.PI:0)
    upper.add(mark.translate(x+(vertical?face:u),1100,z+(vertical?u:face)),p.glow,false)
  }
  return {box,touch,length,depth}
}

// The end cupboards in the tours have uninterrupted doors, a recessed
// toe kick and a vertical finger pull. Narrow scribes are solid panels.
function endUnit({box,length,depth},top,finish,panel) {
  if (panel) {
    box(0,0,0,length,depth,top,finish)
    return
  }
  const count=length<=760?1:Math.round(length/510)
  const step=(length-36)/count
  box(18,52,0,length-36,depth-52,plinth,'#948b80')
  box(18,22,plinth,length-36,depth-22,top-plinth,'#756e67')
  for (const u of [0,length-18]) box(u,0,0,18,depth,top,finish)
  for (let i=0;i<count;i++) {
    const u=18+i*step
    const pull=i%2===0
    box(u+2,0,plinth,step-(pull?15:4),20,top-plinth,finish)
    if (pull) box(u+step-13,12,plinth,13,10,top-plinth,p.nickel)
  }
}

function overhead({box,length,depth},top,bottom,count,finish) {
  const step=length/count
  box(0,22,bottom+18,length,depth-22,top-bottom-18,'#655f59')
  box(0,20,bottom,length,depth-20,18,finish)
  box(0,3,bottom,length,17,top-bottom,p.seam)
  for (let i=0;i<count;i++) box(i*step+2.5,0,bottom,step-5,3,top-bottom-3,finish)
}

// The three show homes carry the wall finish from the fridge to the
// utility door. In 113 the wider strip is made of two panels.
function utilityPanels(layers,bay,plan,finish,ceiling) {
  if (!['74','84A','113'].includes(plan.key)) return
  const [x,z]=bay.sides[0]
  const door=plan.geometry.openings.find(o=>o.kind==='door' && o.vertical &&
    Math.abs(o.axis-x)<200 && o.end<z)
  if (!door) return
  const back=door.axis-door.depth/2
  const face=Math.min(x,back-22)
  const rect=[face,door.end,back-face,z-door.end]
  const {box,length,depth}=section(layers,bay,rect)
  const count=plan.key==='113'?2:1
  layers.base.block(...rect)
  box(0,16,0,length,depth-16,ceiling,'#888179')
  for (let i=0;i<count;i++)
    box(i*length/count+2,0,2,length/count-4,16,ceiling-4,finish)
}

function appliance({box,touch,length,depth},{doors,columns,windowColumn,touchEnd},f) {
  const step=length/columns
  // The recessed handles line up across both machines in the 84A tour.
  const rows=doors===1?[[24,fridgeHeight]]:doors===4?[[24,803],[847,fridgeHeight]]:
    [[24,442],[486,803],[847,fridgeHeight]]
  box(0,38,4,length,depth-38,fridgeHeight-4,gasket)
  box(0,17,4,length,21,20,shadow)
  for (const [bottom,top] of rows) {
    for (let i=0;i<columns;i++) {
      const u=i*step
      const window=top===fridgeHeight && i===windowColumn
      box(u,5,bottom,step,33,top-bottom,gasket)
      box(u+4,0,bottom+2,step-8,5,top-bottom-4,window?f.fridgeWindow:f.fridgeDoor)
    }
    if (top<fridgeHeight) {
      box(0,9,top,length,29,4,p.graphite)
      box(0,24,top+4,length,14,36,'#101115')
      box(0,9,top+40,length,29,4,p.graphite)
    }
  }
  if (doors===1) touch(touchEnd?length-32:32)
}

export function builtInFridge(layers,bay,plan,f) {
  const {opening,sides}=bay
  const modules=plan.installation.fridge
  const ceiling=ceilingHeightFor(plan)
  const top=ceiling-40
  const run=rect=>section(layers,bay,rect)
  const head=fridgeHeight+18
  const cabinetDepth=bay.vertical?opening[2]:opening[3]
  for (const rect of [...sides,opening]) {
    const {box,length,depth}=run(rect)
    box(0,3,top,length,depth-3,ceiling-top,f.lower)
  }
  for (const rect of sides) {
    layers.base.block(...rect)
    const side=run(rect)
    endUnit(side,top,f.lower,side.length<150)
  }
  utilityPanels(layers,bay,plan,f.lower,ceiling)
  // In the 84A pair one wide cupboard spans both doors of the four-door
  // model. Elsewhere align the leaves as in the catalogue illustration.
  const wide=plan.key==='84A' && plan.selection.fridge==='objectPair'
  for (const m of modules) {
    layers.base.block(...m.rect)
    const unit=run(m.rect)
    if (m.storage) {
      endUnit(unit,top,f.tall,m.name==='판넬')
      continue
    }
    appliance(unit,m,f)
    unit.box(0,10,fridgeHeight,unit.length,unit.depth-10,head-fridgeHeight,shadow)
    overhead({...unit,depth:cabinetDepth},top,head,wide?1:m.columns,f.lower)
  }
}
