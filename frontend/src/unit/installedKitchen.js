import { paint as p } from './geometry.js'

const bronze=['#64534a','metal']
const led=['#ffe9b7','light']

// A unit is measured along its facade and then towards the wall. Keep
// the original end panels, and replace only the empty appliance opening.
export function builtInFridge({base,upper},bay,modules,f) {
  const {vertical,reverse}=bay
  for (const [index,{name,rect,storage}] of modules.entries()) {
    const [x,z,w,d]=rect
    const length=vertical?d:w,depth=vertical?w:d
    const dark=storage?f.tall:'#504a44'
    const face=storage?f.tall:['#ede9e0','#d2d1c8','#c5bdad'][index]
    const wide=name==='M62BAAA332'
    const kimchi=name==='Z334AAA151'
    const panels=wide?2:1, step=length/panels
    function box(part,u,v,y,l,b,h,color,r=0) {
      if (vertical===reverse) v=depth-v-b
      if (vertical) part.box(x+v,z+u,y,b,l,h,color,r)
      else part.box(x+u,z+v,y,l,b,h,color,r)
    }
    base.block(...rect)
    box(base,0,32,10,length,depth-32,1040,dark)
    box(upper,0,32,1050,length,depth-32,815,dark)
    box(upper,0,0,1865,length,depth,75,f.lower)
    for (let i=0;i<panels;i++) {
      const u=step*i+4
      const rows=wide?[62,775,1867]:kimchi?[62,380,765,1867]:[62,1867]
      for (let j=1;j<rows.length;j++) {
        const lo=rows[j-1], hi=rows[j]-7
        if (lo<1050) box(base,u,0,lo,step-8,37,Math.min(1050,hi)-lo,face)
        if (hi>1050) box(upper,u,0,Math.max(1050,lo),step-8,37,hi-Math.max(1050,lo),face)
      }
      if (!storage) {
        const grip=u+(index===1?8:step-25)
        box(base,grip,-2,807,6,4,238,bronze)
        box(base,u,0,35,step-8,30,22,p.steel)
        if (wide && !i) box(upper,u+step-125,-2,1450,92,3,16,bronze)
      } else if (name==='키큰장') box(base,u+12,-3,720,9,5,302,p.wood)
    }
  }
}

// The panel on both DIE models follows the selected lower-door finish.
// Model-specific controls sit under the top lip.
export function dishwasherFront(box,base,depth,{offset,width},finish,model) {
  box(base,offset,depth,65,width,9,799,'#383431')
  box(base,offset+4,depth+4,80,width-8,15,735,finish,3)
  box(base,offset+4,depth+2,816,width-8,14,33,bronze,2)
  box(base,offset+4,depth+16,840,width-8,5,10,p.steel)
  box(base,offset+width-88,depth+17,824,46,3,6,model==='die6'?led:p.steel)
}

export function independentHood(upper,plan,f) {
  const [,x,z,angle]=plan.fittings.find(({item})=>item[0]==='hob').item
  const side=!!angle
  function box(a,b,y,w,d,h,paint,r=0) {
    if (side) upper.box(x+b,z+a,y,d,w,h,paint,r)
    else upper.box(x+a,z+b,y,w,d,h,paint,r)
  }
  const island=plan.selection.hood
  const w=island?740:450, d=island?490:420
  const metal=island?p.steel:f.hood
  box(-w/2,-d/2,1550,w,d,845,metal,8)
  box(-w/2+3,-d/2+3,1543,w-6,d-6,12,'#363330')
  for (let i=0;i<18;i++) box(-w/2+27,-148+i*16,1539,w-54,6,6,p.steel)
  for (const u of [-1,1]) box(-w/2+35,u*(d/2-26)-7,1538,w-70,14,6,led)
  box(-w/2-1,-d/2-1,1569,w+2,d+2,15,bronze)
  box(-w/2-1,-d/2-1,2365,w+2,d+2,32,metal)
}
