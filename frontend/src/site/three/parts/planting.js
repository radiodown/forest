import { arc } from '../geometry.js'
import { stone } from '../details.js'

// Shrubs along a line of plan points. size is the radius of one shrub.
export function flowerBed(m,path,size=.87,flowers=false,y=.01) {
  for (let i=1;i<path.length;i++) m.hedge(path[i-1],path[i],y,size,flowers)
}

// A round stone pot with one tall shrub.
export function planter(m,[x,z],y=0) {
  m.solid(arc(x,z,.84,.84,0,330,11),y,y+.69,stone,'#46382d')
  m.shrub([x,z],y+.69,.97,'#639045',1.57)
}
