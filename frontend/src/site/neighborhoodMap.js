import data from './cad/neighborhood.json' with { type:'json' }
import { between, rectangle } from './coordinates.js'

// Both the SVG map and the 3D ground texture draw the same paths in metres.
export const { radius, buildings } = data
export const polygon = ring=>'M'+ring.join(' ')+'Z'
const streets = new Map()
for (const [width,line] of data.roads) streets.set(width,(streets.get(width) ?? '')+'M'+line.join(' '))
export const roadPaths = [4,0].flatMap(border=>Array.from(streets,([width,d])=>({
  d, strokeWidth:width+border, stroke:border ? '#f7f8f8' : '#c6cdd1',
})))

export function fieldLines(field) {
  const left = between(field[0],field[1],.5), right = between(field[2],field[3],.5)
  const [x,z] = between(left,right,.5)
  return 'M'+left+'L'+right+'M'+(x-5)+' '+z+'a5 5 0 1 0 10 0a5 5 0 1 0 -10 0'
}

// Approximate parcels from site-plan.jpg. The low volumes are illustrative,
// based on birdseye.jpg, and are used only on the two site maps.
function plot(name,origin,degrees,lot,buildings,field,label) {
  const a = degrees*Math.PI/180, c = Math.cos(a), s = Math.sin(a)
  const place = ring=>ring.map(([x,z])=>[origin[0]+x*c-z*s,origin[1]+x*s+z*c])
  return {
    name, lot:place(lot), field:field && place(field), label:label && place([label])[0],
    buildings:buildings.map(([height,ring])=>[height,place(ring)]),
  }
}

export const plannedSites = [
  // Across the road from gate 1, east of the 20 m street.
  plot('초등학교 예정지',[-66,207],0,rectangle(0,0,86,86),[
    [13,[[7,7],[7,26],[19,26],[19,19],[65,19],[65,63],[78,63],[78,7]]],
    [8,rectangle(40,54,58,78)],
  ],rectangle(8,34,34,76),[42,26]),
  plot('바이오융복합단지 예정지',[52,207],0,rectangle(0,0,79,89),[
    [16,[[9,9],[9,79],[27,79],[27,26],[69,26],[69,9]]],
    [11,rectangle(39,45,69,79)],
  ]),
  plot('바이오융복합단지 예정지',[146,207],0,rectangle(0,0,89,89),[
    [17,[[10,10],[10,46],[28,46],[28,28],[61,28],[61,46],[79,46],[79,10]]],
    [10,rectangle(10,57,79,78)],
  ]),
  plot('혁신의료연구단지 예정지',[-92,207],0,[[0,0],[-158,0],[-214,34],[-182,84],[0,84]],[
    [14,rectangle(-68,10,-9,69)],
    [11,rectangle(-136,10,-85,37)],
    [9,rectangle(-180,46,-108,70)],
  ]),
  plot('혁신의료연구단지 예정지',[-409,0],-33,[[0,0],[-109,0],[-90,47],[-90,194],[0,194]],[
    [11,rectangle(-86,10,-12,34)],
    [15,[[-77,49],[-77,117],[-59,117],[-59,68],[-12,68],[-12,49]]],
    [12,rectangle(-48,85,-12,117)],
    [16,rectangle(-76,133,-12,182)],
  ]),
  plot('종합병원 예정지',[-430,-40],-32,rectangle(-111,-107,0,0),[
    [21,rectangle(-98,-92,-15,-56)],
    [13,rectangle(-83,-46,-15,-14)],
  ]),
  plot('숲노을초등학교 부지',[346,-219],-12,rectangle(0,0,100,83),[
    [13,[[8,7],[8,75],[22,75],[22,20],[70,20],[70,7]]],
    [9,rectangle(27,50,44,75)],
  ],rectangle(51,27,91,76),[36,69]),
]
