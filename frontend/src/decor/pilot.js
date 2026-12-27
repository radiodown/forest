// A bare page for judging the furniture, without the menus of the app.
// ?studio shows one product at a time and is what the pictures in the list
// are made with.
import { complex } from '../complex/complex.js'
import { resolveHome } from '../plan/placement.js'
import { getPlan } from '../plan/catalog.js'
import { createViewer } from '../unit/viewer.js'
import { preset } from '../unit/options.js'
import { furnishing } from './furnish.js'

const ask=new URLSearchParams(location.search)
if (ask.has('studio')) window.shoot=(await import('./studio.js')).studio(document.getElementById('host'))
else openHome()

function openHome() {
  const evening=ask.has('evening')
  const home={...resolveHome(complex,'84A',{}),...(ask.has('mirrored') ? {mirrored:true} : {})}
  const plan=getPlan('84A',true,home.mirrored,[],{})
  const items=JSON.parse(ask.get('items') ?? 'null') ?? [
    {product:'kivik',look:ask.get('sofa') ?? 'beige',x:6640,z:8080,turn:90},
    {product:'tolomeoFloor',look:'aluminium',x:6420,z:9540,turn:58,on:evening},
    {product:'lisabo',x:7850,z:4640},
    {product:'tizio',x:8310,z:4480,y:740,turn:163,on:evening},
  ]
  const options={cutaway:true,toggledDoors:new Set(),inspectPower:false,layout:{shown:preset('basic','84A')},
    showScenery:!ask.has('bare'),highQuality:!ask.has('standard'),
    light:evening ? {date:'2026-05-15',minutes:1215} : {date:'2026-05-15',minutes:Number(ask.get('at') ?? 660)},
    decor:ask.has('empty') ? undefined : {open:furnishing,items,ceiling:!evening || ask.has('ceiling')}}
  const began=performance.now()
  const ui=new Proxy({ready() { window.readyAfter??=performance.now()-began }},{get:(own,key)=>own[key] ?? (()=>null)})
  window.home=home
  window.viewer=createViewer(document.getElementById('host'),plan,ui,options,{inside:false,room:'거실',fov:null},home)
  window.look=(x,z,y,tx,tz,ty,fov)=>window.viewer.showRoom('거실',true,[x,z,tx,tz,y,ty,fov])
}
