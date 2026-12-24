import assert from 'node:assert/strict'
import test from 'node:test'
import { OrthographicCamera, Vector3 } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { moveSiteCamera } from './viewer.js'

function view(yaw=0,polar=Math.PI/4,zoom=1) {
  const camera = new OrthographicCamera(-300,300,200,-200,1,3000)
  camera.zoom = zoom
  camera.position.setFromSphericalCoords(1350,polar,yaw)
  return new OrbitControls(camera)
}

test('WASD가 위에서 보는 시점과 회전한 지하 시점 모두에서 시선 기준으로 이동한다',()=>{
  for (const [yaw,polar] of [[0,.001],[Math.PI/2,.4],[-1.3,1.36]]) {
    for (const [key,x,z] of [['W',0,-1],['A',-1,0],['S',0,1],['D',1,0]]) {
      const orbit = view(yaw,polar,3)
      const camera = orbit.object
      const before = camera.position.clone()
      const expected = new Vector3(x,0,z).applyAxisAngle(camera.up,yaw)
      moveSiteCamera(orbit,new Set(['Key'+key]),1/60)
      assert.ok(orbit.target.clone().normalize().distanceTo(expected)<1e-8)
      assert.ok(camera.position.sub(before).distanceTo(orbit.target)<1e-8)
      assert.equal(orbit.target.y,0)
      assert.equal(camera.zoom,3)
    }
  }
})

test('대각선과 직선의 속도가 같고 반대 키는 상쇄되며 확대하면 이동 거리가 줄어든다',()=>{
  function travel(keys,zoom=1,frames=60) {
    const orbit = view(.71,.89,zoom)
    const held = new Set(keys.map(key=>'Key'+key))
    for (let i=0;i<frames;i++) moveSiteCamera(orbit,held,1/frames)
    return orbit.target.length()
  }
  const forward = travel(['W'])
  assert.ok(forward>0)
  assert.ok(Math.abs(travel(['W','D'])-forward)<1e-8)
  assert.ok(Math.abs(travel(['A'],2,30)-forward/2)<1e-8)
  assert.equal(travel(['W','S']),0)
  assert.equal(travel(['A','D']),0)
})
