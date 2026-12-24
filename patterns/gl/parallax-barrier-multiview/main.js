/**
 * Parallax-barrier multiview. A porcelain ring is rendered from 33 viewpoints (cameras on
 * a 36-degree azimuth arc) into one atlas; each viewpoint also yaws the ring, amplifying
 * the small camera arc into a wide rack, so adjacent strips show clearly shifted outlines
 * and band. A fullscreen pass interlaces the atlas into 33 vertical strips, one view per
 * strip. The pointer racks the interlace: the strip window slides and the ring turns from
 * its near face around to the far side, like a head moving past a lenticular print, while
 * the blob shadow tracks the same pointer-plus-shift value and swings from the ring's right
 * to its left. A readout names the view column under the pointer, computed with the same
 * formula the shader uses.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const VIEWS = 33; // viewpoints rendered into the atlas
const COLS = 6; // atlas grid: 6 x 6 tiles
const TILE_W = 512;
const TILE_H = 288;
const ARC_DEG = 36; // total azimuth span the cameras cover (1.125 degrees per view)
const POINTER_GAIN = 0.55; // pointer travel, in view-cycle units of interlace shift
const IDLE_S = 0.42; // resting interlace shift before the pointer arrives (near face)
const RACK_SPEED = 0.75; // cycles per second the interlace travels toward its target
const BREATHE = 0.015; // slow ambient wobble of the shift
const BOB = 0.1; // amplitude of the ring's slow float, world units
const RING_R = 1.15; // torus major radius
const TUBE = 0.24; // torus tube radius
const CAM_R = 7.8; // camera orbit radius
const FOV = 30;
const ELEV = 0.34; // camera elevation, radians
const FLOOR_Y = -1.85;
// ---------------------------------------------------------------------------------------------

const DEG = Math.PI / 180;
const TILT_X = -50 * DEG; // ring tilt about the horizontal axis, so the hole reads as an ellipse
const YAW_BASE = 29 * DEG; // ring yaw at the centre view: about 20 degrees about the vertical
const YAW_GAIN = 3.9; // extra ring yaw per radian of view azimuth (lenticular amplification)
const SHADOW_GAIN = 2.2; // blob-shadow travel per unit of pointer-plus-shift, world units
const stage = document.querySelector('[data-stage]');
const viewEl = document.querySelector('[data-view]');
const stripEl = document.querySelector('[data-strip]');
const azimEl = document.querySelector('[data-azim]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
// Pixel ratio stays at 1: setViewport scales by the pixel ratio, which would double the
// atlas tiles' size and scramble the 3x3 layout. The atlas is a fixed 1920x1080 anyway.
renderer.setPixelRatio(1);
let W = Math.max(8, window.innerWidth);
let H = Math.max(8, window.innerHeight);
renderer.setSize(W, H);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x101015);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

// One orbiting camera, re-aimed per view. Its aspect matches the tile, which matches the
// 16:9 screen, so the atlas tile maps to the page without distortion.
const viewCam = new THREE.PerspectiveCamera(FOV, TILE_W / TILE_H, 0.1, 80);
const LOOK = new THREE.Vector3(-1.3, 0.42, 0);

// Ink ground: gradient wall with a faint niche arc, a floor, and a blob shadow that
// parallaxes for real because it is part of the scene every view renders.
function wallTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 512;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#101016');
  grad.addColorStop(1, '#20202b');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 512);
  g.strokeStyle = 'rgba(190, 180, 160, 0.07)';
  g.lineWidth = 5;
  g.beginPath();
  g.arc(128 * 0.67, 512 * 0.42, 46, Math.PI * 1.05, Math.PI * 1.95);
  g.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const wall = new THREE.Mesh(
  new THREE.PlaneGeometry(36, 18),
  new THREE.MeshBasicMaterial({ map: wallTexture() })
);
wall.position.set(0, 3.4, -6.8);
scene.add(wall);
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(50, 40),
  new THREE.MeshBasicMaterial({ color: 0x20202b })
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = FLOOR_Y;
scene.add(floor);

function shadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.translate(128, 128);
  g.scale(1, 0.7);
  const grad = g.createRadialGradient(0, 0, 8, 0, 0, 118);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = grad;
  g.fillRect(-128, -128, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const blob = new THREE.Mesh(
  new THREE.PlaneGeometry(4.8, 3.4),
  new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false })
);
blob.rotation.x = -Math.PI / 2;
blob.position.set(0, FLOOR_Y + 0.02, 0);
scene.add(blob);

// The ring ornament: porcelain with painted pinstripes, a brass inlay arc on its near
// face and a brass bead at its crown, tilted toward the viewer.
function porcelainTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#f2efe8';
  g.fillRect(0, 0, 1024, 256);
  let seed = 4;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 500; i++) {
    g.fillStyle = rnd() > 0.5 ? 'rgba(120, 110, 95, 0.05)' : 'rgba(255, 255, 255, 0.06)';
    g.fillRect(rnd() * 1024, rnd() * 256, 1 + rnd() * 2, 1 + rnd() * 2);
  }
  // pinstripes follow the band: constant tube angle = horizontal lines here
  g.fillStyle = '#6a6156';
  g.fillRect(0, 256 * 0.3, 1024, 7);
  g.fillStyle = '#7a7060';
  g.fillRect(0, 256 * 0.375, 1024, 3);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
const porcelain = new THREE.MeshStandardMaterial({
  map: porcelainTexture(),
  bumpMap: null,
  roughness: 0.3,
  metalness: 0,
  envMapIntensity: 0.9,
});
porcelain.bumpMap = porcelain.map;
porcelain.bumpScale = 0.4;
const brass = new THREE.MeshStandardMaterial({
  color: 0xc9a15c,
  roughness: 0.26,
  metalness: 1,
  envMapIntensity: 1.2,
});
const ring = new THREE.Group();
ring.position.set(0, 0.42, 0);
ring.rotation.x = TILT_X; // tilted back ~50°: the hole reads as an ellipse, near face vs far wall
scene.add(ring);
ring.add(new THREE.Mesh(new THREE.TorusGeometry(RING_R, TUBE, 48, 128), porcelain));
const inlay = new THREE.Mesh(new THREE.TorusGeometry(RING_R, TUBE + 0.014, 20, 64, 1.05), brass);
inlay.rotation.z = -Math.PI / 2 - 1.05 / 2; // inlay arc centred on the near face
ring.add(inlay);
const bead = new THREE.Mesh(new THREE.SphereGeometry(0.095, 20, 14), brass);
bead.position.set(0, RING_R, 0);
ring.add(bead);

scene.add(new THREE.HemisphereLight(0x444454, 0x101014, 0.6));
const key = new THREE.DirectionalLight(0xfff1dc, 2.2);
key.position.set(3.5, 4.5, 3.5);
scene.add(key);
const fill = new THREE.DirectionalLight(0x7e86a0, 0.5);
fill.position.set(-4, 2, -2);
scene.add(fill);
const rim = new THREE.PointLight(0xd9ac62, 60, 0, 2);
rim.position.set(-3.2, 1.8, 2.6);
scene.add(rim);

// The nine-view atlas, then a fullscreen interlace pass over it.
const atlas = new THREE.WebGLRenderTarget(TILE_W * COLS, TILE_H * COLS, { depthBuffer: true });
const compositeMat = new THREE.ShaderMaterial({
  uniforms: {
    uAtlas: { value: atlas.texture },
    uS: { value: IDLE_S },
    uViews: { value: VIEWS },
    uCols: { value: COLS },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }`,
  fragmentShader: `
    uniform sampler2D uAtlas;
    uniform float uS;
    uniform float uViews;
    uniform float uCols;
    varying vec2 vUv;
    void main() {
      float vf = clamp((vUv.x + uS) * uViews, 0.0, uViews - 0.001);
      float vi = floor(vf);
      float col = mod(vi, uCols);
      float row = floor(vi / uCols);
      vec2 auv = vec2((col + vUv.x) / uCols, (row + vUv.y) / uCols);
      gl_FragColor = vec4(texture2D(uAtlas, auv).rgb, 1.0);
      #include <colorspace_fragment>
    }`,
  depthTest: false,
  depthWrite: false,
});
const quad = new THREE.BufferGeometry();
quad.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
quad.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
const compScene = new THREE.Scene();
compScene.add(new THREE.Mesh(quad, compositeMat));
const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

function renderAtlas() {
  const ce = Math.cos(ELEV);
  renderer.setRenderTarget(atlas);
  renderer.setScissorTest(true);
  for (let i = 0; i < VIEWS; i++) {
    const az = (-ARC_DEG / 2 + (i * ARC_DEG) / (VIEWS - 1)) * DEG;
    ring.rotation.y = YAW_BASE - YAW_GAIN * az; // amplified lenticular yaw for this viewpoint
    viewCam.position.set(Math.sin(az) * CAM_R * ce, LOOK.y + Math.sin(ELEV) * CAM_R, Math.cos(az) * CAM_R * ce);
    viewCam.lookAt(LOOK);
    const col = i % COLS;
    const row = Math.floor(i / COLS);
    renderer.setViewport(col * TILE_W, row * TILE_H, TILE_W, TILE_H);
    renderer.setScissor(col * TILE_W, row * TILE_H, TILE_W, TILE_H);
    renderer.render(scene, viewCam);
  }
  renderer.setScissorTest(false);
  renderer.setRenderTarget(null);
  renderer.setViewport(0, 0, W, H);
  renderer.render(compScene, ortho);
}

// Pointer drives the interlace; the shift racks at a fixed stately rate so the strip
// sweep is always visible, exactly like walking past a lenticular print.
let s = IDLE_S;
let pointerX = -1;
window.addEventListener('pointermove', (e) => {
  pointerX = e.clientX;
});

let t0 = -1;
let last = -1;
function frame(now) {
  requestAnimationFrame(frame);
  if (t0 < 0) {
    t0 = now;
    last = now;
  }
  const dt = Math.min(0.1, Math.max(0.001, (now - last) / 1000));
  last = now;
  const t = Math.max(0, (now - t0) / 1000);

  const pxN = pointerX < 0 ? 1 : Math.max(-1, Math.min(1, (pointerX / W) * 2 - 1));
  const target = pxN * POINTER_GAIN;
  const d = target - s;
  const step = RACK_SPEED * dt;
  s += Math.max(-step, Math.min(step, d));
  const sEff = s + BREATHE * Math.sin(t * ((Math.PI * 2) / 2.8));
  ring.position.y = 0.42 + BOB * Math.sin(t * ((Math.PI * 2) / 3.6));
  compositeMat.uniforms.uS.value = sEff;

  // Pointer plus racked shift picks the pose under the reader; the blob shadow tracks the
  // same value and swings from the ring's right (near face) to its left (far side).
  const pxScreen = pointerX < 0 ? 0.5 : Math.min(1, Math.max(0, pointerX / W));
  blob.position.x = SHADOW_GAIN * (pxScreen + sEff - 0.5);

  renderAtlas();

  // Readout: same formula as the shader, so the number always agrees with the picture.
  const vf = Math.min(VIEWS - 0.001, Math.max(0, (pxScreen + sEff) * VIEWS));
  const vi = Math.floor(vf);
  viewEl.textContent = String(vi + 1).padStart(2, '0');
  stripEl.textContent = String(Math.min(VIEWS, Math.floor(pxScreen * VIEWS) + 1)).padStart(2, '0');
  const az = -ARC_DEG / 2 + vi * (ARC_DEG / (VIEWS - 1));
  azimEl.textContent = `${az < 0 ? '-' : '+'}${Math.abs(az).toFixed(0)}°`;
}

window.addEventListener('resize', () => {
  W = Math.max(8, window.innerWidth);
  H = Math.max(8, window.innerHeight);
  renderer.setSize(W, H);
});

// Clock zero latches with the fonts, one frame is rendered synchronously, then the loop.
document.fonts.ready.then(() => {
  renderAtlas();
  requestAnimationFrame(frame);
});
