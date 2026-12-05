/**
 * Wireframe heightfield letters. The headline is rasterised to an offscreen canvas and its
 * coverage becomes a height texture. A dense wireframe plane is displaced by that field in a
 * vertex shader while a scan bar sweeps back and forth: ridges rise hot under the bar and
 * settle behind it, so the word reads as both type and terrain.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const HEADLINE = 'RIDGELINE';
const SCAN_PERIOD = 4.4; // seconds for one there-and-back sweep
const RIDGE = 2.3; // ridge height directly under the scan bar
const WAKE = 0.9; // height the bar leaves behind, decaying with distance
const BASE = 0.34; // resting height of the letterform terrain
const GRID_X = 128; // wireframe cells across the plane
const GRID_Y = 48; // wireframe cells down the plane
const HOT = '#46f5cd';
const COLD = '#0d4a42';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');

await document.fonts.load('900 100px "Mona Sans Var"');
await document.fonts.ready;

function heightTexture() {
  const w = 640;
  const h = 160;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let size = 100;
  g.font = `900 ${size}px "Mona Sans Var", sans-serif`;
  size = Math.min(size * ((w * 0.92) / g.measureText(HEADLINE).width), h * 0.8);
  g.font = `900 ${Math.round(size)}px "Mona Sans Var", sans-serif`;
  g.fillText(HEADLINE, w / 2, h / 2);
  const px = g.getImageData(0, 0, w, h).data;
  const data = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) data[(h - 1 - y) * w + x] = px[(y * w + x) * 4];
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RedFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#04070a');
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 5.2, 10.6);

const uniforms = {
  uHeight: { value: heightTexture() },
  uScan: { value: -0.25 },
  uTime: { value: 0 },
  uHot: { value: new THREE.Color(HOT) },
  uCold: { value: new THREE.Color(COLD) },
  uRidge: { value: RIDGE },
  uBase: { value: BASE },
  uWake: { value: WAKE },
};

const mesh = new THREE.Mesh(
  new THREE.PlaneGeometry(16, 4.4, GRID_X, GRID_Y),
  new THREE.ShaderMaterial({
    uniforms,
    wireframe: true,
    vertexShader: `
      uniform sampler2D uHeight;
      uniform float uScan;
      uniform float uTime;
      uniform float uRidge;
      uniform float uBase;
      uniform float uWake;
      varying float vElev;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        float cover = texture2D(uHeight, uv).r;
        float d = uv.x - uScan;
        float bump = exp(-d * d * 42.0);
        float wake = uWake * exp(-max(0.0, uScan - uv.x) * 2.4);
        float ripple = 1.0 + 0.05 * sin(uTime * 1.7 + uv.x * 14.0 + uv.y * 7.0);
        float e = cover * (uBase + uRidge * bump + wake) * ripple;
        vElev = e / (uBase + uRidge + uWake);
        vec3 p = position;
        p.z += e;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uHot;
      uniform vec3 uCold;
      varying float vElev;
      varying vec2 vUv;
      void main() {
        float t = smoothstep(0.04, 0.85, vElev);
        vec3 col = mix(uCold, uHot, t);
        col += vec3(0.7, 1.0, 0.9) * smoothstep(0.6, 1.2, vElev) * 0.5;
        float fade = smoothstep(1.0, 0.45, vUv.y);
        gl_FragColor = vec4(col * (0.35 + 0.65 * fade), 1.0);
      }
    `,
  })
);
mesh.rotation.x = -Math.PI / 2;
mesh.position.y = 0.2;
scene.add(mesh);

function frame(nowMs) {
  const t = nowMs / 1000;
  const phase = (t % SCAN_PERIOD) / SCAN_PERIOD;
  const tri = phase < 0.5 ? phase * 2 : 2 - phase * 2;
  uniforms.uScan.value = -0.25 + 1.5 * tri;
  uniforms.uTime.value = t;
  camera.position.x = Math.sin(t * 0.12) * 0.5;
  camera.lookAt(0, 0.35, -0.4);
  renderer.render(scene, camera);
  frame.count = (frame.count || 0) + 1;
  if (frame.count % 10 === 0) {
    readout.textContent = `SCAN ${String(Math.round(tri * 100)).padStart(3, '0')}`;
  }
  requestAnimationFrame(frame);
}

renderer.render(scene, camera); // one synchronous frame so the first capture is never blank
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
