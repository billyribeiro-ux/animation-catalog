/**
 * Laser scan grid. A fBm-displaced terrain is scanned by a red laser plane sweeping up and
 * down. The plane is real geometry (two additive sheets plus a grid texture) and the bright
 * contour where it grazes the rock is drawn by the terrain's own shader as a band around the
 * plane's height, with a red point light travelling with it for volumetric spill.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const TERRAIN = { w: 30, d: 22, segX: 150, segZ: 110, amp: 4.6 }; // size and peak height
const SCAN_LOW = 0.35; // lowest elevation the plane sweeps to
const SCAN_HIGH = 5.1; // highest elevation
const SCAN_SECONDS = 6.5; // seconds for one full down-and-up sweep
const CONTOUR_STEP = 0.55; // metres between the faint survey contour lines
const BAND_CORE = 2.4; // laser band tightness: higher is a thinner, hotter line
const LASER_COLOR = 0xff2015;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const pctEl = document.querySelector('[data-pct]');
const elevEl = document.querySelector('[data-elev]');
const fillEl = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#050608');
scene.fog = new THREE.Fog('#050608', 16, 42);

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(-9.5, 6.8, 13);
camera.lookAt(0.6, 2.1, 0);

// Value-noise fBm for the topographic sculpture.
const hash2 = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const valueNoise = (x, y) => {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  return (
    hash2(xi, yi) * (1 - u) * (1 - v) +
    hash2(xi + 1, yi) * u * (1 - v) +
    hash2(xi, yi + 1) * (1 - u) * v +
    hash2(xi + 1, yi + 1) * u * v
  );
};
const fbm = (x, y) => {
  let sum = 0;
  let amp = 0.55;
  let freq = 1;
  for (let o = 0; o < 4; o++) {
    sum += valueNoise(x * freq, y * freq) * amp;
    freq *= 2.15;
    amp *= 0.5;
  }
  return sum;
};

// The terrain.
const geo = new THREE.PlaneGeometry(TERRAIN.w, TERRAIN.d, TERRAIN.segX, TERRAIN.segZ);
geo.rotateX(-Math.PI / 2);
const pos = geo.attributes.position;
for (let i = 0; i < pos.count; i++) {
  const x = pos.getX(i);
  const z = pos.getZ(i);
  const ridge = 1 - Math.abs(fbm(x * 0.05 + 3.2, z * 0.05) * 2 - 1); // sharpen into ridges
  const h = fbm(x * 0.14, z * 0.14) * 0.65 + ridge * 0.55;
  pos.setY(i, h * TERRAIN.amp);
}
geo.computeVertexNormals();

const laserUniforms = {
  uScanY: { value: SCAN_LOW },
  uStep: { value: CONTOUR_STEP },
  uBand: { value: BAND_CORE },
};
const terrainMat = new THREE.ShaderMaterial({
  uniforms: laserUniforms,
  vertexShader: /* glsl */ `
    varying vec3 vWorld;
    varying vec3 vNormal;
    void main() {
      vec4 world = modelMatrix * vec4(position, 1.0);
      vWorld = world.xyz;
      vNormal = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * world;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uScanY;
    uniform float uStep;
    uniform float uBand;
    varying vec3 vWorld;
    varying vec3 vNormal;
    void main() {
      float h = vWorld.y;
      float diff = max(dot(normalize(vNormal), normalize(vec3(0.45, 0.75, 0.55))), 0.0);
      vec3 base = mix(vec3(0.028, 0.036, 0.048), vec3(0.14, 0.17, 0.21), diff);
      base *= 0.55 + 0.45 * clamp(h / 4.5, 0.0, 1.0);
      // faint survey contours, distance to the nearest elevation line in metres
      float t = h / uStep;
      float g = abs(fract(t + 0.5) - 0.5) * uStep;
      float contour = smoothstep(0.06, 0.005, g) * (0.12 + 0.05 * diff);
      // the laser band around the plane's height
      float d = h - uScanY;
      float core = exp(-d * d * uBand * uBand);
      float halo = exp(-abs(d) * 2.6) * 0.4;
      vec3 col = base + vec3(0.10, 0.21, 0.24) * contour + vec3(1.9, 0.14, 0.09) * core + vec3(0.75, 0.07, 0.05) * halo;
      // distance fade into the background
      float fogF = smoothstep(14.0, 40.0, length(vWorld - cameraPosition));
      col = mix(col, vec3(0.02, 0.023, 0.031), fogF);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const terrain = new THREE.Mesh(geo, terrainMat);
scene.add(terrain);

// A dark ground sheet beyond the terrain so the horizon never shows raw background.
const apron = new THREE.Mesh(
  new THREE.PlaneGeometry(90, 90),
  new THREE.MeshBasicMaterial({ color: 0x05070a })
);
apron.rotation.x = -Math.PI / 2;
apron.position.y = -0.05;
scene.add(apron);

// Grid texture for the upper laser sheet.
const gridCanvas = document.createElement('canvas');
gridCanvas.width = 256;
gridCanvas.height = 256;
const gctx = gridCanvas.getContext('2d');
gctx.fillStyle = 'rgba(0,0,0,0)';
gctx.fillRect(0, 0, 256, 256);
gctx.strokeStyle = 'rgba(255,70,55,0.9)';
gctx.lineWidth = 2;
for (let i = 0; i <= 8; i++) {
  const p = (i / 8) * 256;
  gctx.beginPath();
  gctx.moveTo(p, 0); gctx.lineTo(p, 256);
  gctx.moveTo(0, p); gctx.lineTo(256, p);
  gctx.stroke();
}
const gridTexture = new THREE.CanvasTexture(gridCanvas);
gridTexture.wrapS = gridTexture.wrapT = THREE.RepeatWrapping;
gridTexture.repeat.set(6, 6);

// The sweeping laser planes: a bright textured sheet plus a soft volumetric partner.
const planeGroup = new THREE.Group();
const sheetGeo = new THREE.PlaneGeometry(38, 38);
const sheetTop = new THREE.Mesh(
  sheetGeo,
  new THREE.MeshBasicMaterial({
    map: gridTexture,
    color: LASER_COLOR,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  })
);
sheetTop.rotation.x = -Math.PI / 2;
const sheetSoft = new THREE.Mesh(
  sheetGeo,
  new THREE.MeshBasicMaterial({
    color: LASER_COLOR,
    transparent: true,
    opacity: 0.055,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  })
);
sheetSoft.rotation.x = -Math.PI / 2;
sheetSoft.position.y = -0.12;
planeGroup.add(sheetTop, sheetSoft);
scene.add(planeGroup);

// Scanner head above the terrain, its beam down to the plane, and a travelling red light.
const head = new THREE.Group();
head.position.set(0.6, 7.6, 0);
const lens = new THREE.Mesh(
  new THREE.SphereGeometry(0.16, 16, 16),
  new THREE.MeshBasicMaterial({ color: 0xff3020, toneMapped: false })
);
const halo = new THREE.Mesh(
  new THREE.SphereGeometry(0.3, 16, 16),
  new THREE.MeshBasicMaterial({ color: 0xff2015, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
);
const body = new THREE.Mesh(
  new THREE.CylinderGeometry(0.34, 0.44, 0.5, 8),
  new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.4, metalness: 0.8 })
);
head.add(body, lens, halo);
scene.add(head);
const beam = new THREE.Mesh(
  new THREE.CylinderGeometry(0.015, 0.015, 1, 6),
  new THREE.MeshBasicMaterial({ color: 0xff4030, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
);
scene.add(beam);
const spill = new THREE.PointLight(0xff2a1a, 26, 13, 1.9);
scene.add(spill);

const scanY = { v: SCAN_LOW };

function applyScan() {
  planeGroup.position.y = scanY.v;
  laserUniforms.uScanY.value = scanY.v;
  spill.position.set(0.6, scanY.v + 0.5, 0);
  const beamLen = head.position.y - scanY.v;
  beam.position.set(0.6, scanY.v + beamLen / 2, 0);
  beam.scale.set(1, beamLen, 1);
}

function frame(ms) {
  const time = ms / 1000;
  // Ping-pong sweep: 0..1..0 across SCAN_SECONDS, eased at the turnarounds.
  const phase = (time % SCAN_SECONDS) / SCAN_SECONDS;
  const tri = phase < 0.5 ? phase * 2 : 2 - phase * 2;
  const eased = tri * tri * (3 - 2 * tri);
  scanY.v = SCAN_LOW + (SCAN_HIGH - SCAN_LOW) * eased;
  applyScan();
  head.position.y = 7.6 + Math.sin(time * 0.8) * 0.08;
  const buzz = 1 + 0.3 * Math.sin(time * 30); // fast laser buzz
  lens.material.color.setRGB(1.6 * buzz, 0.3 * buzz, 0.22 * buzz);
  halo.scale.setScalar(0.9 + 0.2 * Math.sin(time * 12));
  const pct = Math.round(eased * 100);
  pctEl.textContent = String(pct).padStart(3, '0') + '%';
  elevEl.textContent = scanY.v.toFixed(2) + ' m';
  fillEl.style.transform = 'scaleX(' + eased.toFixed(3) + ')';
  renderer.render(scene, camera);
}

renderer.setAnimationLoop(frame);
// Build and render one frame synchronously so the first capture is never blank.
scanY.v = SCAN_LOW + (SCAN_HIGH - SCAN_LOW) * 0.5;
applyScan();
renderer.render(scene, camera);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
