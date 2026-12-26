// Every reusable object on the site. A part takes the builder `m` from
// details.js, then where it stands, in points on the plan. Heights and sizes
// are in metres, y is the finished floor it stands on. The files that call
// these only decide what goes where. parts.test.js shows how to place each one.
export { bench, cafeTable } from './furniture.js'
export { flowerBed, planter } from './planting.js'
export { pavilion, pergola } from './shelters.js'
export { stream, walkway } from './paths.js'
export { leafSculpture, ringSculpture } from './sculptures.js'
export { exerciseCourt, playground } from './activity.js'
export { airShaft, bikeRack, lift, recyclingShelter } from './utilities.js'
export { busBay, centreLine, crosswalk, guardBooth } from './road.js'
