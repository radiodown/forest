import assert from 'node:assert/strict'
import test from 'node:test'
import { HemisphereLight, MeshBasicMaterial, MeshLambertMaterial, ShaderLib, Vector3 } from 'three'
import { createSkylight, skyDirection } from './skylight.js'

test('하늘빛 방향은 모두 지평선 위에 있고 어느 방위로도 치우치지 않는다',()=>{
  const directions=Array.from({length:24},(_,i)=>new Vector3(...skyDirection(i,24)))
  const mean=new Vector3()
  for (const direction of directions) {
    assert.ok(Math.abs(direction.length()-1)<1e-9)
    assert.ok(direction.y>.1)
    mean.add(direction)
  }
  assert.ok(Math.hypot(mean.x,mean.z)/24<.05)
})

test('방향마다 그림자 지도의 서로 다른 칸을 쓰고 중심은 각 칸의 가운데에 놓인다',()=>{
  const {light,cover}=createSkylight(new HemisphereLight(),64)
  const {shadow}=light, target=new Vector3(30,0,-20)
  cover(target,50)
  assert.ok(shadow.needsUpdate)
  shadow.updateMatrices(light)
  const {x,y}=shadow.getFrameExtents()
  const cells=new Set()
  for (let i=0;i<shadow.getViewportCount();i++) {
    const {x:column,y:row}=shadow.getViewport(i)
    assert.ok(column<x && row<y)
    cells.add(column+','+row)
    const at=target.clone().applyMatrix4(shadow.matrices[i])
    for (const value of [at.x,at.y]) assert.ok(Math.abs(value-.5)<1e-6)
    assert.ok(at.z>0 && at.z<1)
  }
  assert.equal(cells.size,x*y)
  // The same area needs no new shadows.
  shadow.needsUpdate=false
  cover(target,50)
  assert.equal(shadow.needsUpdate,false)
})

test('재질이 이미 바꾼 셰이더를 보존하면서 하늘빛을 한 번만 더한다',()=>{
  const {receive}=createSkylight(new HemisphereLight(),64)
  const material=new MeshLambertMaterial()
  material.onBeforeCompile=shader=>{ shader.fragmentShader='// facade\n'+shader.fragmentShader }
  const plain=material.customProgramCacheKey()
  receive(receive(material))
  assert.notEqual(material.customProgramCacheKey(),plain)
  const shader={uniforms:{},fragmentShader:ShaderLib.lambert.fragmentShader}
  material.onBeforeCompile(shader)
  assert.ok(shader.fragmentShader.startsWith('// facade'))
  assert.equal(shader.fragmentShader.split('vec3 openSky(').length,2)
  assert.equal(shader.fragmentShader.split('+openSky(').length,2)
  assert.ok(shader.uniforms.skyMap.value.isDepthTexture)
  const basic=new MeshBasicMaterial(), key=basic.customProgramCacheKey()
  assert.equal(receive(basic).customProgramCacheKey(),key)
})
