// Build a self-contained viewer and print its A3 sheets in Chromium.
// Run at the repository root with Node 24 and Python Playwright installed.
import { build } from 'vite'
import react from '@vitejs/plugin-react'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { once } from 'node:events'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { app } from '../backend/src/app.js'

const server = app.listen(0,'127.0.0.1')
await once(server, 'listening')
let complex
try {
  const url = 'http://127.0.0.1:'+server.address().port+'/api/complexes/forest'
  complex = await (await fetch(url)).json()
} finally {
  server.close()
}
const [{output}] = await build({
  configFile: false,
  plugins: [react()],
  logLevel: 'warn',
  define: { 'process.env.NODE_ENV': '"production"', __COMPLEX__: JSON.stringify(complex) },
  build: {
    write:false,
    lib: {entry:resolve('tools/site/Book.jsx'), name:'Forest', formats:['iife']},
  },
})
const css = output.find(file=>file.fileName.endsWith('.css')).source
const js = output.find(file=>file.type==='chunk').code
const font = await readFile('node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2')
const html = '<!doctype html><html lang="ko"><head><meta charset="utf-8">'
  + '<meta name="viewport" content="width=device-width, initial-scale=1">'
  + '<title>'+complex.name+' | 단지 배치도</title><style>'
  + '@font-face{font-family:"Pretendard Variable";font-weight:100 900;src:url(data:font/woff2;base64,'
  + font.toString('base64') + ') format("woff2")}' + css
  + '</style></head><body><div id="book"></div><script>' + js.replaceAll('</script','<\\/script')
  + '</script></body></html>'

await mkdir('output/pdf', {recursive:true})
await writeFile('output/forest-site.html', html)
if (process.argv.includes('--html-only')) process.exit(0)
execFileSync('python',['-c',`
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page()
    page.on('pageerror', lambda e: print(e))
    page.emulate_media(media='print')
    page.goto(Path("output/forest-site.html").resolve().as_uri())
    page.wait_for_selector(".sheet:last-child", timeout=10000)
    page.evaluate("document.fonts.ready")
    assert page.locator(".sheet").count() == 13
    page.pdf(path="output/pdf/forest-site.pdf", prefer_css_page_size=True,
             print_background=True, outline=True, tagged=True)
    browser.close()
`],{stdio:'inherit', env:{...process.env,PYTHONUTF8:'1'}})
