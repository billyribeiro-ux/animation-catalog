/**
 * DNA double helix as a glowing point cloud. Both phosphate strands and every base-pair
 * rung are baked once into a single BufferGeometry of soft additive sprites; the molecule
 * turns on its axis while a "read head" scan travels up the strand and brightens the pairs
 * it passes. All motion is uniforms on one clock — the CPU never touches vertices.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RUNGS = 210; // base pairs along the helix
const RUNG_POINTS = 16; // sprites along one rung
const STRAND_POINTS = 940; // sprites per phosphate strand
const HEIGHT = 21; // helix length, world units
const RADIUS = 3.0; // helix radius
const TURNS = 4.4; // full twists over the height
const SPIN = 0.34; // rad/s around the vertical axis
const SCAN_SPEED = 0.16; // full up-down scans per second
const SCAN_WIDTH = 0.07; // width of the bright band, in axis units
const AMBER = '#ffb35c'; // pair type A·T
const ICE = '#7fd8ff'; // pair type G·C
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const stage = document.querySelector('.stage');
const scanBar = document.querySelector('[data-scan]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#070a18');

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 0.4, 13.5);

// Bake the molecule: strands first, then the rungs, colour-coded by pair type.
const total = STRAND_POINTS * 2 + RUNGS * RUNG_POINTS;
const pos = new Float32Array(total * 3);
const col = new Float32Array(total * 3);
const axis = new Float32Array(total);
const size = new Float32Array(total);
let v = 0;
const put = (x, y, z, t, c, s) => {
  pos[v * 3] = x;
  pos[v * 3 + 1] = y;
  pos[v * 3 + 2] = z;
  axis[v] = t;
  col[v * 3] = c.r;
  col[v * 3 + 1] = c.g;
  col[v * 3 + 2] = c.b;
  size[v] = s;
  v += 1;
};
const helix = (t, phase) => {
  const a = t * TURNS * TAU + phase;
  return [Math.cos(a) * RADIUS, (t - 0.5) * HEIGHT, Math.sin(a) * RADIUS];
};
const strandColor = new THREE.Color('#8fb0e8').multiplyScalar(0.62);
const amber = new THREE.Color(AMBER);
const ice = new THREE.Color(ICE);
for (let i = 0; i < STRAND_POINTS; i++) {
  const t = i / (STRAND_POINTS - 1);
  const [x1, y1, z1] = helix(t, 0);
  const [x2, y2, z2] = helix(t, Math.PI);
  put(x1, y1, z1, t, strandColor, 0.075);
  put(x2, y2, z2, t, strandColor, 0.075);
}
for (let r = 0; r < RUNGS; r++) {
  const t = (r + 0.5) / RUNGS;
  const [ax, ay, az] = helix(t, 0);
  const [bx, by, bz] = helix(t, Math.PI);
  const c = r % 2 === 0 ? amber : ice;
  for (let j = 0; j < RUNG_POINTS; j++) {
    const s = j / (RUNG_POINTS - 1);
    const knot = j === 0 || j === RUNG_POINTS - 1;
    put(ax + (bx - ax) * s, ay + (by - ay) * s, az + (bz - az) * s, t, c, knot ? 0.095 : 0.055);
  }
}

const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
geo.setAttribute('aAxis', new THREE.BufferAttribute(axis, 1));
geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));

const material = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: {
    uTime: { value: 0 },
    uPixel: { value: renderer.getPixelRatio() },
    uProj: { value: 1 },
    uScanPos: { value: 0 },
    uScanWidth: { value: SCAN_WIDTH },
  },
  vertexShader: /* glsl */ `
    attribute vec3 aColor;
    attribute float aAxis;
    attribute float aSize;
    uniform float uPixel;
    uniform float uProj;
    uniform float uScanPos;
    uniform float uScanWidth;
    varying vec3 vColor;
    varying float vGlow;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      float dx = (aAxis - uScanPos) / uScanWidth;
      float scan = exp(-dx * dx);
      vColor = aColor;
      vGlow = 0.85 + 1.9 * scan;
      gl_PointSize = aSize * uPixel * uProj / max(1.0, -mv.z) * (1.0 + 0.6 * scan);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vColor;
    varying float vGlow;
    void main() {
      vec2 d = gl_PointCoord - 0.5;
      float r2 = dot(d, d) * 4.0;
      float core = exp(-r2 * 6.0);
      float a = (core + exp(-r2 * 1.8) * 0.45) * vGlow;
      if (a < 0.03) discard;
      gl_FragColor = vec4(vColor * (0.75 + 0.5 * core) * vGlow, min(a, 1.0));
    }
  `,
});

const helixGroup = new THREE.Points(geo, material);
helixGroup.position.x = 3.2; // sit the molecule right of the copy column
scene.add(helixGroup);

const projectScale = () =>
  (window.innerHeight * 0.5) / Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
const applyProj = () => {
  material.uniforms.uProj.value = projectScale();
};
applyProj();

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  material.uniforms.uTime.value = t;
  // The read head ping-pongs from foot to head and back, looping cleanly.
  const scanPos = 0.5 + 0.5 * Math.sin(t * SCAN_SPEED * TAU - Math.PI / 2);
  material.uniforms.uScanPos.value = scanPos;
  helixGroup.rotation.y = t * SPIN;
  helixGroup.position.y = Math.sin(t * 0.4) * 0.25;
  scanBar.textContent = String(Math.round(scanPos * 100)).padStart(2, '0');
  renderer.render(scene, camera);
});
// One synchronous frame so the first capture never lands on a half-built scene.
renderer.render(scene, camera);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  applyProj();
  material.uniforms.uPixel.value = renderer.getPixelRatio();
});
