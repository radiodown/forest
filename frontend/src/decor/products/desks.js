// Sizes from the dimension drawings of IKEA Korea. The grips and the depth
// of the drawer units are estimated from the product photographs.
const dark=['#121212','rubber']

// ALEX, 360 x 580 x 700 around x: open at the top, where a board belongs.
const clear=700, unit=360, deep=580
function drawers(s,board,x) {
  const face=deep/2
  const side=(u,t)=>s.box([x+u,(clear+16)/2,0],[t,clear-18,deep-20],board,{grain:1,cuts:[1,8,6]})
  side(-unit/2+8,16); side(unit/2-8,16)
  for (const y of [24,clear-9]) s.box([x,y,-1],[unit-32,16,deep-24],board,{grain:0})
  s.box([x,clear/2+4,-deep/2+13],[unit-32,clear-60,5],board,{grain:1})
  s.box([x,clear/2+4,face-44],[unit-34,clear-50,4],dark)
  // Two low, one middle and two high fronts, each with a dip as its grip.
  let top=clear-20
  for (const tall of [98,98,128,160,160]) {
    const [l,r,b,t]=[-unit/2+18,unit/2-18,top-tall+4,top], dip=[]
    for (let i=0;i<=8;i++) {
      const u=i/8*2-1, e=Math.min(1,(1-Math.abs(u))*2.6)
      dip.push([-u*92,t-26*e*e*(3-2*e)])
    }
    s.plate([[l,b],[r,b],[r,t],...dip,[l,t]].map(([u,v])=>[u+x,v]),16,board,{z:face-19,uv:(u,v)=>[v*.001,u*.001]})
    top-=tall+1.2
  }
  for (const u of [-1,1]) for (const z of [-1,1]) s.rod([x+u*150,0,z*240],[x+u*150,17,z*240],17,dark,{segments:14})
  s.solid([x,clear/2,0],[unit,clear,deep])
  s.block(x,0,unit,deep)
}
export function alex(s,{board}) {
  drawers(s,board,0)
  s.box([0,clear-8,0],[unit,16,deep],board,{grain:0,bevel:.8,cuts:[4,1,6]})
  s.box([0,clear-20,-deep/2+13],[unit-32,14,5],board)
}

// A top of 1200 x 600 on that unit and two legs of 700.
export function lagkaptenAlex(s,{board}) {
  const w=1200, d=600, h=730
  s.box([0,(h+clear)/2,0],[w,h-clear,d],board,{grain:0,cuts:[12,1,6]})
  drawers(s,board,-w/2+unit/2+2)
  for (const z of [-1,1]) {
    s.rod([w/2-70,24,z*(d/2-70)],[w/2-70,clear,z*(d/2-70)],20,board,{segments:20})
    s.rod([w/2-70,0,z*(d/2-70)],[w/2-70,24,z*(d/2-70)],19,dark,{segments:20,round:2})
    s.solid([w/2-70,350,z*(d/2-70)],[40,700,40])
    s.block(w/2-70,z*(d/2-70),60,60)
  }
  s.solid([0,h-20,0],[w,50,d])
}

// 1050 wide: a frame, 670 mm for the knees, and a cabinet at the right.
export function micke(s,{board}) {
  const [w,d,h]=[1050,500,750], face=d/2, leg=50, cabinet=w-leg-670
  s.box([0,h-9,0],[w,18,d],board,{grain:0,cuts:[10,1,5]})
  const x=w/2-cabinet/2, left=-w/2
  // The closed frame at the left, with a panel under the top.
  s.box([left+leg/2,h-90,0],[leg,144,d],board,{grain:0})
  for (const z of [-1,1]) s.box([left+leg/2,300,z*(d/2-14)],[leg-14,580,28],board,{grain:1,bevel:3})
  s.box([left+leg/2,14,0],[leg-14,28,d],board,{grain:2,bevel:3})
  s.lathe([[0,h+.6],[36,h+.6],[40,h+.2],[40,h-3]].toReversed(),['#d5d4d0','matte'],{matrix:undefined,segments:28})
  // The wide drawer and the back rail.
  s.box([left+leg+335,h-70,face-10],[664,96,16],board,{grain:0,cuts:[6,1,1]})
  s.box([left+leg+335,h-68,-10],[668,90,d-60],board,{grain:0})
  s.box([left+leg+335,h-19.4,face-12],[670,3,16],dark)
  s.box([left+leg+335,h-150,-d/2+60],[670,250,14],board,{grain:0,cuts:[6,3,1]})
  // The cabinet: a drawer, a slot to hold on to, and a door.
  for (const u of [-1,1]) s.box([x+u*(cabinet/2-12),(h-18)/2,0],[24,h-18,d],board,{grain:1,cuts:[1,8,5]})
  s.box([x,(h-20)/2,-d/2+10],[cabinet-48,h-40,6],board,{grain:1})
  s.box([x,18,0],[cabinet-48,30,d-6],board,{grain:0})
  s.box([x,h/2,face-34],[cabinet-50,h-60,4],dark)
  s.box([x,h-70,face-9],[cabinet-54,96,16],board,{grain:0})
  s.box([x,(36+h-140)/2,face-9],[cabinet-54,h-176,16],board,{grain:1,cuts:[2,5,1]})
  s.solid([0,h-60,0],[w,120,d])
  s.solid([x,h/2,0],[cabinet,h,d])
  s.solid([left+25,h/2,0],[50,h,d])
  s.block(x,0,cabinet,d)
  s.block(left+leg/2,0,leg,d)
  s.block(0,-d/2+60,w,40)
}
