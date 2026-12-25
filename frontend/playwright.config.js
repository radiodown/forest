import { defineConfig } from '@playwright/test'

// Shaders only run on a GPU, so these checks sit outside `npm test`. Baselines
// depend on the graphics driver and are kept separately for each platform.
export default defineConfig({
  testDir:'visual',
  outputDir:'../tmp/visual',
  snapshotPathTemplate:'{testDir}/baseline/{platform}/{arg}{ext}',
  workers:2,
  timeout:60000,
  reporter:'list',
  use:{
    baseURL:'http://localhost:5173',
    channel:'chrome',
    viewport:{width:1440,height:900},
    deviceScaleFactor:1,
    colorScheme:'dark',
    locale:'ko-KR',
    timezoneId:'Asia/Seoul',
  },
  expect:{timeout:15000,toHaveScreenshot:{
    stylePath:'visual/canvas-only.css',
    // Repeated frames differ by at most one level in 255.
    threshold:.01,
    maxDiffPixelRatio:.0005,
  }},
  webServer:{
    command:'npm run dev',
    cwd:'..',
    url:'http://localhost:5173',
    reuseExistingServer:true,
  },
})
