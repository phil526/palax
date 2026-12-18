import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export interface Box { x: number; y: number; z: number; w: number; h: number; d: number; col: number; emi: boolean; solid: boolean }

// Three vertices at each corner. Each belongs to one central face, two
// bevel strips and a corner triangle. Share the topology across the campaign.
const corners = Array.from({length:8}, (_,i) => [i&1?1:-1,i&2?1:-1,i&4?1:-1]);
const bevelIndices = (() => {
  const indices:number[] = [];
  function point(i:number){
    const a=corners[Math.floor(i/3)].map((s,k)=>s*(i%3===k?1:.65));
    return new THREE.Vector3(...a);
  }
  function tri(i:number,j:number,k:number){
    const p=point(i), cross=point(j).sub(p).cross(point(k).sub(p));
    if(cross.dot(p)>0) indices.push(i,j,k);
    else indices.push(i,k,j);
  }
  function quad(a:number,b:number,c:number,d:number){tri(a,b,c);tri(c,d,a);}
  for(let i=0;i<8;i++){
    const v=i*3;
    tri(v,v+1,v+2);
    for(let axis=0;axis<3;axis++){
      const a=(axis+1)%3,b=(axis+2)%3;
      if(!(i&(1<<axis))){
        const w=(i|(1<<axis))*3;
        quad(v+a,v+b,w+b,w+a);
      }
      if(!(i&((1<<a)|(1<<b)))){
        const j=v+axis, u=3<<a, w=3<<b;
        quad(j,j+u,j+u+w,j+w);
      }
    }
  }
  return indices;
})();
export const PANEL_INDICES=bevelIndices.length;

// A model is a list of coloured boxes. Positions are box centres.
export class VoxModel {
  boxes: Box[] = [];
  readonly shapes: {geo:THREE.BufferGeometry,z:number}[]=[];
  // Curved scenery and rings are batched with the other pieces of a model.
  shape(geo:THREE.BufferGeometry,z:number,tint:number,glow=false){
    const count=geo.attributes.position.count;
    const colors=new Float32Array(count*3),color=new THREE.Color(tint);
    for(let i=0;i<count;i++)color.toArray(colors,i*3);
    geo.setAttribute('color',new THREE.BufferAttribute(colors,3));
    geo.setAttribute('aEmi',new THREE.BufferAttribute(new Float32Array(count).fill(+glow),1));
    geo.setAttribute('uv',new THREE.BufferAttribute(new Uint8Array(count*2),2));
    this.shapes.push({geo,z});
    return this;
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, col: number, emi = false, solid = true): this {
    this.boxes.push({ x, y, z, w, h, d, col, emi, solid });
    return this;
  }
  // Mirrored pair across the X axis.
  sym(x: number, y: number, z: number, w: number, h: number, d: number, col: number, emi = false, solid = true): this {
    this.box(x, y, z, w, h, d, col, emi, solid);
    this.box(-x, y, z, w, h, d, col, emi, solid);
    return this;
  }
  add(o: VoxModel, dx = 0, dy = 0, dz = 0): this {
    for (const b of o.boxes) this.boxes.push({ ...b, x: b.x + dx, y: b.y + dy, z: b.z + dz });
    return this;
  }
  geometry(scale = 1, organic = false): THREE.BufferGeometry {
    const n = this.boxes.length;
    const uv = new Uint8Array(n * 48);
    const pos = new Float32Array(n * 72), nor = new Float32Array(n * 72), col = new Float32Array(n * 72), emi = new Float32Array(n * 24);
    const idx = new Uint32Array(n * PANEL_INDICES);
    const c = new THREE.Color();
    let p=0, e=0, ii=0;
    for(const box of this.boxes){
      c.setHex(box.col);
      const half=[box.w/2,box.h/2,box.d/2], center=[box.x,box.y,box.z];
      const radius=Math.min(...half)*(organic?.88:box.emi?.55:.38);
      const off=organic?.52:.17;
      for(const index of bevelIndices) idx[ii++]=e+index;
      for(const sign of corners){
        for(let axis=0;axis<3;axis++){
          for(let k=0;k<3;k++){
            const inset=organic?Math.max(radius,half[k]*.36):radius;
            pos[p+k]=(center[k]+sign[k]*(half[k]-(axis===k?0:inset)))*scale;
            nor[p+k]=sign[k]*(k===axis?1:off);
          }
          uv[2*e]=(sign[0]+1)/2; uv[2*e+1]=(sign[2]+1)/2;
          col[p]=c.r; col[p+1]=c.g; col[p+2]=c.b;
          p+=3; emi[e++]=box.emi?1:0;
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aEmi', new THREE.BufferAttribute(emi, 1));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    const batch=this.shapes.map(({geo,z})=>geo.clone().translate(0,0,z).scale(scale,scale,scale));
    const result=batch.length?mergeGeometries(n?[g,...batch]:batch):g;
    result.computeBoundingSphere();
    return result;
  }
  mesh(mat: THREE.Material, scale = 1, organic = false): THREE.Mesh {
    return new THREE.Mesh(this.geometry(scale,organic), mat);
  }
  // Representative colours for debris.
  colours(): number[] {
    const s = new Set<number>();
    for (const b of this.boxes) if (!b.emi) s.add(b.col);
    return [...s];
  }
}

// Unit cube geometry shared by instanced effects.
export function unitCube(): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(1, 1, 1);
  g.setAttribute('aEmi', new THREE.BufferAttribute(new Float32Array(24), 1));
  return g;
}
