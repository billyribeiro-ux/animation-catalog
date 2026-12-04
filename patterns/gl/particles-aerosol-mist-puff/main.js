/**
 * Aerosol mist puff.
 *
 * A press anywhere aims the studio nozzle at the pointer and fires one burst: a cone of fine
 * mist puffs ejected over half a second, each with an exit velocity along the cone, air drag,
 * a slow sink, and a turbulent drift field. Puffs expand as they age and evaporate by the end
 * of their life. A pool of particles recycles oldest-first so repeated clicks overlap, and a
 * thin backlit haze always drifts through the frame so the scene never sits empty.
 */
import * as THREE from 'three';

// --- Tunables --------------------------------------------------------------------------------
const POOL = 2600; // recycled mist particles
const BURST_PARTICLES = 1500; // puffs released per press
const BURST_DURATION = 0.55; // seconds of emission per press
const CONE_SPREAD = 0.34; // half-angle of the spray cone, radians
const EXIT_SPEED = 11.0; // mean muzzle velocity, world units per second
const DRAG = 2.1; // 1/s air drag on a puff
const SINK = -0.9; // gentle gravity on cooled mist
const TURBULENCE = 1.9; // strength of the drift field
const GROWTH = 2.2; // how much a puff expands per second of age
const LIFE_MIN = 1.5; // shortest puff life, seconds
const LIFE_MAX = 2.7; // longest puff life
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const aliveOut = document.querySelector('[data-alive]');
const burstsOut = document.querySelector('[data-bursts]');
const psiOut = document.querySelector('[data-psi]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#101317');

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, -0.6, 16);
camera.lookAt(0, -0.6, 0);

// Studio backdrop: a soft gradient with a rim glow behind the nozzle.
const backdrop = new THREE.Mesh(
  new THREE.PlaneGeometry(70, 44),
  new THREE.ShaderMaterial({
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vec3 top = vec3(0.13, 0.15, 0.18);
        vec3 bottom = vec3(0.05, 0.06, 0.07);
        vec3 col = mix(bottom, top, vUv.y);
        float rim = 1.0 - smoothstep(0.0, 0.75, distance(vUv, vec2(0.5, 0.42)));
        col += vec3(0.07, 0.11, 0.13) * rim;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
backdrop.position.set(0, 0, -11);
scene.add(backdrop);
scene.add(new THREE.HemisphereLight('#39424c', '#0b0d10', 0.7));
const rimLight = new THREE.DirectionalLight('#7fb2c4', 0.7);
rimLight.position.set(-7, 6, -6);
scene.add(rimLight);
const fillLight = new THREE.DirectionalLight('#e8eef2', 0.5);
fillLight.position.set(6, 8, 9);
scene.add(fillLight);

// The can: matte body, label band, and a nozzle tip the mist fires from.
const can = new THREE.Group();
const body = new THREE.Mesh(
  new THREE.CylinderGeometry(0.62, 0.62, 2.6, 26),
  new THREE.MeshStandardMaterial({ color: 0x2b3238, roughness: 0.45, metalness: 0.35 })
);
body.position.y = -1.55;
can.add(body);
const band = new THREE.Mesh(
  new THREE.CylinderGeometry(0.63, 0.63, 0.7, 26),
  new THREE.MeshStandardMaterial({ color: 0x4d5a63, roughness: 0.4, metalness: 0.3 })
);
band.position.y = -1.35;
can.add(band);
const shoulder = new THREE.Mesh(
  new THREE.CylinderGeometry(0.2, 0.6, 0.42, 26),
  new THREE.MeshStandardMaterial({ color: 0x39424a, roughness: 0.5, metalness: 0.4 })
);
shoulder.position.y = -0.02;
can.add(shoulder);
const cap = new THREE.Mesh(
  new THREE.CylinderGeometry(0.21, 0.21, 0.3, 20),
  new THREE.MeshStandardMaterial({ color: 0x1b2024, roughness: 0.6 })
);
cap.position.y = 0.24;
can.add(cap);
const tip = new THREE.Mesh(
  new THREE.CylinderGeometry(0.055, 0.055, 0.16, 12),
  new THREE.MeshStandardMaterial({ color: 0xd8dee2, roughness: 0.4 })
);
tip.position.set(0.1, 0.42, 0);
can.add(tip);
can.position.set(0, -6.9, 0);
scene.add(can);
const TIP = new THREE.Vector3(0.1, -6.48, 0);

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.3, 'rgba(255,255,255,0.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// Mist pool: position plus aInfo (size, alpha) rewritten each frame.
const positions = new Float32Array(POOL * 3);
const info = new Float32Array(POOL * 2); // x size, y alpha
const vel = new Float32Array(POOL * 3);
const age = new Float32Array(POOL);
const life = new Float32Array(POOL);
const size0 = new Float32Array(POOL);
const seed = new Float32Array(POOL);
for (let i = 0; i < POOL; i++) life[i] = -1; // dead until first burst
const mistGeo = new THREE.BufferGeometry();
mistGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
mistGeo.setAttribute('aInfo', new THREE.BufferAttribute(info, 2).setUsage(THREE.DynamicDrawUsage));
const mistMat = new THREE.ShaderMaterial({
  uniforms: { uScale: { value: 1 }, uMap: { value: glowTexture() } },
  vertexShader: /* glsl */ `
    attribute vec2 aInfo; // x size, y alpha
    uniform float uScale;
    varying float vA;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = aInfo.x * uScale / max(1.0, -mv.z);
      gl_Position = projectionMatrix * mv;
      vA = aInfo.y;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uMap;
    varying float vA;
    void main() {
      vec4 t = texture2D(uMap, gl_PointCoord);
      gl_FragColor = vec4(vec3(0.72, 0.84, 0.9), t.a * vA);
    }
  `,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});
const mist = new THREE.Points(mistGeo, mistMat);
mist.frustumCulled = false;
mist.renderOrder = 5;
scene.add(mist);
const setScale = () => {
  mistMat.uniforms.uScale.value = (renderer.domElement.height * 0.5) / Math.tan((camera.fov * Math.PI) / 360);
};
setScale();

// Permanent backlit haze so the frame never sits empty between bursts.
const HAZE = 70;
const hazeBase = new Float32Array(HAZE * 3);
const hazePos = new Float32Array(HAZE * 3);
const hazeSeed = new Float32Array(HAZE);
for (let i = 0; i < HAZE; i++) {
  hazeBase[i * 3] = (Math.random() * 2 - 1) * 8;
  hazeBase[i * 3 + 1] = -6 + Math.random() * 11;
  hazeBase[i * 3 + 2] = -3 + Math.random() * 5;
  hazeSeed[i] = Math.random() * Math.PI * 2;
}
const hazeGeo = new THREE.BufferGeometry();
hazeGeo.setAttribute('position', new THREE.BufferAttribute(hazePos, 3).setUsage(THREE.DynamicDrawUsage));
hazeGeo.setAttribute('aInfo', new THREE.BufferAttribute(new Float32Array(HAZE * 2), 2).setUsage(THREE.DynamicDrawUsage));
const hazeMat = mistMat.clone();
hazeMat.uniforms.uScale = { value: mistMat.uniforms.uScale.value };
const haze = new THREE.Points(hazeGeo, hazeMat);
haze.frustumCulled = false;
haze.renderOrder = 4;
scene.add(haze);

// Press → burst aimed at the pointer.
const aim = new THREE.Vector3(0, 1, 0);
const ndc = new THREE.Vector2();
const ray = new THREE.Raycaster();
const planeZ = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
const hit = new THREE.Vector3();
let burstUntil = -1;
let emitCursor = 0;
let bursts = 0;
let recoil = 0;
let pressure = 8.2;
const scratch = new THREE.Vector3();
window.addEventListener('pointerdown', (event) => {
  ndc.set((event.clientX / window.innerWidth) * 2 - 1, -(event.clientY / window.innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  let target;
  if (ray.ray.intersectPlane(planeZ, hit)) target = hit;
  else target = new THREE.Vector3(0, 0, 0);
  aim.copy(target).sub(TIP).normalize();
  aim.y = Math.max(aim.y, 0.15);
  aim.normalize();
  burstUntil = 1e9; // marker; real value set on the next frame's clock
  bursts++;
  recoil = 1;
  pressure = Math.max(6.4, pressure - 0.35);
});
const spawn = (tNow) => {
  for (let n = 0; n < BURST_PARTICLES; n++) {
    const i = emitCursor;
    emitCursor = (emitCursor + 1) % POOL;
    // A direction inside the cone around the aim axis.
    scratch.set(
      aim.x + (Math.random() - 0.5) * CONE_SPREAD * 2,
      aim.y + (Math.random() - 0.5) * CONE_SPREAD * 2,
      aim.z + (Math.random() - 0.5) * CONE_SPREAD * 2
    ).normalize();
    const sp = EXIT_SPEED * (0.45 + Math.random() * 0.85);
    positions[i * 3] = TIP.x + (Math.random() - 0.5) * 0.08;
    positions[i * 3 + 1] = TIP.y + (Math.random() - 0.5) * 0.08;
    positions[i * 3 + 2] = TIP.z + (Math.random() - 0.5) * 0.08;
    vel[i * 3] = scratch.x * sp;
    vel[i * 3 + 1] = scratch.y * sp;
    vel[i * 3 + 2] = scratch.z * sp;
    age[i] = -Math.random() * BURST_DURATION; // staggered release within the burst
    life[i] = LIFE_MIN + Math.random() * (LIFE_MAX - LIFE_MIN);
    size0[i] = 0.07 + Math.random() * 0.11;
    seed[i] = Math.random() * 10;
    info[i * 2] = 0;
    info[i * 2 + 1] = 0;
  }
};

let tPrev = 0;
let tNow = 0;
renderer.setAnimationLoop((ms) => {
  tNow = ms / 1000;
  const dt = Math.min(0.05, Math.max(0.001, tNow - tPrev));
  tPrev = tNow;

  // A press arms the burst; the staggered negative ages release the cone over BURST_DURATION.
  if (burstUntil === 1e9) {
    burstUntil = tNow + BURST_DURATION;
    spawn(tNow);
  }
  recoil *= Math.exp(-dt * 6);
  can.scale.set(1 + recoil * 0.06, 1 - recoil * 0.12, 1 + recoil * 0.06);
  pressure += (8.2 - pressure) * dt * 0.3;
  psiOut.textContent = pressure.toFixed(1) + ' bar';
  burstsOut.textContent = String(bursts);

  let alive = 0;
  const dragF = Math.exp(-dt * DRAG);
  for (let i = 0; i < POOL; i++) {
    if (life[i] < 0) {
      info[i * 2 + 1] = 0;
      continue;
    }
    age[i] += dt;
    if (age[i] < 0) continue; // staggered, not yet released
    if (age[i] >= life[i]) {
      life[i] = -1;
      info[i * 2 + 1] = 0;
      continue;
    }
    alive++;
    let vx = vel[i * 3] * dragF;
    let vy = vel[i * 3 + 1] * dragF;
    let vz = vel[i * 3 + 2] * dragF;
    const x = positions[i * 3];
    const y = positions[i * 3 + 1];
    const z = positions[i * 3 + 2];
    vx += Math.sin(y * 1.6 + tNow * 1.3 + seed[i]) * TURBULENCE * dt;
    vy += (Math.sin(x * 1.2 - tNow * 1.1 + seed[i] * 2.0) * 0.5 + SINK) * dt;
    vz += Math.sin(z * 1.8 + x * 0.7 + tNow * 0.9 + seed[i]) * TURBULENCE * dt * 0.5;
    vel[i * 3] = vx;
    vel[i * 3 + 1] = vy;
    vel[i * 3 + 2] = vz;
    positions[i * 3] = x + vx * dt;
    positions[i * 3 + 1] = y + vy * dt;
    positions[i * 3 + 2] = z + vz * dt;
    const lifeF = age[i] / life[i];
    const fadeIn = Math.min(1, age[i] / 0.09);
    const fadeOut = 1 - lifeF;
    info[i * 2] = size0[i] * (1 + age[i] * GROWTH);
    info[i * 2 + 1] = fadeIn * fadeOut * fadeOut * 0.32;
  }
  mistGeo.attributes.position.needsUpdate = true;
  mistGeo.attributes.aInfo.needsUpdate = true;
  aliveOut.textContent = String(alive);

  // The haze drifts on its own slow loops.
  for (let i = 0; i < HAZE; i++) {
    const s = hazeSeed[i];
    hazePos[i * 3] = hazeBase[i * 3] + Math.sin(tNow * 0.14 + s) * 1.6;
    hazePos[i * 3 + 1] = hazeBase[i * 3 + 1] + Math.sin(tNow * 0.11 + s * 2.0) * 0.9;
    hazePos[i * 3 + 2] = hazeBase[i * 3 + 2] + Math.cos(tNow * 0.09 + s) * 1.1;
    hazeGeo.attributes.aInfo.array[i * 2] = 1.3 + (s % 1) * 1.4;
    hazeGeo.attributes.aInfo.array[i * 2 + 1] = 0.05 + 0.03 * Math.sin(tNow * 0.4 + s * 3.0);
  }
  hazeGeo.attributes.position.needsUpdate = true;
  hazeGeo.attributes.aInfo.needsUpdate = true;

  renderer.render(scene, camera);
});
renderer.render(scene, camera); // one synchronous frame so the first capture is never blank

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  setScale();
  hazeMat.uniforms.uScale.value = mistMat.uniforms.uScale.value;
});
