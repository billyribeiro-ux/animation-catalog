/**
 * Pointer-drag globe with inertia.
 *
 * The sphere carries a procedural day texture and a night-lights texture. A custom shader
 * blends them along a terminator computed from a sun direction that is fixed in world space,
 * so however fast the user spins the planet the day/night boundary stays put and continents
 * roll through it. Pointer deltas add directly to the spin while held; on release the last
 * measured angular velocity decays exponentially (the inertia).
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const AXIAL_TILT = 0.41; // radians the globe leans (about 23.5 degrees)
const DRAG_SENS = 0.0075; // radians of spin per pixel dragged sideways
const TILT_SENS = 0.004; // radians of pole tilt per pixel dragged vertically
const MAX_TILT = 0.32; // clamp on the pole tilt
const DAMPING = 1.35; // per-second exponential decay of the release velocity
const IDLE_SPIN = 0.052; // rad/s the globe drifts when left alone
const SUN_DIR = new THREE.Vector3(-0.72, 0.34, 0.6).normalize();
const TEX_W = 1024;
const TEX_H = 512;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const rateOut = document.querySelector('[data-rate]');
const fracOut = document.querySelector('[data-frac]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#05070d');

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 140);
camera.position.set(0, 0.15, 3.25);

/* Procedural planet: value noise sampled on the sphere so the equirect texture wraps. */
function hash3(x, y, z) {
  let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1274126177)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177) | 0;
  n ^= n >>> 16;
  return (n >>> 0) / 4294967296;
}
function fadeC(t) {
  return t * t * (3 - 2 * t);
}
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const u = fadeC(x - xi), v = fadeC(y - yi), w = fadeC(z - zi);
  const a = hash3(xi, yi, zi), b = hash3(xi + 1, yi, zi);
  const c = hash3(xi, yi + 1, zi), d = hash3(xi + 1, yi + 1, zi);
  const e = hash3(xi, yi, zi + 1), f = hash3(xi + 1, yi, zi + 1);
  const g = hash3(xi, yi + 1, zi + 1), h = hash3(xi + 1, yi + 1, zi + 1);
  const x1 = a + (b - a) * u, x2 = c + (d - c) * u;
  const x3 = e + (f - e) * u, x4 = g + (h - g) * u;
  const y1 = x1 + (x2 - x1) * v, y2 = x3 + (x4 - x3) * v;
  return y1 + (y2 - y1) * w;
}
function fbm(x, y, z) {
  let amp = 0.5, freq = 1, sum = 0, norm = 0;
  for (let o = 0; o < 5; o++) {
    sum += amp * vnoise(x * freq, y * freq, z * freq);
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return sum / norm;
}

function buildPlanetTextures() {
  const day = new Uint8Array(TEX_W * TEX_H * 4);
  const night = new Uint8Array(TEX_W * TEX_H * 4);
  let i = 0;
  for (let y = 0; y < TEX_H; y++) {
    const lat = ((y + 0.5) / TEX_H - 0.5) * Math.PI;
    const cl = Math.cos(lat), sl = Math.sin(lat);
    const polar = Math.abs(sl);
    for (let x = 0; x < TEX_W; x++) {
      const lon = ((x + 0.5) / TEX_W) * Math.PI * 2;
      const px = cl * Math.cos(lon), py = sl, pz = cl * Math.sin(lon);
      const e = fbm(px * 1.9 + 11.3, py * 1.9 + 4.7, pz * 1.9 + 7.1);
      const dry = fbm(px * 3.4 + 27.7, py * 3.4 + 13.1, pz * 3.4 + 5.9);
      const cloud = fbm(px * 4.2 + 51.2, py * 4.2 + 33.8, pz * 4.2 + 21.4);
      const land = e > 0.585;
      const ice = polar > 0.9 + (dry - 0.5) * 0.1;
      let r, g, b;
      if (land) {
        const t = Math.min(1, Math.max(0, (dry - 0.38) * 2.2));
        r = 46 + (188 - 46) * t;
        g = 106 + (158 - 106) * t;
        b = 62 + (98 - 62) * t;
        const snow = Math.min(1, Math.max(0, (e - 0.74) * 5.5));
        r += (232 - r) * snow;
        g += (238 - g) * snow;
        b += (244 - b) * snow;
      } else {
        const depth = Math.min(1, Math.max(0, (0.585 - e) * 5));
        r = 26 + (10 - 26) * depth;
        g = 92 + (42 - 92) * depth;
        b = 138 + (72 - 138) * depth;
      }
      if (ice) {
        r = 224; g = 234; b = 241;
      }
      const cw = Math.min(1, Math.max(0, (cloud - 0.6) * 3.4));
      if (cw > 0 && !ice) {
        r += (240 - r) * cw;
        g += (243 - g) * cw;
        b += (248 - b) * cw;
      }
      day[i] = r; day[i + 1] = g; day[i + 2] = b;
      day[i + 3] = land && !ice ? 30 : ice ? 60 : 255; // alpha = ocean mask for the sun glint
      let nr, ng, nb;
      if (land && !ice) {
        const lit = hash3(x * 7 + 1, y * 13 + 5, 91) > 0.9955;
        nr = lit ? 255 : 13; ng = lit ? 202 : 24; nb = lit ? 128 : 42;
      } else if (ice) {
        nr = 32; ng = 46; nb = 60;
      } else {
        nr = 4; ng = 9; nb = 18;
      }
      night[i] = nr; night[i + 1] = ng; night[i + 2] = nb; night[i + 3] = 255;
      i += 4;
    }
  }
  const mk = (data) => {
    const tex = new THREE.DataTexture(data, TEX_W, TEX_H, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  };
  return { day: mk(day), night: mk(night) };
}

const { day: dayTex, night: nightTex } = buildPlanetTextures();

/* Tilt group carries the axial lean; the mesh inside spins on Y from the drag. */
const tiltGroup = new THREE.Group();
tiltGroup.rotation.z = AXIAL_TILT;
scene.add(tiltGroup);

const globeMat = new THREE.ShaderMaterial({
  uniforms: {
    uDay: { value: dayTex },
    uNight: { value: nightTex },
    uSunDir: { value: SUN_DIR },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    varying vec3 vN;
    varying vec3 vWpos;
    void main() {
      vUv = uv;
      vN = normalize(mat3(modelMatrix) * normal);
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWpos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uDay;
    uniform sampler2D uNight;
    uniform vec3 uSunDir;
    varying vec2 vUv;
    varying vec3 vN;
    varying vec3 vWpos;
    void main() {
      vec3 n = normalize(vN);
      vec3 v = normalize(cameraPosition - vWpos);
      float d = dot(n, uSunDir);
      float dayF = smoothstep(-0.14, 0.18, d);
      vec4 dayS = texture2D(uDay, vUv);
      vec3 col = mix(texture2D(uNight, vUv).rgb, dayS.rgb, dayF);
      float tw = d / 0.16;
      col += vec3(1.0, 0.42, 0.16) * exp(-tw * tw) * 0.30;
      vec3 h = normalize(uSunDir + v);
      float spec = pow(max(dot(n, h), 0.0), 52.0) * dayS.a * dayF;
      col += vec3(1.0, 0.88, 0.68) * spec * 0.6;
      float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
      col += vec3(0.34, 0.55, 0.92) * rim * (0.18 + 0.5 * dayF);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const globe = new THREE.Mesh(new THREE.SphereGeometry(1.15, 96, 64), globeMat);
tiltGroup.add(globe);

/* Atmosphere shell: back-side sphere, additive rim, occluded by the planet itself. */
const atmo = new THREE.Mesh(
  new THREE.SphereGeometry(1.15 * 1.05, 48, 32),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vN;
      void main() {
        vN = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vN;
      void main() {
        float c = pow(0.72 - dot(normalize(vN), vec3(0.0, 0.0, 1.0)), 4.0);
        gl_FragColor = vec4(vec3(0.32, 0.52, 0.95) * c * 0.62, 1.0);
      }
    `,
  })
);
scene.add(atmo);

/* Starfield and a small fixed sun sprite for storytelling. */
{
  const count = 900;
  const pos = new Float32Array(count * 3);
  for (let s = 0; s < count; s++) {
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(Math.random() * 2 - 1);
    const rr = 34 + Math.random() * 26;
    pos[s * 3] = rr * Math.sin(ph) * Math.cos(th);
    pos[s * 3 + 1] = rr * Math.cos(ph);
    pos[s * 3 + 2] = rr * Math.sin(ph) * Math.sin(th) * 0.6 - 8;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  scene.add(new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x9fb2cf, size: 0.14, transparent: true, opacity: 0.85, depthWrite: false })));

  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const cctx = cv.getContext('2d');
  const grad = cctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 244, 220, 1)');
  grad.addColorStop(0.22, 'rgba(255, 196, 120, 0.85)');
  grad.addColorStop(1, 'rgba(255, 150, 60, 0)');
  cctx.fillStyle = grad;
  cctx.fillRect(0, 0, 128, 128);
  const sunTex = new THREE.CanvasTexture(cv);
  const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  sun.position.copy(SUN_DIR).multiplyScalar(44);
  sun.scale.setScalar(8);
  scene.add(sun);
}

/* Drag state: while held, pointer deltas write straight into the spin; on release the
   measured angular velocity carries over and decays. */
let spin = -1.1;
let spinVel = 0;
let tiltX = 0;
let dragging = false;
let lastX = 0, lastY = 0, lastT = 0;

window.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 && event.pointerType === 'mouse') return;
  dragging = true;
  lastX = event.clientX;
  lastY = event.clientY;
  lastT = performance.now();
});
window.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  const now = performance.now();
  const dx = event.clientX - lastX;
  const dy = event.clientY - lastY;
  const dt = Math.max(0.006, (now - lastT) / 1000);
  spin += dx * DRAG_SENS;
  spinVel = spinVel * 0.65 + (dx * DRAG_SENS) / dt * 0.35;
  tiltX = Math.max(-MAX_TILT, Math.min(MAX_TILT, tiltX + dy * TILT_SENS));
  lastX = event.clientX;
  lastY = event.clientY;
  lastT = now;
});
const endDrag = () => {
  dragging = false;
};
window.addEventListener('pointerup', endDrag);
window.addEventListener('pointercancel', endDrag);

let last = performance.now();
renderer.setAnimationLoop((nowMs) => {
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  if (!dragging) {
    spin += spinVel * dt;
    spinVel *= Math.exp(-DAMPING * dt);
    if (Math.abs(spinVel) < IDLE_SPIN) spin += IDLE_SPIN * dt;
  }
  globe.rotation.y = spin;
  tiltGroup.rotation.x += (tiltX - tiltGroup.rotation.x) * Math.min(1, dt * 9);

  const rate = Math.abs(dragging ? spinVel : Math.max(IDLE_SPIN, Math.abs(spinVel)));
  rateOut.textContent = (rate * 57.2958).toFixed(1) + '\u00b0/s';
  const dayFrac = Math.round((0.5 + 0.5 * Math.cos(spin - Math.atan2(SUN_DIR.z, SUN_DIR.x) + Math.PI)) * 50);
  fracOut.textContent = dayFrac + '%';

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
