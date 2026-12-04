/**
 * Iron filings under an invisible dipole field.
 *
 * Thirteen thousand instanced steel shards sit on a dark bench. Two magnetic poles glide
 * after the pointer (and drift on a slow orbit when it is away); every frame each filing
 * samples the dipole field at its own position and torques toward the field direction, so
 * the classic flux-line pattern assembles, dissolves and re-forms as the poles travel.
 */
import * as THREE from 'three';

// --- Tunables --------------------------------------------------------------------------------
const FILINGS = 13000; // instanced steel shards
const POLE_GAP = 7.6; // world units between the two poles
const ALIGN_RATE = 6.0; // how fast a filing snaps toward the field direction
const FOLLOW_RATE = 4.5; // how fast the poles chase the pointer
const IDLE_ORBIT = 0.32; // rad/s the pole pair turns while the pointer is away
const IDLE_AFTER = 2.6; // seconds without pointer movement before the idle orbit resumes
const SHARD_LEN = 1.45; // world length of a shard at scale 1
const SHARD_WIDTH = 0.085; // world width of a shard
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const alignedOut = document.querySelector('[data-aligned]');
const axisOut = document.querySelector('[data-axis]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0a0b0d');
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, 0, 62);

const spanY = 2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.z;
const BOUND_X = (spanY * camera.aspect) / 2 + 3;
const BOUND_Y = spanY / 2 + 3;

// Filings sit slightly clumped: two thirds gather around loose clusters, the rest scatter.
const lenScale = new Float32Array(FILINGS);
const tone = new Float32Array(FILINGS);
const data = new Float32Array(FILINGS * 4); // xy home, z angle, w length scale
const angles = new Float32Array(FILINGS);
{
  const CLUMPS = 84;
  const clumpX = new Float32Array(CLUMPS);
  const clumpY = new Float32Array(CLUMPS);
  for (let c = 0; c < CLUMPS; c++) {
    clumpX[c] = (Math.random() * 2 - 1) * BOUND_X * 0.94;
    clumpY[c] = (Math.random() * 2 - 1) * BOUND_Y * 0.94;
  }
  for (let i = 0; i < FILINGS; i++) {
    let x;
    let y;
    if (Math.random() < 0.66) {
      const c = (Math.random() * CLUMPS) | 0;
      x = clumpX[c] + (Math.random() + Math.random() - 1) * 2.6;
      y = clumpY[c] + (Math.random() + Math.random() - 1) * 2.2;
    } else {
      x = (Math.random() * 2 - 1) * BOUND_X;
      y = (Math.random() * 2 - 1) * BOUND_Y;
    }
    data[i * 4] = x;
    data[i * 4 + 1] = y;
    lenScale[i] = 0.55 + Math.random() * 0.9;
    tone[i] = 0.25 + Math.random() * 0.75;
    angles[i] = Math.random() * Math.PI;
    data[i * 4 + 2] = angles[i];
    data[i * 4 + 3] = lenScale[i];
  }
}

// One elongated quad (two triangles) per filing; the vertex shader rotates each by its angle.
const quad = new Float32Array([
  -0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0,
  -0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0,
]);
const geo = new THREE.InstancedBufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(quad, 3));
geo.setAttribute('aData', new THREE.InstancedBufferAttribute(data, 4).setUsage(THREE.DynamicDrawUsage));
geo.setAttribute('aTone', new THREE.InstancedBufferAttribute(tone, 1));
geo.instanceCount = FILINGS;

const material = new THREE.ShaderMaterial({
  uniforms: {
    uLen: { value: SHARD_LEN },
    uWidth: { value: SHARD_WIDTH },
    uCold: { value: new THREE.Color('#4d545e') },
    uWarm: { value: new THREE.Color('#e7edf4') },
  },
  vertexShader: /* glsl */ `
    attribute vec4 aData; // xy home position, z angle, w length scale
    attribute float aTone;
    uniform float uLen;
    uniform float uWidth;
    varying float vTone;
    varying float vAlong;
    varying float vSide;
    void main() {
      vec2 corner = position.xy;
      float ang = aData.z;
      float cs = cos(ang);
      float sn = sin(ang);
      vec2 local = vec2(corner.x * uWidth, corner.y * uLen * aData.w);
      vec2 world = aData.xy + vec2(local.x * cs - local.y * sn, local.x * sn + local.y * cs);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(world, 0.0, 1.0);
      vTone = aTone;
      vAlong = corner.y;
      vSide = corner.x;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uCold;
    uniform vec3 uWarm;
    varying float vTone;
    varying float vAlong;
    varying float vSide;
    void main() {
      float sheen = clamp(1.0 - abs(vAlong) * 1.8, 0.0, 1.0);
      float body = 1.0 - abs(vSide) * 1.6;
      vec3 col = mix(uCold, uWarm, sheen * vTone);
      col *= 0.5 + 0.5 * body;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const filings = new THREE.Mesh(geo, material);
filings.frustumCulled = false;
scene.add(filings);

// The two poles glow faintly so the invisible field has an anchor on screen.
function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.5)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
const glowMap = glowTexture();
const mkPole = (hex, size) => {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowMap, color: hex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  sprite.scale.setScalar(size);
  scene.add(sprite);
  return sprite;
};
const poleAVis = mkPole('#ffb38a', 4.4);
const poleBVis = mkPole('#8fd0ff', 4.4);

// Pointer and idle state.
const pointer = new THREE.Vector2(0, 0);
const planeZ = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const hit = new THREE.Vector3();
let lastMove = -10;
let tNow = 0;
window.addEventListener('pointermove', (event) => {
  ndc.set((event.clientX / window.innerWidth) * 2 - 1, -(event.clientY / window.innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  if (ray.ray.intersectPlane(planeZ, hit)) {
    pointer.set(hit.x, hit.y);
    lastMove = tNow;
  }
});

const POLE_A = new THREE.Vector2(-POLE_GAP / 2, 0);
const POLE_B = new THREE.Vector2(POLE_GAP / 2, 0);
const goalA = new THREE.Vector2();
const goalB = new THREE.Vector2();
const dir = new THREE.Vector2();
const wrapPi = (a) => {
  a = (a + Math.PI) % (Math.PI * 2);
  if (a < 0) a += Math.PI * 2;
  return a - Math.PI;
};

let tPrev = 0;
let snapped = 0;
renderer.setAnimationLoop((ms) => {
  tNow = ms / 1000;
  const dt = Math.min(0.05, Math.max(0.001, tNow - tPrev));
  tPrev = tNow;

  // Pole pair: centre follows the pointer (or a slow drift), orientation always slowly turns.
  let cx;
  let cy;
  if (tNow - lastMove < IDLE_AFTER) {
    cx = pointer.x;
    cy = pointer.y;
  } else {
    cx = Math.sin(tNow * 0.11) * 5;
    cy = Math.cos(tNow * 0.09) * 2.5;
  }
  const psi = tNow * IDLE_ORBIT;
  dir.set(Math.cos(psi), Math.sin(psi));
  goalA.set(cx - (dir.x * POLE_GAP) / 2, cy - (dir.y * POLE_GAP) / 2);
  goalB.set(cx + (dir.x * POLE_GAP) / 2, cy + (dir.y * POLE_GAP) / 2);
  const chase = 1 - Math.exp(-dt * FOLLOW_RATE);
  POLE_A.lerp(goalA, chase);
  POLE_B.lerp(goalB, chase);

  // Torque every filing toward the local field direction of the dipole.
  const ax = POLE_A.x;
  const ay = POLE_A.y;
  const bx = POLE_B.x;
  const by = POLE_B.y;
  const k = 1 - Math.exp(-dt * ALIGN_RATE);
  snapped = 0;
  for (let i = 0; i < FILINGS; i++) {
    const px = data[i * 4];
    const py = data[i * 4 + 1];
    let dx = px - ax;
    let dy = py - ay;
    let d = Math.sqrt(dx * dx + dy * dy);
    if (d < 1.2) d = 1.2;
    let q = 1 / (d * d * d);
    let fx = dx * q;
    let fy = dy * q;
    dx = px - bx;
    dy = py - by;
    d = Math.sqrt(dx * dx + dy * dy);
    if (d < 1.2) d = 1.2;
    q = 1 / (d * d * d);
    fx -= dx * q;
    fy -= dy * q;
    const delta = wrapPi(Math.atan2(fy, fx) - angles[i]);
    if (delta < 0.2 && delta > -0.2) snapped++;
    angles[i] += delta * k;
    data[i * 4 + 2] = angles[i];
  }
  geo.attributes.aData.needsUpdate = true;

  const pulse = 1 + Math.sin(tNow * 2.4) * 0.08;
  poleAVis.position.set(POLE_A.x, POLE_A.y, 0.4);
  poleAVis.scale.setScalar(4.4 * pulse);
  poleBVis.position.set(POLE_B.x, POLE_B.y, 0.4);
  poleBVis.scale.setScalar(4.4 * pulse);

  alignedOut.textContent = Math.round((snapped / FILINGS) * 100) + ' %';
  const deg = Math.round((((psi * 180) / Math.PI) % 360 + 360) % 360);
  axisOut.textContent = String(deg).padStart(3, '0') + '\u00B0';

  renderer.render(scene, camera);
});
renderer.render(scene, camera); // one synchronous frame so the first capture is never blank

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
