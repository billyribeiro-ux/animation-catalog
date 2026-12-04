/**
 * Living synoptic chart.
 *
 * One fullscreen plane carries a contour shader: the pressure field is the sum of drifting,
 * breathing Gaussian cells, isobars are anti-aliased fract() contour lines of that field and
 * the landmass is a three-ellipse SDF. In front of the plane, CPU-built warm and cold fronts
 * — a line strip plus instanced semicircles and triangles — march counterclockwise around the
 * main low, and a DOM layer places H/L markers, a station readout and a running UTC stamp.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const CELLS = [
  { base: [0.3, 0.36], drift: [0.055, 0.03], r: 0.34, amp: -0.85, w: 0.16, sp: 0.06, ph: 0.7 }, // the deepening low
  { base: [0.74, 0.3], drift: [-0.04, 0.03], r: 0.3, amp: 0.7, w: 0.11, sp: 0.05, ph: 2.1 }, // building high
  { base: [0.16, 0.76], drift: [0.045, -0.02], r: 0.26, amp: 0.58, w: 0.14, sp: 0.07, ph: 4.0 },
  { base: [0.62, 0.8], drift: [-0.05, -0.015], r: 0.28, amp: -0.6, w: 0.12, sp: 0.06, ph: 1.3 },
  { base: [0.46, 0.58], drift: [0.02, 0.05], r: 0.2, amp: -0.34, w: 0.2, sp: 0.08, ph: 5.1 },
  { base: [0.9, 0.62], drift: [-0.025, -0.04], r: 0.22, amp: 0.42, w: 0.18, sp: 0.05, ph: 3.3 },
];
const INTERVAL = 0.075; // pressure interval between drawn isobars
const FRONT_SPEED = 0.11; // radians per second the fronts rotate around the main low
const BREATH = 0.22; // how much each cell breathes around its mean amplitude
const STATION = [0.66, 0.4]; // uv position of the readout station
const CLOCK_START = 11 * 60 + 42; // minutes; 1 wall second advances the chart 1 minute
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const markers = [...document.querySelectorAll('[data-marker]')];
const pressureEl = document.querySelector('[data-pressure]');
const windDirEl = document.querySelector('[data-winddir]');
const windSpdEl = document.querySelector('[data-windspd]');
const clockEl = document.querySelector('[data-clock]');

let aspect = window.innerWidth / window.innerHeight;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-aspect, aspect, 1, -1, -10, 10);
camera.position.z = 1;

// Cell state, resolved once per frame and shared by the shader, the fronts and the readout.
const cellState = CELLS.map(() => new THREE.Vector4());

function resolveCells(t) {
  CELLS.forEach((c, i) => {
    const x = c.base[0] + c.drift[0] * Math.sin(t * c.sp * 3.1 + c.ph);
    const y = c.base[1] + c.drift[1] * Math.sin(t * c.sp * 2.4 + c.ph * 1.7);
    const amp = c.amp * (1 + BREATH * Math.sin(t * c.w + c.ph));
    cellState[i].set(x, y, c.r, amp);
  });
}

function pressureAt(u, v) {
  let p = 0;
  for (const c of cellState) {
    const dx = (u - c.x) * aspect;
    const dy = v - c.y;
    p += c.w * Math.exp(-(dx * dx + dy * dy) / (c.z * c.z));
  }
  return p;
}

const fragmentShader = /* glsl */ `
  uniform vec4 uCells[6];
  uniform float uAspect;
  uniform float uInterval;
  varying vec2 vUv;

  float field(vec2 p) {
    float sum = 0.0;
    for (int i = 0; i < 6; i++) {
      vec2 d = vec2((p.x - uCells[i].x) * uAspect, p.y - uCells[i].y);
      sum += uCells[i].w * exp(-dot(d, d) / (uCells[i].z * uCells[i].z));
    }
    return sum;
  }

  void main() {
    float p = field(vUv);
    vec3 col = vec3(0.965, 0.945, 0.9);

    // a small fictional landmass from three ellipse SDFs
    vec2 a = vec2(uAspect, 1.0);
    float land = 1e3;
    vec2 q1 = (vUv - vec2(0.35, 0.63)) * a / vec2(0.16, 0.1);
    land = min(land, (length(q1) - 1.0) * 0.1);
    vec2 q2 = (vUv - vec2(0.28, 0.44)) * a / vec2(0.09, 0.13);
    land = min(land, (length(q2) - 1.0) * 0.1);
    vec2 q3 = (vUv - vec2(0.47, 0.52)) * a / vec2(0.1, 0.08);
    land = min(land, (length(q3) - 1.0) * 0.1);
    col = mix(col, vec3(0.922, 0.892, 0.838), (1.0 - smoothstep(0.0, 0.004, land)) * 0.85);
    float coast = 1.0 - smoothstep(0.0016, 0.0046, abs(land));
    col = mix(col, vec3(0.4, 0.38, 0.34), coast * 0.45);

    // pressure tints: blue toward lows, sand toward highs
    col = mix(col, vec3(0.7, 0.79, 0.87), smoothstep(0.08, 0.6, -p) * 0.35);
    col = mix(col, vec3(0.92, 0.77, 0.66), smoothstep(0.08, 0.6, p) * 0.3);

    // graticule every tenth of the chart
    float gx = abs(fract(vUv.x * 10.0 + 0.5) - 0.5) / (fwidth(vUv.x * 10.0) + 1e-5);
    float gy = abs(fract(vUv.y * 10.0 + 0.5) - 0.5) / (fwidth(vUv.y * 10.0) + 1e-5);
    float grid = (1.0 - smoothstep(0.5, 1.5, gx)) + (1.0 - smoothstep(0.5, 1.5, gy));
    col = mix(col, vec3(0.45, 0.44, 0.42), grid * 0.09);

    // isobars: minor every INTERVAL, major every fourth
    float v = p / uInterval;
    float dv = abs(fract(v + 0.5) - 0.5) / (fwidth(v) + 1e-5);
    float iso = 1.0 - smoothstep(0.45, 1.25, dv);
    float vm = p / (uInterval * 4.0);
    float dm = abs(fract(vm + 0.5) - 0.5) / (fwidth(vm) + 1e-5);
    float major = 1.0 - smoothstep(0.55, 1.6, dm);
    col = mix(col, vec3(0.22, 0.25, 0.3), clamp(iso * 0.6 + major * 0.3, 0.0, 0.78));

    gl_FragColor = vec4(col, 1.0);
  }
`;

const mapMat = new THREE.ShaderMaterial({
  fragmentShader,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  uniforms: {
    uCells: { value: cellState },
    uAspect: { value: aspect },
    uInterval: { value: INTERVAL },
  },
});
const map = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mapMat);
map.scale.x = aspect;
scene.add(map);

// uv -> world plane coordinates
const uvToWorld = (u, v, out) => out.set((u * 2 - 1) * aspect, v * 2 - 1, 0);

// --- Fronts -----------------------------------------------------------------------------------
const SEGMENTS = 48;
const FRONTS = [
  { color: 0xc24a36, bump: 'warm', theta0: -0.9, span: 1.75, r0: 0.3, r1: 0.52 },
  { color: 0x2e5fa3, bump: 'cold', theta0: 1.35, span: 1.9, r0: 0.26, r1: 0.62 },
];

const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();
const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpP = new THREE.Vector3();
const tmpS = new THREE.Vector3(1, 1, 1);
const Z_AXIS = new THREE.Vector3(0, 0, 1);

const bumpGeometryWarm = new THREE.CircleGeometry(1, 12, 0, Math.PI);
const bumpGeometryCold = new THREE.BufferGeometry();
bumpGeometryCold.setAttribute(
  'position',
  new THREE.BufferAttribute(new Float32Array([-0.9, 0, 0, 0.9, 0, 0, 0, 1.55, 0]), 3),
);
bumpGeometryCold.computeVertexNormals();

for (const front of FRONTS) {
  front.pts = new Float32Array((SEGMENTS + 1) * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(front.pts, 3).setUsage(THREE.DynamicDrawUsage));
  front.line = new THREE.Line(
    geometry,
    new THREE.LineBasicMaterial({ color: front.color, transparent: true, opacity: 0.85 }),
  );
  front.line.position.z = 0.02;
  scene.add(front.line);
  front.points = new THREE.Vector3();
  front.bumps = new THREE.InstancedMesh(
    front.bump === 'warm' ? bumpGeometryWarm : bumpGeometryCold,
    new THREE.MeshBasicMaterial({ color: front.color, side: THREE.DoubleSide }),
    12,
  );
  front.bumps.position.z = 0.03;
  scene.add(front.bumps);
}

function updateFront(front, t, lowU, lowV) {
  uvToWorld(lowU, lowV, front.points);
  const breath = 1 + 0.05 * Math.sin(t * 0.35 + 1.7);
  const march = t * FRONT_SPEED;
  let bumpIndex = 0;
  for (let i = 0; i <= SEGMENTS; i++) {
    const s = i / SEGMENTS;
    const th = front.theta0 + march + s * front.span;
    const r = (front.r0 + (front.r1 - front.r0) * s) * breath;
    const x = front.points.x + Math.cos(th) * r;
    const y = front.points.y + Math.sin(th) * r;
    front.pts[i * 3] = x;
    front.pts[i * 3 + 1] = y;
    front.pts[i * 3 + 2] = 0;
    if (i > 0 && i % 4 === 2 && bumpIndex < 12) {
      const prev = (i - 1) * 3;
      tmpA.set(front.pts[prev] - x, front.pts[prev + 1] - y, 0); // tangent, walked backwards
      const len = tmpA.length() || 1;
      tmpA.divideScalar(len);
      tmpB.set(-tmpA.y, tmpA.x, 0); // bumps point along the direction of travel
      tmpQ.setFromAxisAngle(Z_AXIS, Math.atan2(tmpB.y, tmpB.x) - Math.PI / 2);
      tmpP.set(x + tmpB.x * 0.01, y + tmpB.y * 0.01, 0);
      tmpS.setScalar(0.042);
      tmpM.compose(tmpP, tmpQ, tmpS);
      front.bumps.setMatrixAt(bumpIndex, tmpM);
      bumpIndex++;
    }
  }
  front.line.geometry.attributes.position.needsUpdate = true;
  front.bumps.instanceMatrix.needsUpdate = true;
}

// --- DOM overlays ------------------------------------------------------------------------------
const Compass = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

function updateOverlays(t) {
  markers.forEach((el, i) => {
    const c = cellState[i];
    const fx = ((c.x * 2 - 1) / aspect) * 0.5 + 0.5;
    const fy = (c.y * 2 - 1) / 2 + 0.5;
    el.style.left = `${fx * window.innerWidth}px`;
    el.style.top = `${(1 - fy) * window.innerHeight}px`;
  });

  const minutes = CLOCK_START + Math.floor(t);
  clockEl.textContent = `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

  const e = 0.004;
  const p0 = pressureAt(STATION[0], STATION[1]);
  const gx = (pressureAt(STATION[0] + e, STATION[1]) - pressureAt(STATION[0] - e, STATION[1])) / (2 * e);
  const gy = (pressureAt(STATION[0], STATION[1] + e) - pressureAt(STATION[0], STATION[1] - e)) / (2 * e);
  const grad = Math.hypot(gx, gy) || 1e-4;
  pressureEl.textContent = (1013 + p0 * 18).toFixed(1);
  windSpdEl.textContent = String(Math.min(49, Math.round(grad * 260 + 6)));
  const dx = -gy;
  const dy = gx;
  windDirEl.textContent = Compass[((Math.round((Math.atan2(dx, dy) * 180) / Math.PI / 45) % 8) + 8) % 8];
}

const clock = new THREE.Clock();

function frame() {
  const t = clock.getElapsedTime();
  resolveCells(t);
  const low = cellState[0];
  for (const front of FRONTS) updateFront(front, t, low.x, low.y);
  updateOverlays(t);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
resolveCells(0);
frame();

window.addEventListener('resize', () => {
  aspect = window.innerWidth / window.innerHeight;
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.left = -aspect;
  camera.right = aspect;
  camera.updateProjectionMatrix();
  map.scale.x = aspect;
  mapMat.uniforms.uAspect.value = aspect;
});
