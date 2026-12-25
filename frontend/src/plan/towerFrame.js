import { storage, counter, fridgeBay, frame, h, v, xFace, yFace, door, doubleDoor, storageDoor, gap } from './wallGeometry.js'

const window84 = (x,width,height,grille=false)=>[x,x+width,grille?'grille':'glass',null,null,height]

// Structural wall identifiers from S1-0104. The facade changes to an open
// balcony rail in A1-1207, with an independent inner glazing return.
export function towerFrame(e) {
  // Retain the -290 mm outer face and include the lining up to x=130.
  const west=-80
  // On A2-1603 the shoe cabinet doors sit flush with the end of the side wall.
  const entryFront=5260
  // X 3940 continues on both sides of the bathroom door and behind the
  // entry trim. The same plane meets W2A on the way to the living room.
  const hallFace=3940
  // A2-1603: both bedroom windows share the same lined wall. The jamb
  // strokes are at X 7934 and 8185, inward of the structural axis.
  const bedroomFace=7950, windowAxis=8060
  const right=e?8230:8105, kitchen=e?10550:10425, living=e?8635:8510
  const edge=e?15375:15300, rear=e?5395:5460
  const plan=frame([
    [3675,0,250],
    [right,0,e?250:85,...(e?[window84(830,1600,1250),window84(3620,1600,1250)]:[])],
    [right,rear,e?250:85],
    [kitchen,rear,e?250:85,...(e?[window84(6045,1200,1200),window84(8350,1200,1250)]:[])],
    [kitchen,10760,e?250:85],
    [living,10760,e?250:85,...(e?[window84(11900,1800,2200)]:[])],
    [living,edge,e?250:85,...(e?[window84(4590,3200,2200)]:[])],
    [3835,edge,150,window84(210,1250,2200,true),...(e?[window84(1810,1700,2200)]:[])],
    [west,edge,420],[west,6615,250],[1745,6615,250,door(5265,6365,-1,true)],
    [1745,1620,250],[3675,1620,250]
  ],[
    v(3820,1620,2250,110),h(1620,3675,3820,110),
    v(3820,2250,3955,200),v(3820,3955,4800,100,door(3970,4720,-1,true)),
    h(2250,1745,3820,100),v(2060,2250,4800,100),
    h(4800,1745,3910,100),
    h(3600,3820,5080,100,door(3950,4850,-1)),
    v(3910,4800,7295,100,gap(entryFront,6470)),
    h(6520,1745,3910,100,doubleDoor(2130,3000,-1)),
    h(7295,1980,3910,100),v(1980,6520,10400,100,door(9550,10300,1)),
    h(7890,1980,3835,100),h(9190,west,1980,100,storageDoor(620,1300,1)),
    h(10400,west,3835,100,gap(970,1900)),
    v(3835,7295,10400,200),v(3835,10400,11485,200,door(10485,11485,-1,true)),
    v(3835,11485,13770,200),v(3835,13770,e?edge:14000,110),
    h(13900,west,3835,290,window84(1810,1700,2500)),
    v(1710,13900,edge,120,door(14070,14870,1)),
    h(7655,5080,7890,200),{...v(5080,7655,8560,100),freeEnd:'주방 조리대 측벽'},
    ...(e?[
      h(3185,5080,right,100),
      v(5080,3185,7655,100,door(5260,6160,1,true),doubleDoor(6600,7390,-1)),
      // A2-1603 and the storage option both swing into the room above.
      h(6210,5080,7890,100,storageDoor(6570,7490,-1)),v(6190,6210,7655,100),
      v(7890,6210,7655,100),h(6210,7890,right,100),
      v(right,rear,6210,110),v(8445,rear,7655,100),
      h(7655,7890,kitchen,100,door(8550,9450,-1))
    ]:[
      v(6215,0,2850,380,window84(825,1600,2500)),h(2850,6215,7425,380),
      h(2990,5080,6215,100),v(6215,2850,2990,110),
      v(7425,2850,5510,380,window84(3620,1600,2500)),
      v(5080,2990,7655,100,door(4560,5460,1,true),door(6655,7555,1,true)),
      h(5510,5080,7890,100),v(7890,5510,7655,100),h(5510,7890,right,150),
      v(right,rear,5510,115),v(8445,rear,7655,100),
      h(7655,7890,8750,160),v(8750,7655,10655,380,window84(8350,1200,2500)),
      h(10655,7330,8750,380),v(7330,10655,14000,380,window84(11900,1800,2500)),
      h(14000,3835,7330,380,window84(4130,2800,2500))
    ])
  ],[
    ['bath',2110,2300,1610,825],['basin',2330,3600],['wc',2110,4380],
    ['shower',2030,7940,1705,830,'right'],['basin',3515,9170,180],['wc',3735,9940,180],
    storage('entry',1745,4800,3910,entryFront),
    storage('pantry1',1980,6970,3410,7295),storage('pantry1',3410,6520,3910,7295),
    storage('dress',west,6570,1980,7180),
    storage('dress',west,7180,450,9190),storage('dress',1480,7180,1980,9190),
    storage('powder',west,9190,490,10400,'right'),['washer',8930,6020,800],
    ...(e?[
      storage('pantry2',5080,6210,6190,6600),storage('pantry2',5780,6600,6190,7655),
      storage('dress2',6190,6210,6570,7080),storage('dress2',7490,6210,7890,7080),
      storage('dress2',6190,7080,7890,7655),
      // A2-1603, looking toward pantry 2. A tall end unit is on the left.
      fridgeBay(5080,7655,8180,8560,6095,8125),
      counter(9670,7655,10550,9900,'wall','left'),counter(7600,9900,10550,10760,'wall','up'),
      ['sink',10040,8955,90],['hob',8940,10250]
    ]:[counter(5080,7655,7930,8460),['sink',5930,8100],['hob',7320,8100]])
  ],[],[
    // Bedroom 3 continues the inner face of W2 up to the rear facade
    // on both A1-1207 and A2-1603. Do not move the shaft or bathroom.
    xFace(3675,0,1620,3920),xFace(3820,1620,2250,3920),
    xFace(3820,3600,4800,hallFace),xFace(3910,4800,7295,hallFace),
    xFace(3835,7295,10485,hallFace),
    ...(e?[
      // W1 art wall and W3 fridge return. Stop at the window and door.
      xFace(3835,11485,edge,hallFace),yFace(7655,5080,8550,7757),
      xFace(right,0,6210,bedroomFace),
    ]:[]),
  ])
  if (e) {
    const bedroomWall=plan.runs[1]
    const depth=2*(windowAxis-bedroomFace)
    bedroomWall.glazing={axis:windowAxis,depth,
      outerReveal:right+bedroomWall.depth/2-(windowAxis+depth/2)}
    const ids=[['W13'],['W13A','W12','W11A'],['W11'],[null,'W10','W9'],['W8'],['W7','W6'],['W4','W5']]
    ids.forEach((row,i)=>{plan.runs[i].ids=row})
  }
  for (const r of plan.runs) {
    if (r.vertical && r.axis===3820 && r.start===2250) r.ids=['W2']
    if (r.vertical && r.axis===3835 && r.start===7295) r.ids=['W2A']
    if (r.vertical && r.axis===3835 && r.start===11485) r.ids=['W1']
    if (!r.vertical && r.axis===7655 && r.start===5080) r.ids=['W3']
  }
  return plan
}
