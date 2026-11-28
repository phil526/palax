import * as THREE from 'three';
import { hexToRgb } from '../palette';
import { postMaterial, skyMaterial } from './materials';

// Renders the scene into a small target, snaps it to the palette and shows it
// through a canvas that CSS scales with hard square pixels.
export class PixelRenderer {
  renderer: THREE.WebGLRenderer;
  rt: THREE.WebGLRenderTarget;
  w: number; h: number;
  private post: THREE.ShaderMaterial;
  private postScene = new THREE.Scene();
  private postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private sky: THREE.Mesh;
  private skyMat: THREE.ShaderMaterial;
  scale = 1;
  tris = 0; calls = 0;

  constructor(public canvas: HTMLCanvasElement, public hud: HTMLCanvasElement, public view: HTMLElement, w: number, h: number, palette: number[]) {
    this.w = w; this.h = h;
    THREE.ColorManagement.enabled = false;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.setPixelRatio(1);
    this.renderer.autoClear = true;
    this.rt = this.makeTarget(w, h);
    this.post = postMaterial(palette);
    const tri = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.post);
    tri.frustumCulled = false;
    this.postScene.add(tri);
    this.skyMat = skyMaterial();
    this.sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.skyMat);
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -1000;
    this.setResolution(w, h);
    window.addEventListener('resize', () => this.layout());
  }

  private makeTarget(w: number, h: number): THREE.WebGLRenderTarget {
    return new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, stencilBuffer: false, generateMipmaps: false });
  }

  get skyMesh(): THREE.Mesh { return this.sky; }

  // Another world, another forty-eight colours.
  setPalette(palette: number[]): void {
    const u = this.post.uniforms.uPal.value as THREE.Vector3[];
    u.forEach((v, i) => { const c = hexToRgb(palette[i % palette.length]); v.set(c[0], c[1], c[2]); });
  }

  setResolution(w: number, h: number): void {
    this.w = w; this.h = h;
    this.rt.dispose();
    this.rt = this.makeTarget(w, h);
    this.renderer.setSize(w, h, false);
    this.hud.width = w; this.hud.height = h;
    (this.post.uniforms.uPx.value as THREE.Vector2).set(1 / w, 1 / h);
    this.layout();
  }

  setInk(on: boolean): void { this.post.uniforms.uInk.value = on ? 1 : 0; }
  setRaw(on: boolean): void { this.post.uniforms.uRaw.value = on ? 1 : 0; }
  setSpread(v: number): void { this.post.uniforms.uSpread.value = v; }

  integer = false;
  // Whole-number scale when that nearly fills the window (or always, if asked);
  // otherwise the largest fit. The picture keeps its shape and is letterboxed.
  layout(): void {
    const vw = window.innerWidth, vh = window.innerHeight;
    const fit = Math.min(vw / this.w, vh / this.h);
    let s = fit;
    const int = Math.floor(fit);
    if (int >= 1 && (this.integer || int / fit > 0.86)) s = int;
    this.scale = s;
    this.view.style.width = Math.round(this.w * s) + 'px';
    this.view.style.height = Math.round(this.h * s) + 'px';
  }

  // Colour grade: per-channel gain, per-channel lift and saturation.
  setGrade(mul: number[], add: number[], sat: number): void { (this.post.uniforms.uMul.value as THREE.Vector3).fromArray(mul); (this.post.uniforms.uAdd.value as THREE.Vector3).fromArray(add); this.post.uniforms.uSat.value = sat; }
  setTint(r: number, g: number, b: number, a: number): void { (this.post.uniforms.uTint.value as THREE.Vector4).set(r, g, b, a); }

  render(scene: THREE.Scene, cam: THREE.PerspectiveCamera): void {
    cam.updateMatrixWorld();
    (this.skyMat.uniforms.uInvProj.value as THREE.Matrix4).copy(cam.projectionMatrixInverse);
    (this.skyMat.uniforms.uCamWorld.value as THREE.Matrix4).copy(cam.matrixWorld);
    if (this.sky.parent !== scene) scene.add(this.sky);
    this.renderer.setRenderTarget(this.rt);
    this.renderer.render(scene, cam);
    this.tris = this.renderer.info.render.triangles; this.calls = this.renderer.info.render.calls;
    this.renderer.setRenderTarget(null);
    this.post.uniforms.tScene.value = this.rt.texture;
    this.renderer.render(this.postScene, this.postCam);
  }
}
