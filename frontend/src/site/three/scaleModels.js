import { arc } from './geometry.js'
import { level } from './places.js'
import { metres } from '../siteMetrics.js'

// Static entourage for scale only. These do not represent observed
// parking occupancy or pedestrian movements. Local dimensions in metres.
function model(m,x,z,y,angle,size=1) {
  const a = Math.PI*angle/180
  const pt = (u,v)=>[x+(u*Math.cos(a)+v*Math.sin(a))*size/metres,
    z+(v*Math.cos(a)-u*Math.sin(a))*size/metres]
  const high = h=>y+size*h
  function face(points,tint) {
    m.face(points.map(([u,v])=>pt(u,v)),points.map(p=>high(p[2])),tint)
  }
  function join(from,to,tint) {
    from.forEach((p,i)=>{
      const j = (i+1)%from.length
      face([p,from[j],to[j],to[i]],tint)
    })
  }
  return {pt,high,face,join}
}

function sedan(m,x,z,y,angle,paint) {
  const {pt,high,face,join} = model(m,x,z,y,angle)
  const tire = '#1e252a', window = '#344755'
  const outline = (w,r,b,h)=>[[-w,-r+.22],[-w,b-.25],[.19-w,b],[w-.19,b],[w,b-.25],
    [w,.22-r],[w-.19,-r],[.19-w,-r]].map(([u,v])=>[u,v,h])
  const base = outline(.84,2.31,2.31,.14), belt = outline(.91,2.37,2.37,.73)
  const hood = outline(.88,2.29,2.3,.83), glass = outline(.86,1.87,1.22,.84)
  const top = outline(.72,1.03,.38,1.39)
  m.contact([x,z],y,Math.abs(angle)===90?3.7:1.85,Math.abs(angle)===90?1.85:3.7)
  join(base,belt,paint)
  join(belt,hood,paint)
  join(hood,glass,paint)
  join(glass,top,window)
  m.floor(top.map(([u,v])=>pt(u,v)),high(1.402),paint)
  for (const d of [-1,1]) {
    face([[.86*d,-.54,.84],[.86*d,-.43,.84],[.73*d,-.38,1.4],[.73*d,-.49,1.4]],tire)
    face([[.86*d,.94,.84],[.86*d,1.06,.84],[.73*d,.17,1.4],[.73*d,.06,1.4]],paint)
    face([[.84*d,2.33,.57],[.4*d,2.38,.57],[.4*d,2.38,.68],[.84*d,2.33,.73]],'#ecfaff')
    face([[.83*d,-2.33,.55],[.25*d,-2.38,.55],[.25*d,-2.38,.72],[.83*d,-2.33,.72]],'#c12d34')
    for (const v of [-1.47,1.46]) {
      const loop = (u,r)=>arc(v,.346,r,r,0,330,11).map(([z,h])=>[u*d,z,h])
      join(loop(.72,.342),loop(.93,.342),tire)
      join(loop(.93,.342),loop(.93,.21),tire)
      join(loop(.93,.21),loop(.95,.04),'#a1abb1')
    }
  }
  face([[-.63,2.38,.21],[.63,2.38,.21],[.55,2.38,.56],[-.55,2.38,.56]],tire)
  face([[-.25,2.39,.32],[.25,2.39,.32],[.25,2.39,.46],[-.25,2.39,.46]],'#e0e3e4')
}

function walker(m,[x,z,y,angle],i) {
  const s = [.97,1.03,.925,.99][i%4]
  const {pt,join,high} = model(m,x,z,y,angle,s)
  const top = ['#eee8db','#264865','#a76045','#ceb587','#536b64'][i%5]
  const pants = i%3===1?'#acaca7':'#333e4b', skin = '#cc9875'
  const ring = ([u,v,h,w,r])=>arc(u,v,w,r,0,315,7).map(([x,z])=>[x,z,h])
  function form(rows,tint) {
    const loops = rows.map(ring)
    for (let j=1;j<loops.length;j++) join(loops[j-1],loops[j],tint)
    m.floor(loops.at(-1).map(([u,v])=>pt(u,v)),high(rows.at(-1)[2]),tint)
  }
  m.contact([x,z],y,.65,.68)
  for (const d of [-1,1]) {
    const f = d*(i%3?.19:.065)
    form([[d*.1,f+.052,.008,.066,.143],[d*.1,f+.025,.087,.058,.113]],'#ebe7dc')
    form([[d*.1,f,.08,.058,.074],[d*.1,f*.52+.04,.46,.072,.082],
      [d*.097,0,.89,.097,.122]],pants)
    form([[d*.263,-f,.82,.039,.049],[d*.263,-f,.97,.045,.055]],skin)
    form([[d*.263,-f,.96,.053,.063],[d*.235,-f*.59,1.18,.062,.077],
      [d*.182,0,1.403,.067,.088]],top)
  }
  form([[0,0,.79,.205,.14],[0,0,1.1,.185,.125],[0,0,1.38,.238,.138],
    [0,0,1.446,.146,.103]],top)
  form([[0,.017,1.43,.074,.08],[0,.041,1.51,.098,.093],[0,.04,1.64,.107,.12]],skin)
  form([[0,-.018,1.55,.106,.079],[0,.014,1.63,.119,.136],[0,.007,1.714,.072,.083]],'#42342c')
}

export function scaleModels(m) {
  const {south,east,north,west,plaza} = level
  sedan(m,432.8,579,south+.025,0,'#f4f4ef')
  sedan(m,439.2,598,south+.025,180,'#445361')
  sedan(m,431.1,532.7,south+.025,9,'#afb9c2')
  sedan(m,920.9,506.56,east+.054,-90,'#edf0f1')
  sedan(m,920.9,512.69,east+.054,-90,'#596d80')
  sedan(m,563.2,320,north+.025,161,'#f8f8f7')
  const people = [
    [473.3,389.4,plaza,12],[474.45,389.7,plaza,11],[479.35,398.4,plaza*19/33,180],
    [475.95,407.7,.04,158],[472.2,386.3,plaza,-98],[487,408,0,-70],
    [448.3,389,.28,167],[447.3,389.44,.28,175],[440.5,416,.28,-9],[434.6,442,.28,161],
    [491.6,431.8,.07,-25],[380.5,398.2,0,24],[254,397.6,0,77],[230,436.6,0,-56],
    [175,470,west,-92],[188,462,west,19],[193,461.9,west,22],
    [449,593,south,20],[450.2,593.7,south,15],[474.8,600,south,-86],
    [452.8,547,south,-7],[454.1,546.6,south,14],[903.7,476.1,east,115],
    [581.4,321.5,north,95],[551.3,328.2,north,-56],[554.1,328.7,north,103],
    [583,448,.026,-83],[598,448,.026,74],[597.7,449,.026,74],[603.8,451,0,-82],
    [396.4,330.6,.035,159],[578,464,0,-67],[869,431,0,213],
  ]
  people.forEach((p,i)=>walker(m,p,i))
}
