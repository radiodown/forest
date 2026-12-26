import { edge, rectangle } from './geometry.js'
import { metal, stone, trim, wood } from './details.js'

// A5-1019: the first nursery has a recessed central entrance. The
// second continues under 207. Only its exposed part has a separate roof.
export const daycarePlots = [
  [[572,423.3],[572,441.9],[591.7,441.9],[591.7,439.55],[605.25,439.55],
    [605.25,445.1],[618.4,445.1],[618.4,421.95],[598.9,421.95],[598.9,423.3]],
  [[809,498.5],[809,522.2],[831.3,522.2],[831.3,520],[836.56,520],
    [836.56,510.12],[846.55,510.12],[846.55,500.6],[819.6,500.6],[819.6,498.5]],
]

export function daycare(m,plot,index) {
  const y = .1, h = index ? 4.13 : 4.79
  m.solid(plot,0,h-.21,'#ae9982','#bcb9ac')
  m.solid(plot,h-.21,h,stone,'#98ad79')
  plot.forEach((a,i)=>{
    const {at,length} = edge(plot,i)
    if (index && (i===4 || i===5)) return
    const main = i===1, door = i===3
    const accent = main || i===0 || (i===5 && !index)
    const n = door ? 1 : Math.max(1,Math.round(length/6.1))
    const step = length/n
    m.beam(at(-.16),at(length+.16),h-(accent?.91:.45),h+.07,.62,accent?trim:stone,0,'tile')
    if (length<3.2) return
    if (door) {
      m.beam(at(0,1.26),at(length,1.26),3.04,3.42,2.86,metal)
      m.beam(at(.15,2.67),at(length-.15,2.67),3.055,3.11,.074,'#ffe6b4')
      m.beam(at(0,2.42),at(length,2.42),.018,y,4.85,stone)
    }
    for (let j=0;j<n;j++) {
      const p = j*step, r = p+step
      const from = p+(accent?.69:.61), to = r-.69, low = door?y:.78
      const high = h-1.72
      m.wall(at(from,.065),at(to,.065),low,high,'#ffedcf','glass',door?1.8:1)
      for (const v of [low,high]) m.beam(at(from,.1),at(to,.1),v,v+.092,.16,metal)
      for (let k=0;k<=4;k++) {
        const u = from+(to-from)*k/4
        m.beam(at(u,.036),at(u,.18),low,high,.07,metal)
      }
      if (!door && accent) {
        for (let k=0;k<5;k++) {
          const u = p+.07+k*.122
          m.beam(at(u,.12),at(u,.42),y,h-.9,.078,k%2?wood:'#665343')
        }
        if (j===0 || j===n-1 || !main) m.beam(at(p,.01),at(p,.62),0,h+.07,.57,trim)
        m.hedge(at(p+.5,1.02),at(r-.45,1.02),.02,.78,true)
      }
    }
    if (accent) m.beam(at(length,.01),at(length,.62),0,h+.07,.57,trim)
    if (main) m.sign(at(.85,.324),at(12,.324),h-.8,h-.12,'어린이집  DAYCARE CENTER','#473e34')
  })
  if (index) {
    m.floor(rectangle(808,522.26,847,527.45),.017,trim,'paver')
    m.wall([836.62,522.68],[846.55,522.68],.76,3.02,trim,'glass',2)
    m.beam([836.59,522.82],[846.55,522.82],3.2,4.07,.91,stone)
    for (const x of [836.68,841.52,846.48]) m.box(x-.23,522.46,x+.23,523.22,0,3.78,trim)
    m.hedge([837.2,523.8],[846,523.8],.02,.74,true)
  } else {
    m.floor([[571,442],[591.5,442],[591.5,439.6],[605.2,439.6],[605.2,445.2],
      [619,445.2],[619,450],[571,450]],.017,trim,'paver')
  }
}
