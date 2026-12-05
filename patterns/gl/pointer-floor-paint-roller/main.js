/**
 * Paint roller that follows the pointer over a floor, coating it with wet strokes that dry.
 *
 * Paint is a canvas texture stamped along the roller's path; wetness is a second, smaller
 * canvas faded toward transparent every frame with a destination-out fill whose alpha is
 * derived from wall-clock dt, so drying rate is frame-rate independent. The floor shader
 * mixes the paint over the base and adds a Blinn-Phong sheen scaled by the wet map — fresh
 * strokes gleam, then lose the gleam as they dry. All lighting is analytic, no scene lights.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const PAINT_COLOR = [224, 82, 38]; // terracotta
const PAINT_ALPHA = 0.5; // per-pass opacity, so overlaps build up
const ROLLER_R = 0.15;
const ROLLER_W = 0.62; // cylinder length, the stroke width on the floor
const FLOOR_W = 12;
const FLOOR_D = 8;
const DRY_TIME = 6; // seconds constant of the exponential dry-out
const FOLLOW = 5; // how fast the roller chases the pointer, per second
const PAINT_CANVAS = [1024, 768];
const WET_CANVAS = [512, 384];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const wetOut = document.querySelector('[data-wet]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#d8d0bd');

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 6.7, 4.9);
camera.lookAt(0, 0, 0.35);

/* Base floor: warm paper concrete with a faint grid and stains. */
function buildBaseTexture() {
  const cv = document.createElement('canvas');
  cv.width = PAINT_CANVAS[0];
  cv.height = PAINT_CANVAS[1];
  const c = cv.getContext('2d');
  c.fillStyle = '#e6dfcd';
  c.fillRect(0, 0, cv.width, cv.height);
  for (let i = 0; i < 3200; i++) {
    c.fillStyle = Math.random() > 0.5 ? 'rgba(120,105,80,0.05)' : 'rgba(255,255,255,0.05)';
    c.fillRect(Math.random() * cv.width, Math.random() * cv.height, 2, 2);
  }
  for (let i = 0; i < 9; i++) {
    const x = Math.random() * cv.width;
    const y = Math.random() * cv.height;
    const r = 60 + Math.random() * 160;
    const g = c.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, 'rgba(110, 95, 70, 0.06)');
    g.addColorStop(1, 'rgba(110, 95, 70, 0)');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  c.strokeStyle = 'rgba(60, 50, 35, 0.08)';
  c.lineWidth = 1;
  for (let x = 85; x < cv.width; x += 85) {
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x, cv.height);
    c.stroke();
  }
  for (let y = 96; y < cv.height; y += 96) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(cv.width, y);
    c.stroke();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const paintCanvas = document.createElement('canvas');
paintCanvas.width = PAINT_CANVAS[0];
paintCanvas.height = PAINT_CANVAS[1];
const paintCtx = paintCanvas.getContext('2d');
const paintTex = new THREE.CanvasTexture(paintCanvas);
paintTex.colorSpace = THREE.SRGBColorSpace;

const wetCanvas = document.createElement('canvas');
wetCanvas.width = WET_CANVAS[0];
wetCanvas.height = WET_CANVAS[1];
const wetCtx = wetCanvas.getContext('2d');
const wetTex = new THREE.CanvasTexture(wetCanvas);

/* Floor with the analytic lighting shader. */
const floorMat = new THREE.ShaderMaterial({
  uniforms: { uBase: { value: buildBaseTexture() }, uPaint: { value: paintTex }, uWet: { value: wetTex } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    varying vec3 vWpos;
    void main() {
      vUv = uv;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWpos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uBase;
    uniform sampler2D uPaint;
    uniform sampler2D uWet;
    varying vec2 vUv;
    varying vec3 vWpos;
    void main() {
      vec3 base = texture2D(uBase, vUv).rgb;
      vec4 paint = texture2D(uPaint, vUv);
      float wet = texture2D(uWet, vUv).r * texture2D(uWet, vUv).a;
      vec3 alb = mix(base, paint.rgb * 0.9, paint.a);
      alb = mix(alb, alb * 0.8 + 0.015, wet * paint.a);
      vec3 N = vec3(0.0, 1.0, 0.0);
      vec3 L = normalize(vec3(0.35, 0.9, 0.25));
      vec3 V = normalize(cameraPosition - vWpos);
      float dif = 0.86 + 0.14 * dot(N, L);
      vec3 H = normalize(L + V);
      float spec = pow(max(dot(N, H), 0.0), 90.0) * wet * paint.a * 1.2;
      float vig = smoothstep(1.3, 0.3, distance(vUv, vec2(0.5, 0.5)));
      vec3 col = alb * dif * mix(0.68, 1.0, vig) + vec3(1.0, 0.98, 0.92) * spec;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const floor = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR_W, FLOOR_D), floorMat);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

/* The roller: cylinder, bracket, angled shaft, grip — plus a contact shadow. */
const rollerGroup = new THREE.Group();
scene.add(rollerGroup);
const steel = new THREE.MeshStandardMaterial({ color: 0x3b4046, roughness: 0.35, metalness: 0.6 });
{
  const sleeveGeo = new THREE.CylinderGeometry(ROLLER_R, ROLLER_R, ROLLER_W, 20);
  sleeveGeo.rotateZ(Math.PI / 2);
  const sleeve = new THREE.Mesh(sleeveGeo, steel);
  const sleeveInner = new THREE.Mesh(new THREE.CylinderGeometry(ROLLER_R * 0.99, ROLLER_R * 0.99, ROLLER_W * 0.34, 16), new THREE.MeshStandardMaterial({ color: 0xd0512a, roughness: 0.5 }));
  sleeveInner.rotation.z = Math.PI / 2;
  const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.09), steel);
  bracket.position.y = ROLLER_R + 0.06;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.62, 8), steel);
  shaft.position.set(0, ROLLER_R + 0.34, 0.16);
  shaft.rotation.x = 0.5;
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.24, 12), new THREE.MeshStandardMaterial({ color: 0xc8542a, roughness: 0.6 }));
  grip.position.set(0, ROLLER_R + 0.62, 0.32);
  grip.rotation.x = 0.5;
  rollerGroup.add(sleeve, sleeveInner, bracket, shaft, grip);
}
const shadow = (() => {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const c = cv.getContext('2d');
  const g = c.createRadialGradient(32, 32, 2, 32, 32, 32);
  g.addColorStop(0, 'rgba(50,42,30,0.5)');
  g.addColorStop(1, 'rgba(50,42,30,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }));
  s.scale.set(1.1, 0.8, 1);
  s.position.y = 0.012;
  scene.add(s);
  return s;
})();

/* Pointer to floor point. */
const raycaster = new THREE.Raycaster();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const ndc = new THREE.Vector2();
const hit = new THREE.Vector3();
let hasPointer = false;
window.addEventListener('pointermove', (event) => {
  ndc.set((event.clientX / window.innerWidth) * 2 - 1, -(event.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  if (raycaster.ray.intersectPlane(groundPlane, hit)) hasPointer = true;
});

/* Painting helpers. */
const worldToPaint = (x, z) => [((x + FLOOR_W / 2) / FLOOR_W) * PAINT_CANVAS[0], ((z + FLOOR_D / 2) / FLOOR_D) * PAINT_CANVAS[1]];
const [pr, pg, pb] = PAINT_COLOR;
function stampStroke(from, to) {
  const [x1, y1] = worldToPaint(from.x, from.z);
  const [x2, y2] = worldToPaint(to.x, to.z);
  paintCtx.strokeStyle = `rgba(${pr}, ${pg}, ${pb}, ${PAINT_ALPHA})`;
  paintCtx.lineWidth = ROLLER_W * (PAINT_CANVAS[0] / FLOOR_W) * 0.9;
  paintCtx.lineCap = 'round';
  paintCtx.beginPath();
  paintCtx.moveTo(x1, y1);
  paintCtx.lineTo(x2, y2);
  paintCtx.stroke();
  const sc = WET_CANVAS[0] / PAINT_CANVAS[0];
  wetCtx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  wetCtx.lineWidth = ROLLER_W * (PAINT_CANVAS[0] / FLOOR_W) * 0.85 * sc;
  wetCtx.lineCap = 'round';
  wetCtx.beginPath();
  wetCtx.moveTo(x1 * sc, y1 * sc);
  wetCtx.lineTo(x2 * sc, y2 * sc);
  wetCtx.stroke();
  paintTex.needsUpdate = true;
  wetTex.needsUpdate = true;
}

const rollerPos = new THREE.Vector3(0, ROLLER_R, 0);
const rollerTarget = new THREE.Vector3(0, 0, 0);
let prevStamp = new THREE.Vector3(0, 0, 0);
let heading = 0;
let wetArea = 0;
let hudTick = 0;

function angleLerp(a, b, t) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

let last = performance.now();
renderer.setAnimationLoop((nowMs) => {
  const dt = Math.min(0.06, (nowMs - last) / 1000);
  last = nowMs;

  /* Wet map fades toward transparent; alpha derived from dt so drying is wall-clock true. */
  const fadeAlpha = 1 - Math.exp(-dt / DRY_TIME);
  wetCtx.globalCompositeOperation = 'destination-out';
  wetCtx.fillStyle = `rgba(0, 0, 0, ${fadeAlpha})`;
  wetCtx.fillRect(0, 0, WET_CANVAS[0], WET_CANVAS[1]);
  wetCtx.globalCompositeOperation = 'source-over';
  wetTex.needsUpdate = true;
  wetArea *= Math.exp(-dt / DRY_TIME);

  if (hasPointer) {
    rollerTarget.set(
      Math.max(-FLOOR_W / 2 + 0.4, Math.min(FLOOR_W / 2 - 0.4, hit.x)),
      0,
      Math.max(-FLOOR_D / 2 + 0.4, Math.min(FLOOR_D / 2 - 0.4, hit.z))
    );
  }
  const follow = 1 - Math.exp(-FOLLOW * dt);
  const before = rollerPos.clone();
  rollerPos.x += (rollerTarget.x - rollerPos.x) * follow;
  rollerPos.z += (rollerTarget.z - rollerPos.z) * follow;

  const moved = Math.hypot(rollerPos.x - before.x, rollerPos.z - before.z);
  if (moved > 0.004) {
    const segs = Math.max(1, Math.ceil(moved / 0.07));
    for (let s = 1; s <= segs; s++) {
      const pt = new THREE.Vector3().lerpVectors(prevStamp.lengthSq() === 0 ? before : prevStamp, rollerPos, s / segs);
      stampStroke(prevStamp.lengthSq() === 0 ? before : prevStamp, pt);
      prevStamp.copy(pt);
    }
    wetArea += moved * ROLLER_W;
    heading = angleLerp(heading, Math.atan2(rollerPos.z - before.z, rollerPos.x - before.x) + Math.PI / 2, Math.min(1, dt * 9));
  }

  rollerGroup.position.set(rollerPos.x, ROLLER_R + 0.02 + Math.sin(nowMs * 0.0032) * 0.012, rollerPos.z);
  rollerGroup.rotation.y = heading;
  shadow.position.set(rollerPos.x, 0.012, rollerPos.z + 0.08);

  hudTick += dt;
  if (hudTick > 0.15) {
    hudTick = 0;
    wetOut.textContent = Math.round(Math.min(1, wetArea / (FLOOR_W * FLOOR_D)) * 100) + '%';
  }

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
