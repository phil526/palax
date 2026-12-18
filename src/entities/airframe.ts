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
  return part(g, new T.CylinderGeometry(r, r2, h, Math.max(40,n)), c, x, y, z, rot)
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
    if(color.getHex()===C.orange)color.setHex(0xff5316)
    if(color.getHex()===C.white)color.setHex(0xe3edf9)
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
 const g=group(), inner=group(), tip=group(), port=group(), starboard=group()
  // Skin the fuselage with elliptical stations, letting the spine flow into
  // the intake shoulders. Smooth normals are independent of the paint seams.
  const spline=new T.CatmullRomCurve3([
    [-4,.025,-.08],[-3.4,.21,0],[-2.35,.48,.06],[-1.62,.64,.09],
    [-.35,.76,.115],[.72,.73,.09],[1.71,.63,.02],[2.08,.48,0],[2.14,.36,0]
  ].map(p=>new T.Vector3(...p)))
  const hull=(u:number,v:number)=>{
    const {x:z,y:r,z:y}=spline.getPoint(T.MathUtils.clamp(u,0,1))
    return new T.Vector3(r*Math.sin(v),y+.84*r*Math.cos(v),z)
  }
  function panel(target:Part,c:number,fn:(a:number,b:number)=>T.Vector3,a:number,b:number,l:number,r:number) {
    const pos:number[]=[], normals:number[]=[]
    for(const [u,v] of [[a,l],[a,r],[b,r],[a,l],[b,r],[b,l]]){
      const du=fn(u+.0001,v).sub(fn(u-.0001,v))
      const dv=fn(u,v+.0001).sub(fn(u,v-.0001))
      pos.push(...fn(u,v).toArray())
      normals.push(...dv.cross(du).normalize().toArray())
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
    part(target,geo,c,0,0,0)
  }
  for(let j=0;j<32;j++)for(let i=-16;i<16;i++){
    const c=j<2?dark:Math.abs(i+.5)>10?iron:Math.abs(i+.5)<1&&j<20?orange:j>29?dark:white
    panel(g,c,hull,j/32,(j+1)/32,i*Math.PI/16,(i+1)*Math.PI/16)
  }
  // A swept airfoil with a rounded leading edge and a hooked orange band.
  const wing=(t:number,u:number,side=1)=>{
    const lift=Math.sqrt(Math.max(0,u))*(1-u)
    const curl=Math.max(0,t-.86)**2
    return new T.Vector3(.91+3.61*t,.14-.39*t-.095*u+side*((.44-.31*t)*lift+.021)+curl*6,
      -1.66+2.43*t+.35*t*t+u*(3.26-2.8*t)-curl*5*u)
  }
  const ts=[0,.15,.22,.34,.45,.46,.56,.62,.72,.79,.86,.91,.95,.98,1]
  const us=[0,.009,.035,.085,.155,.245,.36,.53,.705,.79,.81,.91,.96,1]
  for(let i=1;i<ts.length;i++){
    const a=ts[i-1],b=ts[i],piece=a>=.72?tip:inner
    for(let j=1;j<us.length;j++){
      const l=us[j-1],r=us[j]
      const c=j===13?dark:j===10||i===5?iron:i>=12||i===8&&j>=5||j===5&&i>=8?orange:
        j<=2?gray:j>=11?0xb8c6d2:white
      panel(piece,c,wing,a,b,l,r)
      panel(piece,j===13?dark:iron,(t,u)=>wing(t,u,-1),a,b,l,r)
      if(b===1)surface(piece,orange,wing(b,l).toArray(),wing(b,r).toArray(),wing(b,r,-1).toArray(),wing(b,l,-1).toArray())
    }
    for(const u of [0,1])surface(piece,iron,wing(a,u).toArray(),wing(b,u).toArray(),wing(b,u,-1).toArray(),wing(a,u,-1).toArray())
  }
  // N-01 stencil and the three-pronged lance insignia. Map the ink
  // directly to the airfoil so it stays flush as the wings sweep.
  const stroke=(target:Part,ax:number,ay:number,bx:number,by:number,col:number=C.navy)=>{
    const len=Math.hypot(bx-ax,by-ay), nx=(by-ay)*.075/len,ny=(ax-bx)*.075/len
    const point=(x:number,y:number)=>{
      const v=wing(.537-x*.041,.35+.206*y)
      v.y+=.008
      return v.toArray()
    }
    surface(target,col,point(ax+nx,ay+ny),point(ax-nx,ay-ny),point(bx-nx,by-ny),point(bx+nx,by+ny))
  }
  for(const [a,b,c,d] of [[0,1,0,0],[0,0,.62,1],[.62,1,.62,0],[.91,.56,1.32,.56],
    [1.58,0,1.58,1],[1.58,0,2.19,0],[2.19,0,2.19,1],[2.19,1,1.58,1],
    [2.55,.22,2.78,0],[2.78,0,2.78,1],[2.55,1,3,1]])stroke(port,a,b,c,d)
  for(let i=-1;i<=1;i++)stroke(starboard,1.5+i*.4,0,1.5+i*.85,1,i?C.navy:orange)
  tube(g,dark,0,0,2.128,.35,.39,.042)
  // Graphite spine, six cooling slots and a recessed tail lamp.
  box(g,dark,0,.544,1.12,.49,.078,1.03,.16)
  for(let i=0;i<6;i++)box(g,iron,0,.623-.026*i,.85+i*.139,.44,.033,.067,.16)
  box(g,0x057ee6,0,.05,2.137,.47,.057,.042)
  for (const s of [-1,1]){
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
 return {port:bake(port,paint,scale,true),starboard:bake(starboard,paint,scale,true),body:bake(g,paint,scale), wing:bake(inner,paint,scale,true), tip:bake(tip,paint,scale,true)}
}

// Retain the scale pulses and engine failures controlled by the original ship rig.
export function exhaust(core:boolean) {
 const geometry=new T.CylinderGeometry(.79,.38,core?4.6:6.8,36,1,true)
 geometry.rotateX(Math.PI/2)
 geometry.translate(0,0,core?-2.3:-3.4)
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
  uniforms:{uTime:shared.uTime,core:{value:core?1:0}},
  vertexShader:`varying float strength;void main(){strength=uv.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying float strength; uniform float uTime,core;
    layout(location=1) out highp vec4 gGlow;
    void main(){
     float f=pow(strength,1.24)*(.96+.04*sin(strength*15.-uTime*29.));
     vec3 c=mix(vec3(.005,.48,.73),vec3(.46,.95,1.),core);
     gl_FragColor=vec4(c,f*.74);gGlow=vec4(c*f,.46);
    }`
 })
 return {geometry,material}
}

// A view-facing bloom centred on the nozzle, including the horizontal lens streak.
export function nozzleLight(){
  const quad=new T.PlaneGeometry(6,6)
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 v;
      void main(){
        v=uv*2.-1.;
        vec4 center=modelViewMatrix[3];
        center.xy+=position.xy*length(modelViewMatrix[0].xyz);
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader:`varying vec2 v;
      layout(location=1) out highp vec4 gGlow;
      void main(){
        float r=dot(v,v);
        float streak=exp(-abs(v.y)*52.-r*3.);
        vec3 c=vec3(.01,.68,1.)*(.45*exp(-r*5.)+.48*streak)+vec3(.77,1.,1.)*exp(-r*32.);
        gl_FragColor=vec4(c,1.);
        gGlow=vec4(c*.55,.06);
      }`
  })
  const m=new T.Mesh(quad,mat)
  m.renderOrder=3
  return m
}
