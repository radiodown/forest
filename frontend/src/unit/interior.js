import { paint as p } from './geometry.js'

const cloth = hex => [hex,'linen']
const olive = cloth('#8c9046')
const moss = '#4d6744'
const flax = cloth('#c3b4a0')

function plant({round,rod,oval},x,z,y,s=1) {
  round(x,z,y,s*100,s*176,'#a59884',s*140)
  round(x,z,y+s*176,s*122,6,p.dark)
  for (let i=0;i<13;i++) {
    const a = i*2.4, h = s*(320+36*i)
    const dx=s*(150+i*6)*Math.cos(a), dz=s*(150+i*6)*Math.sin(a)
    rod(x,z,y+s*160,x+dx,z+dz,y+h,4*s,'#536038',2*s)
    oval(x+dx*1.23,z+dz*1.23,y+h,s*237,s*117,23*s,
      ['#435c33','#748747','#314f37','#8e9a4e'][i%4],[.45,-a,.24])
  }
}

function lamp({round},x,z,y,s=1) {
  round(x,z,y,128*s,19,p.black)
  round(x,z,y,14*s,423*s,p.black)
  round(x,z,y+336*s,180*s,148*s,p.glow,162*s)
  round(x,z,y+484*s,19*s,18,p.black)
}

function curtains({box,curtain},x1,x2,z) {
  for (const [left,sign] of [[x1,1],[x2,-1]]) {
    box(left-18,z-94,2355,36,118,43,p.frame)
    curtain(left+sign*199,z-105,cloth('#f1e7da'))
  }
}

function chair({box,rod},x,z,dir,wood=p.wood) {
  box(x-217,z-206,395,434,412,74,wood,30)
  box(x-214,z-198,442,428,396,58,p.ivory,26)
  for (const side of [-1,1]) {
    for (const dz of [-1,1])
      rod(x+side*222,z+dz*220,8,x+side*184,z+dz*174,430,16,wood,25)
    rod(x+side*184,z+dir*174,421,x+side*195,z+dir*229,802,19,wood,23)
  }
  box(x-227,z+dir*201-26,621,454,58,213,wood,27,[dir*.18,0,0])
}

function dining(group) {
  const {box,round,block} = group
  const x=7780,z=4460
  box(x-890,z-425,736,1780,850,45,p.stone,17)
  for (const side of [-1,1]) {
    box(x+side*640-36,z-367,0,72,734,736,p.dark,9)
    for (const dir of [-1,1]) {
      const a=x+side*395, b=z+dir*240
      chair(group,a,z+dir*518,dir)
      box(a-221,b-151,781,442,302,5,cloth('#887668'))
      round(a,b,786,119,17,p.trim,139)
      round(a,b,803,80,42,p.frame,107)
      round(a+143,b+dir*102,787,34,109,p.steel)
      box(a-170,b-84,788,9,164,7,p.steel)
    }
  }
  block(x-890,z-735,1780,1470)
  box(x-171,z-102,781,342,204,28,p.wood,10)
  for (const [dx,h] of [[-104,98],[2,163],[102,132]]) {
    round(x+dx,z,809,44,h,p.trim)
    round(x+dx,z,809,45,h*.43,p.dark)
  }
}

function cushion({pillow},x,z,color,angle=0) {
  pillow(x+125,z+230,645,207,478,455,color,[angle,.08,.29])
}

function living(layer,expanded) {
  const edge = expanded?10010:8510
  const end = edge-402
  const start = expanded?6910:6580
  const length=end-start
  const mid=(start+end)/2
  const span = length/3
  const chaise = expanded ? 1540 : 926
  const tableX=8550, tableZ=mid-156
  const {base:group} = layer('sofa',6205,end)
  const {box,round,block,rod} = group
  const {base:accents,upper:high} = layer('accents')
  accents.box(6440,start-261,1,2700,length+326,14,['#ae9d88','rug'],6)
  box(6240,start,66,881,length,298,p.ivory,78)
  box(6285,start+45,10,783,length-90,75,p.dark,19)
  box(6270,end-span+31,42,chaise-41,span-69,316,p.ivory,72)
  box(6205,start,152,285,length,649,p.ivory,105)
  box(6227,end-188,154,chaise,188,419,p.ivory,72)
  box(6225,start,131,945,176,400,p.ivory,73)
  for (let i=0;i<3;i++) {
    const z=start+i*span, w=i===2 ? chaise-135 : 805
    box(6383,z+7,301,w,span-14,183,p.ivory,72)
    box(6291,z+15,421,284,span-30,485,cloth('#ebe5da'),108,[.03,0,-.19])
  }
  cushion(group,6540,start+94,cloth('#baaea0'),.24)
  cushion(group,6531,end-538,olive,-.2)
  if (expanded) {
    cushion(group,6667,end-878,cloth('#737b3d'),-.12)
    cushion(group,6720,mid-87,flax,.12)
    box(6270,start-531,38,840,525,64,p.dark,12)
    box(6270,start-528,97,840,69,300,p.dark,8)
    box(6270,start-84,97,840,69,300,p.dark,8)
    box(6270,start-531,390,840,525,55,p.wood,11)
    round(6810,start-274,445,56,152,p.black)
    for (let i=-2;i<=2;i++) rod(6810,start-274,564,6810+i*53,start-274+i*34,804,4,p.dark)
    block(6240,start-532,893,532)
  }
  block(6200,start,1030,length)
  block(6200,end-span,chaise+50,span)
  // Twin textile panels above the sofa and the light beside the curtains.
  for (const side of [-1,1]) {
    const w=Math.min(905,length*.42)
    high.box(6152,mid+side*(w+62)*.5-w/2,1065,60,w,1000,p.dark,7)
    high.box(6209,mid+side*(w+62)*.5-w/2+19,1083,9,w-38,963,
      cloth(side===1?'#636d38':'#a8ac7c'))
  }
  accents.round(6520,edge-220,0,165,29,p.black)
  accents.round(6520,edge-220,0,16,1650,p.dark)
  accents.round(6520,edge-220,1370,204,286,p.glow,194)
  curtains(high,6260,10244,edge)
  media(layer('media',10341,mid),start,length)
  coffee(layer('coffee',tableX,tableZ).base,tableX,tableZ)
  if (expanded) reading(layer('seat',9000,9380).base)
}

function media({base:group,upper:high},start,length) {
  const {box,round,block} = group
  // Walnut media unit with a leaning print, a vase and a potted plant.
  const l = start-165, len = length+114
  box(9958,l+75,40,312,len-150,56,p.black)
  for (const z of [l+103,l+len-148]) box(9940,z,0,371,53,49,p.black,5)
  box(9934,l,90,396,len,335,p.dark,21)
  for (let i=0;i<3;i++) box(9906,l+len*i/3+4,98,39,len/3-8,311,p.wood,12)
  block(9906,l,435,len)
  plant(group,10101,l+len*.21,425,1.02)
  group.oval(10099,l+len*.343,568,178,201,295,p.frame)
  round(10099,l+len*.343,650,57,111,p.frame,40)
  const printZ=l+len*.62
  high.box(10164,printZ-410,426,56,820,1336,p.black,6,[0,0,-.14])
  high.box(10147,printZ-385,456,35,770,1278,p.trim,2,[0,0,-.14])
  high.box(10118,printZ-218,728,14,430,690,'#c9bca8',3,[0,0,-.14])
  high.oval(10140,printZ+63,1376,32,229,229,p.dark)
}

function coffee({box,round,block},tableX,tableZ) {
  round(tableX,tableZ,12,421,38,p.black)
  round(tableX,tableZ,28,460,330,p.wood)
  round(tableX,tableZ,356,466,28,p.stone)
  for (const side of [-1,1]) box(tableX+side*462-13,tableZ-19,15,26,38,375,p.black,6)
  for (let i=0;i<3;i++) box(tableX-212,tableZ-63,384+i*24,271,186,24,
    [p.dark,'#b58f69',p.trim][i],3,[0,i*.11,0])
  round(tableX+213,tableZ-90,384,78,70,p.black,104)
  block(tableX-466,tableZ-466,932,932)
}

function reading(group) {
  const {round,block} = group
  chair(group,9000,9380,1)
  block(8770,9140,460,480)
  round(8300,9150,21,150,25,p.dark)
  round(8300,9150,45,18,550,p.black)
  round(8300,9150,590,241,29,p.wood)
  block(8059,8909,482,482)
}

function master(layer) {
  const {base:group} = layer('bed1',14139,7014)
  const {box,block} = group
  const {upper:high} = layer('panel')
  const z=6176
  layer('accents').base.box(11225,5820,3,2680,2310,18,['#d5cdc2','rug'],8)
  for (let i=0;i<5;i++) high.box(14143,5365+i*639,0,22,636,2120,flax)
  high.box(14105,5368,2120,63,3184,25,p.glow)
  box(13971,z-117,10,168,1910,1106,cloth('#ab957f'),78)
  box(11845,z-30,61,2150,1760,350,cloth('#a38b74'),59)
  box(11895,z,328,2090,1700,271,p.ivory,95)
  box(11810,z-41,437,1440,1785,242,cloth('#aaa6a0'),103)
  box(12165,z-53,597,795,1815,105,cloth('#c69d64'),48)
  for (let i=0;i<2;i++) {
    group.pillow(13710,z+434+i*829,806,336,888,588,p.ivory,[.05,0,-.45])
    group.pillow(13466,z+441+i*801,741,222,532,379,cloth('#be9256'),[.07,0,-.36])
  }
  block(11810,z-55,2329,1825)
  block(13971,z-117,168,1910)
  for (const b of [5475,8043]) {
    const stand = layer('stands',14137,b+245).base
    stand.box(13647,b+5,117,484,480,386,p.wood,16)
    stand.box(13633,b,489,504,490,31,p.stone,9)
    stand.box(13638,b+5,280,9,480,10,p.dark)
    stand.block(13633,b,504,490)
    if (b<7000) lamp(stand,13850,b+245,520,.89)
    else plant(stand,13850,b+245,520,.64)
  }
  curtains(layer('accents').upper,10690,12626,8550)
}

function smallRoom(layer,left,expanded,green) {
  const end=expanded?10037:8538, z=end-1270, x=left+86
  const room=green?'2':'3'
  const group=layer('bed'+room,x,z-42).base
  const {box,block} = group
  const tone=green?'#617974':'#ae8a6b'
  box(x,z-40,75,2040,1060,318,cloth(tone),48)
  box(x,z,382,2020,989,224,p.ivory,84)
  box(x+535,z-39,477,1535,1074,212,cloth(green?'#e8c989':'#a9c7c2'),92)
  box(x,z-42,16,125,1105,1002,cloth(tone),53)
  group.pillow(x+282,z+478,767,303,813,445,p.ivory,[0,0,.39])
  group.pillow(x+461,z+430,731,205,495,416,cloth(tone),[.14,0,.35])
  block(x,z-42,2070,1105)
  if (expanded) {
    const {base,upper:high}=layer('desk'+room,x,z-50)
    const {box,block}=base
    box(x,z-1460,4,105,1410,1012,cloth(tone),37)
    box(x+62,z-1410,731,543,1360,59,p.stone,21)
    box(x+74,z-1410,0,502,334,731,p.frame,8)
    box(x+149,z-773,790,39,586,371,p.black,17,[0,0,.13])
    box(x+170,z-776,792,350,590,16,p.steel,7)
    box(x+679,z-925,4,415,414,449,flax,61)
    high.box(x+10,z-969,1410,203,765,35,p.wood)
    plant(high,x+109,z-815,1445,.44)
    block(x,z-1460,605,1410)
    block(x+658,z-958,450,448)
    curtains(layer('accents').upper,left+68,left+2444,end-20)
  }
}

// Movable showroom pieces are independent of the plan's built-in fittings.
export function decorate(layer,plan) {
  living(layer,plan.expanded)
  if (plan.expanded) {
    dining(layer('dining',7780,5040).base)
    const counter=layer('kitchenDecor').base
    plant(counter,7010,2980,908,.53)
    for (let i=0;i<5;i++) counter.box(6745+i*44,3220,908,38,127,186+23*(i%3),[p.trim,p.seam,p.dark][i%3],3)
  }
  master(layer)
  if (plan.paid.bedroom==='storage') return
  smallRoom(layer,3230,plan.expanded,true)
  smallRoom(layer,141,plan.expanded,false)
}
