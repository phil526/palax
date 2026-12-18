import * as THREE from 'three';
import { room } from './fit';
import { hexToRgb } from '../palette';
import { postMaterial, shared, skyMaterial } from './materials';

const CAST = 2; // the layer of everything that casts a shadow
const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vC = new THREE.Vector3(), m4 = new THREE.Matrix4();
const BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

// Game-space sizes remain independent of the GPU backing resolution.
const BLANK = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); BLANK.needsUpdate = true;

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
  // 0.23: the three extras that cost frame rate, each with its switch in Settings
  glow = true;    // G1 and G3: the glow picture drawn beside the main one, its halo and its heat haze
  shadows = true; // G2: shadows cast by the ship, enemies and bosses
  mirrors = true; // G4: the mirror picture for still water, ice and the Nexus deck
  // set by the game each frame: where the shadows are wanted (null: none), and where the mirror lies (null: none)
  shadowFocus: THREE.Vector3 | null = null; shadowR = 300;
  mirrorY: number | null = null; mirrorTer = false;
  passes = { shadow: 0, mirror: 0, casters: 0 }; // what the last frame drew (tests)
  private sm: THREE.WebGLRenderTarget;
  private smCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 10, 1010);
  private smMat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.BackSide });
  private refl: THREE.WebGLRenderTarget;
  private reflCam = new THREE.PerspectiveCamera();
  private tagT = 0;

  constructor(public canvas: HTMLCanvasElement, public hud: HTMLCanvasElement, public view: HTMLElement, w: number, h: number, palette: number[]) {
    this.w = w; this.h = h;
    THREE.ColorManagement.enabled = false;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.setPixelRatio(1);
    this.renderer.autoClear = true;
    this.rt = this.makeTarget(w, h, 2);
    this.sm = new THREE.WebGLRenderTarget(1024, 1024, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, stencilBuffer: false, generateMipmaps: false });
    this.sm.depthTexture = new THREE.DepthTexture(1024, 1024);
    this.sm.depthTexture.minFilter = THREE.NearestFilter; this.sm.depthTexture.magFilter = THREE.NearestFilter;
    shared.uSM.value = this.sm.depthTexture;
    this.refl = this.makeTarget(Math.round(w / 2), Math.round(h / 2));
    shared.uRefl.value = this.refl.texture;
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

  private makeTarget(w: number, h: number, count = 1): THREE.WebGLRenderTarget {
    return new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, stencilBuffer: false, generateMipmaps: false, count });
  }
  // Glow on or off: with it off the second picture is not drawn at all.
  setGlow(on: boolean): void {
    if (on === this.glow && this.rt.textures.length === (on ? 2 : 1)) return;
    this.glow = on; this.rt.dispose(); this.rt = this.makeTarget(this.canvas.width, this.canvas.height, on ? 2 : 1);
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
    // Keep original logical units for reticles, controller navigation and touch hit boxes.
    const factor = 2;
    this.rt = this.makeTarget(w * factor, h * factor, this.glow ? 2 : 1);
    this.refl.dispose(); this.refl = this.makeTarget(Math.round(w / 2), Math.round(h / 2)); shared.uRefl.value = this.refl.texture;
    shared.uRes.value.set(w * factor, h * factor); this.post.uniforms.uAspect.value = w / h;
    this.renderer.setSize(w * factor, h * factor, false);
    this.hud.dataset.factor = String(factor);
    this.hud.width = w * factor; this.hud.height = h * factor;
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
    const { w: vw, h: vh } = room();
    const fit = Math.min(vw / this.w, vh / this.h);
    let s = fit;
    const int = Math.floor(fit);
    if (int >= 1 && this.integer) s = int;
    this.scale = s;
    this.view.style.width = Math.round(this.w * s) + 'px';
    this.view.style.height = Math.round(this.h * s) + 'px';
  }

  // Colour grade: per-channel gain, per-channel lift and saturation.
  setGrade(mul: number[], add: number[], sat: number): void { (this.post.uniforms.uMul.value as THREE.Vector3).fromArray(mul); (this.post.uniforms.uAdd.value as THREE.Vector3).fromArray(add); this.post.uniforms.uSat.value = sat; }
  setTint(r: number, g: number, b: number, a: number): void { (this.post.uniforms.uTint.value as THREE.Vector4).set(r, g, b, a); }

  // G3: a ring pushed through the picture (place on screen 0..1, radius as a part of the picture's height, strength 0..1).
  setWave(i: number, x: number, y: number, r: number, k: number): void { (this.post.uniforms.uWave.value as THREE.Vector4[])[i].set(x, y, r, k); }
  // G8: an impact frame (place on screen, 2 = the two-tone frame, under 1 = the lines fading, 0 = none).
  setImpact(x: number, y: number, phase: number, seed: number): void { (this.post.uniforms.uImp.value as THREE.Vector4).set(x, y, phase, seed); }

  private aimSky(cam: THREE.Camera): void {
    (this.skyMat.uniforms.uInvProj.value as THREE.Matrix4).copy(cam.projectionMatrixInverse);
    (this.skyMat.uniforms.uCamWorld.value as THREE.Matrix4).copy(cam.matrixWorld);
  }

  // G2: everything drawn with an ink outline (the ship, enemies, bosses, wingmen) casts a shadow. Looked for a few times a second.
  private tagCasters(scene: THREE.Scene): void {
    let n = 0;
    scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.ShaderMaterial | undefined, u = m && !Array.isArray(m) ? m.uniforms : undefined;
      if (!u || !u.uInk) return;
      if (m?.defines.LANDSCAPE || m?.defines.SALVAGE || (u.uInk.value > 0.5 && u.uDither.value > 0.6)) { o.layers.enable(CAST); n++; } else o.layers.disable(CAST);
    });
    this.passes.casters = n;
  }
  private shadowPass(scene: THREE.Scene): void {
    const c = this.smCam, L = shared.uLight.value, R = this.shadowR, f = this.shadowFocus!;
    if (--this.tagT <= 0) { this.tagT = 12; this.tagCasters(scene); }
    c.left = -R; c.right = R; c.top = R; c.bottom = -R; c.near = 10; c.far = 1010; c.updateProjectionMatrix();
    c.position.copy(f).addScaledVector(L, 500); c.up.set(0, 1, 0); c.lookAt(f); c.updateMatrixWorld();
    // keep the picture on whole texels as it follows the ship, so shadow edges do not crawl
    const t = (2 * R) / 1024;
    vA.setFromMatrixColumn(c.matrixWorld, 0); vB.setFromMatrixColumn(c.matrixWorld, 1);
    const sx = c.position.dot(vA), sy = c.position.dot(vB);
    c.position.addScaledVector(vA, Math.round(sx / t) * t - sx).addScaledVector(vB, Math.round(sy / t) * t - sy); c.updateMatrixWorld();
    c.layers.set(CAST);
    shared.uSMm.value.copy(BIAS).multiply(c.projectionMatrix).multiply(m4.copy(c.matrixWorld).invert());
    scene.overrideMaterial = this.smMat;
    this.renderer.setRenderTarget(this.sm); this.renderer.clear(); this.renderer.render(scene, c);
    scene.overrideMaterial = null;
    this.passes.shadow = this.renderer.info.render.calls;
  }
  // G4: the world as seen from under the mirror, looking up through it.
  private mirrorPass(scene: THREE.Scene, cam: THREE.PerspectiveCamera): void {
    const c = this.reflCam, Y = this.mirrorY!;
    cam.getWorldDirection(vA); vB.set(0, 1, 0).applyQuaternion(cam.quaternion);
    cam.getWorldPosition(vC); vC.y = 2 * Y - vC.y; vA.y = -vA.y; vB.y = -vB.y;
    c.position.copy(vC); c.up.copy(vB); c.lookAt(vC.x + vA.x, vC.y + vA.y, vC.z + vA.z);
    c.projectionMatrix.copy(cam.projectionMatrix); c.projectionMatrixInverse.copy(cam.projectionMatrixInverse); c.updateMatrixWorld();
    shared.uClipY.value = Y + 0.4; shared.uReflOn.value = 0;
    shared.uRefl.value = BLANK; // the mirror cannot be read while it is being drawn
    this.aimSky(c);
    this.renderer.setRenderTarget(this.refl); this.renderer.render(scene, c);
    this.passes.mirror = this.renderer.info.render.calls;
    shared.uClipY.value = -1e9; shared.uRefl.value = this.refl.texture;
  }

  // `plain`: a picture with none of the world's extras (the model viewer, the model sheet).
  render(scene: THREE.Scene, cam: THREE.PerspectiveCamera, plain = false): void {
    // Cull distant chunks already hidden by the atmosphere. Keep the
    // camera's original projection for the input and targeting code.
    const far=cam.far;
    if(!plain){cam.far=Math.min(far,shared.uFogFar.value+360);cam.updateProjectionMatrix();}
    cam.updateMatrixWorld();
    if (this.sky.parent !== scene) scene.add(this.sky);
    this.passes.shadow = 0; this.passes.mirror = 0;
    const sh = !plain && this.shadows && !!this.shadowFocus, mi = !plain && this.mirrors && this.mirrorY !== null;
    if (sh) this.shadowPass(scene);
    shared.uSMon.value = sh ? 1 : 0;
    if (mi) this.mirrorPass(scene, cam);
    shared.uReflOn.value = mi ? 1 : 0; shared.uReflY.value = this.mirrorY ?? 0; shared.uReflTer.value = mi && this.mirrorTer ? 1 : 0;
    this.aimSky(cam);
    this.renderer.setRenderTarget(this.rt);
    this.renderer.render(scene, cam);
    if(!plain){cam.far=far;cam.updateProjectionMatrix();}
    this.tris = this.renderer.info.render.triangles; this.calls = this.renderer.info.render.calls;
    this.renderer.setRenderTarget(null);
    const pu = this.post.uniforms;
    // Direction of the solar disc baked into Koran's sky panorama.
    vA.set(-.488,.096,.867).add(cam.position).project(cam);
    const visible=!plain && shared.uStyle.value===0 && vA.z<1 && Math.max(Math.abs(vA.x),Math.abs(vA.y))<1;
    pu.uSunScreen.value.set(.5+.5*vA.x,.5+.5*vA.y,visible ? 1-shared.uStorm.value : 0);
    pu.tScene.value = this.rt.textures[0];
    pu.tGlow.value = this.rt.textures[1] ?? null; pu.uGlowOn.value = this.rt.textures.length > 1 ? 1 : 0;
    pu.uTime.value = shared.uTime.value;
    this.renderer.render(this.postScene, this.postCam);
  }
}
