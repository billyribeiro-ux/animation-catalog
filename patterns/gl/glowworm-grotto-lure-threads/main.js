/**
 * Glowworm grotto. Larvae hang silk threads from a black cave ceiling, each strung with a
 * glowing lure that is mirrored in the still water below. The brood ignites in a stagger
 * over the first second and a half, then drafts — a slow base breeze plus periodic gusts —
 * sway every thread on its own pendulum timing, so the constellation and its reflection
 * shimmer. Everything is a pure function of the clock.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const WORMS = 240;         // larvae in the brood
const PRE_LIT = 0.3;       // fraction already glowing when the page opens
const IGNITE_END = 1.15;   // seconds by which every lure is lit
const GUSTS = [1.75, 5.4, 9.2]; // draft gust centres, seconds
const WATER_Y = 0.15;      // height of the still water
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const litEl = document.querySelector('[data-lit]');
const windEl = document.querySelector('[data-wind]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#020405');
scene.fog = new THREE.FogExp2('#020405', 0.055);

const camera = new THREE.PerspectiveCamera(47, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 1.6, 7.6);
camera.lookAt(0, 1.45, -0.5);

scene.add(new THREE.HemisphereLight(0x1c2b33, 0x05070a, 0.5));
const caveLight = new THREE.DirectionalLight(0x2e5a72, 0.5);
caveLight.position.set(-6, 6, 2);
scene.add(caveLight);

// Rock ceiling, dimpled downward so the threads hang from real shadow.
const rockGeo = new THREE.PlaneGeometry(24, 14, 28, 18);
{
  const pos = rockGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const n =
      Math.sin(x * 0.9 + 1.3) * 0.28 +
      Math.sin(y * 1.1 + 4.0) * 0.22 +
      Math.sin(x * 2.3 + y * 1.7) * 0.12 +
      Math.sin(x * 5.1 - y * 3.3) * 0.05;
    pos.setZ(i, -Math.abs(n) - 0.06);
  }
  rockGeo.computeVertexNormals();
}
const rock = new THREE.Mesh(rockGeo, new THREE.MeshStandardMaterial({ color: 0x0b0c10, roughness: 1 }));
rock.rotation.x = Math.PI / 2;
rock.position.set(0, 3.5, -1);
scene.add(rock);

// Still water: a near-black plane with the faintest moving streaks.
const waterMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 } },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    varying vec2 vUv;
    uniform float uTime;
    void main() {
      vec3 col = mix(vec3(0.004, 0.012, 0.016), vec3(0.001, 0.004, 0.006), vUv.y);
      float streak = sin(vUv.x * 90.0 + sin(vUv.y * 24.0 + uTime * 0.6) * 3.0 + uTime * 0.8);
      col += vec3(0.012, 0.05, 0.042) * (streak * 0.5 + 0.5) * 0.35;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const water = new THREE.Mesh(new THREE.PlaneGeometry(34, 18), waterMat);
water.rotation.x = -Math.PI / 2;
water.position.set(0, WATER_Y, -1);
scene.add(water);

// Cold glow of a cave mouth, upper left: the threads silhouette against it.
function glowTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,0.9)');
  grad.addColorStop(0.4, 'rgba(255,255,255,0.28)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const mouth = new THREE.Sprite(new THREE.SpriteMaterial({
  map: glowTexture(),
  color: 0x2a5a70,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  transparent: true,
  opacity: 0.55,
}));
mouth.position.set(-7, 2.7, -5);
mouth.scale.set(10, 5.5, 1);
scene.add(mouth);

// --- The brood --------------------------------------------------------------------------------
const worms = [];
for (let i = 0; i < WORMS; i++) {
  const fore = i >= WORMS - 6; // a few large larvae close to the lens
  const x = (Math.random() + Math.random() - 1) * 6.8 + (fore ? 1.5 : 0);
  const z = fore ? 2.2 + Math.random() * 1.0 : (Math.random() + Math.random() - 1) * 2.2 - 0.4;
  const anchorY = 3.3 - Math.random() * 0.25;
  const len = fore ? 1.1 + Math.random() * 0.7 : 0.5 + Math.pow(Math.random(), 1.5) * 2.2;
  worms.push({
    ax: x,
    az: z,
    ay: anchorY,
    len,
    speed: 0.7 + Math.random() * 0.6,
    phase: Math.random() * Math.PI * 2,
    pulse: 1.2 + Math.random() * 1.8,
    ignite: i < WORMS * PRE_LIT ? -1 : 0.05 + Math.random() * (IGNITE_END - 0.05),
    size: fore ? 0.3 + Math.random() * 0.15 : 0.14 + Math.random() * 0.2,
    color: Math.random() < 0.12 ? [0.62, 0.82, 1.0] : [0.62 + Math.random() * 0.2, 1.0, 0.78 + Math.random() * 0.14],
  });
}

// Threads: two segments per worm (anchor, mid, tip), one merged line drawing, plus a mirrored
// copy for the reflection.
const threadPos = new Float32Array(WORMS * 4 * 3);
const threadGeo = new THREE.BufferGeometry();
threadGeo.setAttribute('position', new THREE.BufferAttribute(threadPos, 3));
const threads = new THREE.LineSegments(threadGeo, new THREE.LineBasicMaterial({
  color: 0x3f7a6d,
  transparent: true,
  opacity: 0.3,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
}));
scene.add(threads);

const threadMirPos = new Float32Array(WORMS * 4 * 3);
const threadMirGeo = new THREE.BufferGeometry();
threadMirGeo.setAttribute('position', new THREE.BufferAttribute(threadMirPos, 3));
const threadMir = new THREE.LineSegments(threadMirGeo, new THREE.LineBasicMaterial({
  color: 0x3f7a6d,
  transparent: true,
  opacity: 0.12,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
}));
scene.add(threadMir);

// Lures: point sprites with per-worm size and glow, plus a mirrored, dimmed copy.
function lureMaterial(dim) {
  return new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 600 }, uDim: { value: dim } },
    vertexShader: `
      uniform float uScale;
      uniform float uDim;
      attribute float aSize;
      attribute float aGlow;
      varying float vGlow;
      varying vec3 vColor;
      void main() {
        vColor = color;
        vGlow = aGlow * uDim;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uScale / max(0.1, -mv.z);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying float vGlow;
      varying vec3 vColor;
      void main() {
        float r = length(gl_PointCoord - vec2(0.5));
        float halo = smoothstep(0.5, 0.03, r);
        float core = smoothstep(0.16, 0.0, r);
        vec3 col = vColor * (halo * 0.8 + core * 2.4) * vGlow;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    vertexColors: true,
  });
}
const lurePos = new Float32Array(WORMS * 3);
const lureSize = new Float32Array(WORMS);
const lureGlow = new Float32Array(WORMS);
const lureCol = new Float32Array(WORMS * 3);
const mirPos = new Float32Array(WORMS * 3);
const mirSize = new Float32Array(WORMS);
const mirGlow = new Float32Array(WORMS);
const mirCol = new Float32Array(WORMS * 3);
for (let i = 0; i < WORMS; i++) {
  const w = worms[i];
  lureCol[i * 3] = w.color[0];
  lureCol[i * 3 + 1] = w.color[1];
  lureCol[i * 3 + 2] = w.color[2];
  mirCol[i * 3] = w.color[0];
  mirCol[i * 3 + 1] = w.color[1];
  mirCol[i * 3 + 2] = w.color[2];
  lureSize[i] = w.size;
  mirSize[i] = w.size * 1.25;
}
function lureCloud(pos, size, glow, col, mat) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aGlow', new THREE.BufferAttribute(glow, 1));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return new THREE.Points(geo, mat);
}
const lures = lureCloud(lurePos, lureSize, lureGlow, lureCol, lureMaterial(1));
const mirrors = lureCloud(mirPos, mirSize, mirGlow, mirCol, lureMaterial(0.32));
scene.add(lures, mirrors);

// Dust motes drifting through the dark.
const DUST = 90;
const dustPos = new Float32Array(DUST * 3);
const dustBase = [];
for (let i = 0; i < DUST; i++) {
  dustBase.push([(Math.random() - 0.5) * 13, 0.3 + Math.random() * 2.6, (Math.random() - 0.5) * 4]);
}
const dustGeo = new THREE.BufferGeometry();
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
  map: glowTexture(),
  color: 0x7fbfae,
  size: 0.035,
  transparent: true,
  opacity: 0.3,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  sizeAttenuation: true,
}));
scene.add(dust);

// --- Clockwork --------------------------------------------------------------------------------
function windAt(t) {
  let w = 0.22 * Math.sin(t * 0.42) + 0.12 * Math.sin(t * 1.3 + 2.0);
  for (const g of GUSTS) {
    const d = (t - g) / 0.62;
    w += 1.5 * Math.exp(-(d * d));
  }
  return w;
}

const clock = new THREE.Clock();
let hudTick = 0;
function render() {
  const t = clock.getElapsedTime();
  const wind = windAt(t);
  let lit = 0;

  for (let i = 0; i < WORMS; i++) {
    const w = worms[i];
    const sway = wind * w.len * w.len * 0.035 * Math.sin(t * w.speed + w.phase + w.ax * 0.55);
    const swayZ = wind * w.len * w.len * 0.012 * Math.sin(t * w.speed * 0.8 + w.phase * 1.7);
    const tipX = w.ax + sway;
    const tipY = w.ay - w.len;
    const tipZ = w.az + swayZ;
    const midX = (w.ax + tipX) / 2 + sway * 0.6;
    const midY = w.ay - w.len / 2;
    const midZ = (w.az + tipZ) / 2 + swayZ * 0.6;
    const o = i * 12;
    threadPos[o] = w.ax; threadPos[o + 1] = w.ay; threadPos[o + 2] = w.az;
    threadPos[o + 3] = midX; threadPos[o + 4] = midY; threadPos[o + 5] = midZ;
    threadPos[o + 6] = midX; threadPos[o + 7] = midY; threadPos[o + 8] = midZ;
    threadPos[o + 9] = tipX; threadPos[o + 10] = tipY; threadPos[o + 11] = tipZ;
    const mo = i * 12;
    const rip = Math.sin(t * 1.8 + w.phase) * 0.05 * (0.5 + wind * 0.4);
    const mirY = 2 * WATER_Y - tipY;
    const mirMidY = 2 * WATER_Y - midY;
    threadMirPos[mo] = w.ax; threadMirPos[mo + 1] = 2 * WATER_Y - w.ay; threadMirPos[mo + 2] = w.az;
    threadMirPos[mo + 3] = midX + rip; threadMirPos[mo + 4] = mirMidY; threadMirPos[mo + 5] = midZ;
    threadMirPos[mo + 6] = midX + rip; threadMirPos[mo + 7] = mirMidY; threadMirPos[mo + 8] = midZ;
    threadMirPos[mo + 9] = tipX + rip * 2; threadMirPos[mo + 10] = mirY; threadMirPos[mo + 11] = tipZ;

    let ig = 1;
    if (w.ignite >= 0) {
      if (t < w.ignite) ig = 0;
      else ig = Math.min(1, (t - w.ignite) / 0.4);
    }
    if (ig > 0) lit++;
    const pop = w.ignite >= 0 && t > w.ignite ? 1 + 1.1 * Math.exp(-(t - w.ignite) * 3.5) : 1;
    const pulse = 0.74 + 0.26 * Math.sin(t * w.pulse + w.phase * 3.0);
    const glow = ig * pop * pulse;
    lureGlow[i] = glow;
    mirGlow[i] = glow * 0.85;
    lurePos[i * 3] = tipX; lurePos[i * 3 + 1] = tipY; lurePos[i * 3 + 2] = tipZ;
    mirPos[i * 3] = tipX + rip * 2; mirPos[i * 3 + 1] = mirY; mirPos[i * 3 + 2] = tipZ;
  }
  threadGeo.attributes.position.needsUpdate = true;
  threadMirGeo.attributes.position.needsUpdate = true;
  lures.geometry.attributes.aGlow.needsUpdate = true;
  lures.geometry.attributes.position.needsUpdate = true;
  mirrors.geometry.attributes.aGlow.needsUpdate = true;
  mirrors.geometry.attributes.position.needsUpdate = true;

  for (let i = 0; i < DUST; i++) {
    const b = dustBase[i];
    dustPos[i * 3] = b[0] + Math.sin(t * 0.13 + i * 1.7) * 0.4;
    dustPos[i * 3 + 1] = b[1] + Math.sin(t * 0.2 + i) * 0.3;
    dustPos[i * 3 + 2] = b[2];
  }
  dustGeo.attributes.position.needsUpdate = true;
  waterMat.uniforms.uTime.value = t;

  hudTick++;
  if (hudTick % 10 === 0) {
    litEl.textContent = `${String(lit).padStart(3, '0')} / ${WORMS}`;
    windEl.textContent = Math.abs(wind).toFixed(2) + ' m/s';
  }

  renderer.render(scene, camera);
}

function syncScale() {
  const scale = renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)));
  lures.material.uniforms.uScale.value = scale;
  mirrors.material.uniforms.uScale.value = scale;
}
render();
renderer.setAnimationLoop(render);
syncScale();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  syncScale();
});
