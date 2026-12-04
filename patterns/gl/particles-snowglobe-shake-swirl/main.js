/**
 * Snowglobe shake and swirl.
 *
 * Nine thousand snow flakes live inside a glass dome. A fast press-and-drag across the globe
 * feeds "agitation" into the dome: flakes are lifted off their settled mound by vortex forces
 * around a slowly tumbling axis, jittered, and carried around until the agitation decays and
 * gravity plus a sliding sphere boundary settle them back onto the bottom of the glass.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables --------------------------------------------------------------------------------
const FLAKES = 9000; // snow flakes inside the dome
const DOME_R = 4.0; // inner radius of the glass
const SWIRL = 26; // tangential vortex force per unit of agitation
const LIFT = 8.0; // upward churn, strongest near the settled mound
const SHAKE_JITTER = 3.2; // random kick per unit of agitation
const DRAG_GAIN = 0.0045; // agitation gained per pressed-pointer pixel travelled
const AGITATION_DECAY = 0.5; // 1/s exponential decay of agitation
const GRAVITY = -6.2;
const SLEEP_SPEED = 0.3; // below this speed and below the mound line, a flake rests
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const shakeArea = document.querySelector('[data-shake]');
const energyOut = document.querySelector('[data-energy]');
const meterFill = document.querySelector('[data-meter]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0d1524');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const CENTER_Y = 0.6;
const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(0, 1.4, 13.6);
camera.lookAt(0, 0.3, 0);

scene.add(new THREE.HemisphereLight('#a9c2ef', '#1c1410', 0.6));
const key = new THREE.DirectionalLight('#fff2dd', 1.15);
key.position.set(6, 10, 8);
scene.add(key);

// Distant warm bokeh so the night behind the globe is not empty.
let bokehRef = null;
{
  const n = 90;
  const pos = new Float32Array(n * 3);
  const tint = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = (Math.random() * 2 - 1) * 22;
    pos[i * 3 + 1] = -3 + Math.random() * 15;
    pos[i * 3 + 2] = -14 - Math.random() * 8;
    tint[i] = Math.random();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aTint', new THREE.BufferAttribute(tint, 1));
  const bokeh = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 1 }, uMap: { value: glowMap() } },
      vertexShader: /* glsl */ `
        attribute float aTint;
        uniform float uScale;
        varying float vT;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = (0.35 + aTint * 0.55) * uScale / max(1.0, -mv.z);
          gl_Position = projectionMatrix * mv;
          vT = aTint;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        varying float vT;
        void main() {
          vec4 t = texture2D(uMap, gl_PointCoord);
          vec3 warm = vec3(1.0, 0.62, 0.32);
          vec3 cool = vec3(0.45, 0.62, 1.0);
          gl_FragColor = vec4(mix(cool, warm, vT), t.a * 0.28);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  bokeh.frustumCulled = false;
  scene.add(bokeh);
  bokehRef = bokeh;
}
function glowMap() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// The little world inside: a clay cottage and two pines, with a warm window light.
const inner = new THREE.Group();
inner.position.y = CENTER_Y;
scene.add(inner);
const clay = new THREE.MeshStandardMaterial({ color: 0xc9b8a6, roughness: 0.85 });
const pine = new THREE.MeshStandardMaterial({ color: 0x2e4a3a, roughness: 0.9 });
const cottage = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.85, 1.0), clay);
cottage.position.set(0.5, -DOME_R + 0.55, 0.3);
inner.add(cottage);
const roof = new THREE.Mesh(new THREE.ConeGeometry(1.15, 0.75, 4), new THREE.MeshStandardMaterial({ color: 0x7a4634, roughness: 0.8 }));
roof.position.set(0.5, -DOME_R + 1.3, 0.3);
roof.rotation.y = Math.PI / 4;
inner.add(roof);
const windowLit = new THREE.Mesh(
  new THREE.PlaneGeometry(0.26, 0.2),
  new THREE.MeshBasicMaterial({ color: 0xffc06a })
);
windowLit.position.set(-0.161, -DOME_R + 0.62, 0.3);
windowLit.rotation.y = -Math.PI / 2;
inner.add(windowLit);
const hearth = new THREE.PointLight(0xffb45e, 5, 5, 2);
hearth.position.set(0.3, -DOME_R + 0.9, 0.6);
inner.add(hearth);
[[-1.5, 0.7], [2.0, -1.0]].forEach(([x, z]) => {
  const tree = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.3, 7), pine);
  tree.position.set(x, -DOME_R + 0.75, z);
  inner.add(tree);
});

// Glass: a fresnel shell that only really shows at grazing angles.
const glass = new THREE.Mesh(
  new THREE.SphereGeometry(DOME_R + 0.06, 48, 32),
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    vertexShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        float f = pow(1.0 - max(dot(normalize(vN), normalize(vV)), 0.0), 3.0);
        vec3 col = vec3(0.62, 0.76, 0.95) * f + vec3(0.03, 0.05, 0.08);
        gl_FragColor = vec4(col, f * 0.6 + 0.05);
      }
    `,
  })
);
glass.position.y = CENTER_Y;
glass.renderOrder = 10;
scene.add(glass);

// Pedestal and brass collar.
const pedestal = new THREE.Mesh(
  new THREE.CylinderGeometry(2.75, 3.15, 1.5, 40),
  new THREE.MeshStandardMaterial({ color: 0x2a1c12, roughness: 0.65 })
);
pedestal.position.y = CENTER_Y - DOME_R - 0.72;
scene.add(pedestal);
const collar = new THREE.Mesh(
  new THREE.TorusGeometry(DOME_R + 0.03, 0.09, 12, 60),
  new THREE.MeshStandardMaterial({ color: 0xb08d57, metalness: 0.9, roughness: 0.3 })
);
collar.rotation.x = Math.PI / 2;
collar.position.y = CENTER_Y - DOME_R;
scene.add(collar);

// Snow state, in dome-local coordinates (the Points object sits at the dome centre).
const R_B = DOME_R - 0.28;
const pos = new Float32Array(FLAKES * 3);
const vel = new Float32Array(FLAKES * 3);
const flakeSize = new Float32Array(FLAKES);
const asleep = new Uint8Array(FLAKES);
const positions = new Float32Array(FLAKES * 3);
for (let i = 0; i < FLAKES; i++) {
  // Start settled: a soft mound lying on the bottom of the glass.
  const a = Math.random() * Math.PI * 2;
  const rr = R_B * Math.sqrt(Math.random()) * 0.98;
  const x = Math.cos(a) * rr;
  const z = Math.sin(a) * rr;
  const glassY = -Math.sqrt(Math.max(0, R_B * R_B - rr * rr));
  let y = -R_B + 0.16 + Math.random() * 0.5 + (1 - rr / R_B) * 0.5 * Math.random();
  if (y < glassY + 0.04) y = glassY + 0.04;
  pos[i * 3] = x;
  pos[i * 3 + 1] = y;
  pos[i * 3 + 2] = z;
  flakeSize[i] = 0.6 + Math.random() * 0.9;
  asleep[i] = 1;
  positions[i * 3] = x;
  positions[i * 3 + 1] = y + CENTER_Y;
  positions[i * 3 + 2] = z;
}
const snowGeo = new THREE.BufferGeometry();
snowGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
snowGeo.setAttribute('aSize', new THREE.BufferAttribute(flakeSize, 1));
const snowMat = new THREE.ShaderMaterial({
  uniforms: { uScale: { value: 1 }, uMap: { value: glowMap() } },
  vertexShader: /* glsl */ `
    attribute float aSize;
    uniform float uScale;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = aSize * uScale / max(1.0, -mv.z);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uMap;
    void main() {
      vec4 t = texture2D(uMap, gl_PointCoord);
      gl_FragColor = vec4(vec3(0.9, 0.94, 1.0), t.a * 0.85);
    }
  `,
  transparent: true,
  depthWrite: false,
});
const snow = new THREE.Points(snowGeo, snowMat);
snow.frustumCulled = false;
snow.renderOrder = 8;
scene.add(snow);
const setScale = () => {
  // gl_PointSize = worldSize * (bufferHeight/2) / tan(fov/2) / -z.
  const base = (renderer.domElement.height * 0.5) / Math.tan((camera.fov * Math.PI) / 360);
  snowMat.uniforms.uScale.value = base * 0.05; // aSize 0.6..1.5 → flakes of ~0.03..0.08 world
  if (bokehRef) bokehRef.material.uniforms.uScale.value = base;
};
setScale();

// Press-and-drag agitation: pointer speed while a button is down feeds the storm.
let agitation = 0;
let swirlDir = 1;
let pressed = false;
let lastPX = 0;
let lastPY = 0;
window.addEventListener('pointerdown', (e) => {
  pressed = true;
  lastPX = e.clientX;
  lastPY = e.clientY;
});
window.addEventListener('pointerup', () => {
  pressed = false;
});
window.addEventListener('pointermove', (e) => {
  if (!pressed) return;
  const dx = e.clientX - lastPX;
  const dy = e.clientY - lastPY;
  lastPX = e.clientX;
  lastPY = e.clientY;
  const travel = Math.sqrt(dx * dx + dy * dy);
  agitation = Math.min(1, agitation + travel * DRAG_GAIN);
  if (Math.abs(dx) > 2) swirlDir = dx > 0 ? 1 : -1;
});

let tPrev = 0;
let tNow = 0;
renderer.setAnimationLoop((ms) => {
  tNow = ms / 1000;
  const dt = Math.min(0.05, Math.max(0.001, tNow - tPrev));
  tPrev = tNow;

  agitation *= Math.exp(-dt * AGITATION_DECAY);
  const wake = agitation > 0.1;
  const axX = Math.sin(tNow * 0.6) * 0.4;
  const axZ = Math.cos(tNow * 0.6) * 0.4;
  const axL = Math.sqrt(axX * axX + 1 + axZ * axZ);
  const nX = axX / axL;
  const nY = 1 / axL;
  const nZ = axZ / axL;
  const swirl = SWIRL * agitation * swirlDir;
  const jitter = SHAKE_JITTER * agitation;
  const lift = LIFT * agitation;
  const energyOut4 = energyOut;

  for (let i = 0; i < FLAKES; i++) {
    const ix = i * 3;
    if (asleep[i] === 1) {
      if (wake) asleep[i] = 0;
      else continue;
    }
    const x = pos[ix];
    const y = pos[ix + 1];
    const z = pos[ix + 2];
    // Vortex around the tumbling axis: force perpendicular to both the axis and the radius.
    const tx = nY * z - nZ * y;
    const ty = nZ * x - nX * z;
    const tz = nX * y - nY * x;
    let vx = vel[ix] + tx * swirl * dt + (Math.random() - 0.5) * jitter * dt * 10;
    let vy = vel[ix + 1] + (ty * swirl + lift * (0.5 - (0.5 * y) / R_B) + GRAVITY) * dt + (Math.random() - 0.5) * jitter * dt * 10;
    let vz = vel[ix + 2] + tz * swirl * dt + (Math.random() - 0.5) * jitter * dt * 10;
    const damp = Math.exp(-dt * (1.15 + 1.4 * (1 - agitation)));
    vx *= damp;
    vy *= damp;
    vz *= damp;
    let nx = x + vx * dt;
    let ny = y + vy * dt;
    let nz = z + vz * dt;
    // Slide along the glass instead of passing through it.
    const r = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (r > R_B) {
      const s = R_B / r;
      nx *= s;
      ny *= s;
      nz *= s;
      const nxn = nx / R_B;
      const nyn = ny / R_B;
      const nzn = nz / R_B;
      const into = vx * nxn + vy * nyn + vz * nzn;
      if (into > 0) {
        vx -= nxn * into * 1.1;
        vy -= nyn * into * 1.1;
        vz -= nzn * into * 1.1;
      }
      vx *= 0.86;
      vy *= 0.86;
      vz *= 0.86;
    }
    const speed = Math.sqrt(vx * vx + vy * vy + vz * vz);
    if (!wake && speed < SLEEP_SPEED && ny < -(R_B - 1.7)) {
      const s = R_B / Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx *= s;
      ny *= s;
      nz *= s;
      asleep[i] = 1;
      vx = 0;
      vy = 0;
      vz = 0;
    }
    pos[ix] = nx;
    pos[ix + 1] = ny;
    pos[ix + 2] = nz;
    vel[ix] = vx;
    vel[ix + 1] = vy;
    vel[ix + 2] = vz;
    positions[ix] = nx;
    positions[ix + 1] = ny + CENTER_Y;
    positions[ix + 2] = nz;
  }
  snowGeo.attributes.position.needsUpdate = true;

  energyOut4.textContent = agitation.toFixed(2);
  meterFill.style.transform = `scaleX(${agitation})`;

  renderer.render(scene, camera);
});
renderer.render(scene, camera); // one synchronous frame so the first capture is never blank

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  setScale();
});
