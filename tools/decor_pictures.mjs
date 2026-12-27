// Render the pictures of the furniture list, one for each colour, from our own
// models. Start `npm run dev` first. An address and product ids are optional:
//   node tools/decor_pictures.mjs [http://localhost:5173] [kivik ektorp …]
import { writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { catalog } from '../frontend/src/decor/catalog.js'

const args=process.argv.slice(2), address=args[0]?.startsWith('http') ? args.shift() : 'http://localhost:5173'
const size=160, folder=new URL('../frontend/src/decor/pictures/',import.meta.url)

const browser=await chromium.launch({channel:'chrome'}), page=await browser.newPage()
await page.goto(address+'/pilot.html?studio')
await page.waitForFunction(()=>window.shoot)
for (const [id,{looks,group}] of Object.entries(catalog)) {
  if (args.length && !args.includes(id)) continue
  for (const look of Object.keys(looks)) {
    const url=await page.evaluate(([id,look,size,pitch])=>{
      let from=window.shoot(id,look,{size:size*4,angle:32,pitch})
      // Halve it twice for smooth edges.
      for (const s of [size*2,size]) {
        const to=document.createElement('canvas'), draw=to.getContext('2d')
        to.width=to.height=s
        draw.imageSmoothingQuality='high'
        if (s===size) { draw.fillStyle='#efeeeb'; draw.fillRect(0,0,s,s) }
        draw.drawImage(from,0,0,s,s)
        from=to
      }
      return from.toDataURL('image/webp',.82)
    },[id,look,size,group==='rug' ? 38 : group==='lamp' ? 8 : 16])
    writeFileSync(new URL(id+'-'+look+'.webp',folder),Buffer.from(url.split(',')[1],'base64'))
  }
}
await browser.close()
