/**
 * Comet with two tails. The nucleus rides an eccentric orbit whose angular speed rises near
 * periapsis; two particle pools stream off it. Dust particles keep some orbital tangent, get
 * pushed weakly away from the sun and drag, which bends their tail behind the orbit; ion
 * particles are pushed hard and straight away from the sun, which makes a thin blue tail that
 * always points anti-sunward regardless of motion.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SUN_POS = new THREE.Vector3(-7.2, 2.4, -2.5);
const ORBIT_RX = 7.4;
const ORBIT_RY = 2.1;
const ORBIT_RZ = 1.5;
const DUST_COUNT = 5000;
const DUST_RATE = 460; // particles per second
const DUST_LIFE = [3.4, 4.6]; // seconds
const ION_COUNT = 5000;
const ION_RATE = 1400; // particles per second
const ION_LIFE = [0.7, 1.1]; // seconds
const DUST_PUSH = 0.3; // anti-sunward acceleration on dust
const ION_PUSH = 1.7; // anti-sunward acceleration on ions
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readoutRange = document.querySelector('[data-range]');
const readoutAnomaly = document.querySelector('[data-anomaly]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(DPR);
renderer.setClearColor(0x000000, 0);
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = null;

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(1.2, 2.2, 13.5);
camera.lookAt(-1.5, 1.4, 0);

function radialTexture(inner, mid) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.35, mid);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// --- the sun -----------------------------------------------------------------------------------
const sunCore = new THREE.Mesh(
  new THREE.SphereGeometry(1.25, 32, 24),
  new THREE.MeshBasicMaterial({ color: 0xffe3b0, toneMapped: false })
);
sunCore.position.copy(SUN_POS);
scene.add(sunCore);
const corona = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: radialTexture('rgba(255, 226, 170, 0.9)', 'rgba(255, 170, 90, 0.28)'),
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  })
);
corona.scale.setScalar(11);
corona.position.copy(SUN_POS);
scene.add(corona);
const sunHalo = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: radialTexture('rgba(255, 190, 120, 0.28)', 'rgba(255, 150, 80, 0.08)'),
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  })
);
sunHalo.scale.setScalar(24);
sunHalo.position.copy(SUN_POS);
scene.add(sunHalo);

// Backdrop stars.
const starCount = 900;
const starPos = new Float32Array(starCount * 3);
let seed = 3;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let i = 0; i < starCount; i++) {
  starPos[i * 3] = (random() * 2 - 1) * 45;
  starPos[i * 3 + 1] = (random() * 2 - 1) * 26;
  starPos[i * 3 + 2] = -14 - random() * 30;
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
scene.add(
  new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: 0xbcd0ee, size: 0.09, sizeAttenuation: true, transparent: true, opacity: 0.7, depthWrite: false })
  )
);

// --- the nucleus ---------------------------------------------------------------------------------
const nucleus = new THREE.Mesh(
  new THREE.IcosahedronGeometry(0.17, 0),
  new THREE.MeshStandardMaterial({ color: 0x4a4038, roughness: 0.9, flatShading: true })
);
scene.add(nucleus);
const coma = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: radialTexture('rgba(230, 240, 255, 0.85)', 'rgba(160, 200, 255, 0.25)'),
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  })
);
coma.scale.setScalar(1.5);
scene.add(coma);
const nucleusLight = new THREE.PointLight(0x9fb8ff, 6, 6, 2);
scene.add(nucleusLight);
scene.add(new THREE.AmbientLight(0x334455, 0.7));
const sunLight = new THREE.PointLight(0xffd9a0, 300, 80, 2);
sunLight.position.copy(SUN_POS);
scene.add(sunLight);

// --- particle systems ------------------------------------------------------------------------------
function makeParticles(count, color) {
  const geo = new THREE.BufferGeometry();
  const position = new Float32Array(count * 3);
  const aSize = new Float32Array(count);
  const aAlpha = new Float32Array(count);
  const aColor = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    position[i * 3 + 1] = -999; // park offscreen until spawned
    aColor[i * 3] = color.r;
    aColor[i * 3 + 1] = color.g;
    aColor[i * 3 + 2] = color.b;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(position, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(aAlpha, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aColor', new THREE.BufferAttribute(aColor, 3).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: radialTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.4)') } },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aAlpha;
      attribute vec3 aColor;
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        vAlpha = aAlpha;
        vColor = aColor;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * (340.0 / max(1.0, -mv.z));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        float a = texture2D(uMap, gl_PointCoord).a * vAlpha;
        if (a < 0.004) discard;
        gl_FragColor = vec4(vColor, a);
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);
  return { geo, position, aSize, aAlpha, aColor, count, cursor: 0, carry: 0, vel: new Float32Array(count * 3), age: new Float32Array(count).fill(1e9), life: new Float32Array(count).fill(1) };
}

const dustColor = new THREE.Color('#ffe2b8');
const ionColor = new THREE.Color('#8fc4ff');
const dust = makeParticles(DUST_COUNT, dustColor);
const ion = makeParticles(ION_COUNT, ionColor);

function spawn(system, rate, lifeRange, initVel, emitDt) {
  system.carry += rate * emitDt;
  while (system.carry >= 1) {
    system.carry -= 1;
    const i = system.cursor;
    system.cursor = (system.cursor + 1) % system.count;
    system.position[i * 3] = nucleusPos.x + (Math.random() * 2 - 1) * 0.05;
    system.position[i * 3 + 1] = nucleusPos.y + (Math.random() * 2 - 1) * 0.05;
    system.position[i * 3 + 2] = nucleusPos.z + (Math.random() * 2 - 1) * 0.05;
    initVel(i, system.vel);
    system.age[i] = 0;
    system.life[i] = lifeRange[0] + Math.random() * (lifeRange[1] - lifeRange[0]);
  }
}

const nucleusPos = new THREE.Vector3();
const antiSun = new THREE.Vector3();
const tangentV = new THREE.Vector3();
const tmpV = new THREE.Vector3();
let theta = -0.9; // start on final approach: the comet crosses mid-frame within seconds

function orbitPoint(out) {
  out.set(
    SUN_POS.x + Math.cos(theta) * ORBIT_RX,
    SUN_POS.y + Math.sin(theta) * ORBIT_RY,
    SUN_POS.z + Math.sin(theta * 0.8) * ORBIT_RZ
  );
}

function stepSystem(system, dt, push, drag, sizeBase, sizeGrow, colorFade) {
  for (let i = 0; i < system.count; i++) {
    if (system.age[i] >= system.life[i]) {
      if (system.aAlpha[i] !== 0) system.aAlpha[i] = 0;
      continue;
    }
    system.age[i] += dt;
    const age = system.age[i];
    if (age >= system.life[i]) {
      system.aAlpha[i] = 0;
      continue;
    }
    const u = age / system.life[i];
    // accelerate anti-sunward and drag
    system.vel[i * 3] += antiSun.x * push * dt;
    system.vel[i * 3 + 1] += antiSun.y * push * dt;
    system.vel[i * 3 + 2] += antiSun.z * push * dt;
    const damp = 1 - drag * dt;
    system.vel[i * 3] *= damp;
    system.vel[i * 3 + 1] *= damp;
    system.vel[i * 3 + 2] *= damp;
    system.position[i * 3] += system.vel[i * 3] * dt;
    system.position[i * 3 + 1] += system.vel[i * 3 + 1] * dt;
    system.position[i * 3 + 2] += system.vel[i * 3 + 2] * dt;
    const fadeIn = Math.min(1, age / 0.12);
    system.aAlpha[i] = fadeIn * (1 - u) * (1 - u * 0.3);
    system.aSize[i] = sizeBase + u * sizeGrow;
    if (colorFade) {
      const k = u * colorFade;
      system.aColor[i * 3] = dustColor.r * (1 - k) + 0.55 * k;
      system.aColor[i * 3 + 1] = dustColor.g * (1 - k) + 0.52 * k;
      system.aColor[i * 3 + 2] = dustColor.b * (1 - k) + 0.5 * k;
    }
  }
  system.geo.getAttribute('position').needsUpdate = true;
  system.geo.getAttribute('aSize').needsUpdate = true;
  system.geo.getAttribute('aAlpha').needsUpdate = true;
  system.geo.getAttribute('aColor').needsUpdate = true;
}

const clock = new THREE.Clock();

function emitDust(i, vel) {
  vel[i * 3] = tangentV.x * 0.32 + antiSun.x * 0.5 + (Math.random() * 2 - 1) * 0.14;
  vel[i * 3 + 1] = tangentV.y * 0.32 + antiSun.y * 0.5 + (Math.random() * 2 - 1) * 0.14;
  vel[i * 3 + 2] = tangentV.z * 0.32 + antiSun.z * 0.5 + (Math.random() * 2 - 1) * 0.14;
}

function emitIon(i, vel) {
  const s = 2.3 + Math.random() * 0.9;
  vel[i * 3] = antiSun.x * s + (Math.random() * 2 - 1) * 0.18;
  vel[i * 3 + 1] = antiSun.y * s + (Math.random() * 2 - 1) * 0.18;
  vel[i * 3 + 2] = antiSun.z * s + (Math.random() * 2 - 1) * 0.18;
}

function frame() {
  const rawDt = Math.min(clock.getDelta(), 0.3);
  const t = clock.getElapsedTime();

  // eccentric orbit: angular speed rises as the comet falls toward the sun
  orbitPoint(nucleusPos);
  const offset = tmpV.copy(nucleusPos).sub(SUN_POS);
  const dist = offset.length();
  const dTheta = (0.14 + 0.9 * Math.pow(1.6 / dist, 2)) * rawDt;
  theta += dTheta;
  antiSun.copy(offset).divideScalar(Math.max(dist, 1e-4));
  tangentV.set(-Math.sin(theta), Math.cos(theta) * 0.4, Math.cos(theta) * 0.5).normalize();

  nucleus.position.copy(nucleusPos);
  nucleus.rotation.set(t * 0.6, t * 0.9, 0);
  coma.position.copy(nucleusPos);
  coma.scale.setScalar(1.3 + Math.sin(t * 7) * 0.12 + Math.max(0, 1.2 - dist * 0.12));
  nucleusLight.position.copy(nucleusPos);

  spawn(dust, DUST_RATE, DUST_LIFE, emitDust, rawDt);
  spawn(ion, ION_RATE, ION_LIFE, emitIon, rawDt);
  // integrate particle motion in wall-clock sub-steps so slow renderers stay true to time
  const steps = Math.max(1, Math.ceil(rawDt / 0.05));
  const sub = rawDt / steps;
  for (let k = 0; k < steps; k++) {
    stepSystem(dust, sub, DUST_PUSH, 0.16, 0.075, 0.34, 0.8);
    stepSystem(ion, sub, ION_PUSH, 0.02, 0.06, 0.07, 0);
  }

  renderer.render(scene, camera);
  readoutRange.textContent = (dist / ORBIT_RX * 0.94).toFixed(2) + ' AU';
  readoutAnomaly.textContent = String(Math.round(((theta % (Math.PI * 2)) / (Math.PI * 2)) * 360)).padStart(3, '0') + '°';
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Warm the tails: about two seconds of emission already in the air at the first frame.
for (let i = 0; i < 66; i++) {
  orbitPoint(nucleusPos);
  const offset = tmpV.copy(nucleusPos).sub(SUN_POS);
  const dist = offset.length();
  theta += (0.14 + 0.9 * Math.pow(1.6 / dist, 2)) * 0.03;
  antiSun.copy(offset).divideScalar(Math.max(dist, 1e-4));
  tangentV.set(-Math.sin(theta), Math.cos(theta) * 0.4, Math.cos(theta) * 0.5).normalize();
  spawn(dust, DUST_RATE, DUST_LIFE, emitDust, 0.03);
  spawn(ion, ION_RATE, ION_LIFE, emitIon, 0.03);
  stepSystem(dust, 0.03, DUST_PUSH, 0.16, 0.075, 0.34, 0.8);
  stepSystem(ion, 0.03, ION_PUSH, 0.02, 0.06, 0.07, 0);
}

orbitPoint(nucleusPos);
nucleus.position.copy(nucleusPos);
coma.position.copy(nucleusPos);
nucleusLight.position.copy(nucleusPos);
renderer.render(scene, camera); // one synchronous frame before the loop starts
requestAnimationFrame(frame);
