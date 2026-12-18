import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
export const group = () => new T.Group()
import {C} from '../palette'
import {VoxModel} from '../render/voxel'
import {shared} from '../render/materials'
const {white,orange}=C, gray=C.pale, dark=C.graphite, iron=C.steel
type Part=T.Group
function part(g:Part, geo:T.BufferGeometry, c:number, x:number, y:number, z:number, rx = 0, ry = 0, rz = 0) {
  let o = new T.Mesh(geo)
  o.position.set(x, y, z)
  o.rotation.set(rx, ry, rz)
  o.userData.c = c
  g.add(o)
  return o
}
export function box(g:Part, c:number, x:number, y:number, z:number, w:number, h:number, d:number, rx=0, ry=0, rz=0) {
  return part(g, new T.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz)
}
function tube(g:Part, c:number, x:number, y:number, z:number, r:number, r2:number, h:number, n = 16, rot = Math.PI / 2) {
  return part(g, new T.CylinderGeometry(r, r2, h, n), c, x, y, z, rot)
}
function surface(g:Part, c:number, ...v:number[][]) {
  let a = new T.BufferGeometry()
  a.setAttribute(
    'position',
    new T.Float32BufferAttribute([...v[0], ...v[1], ...v[2], ...v[0], ...v[2], ...v[3]], 3),
  )
  a.computeVertexNormals()
  part(g, a, c, 0, 0, 0)
}
type Repaint = (model:VoxModel)=>VoxModel
function bake(g: Part, paint:Repaint, scale:number, wing=false) {
  let list = g.children.map((o) => {
    if (!(o instanceof T.Mesh)) throw new Error("Expected aircraft panel"); o.updateMatrix()
    let a = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry
    a.deleteAttribute('uv')
    a.applyMatrix4(o.matrix)
    let colors = new Float32Array(a.attributes.position.count * 3),
      color = new T.Color(paint(new VoxModel().box(o.position.x,0,o.position.z,1,1,1,o.userData.c)).boxes[0].col)
    a.setAttribute('aEmi',new T.BufferAttribute(new Float32Array(a.attributes.position.count).fill(o.userData.c===0x057ee6?1:0),1))
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i)
    a.setAttribute('color', new T.BufferAttribute(colors, 3))
    return a
  })
  const geo=mergeGeometries(list)
  geo.scale(3.1,3.15,-5.31)
  if(wing)geo.translate(-2.1,.4,1.2)
  geo.scale(scale,scale,scale)
  return geo
}

// This mesh uses the campaign's +Z forward convention and its original wing hinge origins.
export function airframe(scale:number,paint:Repaint) {
 const g=group(), inner=group(), tip=group()
  // faceted fuselage with tapered cross sections
  let sections = [
    [-4, 0.035, 0.02, -0.08],
    [-3.38, 0.22, 0.2, 0],
    [-2.35, 0.48, 0.37, 0.06],
    [-1.62, 0.61, 0.48, 0.1],
    [0.3, 0.73, 0.57, 0.08],
    [1.66, 0.6, 0.44, 0],
    [2.15, 0.43, 0.32, 0],
  ]
  function point([z, w, h, k]:number[], i:number) {
    let a = ((i + 0.5) * Math.PI) / 5
    return [Math.sin(a) * w, k + Math.cos(a) * h, z]
  }
  sections.slice(1).forEach((b, j) => {
    let a = sections[j]
    for (let i = 0; i < 10; i++)
      surface(
        g,
        i > 2 && i < 7 ? iron : j === 0 ? dark : i === 9 && j < 4 ? orange : j === 5 ? gray : white,
        point(a, i),
        point(a, i + 1),
        point(b, i + 1),
        point(b, i),
      )
  })
  box(g, dark, 0, 0, 2.1, 0.77, 0.49, 0.18)
  for (const side of [-1, 1]) {
    const s=side;
    // panelled swept wings
    const wing=(t:number, u:number, under = 0)=> {
      return [
        s * (0.96 + 3.56 * t),
        0.12 - 0.38 * t - 0.09 * u - under * (0.22 - 0.16 * t),
        -1.6 + 2.72 * t + u * (3.18 - 2.68 * t),
      ]
    }
    let ts = [0, 0.16, 0.175, 0.46, 0.465, 0.7, 0.725, 0.95, 1],
      us = [0, 0.105, 0.12, 0.74, 0.755, 0.945, 1]
    for (let i = 1; i < ts.length && s===1; i++) {
      let g=i>=7?tip:inner;
      let a = ts[i - 1],
        b = ts[i]
      for (let j = 1; j < us.length; j++) {
        let l = us[j - 1],
          r = us[j]
        surface(
          g,
          j === 6
            ? iron
            : j === 4 || i === 4
              ? 0x647184
              : i >= 7 || i === 2
                ? orange
                : j === 1
                  ? gray
                  : white,
          wing(a, l),
          wing(a, r),
          wing(b, r),
          wing(b, l),
        )
      }
      surface(g, iron, wing(a, 1), wing(b, 1), wing(b, 1, 1), wing(a, 1, 1))
      surface(g, gray, wing(a, 0, 1), wing(b, 0, 1), wing(b, 1, 1), wing(a, 1, 1))
    }
    let x = s * 0.87
    tube(g, iron, x, 0, 0.1, 0.56, 0.55, 3.8, 12)
    tube(g, white, x, 0, -0.24, 0.62, 0.54, 2.77, 10)
    tube(g, orange, x, 0, -1.58, 0.563, 0.55, 0.31, 10)
    tube(g, dark, x, 0, -1.75, 0.44, 0.44, 0.1, 10)
    for (let i = 0; i < 6; i++) box(g, dark, x, 0.6, 0.41 + i * 0.089, 0.46, 0.04, 0.052)
    for (let i = 0; i < 7; i++)
      tube(
        g,
        [gray, dark, iron, gray, iron, dark, iron][i],
        x,
        0,
        1.22 + 0.158 * i,
        0.62 - i * 0.022,
        0.633 - i * 0.022,
        0.16,
      )
    for (let i = 0; i < 24; i++) {
      let a = (i * Math.PI) / 12
      box(g, i % 3 ? dark : gray, x + 0.53 * Math.sin(a), 0.53 * Math.cos(a), 2, 0.035, 0.043, 0.36, 0, 0, -a)
    }
    tube(g, 0x057ee6, x, 0, 2.26, 0.37, 0.39, 0.06)
    for (let i of [-1, 1]) {
      let p = (h:number, k:number) => [
        s * (0.91 + h * 0.49 + i * 0.046),
        0.5 + h * 1.25,
        0.1 + 1.23 * h + k * (1.54 - 0.92 * h),
      ]
      for (let [u, v, c] of [
        [0, 0.1, iron],
        [0.1, 0.76, white],
        [0.76, 0.8, dark],
        [0.8, 1, orange],
      ]) {
        surface(g, c, p(u, 0), p(v, 0), p(v, 0.73), p(u, 0.73))
        surface(g, c === white ? gray : c, p(u, 0.74), p(v, 0.74), p(v, 1), p(u, 1))
      }
    }
    box(g, iron, s * 1.155, 1.12, 1.8, 0.095, 1.36, 0.16, 0.24, 0, -s * 0.37)
    box(g, orange, s * 1.345, 1.75, 1.65, 0.11, 0.026, 0.62, 0, 0, -s * 0.37)

 }
 return {body:bake(g,paint,scale), wing:bake(inner,paint,scale,true), tip:bake(tip,paint,scale,true)}
}

// Retain the scale pulses and engine failures controlled by the original ship rig.
export function exhaust(core:boolean) {
 const geometry=new T.CylinderGeometry(.69,.022,core?2.4:3.2,18,1,true)
 geometry.rotateX(Math.PI/2)
 geometry.translate(0,0,core?-1.2:-1.6)
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
  uniforms:{uTime:shared.uTime,core:{value:core?1:0}},
  vertexShader:`varying float strength;void main(){strength=uv.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying float strength; uniform float uTime,core;
    layout(location=1) out highp vec4 gGlow;
    void main(){
     float f=pow(strength,1.65)*(.86+.14*sin(strength*15.-uTime*29.));
     vec3 c=mix(vec3(.015,.56,1.),vec3(.57,1.,1.),core);
     gl_FragColor=vec4(c,f*.74);gGlow=vec4(c*f,.46);
    }`
 })
 return {geometry,material}
}
