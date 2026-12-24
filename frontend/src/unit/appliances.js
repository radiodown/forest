import { paint as p } from './geometry.js'

// Match the bowl marked on the plan to the sink and tap rows, including
// the separate Canova 540 on the expanded 171-P island.
export function sinkSpec(key,[,,,,size],options={}) {
  const small=key==='171' && size===540
  const canova=small || ['152','192','197'].includes(key)
  return {
    bowl:options.bowl?'LQCR 9545':canova?(small?'CANOVA 540':'CANOVA 940'):'GD940',
    tap:options.tap?'Nobili MANIA':canova?'LIVE BR00237CR':'GS-4022 CR',
    canova,
  }
}

export function electricCooktop(base,x,z,run,style) {
  const {vertical,front,box,start}=run
  const u=(vertical?z:x)-start
  const v=Math.abs((vertical?x:z)-run.back)
  const direction=front==='left'||front==='up'?-1:1
  const white=style==='white'
  const trim=white?'#5c6062':'#9b9d9e'
  box(base,u-290,v-243,908,580,486,7,white?'#efefed':'#202124',5)
  for (const [a,b,r] of [[-151,-100,72],[-151,93,66],[115,-29,116]]) {
    const [cx,cz]=vertical?[x+direction*b,z+a]:[x+a,z+direction*b]
    base.round(cx,cz,915,r,1.3,trim)
    base.round(cx,cz,917,r-2,1.4,white?'#efefed':'#202124')
    if (style==='hybrid' && r===116) base.round(cx,cz,919,48,1,'#473e3e')
  }
  for (const a of [27,64,101,138,175]) box(base,u+a,v+181,916,13,3,1,trim)
}

export function sinkBowl(base,plan,item,front) {
  const [,x,z,angle,size=860]=item
  const options=plan.selection??{}
  const {canova}=sinkSpec(plan.key,item,options)
  const {round,rod}=base
  const w=angle?440:size, d=angle?size:440
  const r=options.bowl?10:canova?12:38
  base.bowl(x,z,[
    [907,w,d,14],[914,w,d,14],[914,w-42,d-42,r],[906,w-51,d-51,r],
    [736,w-80,d-80,r+7],[701,w-126,d-126,r+12],[696,w-144,d-144,r+9],
  ],p.steel)
  const sign=front==='left'||front==='up'?-1:1
  const point=(u,v,y)=>angle?[x+v*sign,z+u,y]:[x+u,z+v*sign,y]
  if (options.bowl) {
    const [ox,oz]=point(0,-178)
    base.oval(ox,oz,856,angle?7:48,angle?48:7,17,p.dark)
  }
  const [a,b]=point(canova?0:size*.21,0)
  round(a,b,696,58,6,p.steel)
  round(a,b,702,46,3,'#454441')
  round(a,b,705,38,4,p.steel)
  for (let i=0;i<10;i++) {
    const t=i*Math.PI/5
    round(a+Math.cos(t)*28,b+Math.sin(t)*28,709,4,1,'#474746')
  }
  // Rounded spout, side mixer and aerator. Height and reach are illustrative.
  const [mx,mz]=point(0,-264)
  round(mx,mz,908,29,8,p.steel)
  round(mx,mz,916,21,125,p.steel)
  const lift=options.tap?72:canova?44:0
  base.tube([[0,1030],[0,1140+lift],[29,1215+lift],[100,1253+lift],
    [167,1245+lift],[218,1190+lift],[228,1130+lift]].map(([v,y])=>point(0,v-264,y)),13,p.steel)
  round(...point(0,-36,1108+lift),15,32,p.steel)
  round(...point(0,-36,1106+lift),11,3,'#444849')
  const side=canova?-1:1
  rod(...point(0,-264,973),...point(side*48,-264,973),19,p.steel)
  rod(...point(side*45,-264,973),...point(side*45,-249,1047),6,p.steel)
}

// Rinnai RBR-S3410BSJ. Work in the counter's local axes, with the knobs
// facing the aisle. The plan marks the hob centre but not the oven recess.
export function gasRange(base,x,z,run) {
  const {vertical,front,box,start,depth}=run
  const u=(vertical?z:x)-start
  const axis=vertical?x:z
  const v=Math.abs(axis-run.back)
  const slab=(i,j,y,w,d,h,paint,r=0)=>box(base,u+i-w/2,v+j-d/2,y,w,d,h,paint,r)
  function disc(i,j,y,r,h,paint) {
    const direction=front==='left'||front==='up'?-1:1
    base.round(vertical?x+direction*j:x+i,vertical?z+i:z+direction*j,y,r,h,paint)
  }
  slab(0,0,908,604,478,16,p.steel,8)
  slab(0,0,924,580,458,3,'#a8aaab')
  for (const [i,j,r] of [[-148,-110,40],[-148,104,51],[137,-32,59]]) {
    disc(i,j,927,r+20,5,p.steel)
    disc(i,j,932,r+8,14,p.black)
    disc(i,j,946,r,4,'#464746')
    for (const sign of [-1,1]) {
      slab(i+sign*88,j,947,68,10,13,p.black)
      slab(i,j+sign*69,947,10,48,13,p.black)
    }
  }
  for (const [a,b] of [[-274,-22],[13,268]]) {
    const edge=a>0?137:207
    for (const i of [a,b]) slab(i,(edge-207)/2,931,11,edge+207,20,p.black)
    for (const j of [-207,edge]) slab((a+b)/2,j,931,b-a,11,20,p.black)
  }
  for (const i of [61,145,229]) {
    disc(i,186,927,24,24,p.black)
    slab(i,181,951,3,13,1,p.trim)
  }
  const oven=(i,y,w,h,d,paint)=>box(base,u+i-w/2,depth+1,y,w,d,h,paint)
  oven(0,199,592,449,13,'#292828')
  oven(0,223,524,277,15,'#151618')
  oven(0,523,530,24,51,p.steel)
  oven(0,577,123,39,15,'#101112')
  for (const i of [-194,-161,161,194]) oven(i,597,9,3,16,'#b0b1ae')
}
