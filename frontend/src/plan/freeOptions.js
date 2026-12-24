import { storage } from './wallGeometry.js'

const bedroomWardrobes={
  // The confirmation drawings show one straight partition with both
  // wardrobes on the corridor wall. Coordinates use the base plan axes.
  99:{partition:[3185,3805,6500,8360,10360],cabinet:[
    storage('closet2',3185,6500,5020,7135,'down'),
    storage('closet3',30,6500,1970,7135,'down'),
  ]},
  113:{partition:[3185,3805,6920,8720,10740],cabinet:[
    storage('closet3',3185,6920,5080,7550,'down'),
    storage('closet4',30,6920,2070,7550,'down'),
  ]},
  152:{partition:[16150,15530,6830,8410,10200],cabinet:[
    storage('closet2',13480,6830,15460,7470,'down'),
    storage('closet3',17180,6830,19290,7470,'down'),
  ]},
  171:{partition:[17450,16830,6610,8370,10380],cabinet:[
    storage('closet2',14670,6610,17170,7250,'down'),
    storage('closet3',18600,6610,20690,7250,'down'),
  ]},
  192:{partition:[19170,18540,6760,8650,10760],cabinet:[
    storage('closet2',16800,6760,19060,7400,'down'),
    storage('closet3',20250,6760,22735,7400,'down'),
  ]},
}

export function applyFreeOptions(plan) {
  if (!plan.selection.wardrobeMove) return
  const {frame,key}=plan
  const {partition,cabinet}=bedroomWardrobes[key==='197'?'192':key]
  const [left,right,top,step,bottom]=partition
  const first=frame.runs.find(run=>run.vertical && run.axis===left && run.start===top && run.end===step)
  first.end=bottom
  frame.runs=frame.runs.filter(run=>run.vertical
    ? !(run.axis===right && run.start===step && run.end===bottom)
    : !(run.axis===step && run.start===Math.min(left,right) && run.end===Math.max(left,right)))
  const ids=cabinet.map(item=>item[5])
  frame.fittings=frame.fittings.filter(([kind,,,,,id])=>kind!=='storage' || !ids.includes(id))
  frame.fittings.push(...cabinet)
}
