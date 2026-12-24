/**
 * Eight live HTML cards arranged on a 3D ring through Three.js CSS3DRenderer, synced
 * camera-for-camera with a WebGLRenderer slate floor that casts soft shadows beneath
 * each card. Scrolling rotates the ring so each card arrives square-on and grows sharp.
 */
import * as THREE from 'three';
import { CSS3DRenderer, CSS3DObject } from 'three/addons/renderers/CSS3DRenderer.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const RING_RADIUS = 540; // world units (1 unit = 1 CSS px)
const CAMERA_Y = 128; // camera elevation above ring center
const CAMERA_Z = 1520; // camera distance from ring center
const FOV = 36; // vertical field of view in degrees
const FLOOR_Y = -196; // slate floor elevation under the cards
const MAX_BLUR_PX = 2.6; // maximum blur on receding cards
const SCRUB = 0.55; // seconds the ring lags behind scroll
// ---------------------------------------------------------------------------------------------

const CARDS = [
  { num: '01', dept: 'Telemetry', title: 'Thermal Load', value: '94.2%', delta: '+2.4%', btn: 'Inspect Loop', series: [28, 36, 33, 44, 52, 49, 61, 68] },
  { num: '02', dept: 'Dispatch', title: 'Grid Balance', value: '1.84 GW', delta: '+0.12', btn: 'Open Feed', series: [42, 46, 41, 48, 55, 62, 58, 66] },
  { num: '03', dept: 'Routing', title: 'Peak Latency', value: '12.4 ms', delta: '-1.8 ms', btn: 'Trace Hop', series: [66, 58, 61, 48, 43, 39, 34, 29] },
  { num: '04', dept: 'Storage', title: 'Flux Margin', value: '+18.6%', delta: 'Nominal', btn: 'Audit Cell', series: [24, 30, 38, 35, 47, 54, 60, 64] },
  { num: '05', dept: 'Edge', title: 'Cache Ratio', value: '98.7%', delta: '+0.4%', btn: 'Flush Edge', series: [52, 56, 55, 60, 63, 62, 66, 68] },
  { num: '06', dept: 'Compute', title: 'Node Yield', value: '412 ops', delta: '+34 ops', btn: 'Scale Pool', series: [30, 34, 42, 46, 44, 53, 59, 65] },
  { num: '07', dept: 'Acoustics', title: 'Signal Floor', value: '-74 dB', delta: 'Stable', btn: 'Calibrate', series: [48, 44, 46, 40, 42, 37, 35, 32] },
  { num: '08', dept: 'Clock', title: 'Drift Index', value: '0.19 ns', delta: '-0.04', btn: 'Sync Pulse', series: [58, 52, 49, 45, 40, 36, 31, 26] },
];

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const glHost = document.querySelector('[data-gl]');
const cssHost = document.querySelector('[data-css3d]');
const indexReadout = document.querySelector('[data-index-readout]');
const nameReadout = document.querySelector('[data-card-name]');
const deptReadout = document.querySelector('[data-card-dept]');
const dotsHost = document.querySelector('[data-dots]');

// Build indicator dots
const dots = CARDS.map(() => {
  const dot = document.createElement('span');
  dotsHost.appendChild(dot);
  return dot;
});

// Shared camera for both WebGLRenderer and CSS3DRenderer
const width = window.innerWidth;
const height = window.innerHeight;
const camera = new THREE.PerspectiveCamera(FOV, width / height, 20, 6000);
camera.position.set(0, CAMERA_Y, CAMERA_Z);
camera.lookAt(0, -24, 0);

// WebGL scene: architectural slate floor, subtle orbital inlay, and moving card shadows
const glRenderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
glRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
glRenderer.setSize(width, height);
glRenderer.shadowMap.enabled = true;
glRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
glHost.appendChild(glRenderer.domElement);

const glScene = new THREE.Scene();
glScene.background = new THREE.Color('#1f2630');
glScene.fog = new THREE.Fog('#1f2630', 1350, 3200);

// Slate floor
const floorGeo = new THREE.PlaneGeometry(5400, 5400);
const floorMat = new THREE.MeshStandardMaterial({
  color: '#2b3442',
  roughness: 0.84,
  metalness: 0.08,
});
const floor = new THREE.Mesh(floorGeo, floorMat);
floor.rotation.x = -Math.PI / 2;
floor.position.y = FLOOR_Y;
floor.receiveShadow = true;
glScene.add(floor);

// Subtle orbital track inlaid on the slate floor
const trackGeo = new THREE.RingGeometry(RING_RADIUS - 3, RING_RADIUS + 3, 96);
const trackMat = new THREE.MeshBasicMaterial({
  color: '#526175',
  transparent: true,
  opacity: 0.42,
  side: THREE.DoubleSide,
});
const trackMesh = new THREE.Mesh(trackGeo, trackMat);
trackMesh.rotation.x = -Math.PI / 2;
trackMesh.position.y = FLOOR_Y + 1;
glScene.add(trackMesh);

// Lighting calibrated for world-scale (~1500 units)
glScene.add(new THREE.HemisphereLight('#b8c7dc', '#181e27', 0.95));
const keyLight = new THREE.DirectionalLight('#fff4e6', 1.65);
keyLight.position.set(220, 960, 760);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.near = 200;
keyLight.shadow.camera.far = 2600;
const shadowBound = 920;
keyLight.shadow.camera.left = -shadowBound;
keyLight.shadow.camera.right = shadowBound;
keyLight.shadow.camera.top = shadowBound;
keyLight.shadow.camera.bottom = -shadowBound;
keyLight.shadow.bias = -0.0005;
glScene.add(keyLight);

// Soft radial shadow texture for crisp contact shadows directly beneath each card
function makeShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(6, 10, 15, 0.72)');
  grad.addColorStop(0.55, 'rgba(6, 10, 15, 0.34)');
  grad.addColorStop(1, 'rgba(6, 10, 15, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}
const contactShadowTex = makeShadowTexture();

// CSS3D renderer & scene
const cssRenderer = new CSS3DRenderer();
cssRenderer.setSize(width, height);
cssRenderer.domElement.style.position = 'absolute';
cssRenderer.domElement.style.inset = '0';
cssHost.appendChild(cssRenderer.domElement);

const cssScene = new THREE.Scene();

const glRing = new THREE.Group();
const cssRing = new THREE.Group();
glScene.add(glRing);
cssScene.add(cssRing);

const stepAngle = (Math.PI * 2) / CARDS.length;
const cardEntries = [];

function buildMiniChart(series) {
  const w = 204;
  const h = 54;
  const padX = 8;
  const stepX = (w - padX * 2) / (series.length - 1);
  const pts = series.map((v, i) => [padX + i * stepX, h - (v / 75) * (h - 10) - 4]);
  const line = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const bars = pts
    .map(([x, y]) => `<rect x="${(x - 5).toFixed(1)}" y="${y.toFixed(1)}" width="10" height="${(h - y).toFixed(1)}" rx="2" fill="rgba(20,21,24,0.14)" />`)
    .join('');
  const [lx, ly] = pts[pts.length - 1];
  return `
    <svg viewBox="0 0 ${w} ${h}" aria-hidden="true">
      ${bars}
      <polyline fill="none" stroke="#141518" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" points="${line}" />
      <circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="3.6" fill="#e8521a" />
    </svg>
  `;
}

CARDS.forEach((data, i) => {
  const angle = i * stepAngle;
  const x = Math.sin(angle) * RING_RADIUS;
  const z = Math.cos(angle) * RING_RADIUS;

  // Live HTML card
  const el = document.createElement('article');
  el.className = 'ring-card';
  el.innerHTML = `
    <div class="ring-card-head">
      <span class="ring-card-num">${data.num} / 08</span>
      <span class="ring-card-tag">${data.dept}</span>
    </div>
    <div class="ring-card-body">
      <h2 class="ring-card-title">${data.title}</h2>
      <div class="ring-card-metric">
        <span class="ring-card-val">${data.value}</span>
        <span class="ring-card-delta">${data.delta}</span>
      </div>
    </div>
    <div class="ring-card-chart">${buildMiniChart(data.series)}</div>
    <button type="button" class="ring-card-btn">${data.btn}</button>
  `;

  const btn = el.querySelector('.ring-card-btn');
  btn.addEventListener('click', () => {
    const armed = btn.classList.toggle('is-armed');
    btn.textContent = armed ? 'Active ✓' : data.btn;
  });

  const cssObj = new CSS3DObject(el);
  cssObj.position.set(x, -6, z);
  cssObj.rotation.y = angle;
  cssRing.add(cssObj);

  // Invisible shadow-casting proxy slab in WebGL so directional shadow moves on the slate floor
  const proxyMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const proxyMesh = new THREE.Mesh(new THREE.BoxGeometry(264, 326, 6), proxyMat);
  proxyMesh.position.set(x, -6, z);
  proxyMesh.rotation.y = angle;
  proxyMesh.castShadow = true;
  glRing.add(proxyMesh);

  // Soft contact shadow directly under each card on the slate floor
  const contactMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  const contactMesh = new THREE.Mesh(new THREE.PlaneGeometry(310, 140), contactMat);
  contactMesh.rotation.x = -Math.PI / 2;
  contactMesh.rotation.z = -angle;
  contactMesh.position.set(x, FLOOR_Y + 2, z);
  glRing.add(contactMesh);

  cardEntries.push({ el, angle, contactMat, data });
});

const state = { progress: 0 };

function renderRing(progress) {
  const clamped = Math.max(0, Math.min(1, progress));
  const totalRotation = (CARDS.length - 1) * stepAngle;
  const ringY = -clamped * totalRotation;

  glRing.rotation.y = ringY;
  cssRing.rotation.y = ringY;

  let frontIndex = 0;
  let bestCos = -2;

  for (let i = 0; i < cardEntries.length; i++) {
    const entry = cardEntries[i];
    const worldAngle = entry.angle + ringY;
    const facing = Math.cos(worldAngle); // +1 when square-on in front, -1 at back

    if (facing > bestCos) {
      bestCos = facing;
      frontIndex = i;
    }

    const sharpness = Math.max(0, (facing + 0.15) / 1.15);
    const blur = (1 - Math.pow(sharpness, 2.2)) * MAX_BLUR_PX;
    const opacity = 0.34 + 0.66 * Math.pow(Math.max(0, (facing + 1) * 0.5), 1.35);

    entry.el.style.filter = blur < 0.08 ? 'none' : `blur(${blur.toFixed(2)}px)`;
    entry.el.style.opacity = opacity.toFixed(3);
    entry.contactMat.opacity = 0.28 + 0.58 * Math.max(0, (facing + 1) * 0.5);
  }

  const active = CARDS[frontIndex];
  indexReadout.textContent = `${active.num} / 08`;
  nameReadout.textContent = active.title;
  deptReadout.textContent = active.dept;
  dots.forEach((dot, i) => dot.classList.toggle('is-front', i === frontIndex));

  glRenderer.render(glScene, camera);
  cssRenderer.render(cssScene, camera);
}

// Scrubbed ScrollTrigger timeline spanning 0..1 across all 8 cards
const tl = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reduced ? 0 : SCRUB,
  },
  onUpdate() {
    renderRing(state.progress);
  },
});
tl.to(state, { progress: 1, ease: 'none' }, 0);

// Render initial frame synchronously so frame 0 is never blank
renderRing(0);

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  glRenderer.setSize(w, h);
  cssRenderer.setSize(w, h);
  renderRing(state.progress);
});
