/**
 * Rocket ascent with stage separation, scrubbed by scroll. One timeline maps the scroll to a
 * single progress value; everything in the scene — altitude, exhaust density, sky, stars,
 * separation, captions — is computed from that progress every frame. Exhaust is a recycled
 * pool of 9000 point sprites emitted from the nozzle and left behind in world space, so the
 * plume thickens through max-Q, dies at meco, and the booster sheds with cold-gas puffs.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the scene lags behind the scroll
const ALT_MAX = 118; // kilometres at the end of the scroll
const ALT_SCALE = 0.14; // world units per kilometre
const SEP_START = 0.62; // scroll progress where the booster lets go
const SEP_END = 0.8; // scroll progress where separation is fully played out
const P_COUNT = 9000; // exhaust particle pool
const EXHAUST_RATE = 880; // particles per second at max-Q
const PAD_Y = 0.3; // world height of the launch pad
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const teleEl = document.querySelector('[data-tele]');
const fillEl = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#8fb4d6');
scene.fog = new THREE.FogExp2(0x8fb4d6, 0.01);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 200);

scene.add(new THREE.HemisphereLight(0x9db8d8, 0x5a4a3a, 0.55));
const sun = new THREE.DirectionalLight(0xfff2df, 1.6);
sun.position.set(6, 8, 6);
scene.add(sun);

// --- Rocket -----------------------------------------------------------------------------------
const bodyMat = new THREE.MeshStandardMaterial({ color: 0xe9e7e2, roughness: 0.38, metalness: 0.12 });
const darkMat = new THREE.MeshStandardMaterial({ color: 0x171a20, roughness: 0.5, metalness: 0.3 });
const accentMat = new THREE.MeshStandardMaterial({ color: 0xff6a2a, roughness: 0.45, metalness: 0.1 });
const rocketGrp = new THREE.Group();
const boosterGrp = new THREE.Group();
const upperGrp = new THREE.Group();
rocketGrp.add(boosterGrp, upperGrp);
scene.add(rocketGrp);

const booster = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.58, 4.2, 20), bodyMat);
booster.position.y = 2.1;
boosterGrp.add(booster);
const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.66, 0.35, 20), darkMat);
skirt.position.y = 0.17;
boosterGrp.add(skirt);
const interstage = new THREE.Mesh(new THREE.CylinderGeometry(0.555, 0.555, 0.5, 20), darkMat);
interstage.position.y = 4.45;
boosterGrp.add(interstage);
for (const [x, z] of [[0.3, 0.3], [-0.3, 0.3], [0.3, -0.3], [-0.3, -0.3]]) {
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.13, 0.4, 12), darkMat);
  nozzle.position.set(x, -0.1, z);
  boosterGrp.add(nozzle);
}
const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 2.9, 20), bodyMat);
upper.position.y = 6.15;
upperGrp.add(upper);
const band = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.2, 20), accentMat);
band.position.y = 4.82;
upperGrp.add(band);
const nose = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.8, 20), bodyMat);
nose.position.y = 8.5;
upperGrp.add(nose);
const tip = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), accentMat);
tip.position.y = 9.42;
upperGrp.add(tip);
const upperNozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.3, 12), darkMat);
upperNozzle.position.y = 4.62;
upperGrp.add(upperNozzle);
const upperFlame = new THREE.Mesh(
  new THREE.ConeGeometry(0.17, 1.1, 12),
  new THREE.MeshBasicMaterial({ color: 0x7ab8ff, transparent: true, opacity: 0.85 })
);
upperFlame.rotation.x = Math.PI;
upperFlame.position.y = 4.0;
upperFlame.scale.setScalar(0.001);
upperGrp.add(upperFlame);

// --- Pad and ground ---------------------------------------------------------------------------
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(80, 80),
  new THREE.MeshStandardMaterial({ color: 0x5a616b, roughness: 0.95 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);
const padTop = new THREE.Mesh(
  new THREE.BoxGeometry(3.4, 0.3, 3.4),
  new THREE.MeshStandardMaterial({ color: 0x8f939b, roughness: 0.8 })
);
padTop.position.y = 0.15;
scene.add(padTop);
const mast = new THREE.Mesh(
  new THREE.BoxGeometry(0.42, 7.6, 0.42),
  new THREE.MeshStandardMaterial({ color: 0x3a3f47, roughness: 0.6, metalness: 0.4 })
);
mast.position.set(-2.0, 4.1, -0.6);
scene.add(mast);
const mastArm = new THREE.Mesh(
  new THREE.BoxGeometry(1.6, 0.16, 0.3),
  new THREE.MeshStandardMaterial({ color: 0x3a3f47, roughness: 0.6, metalness: 0.4 })
);
mastArm.position.set(-1.2, 6.6, -0.6);
scene.add(mastArm);

// --- Exhaust particles ------------------------------------------------------------------------
const exhaustGeo = new THREE.BufferGeometry();
const ePos = new Float32Array(P_COUNT * 3);
const eColor = new Float32Array(P_COUNT * 3);
const eSize = new Float32Array(P_COUNT);
const eAlpha = new Float32Array(P_COUNT);
const eVel = new Float32Array(P_COUNT * 3);
const eLife = new Float32Array(P_COUNT);
const eMaxLife = new Float32Array(P_COUNT);
const eSize0 = new Float32Array(P_COUNT);
const eKind = new Uint8Array(P_COUNT); // 0 main plume, 1 vacuum engine, 2 separation puff
exhaustGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3).setUsage(THREE.DynamicDrawUsage));
exhaustGeo.setAttribute('aColor', new THREE.BufferAttribute(eColor, 3).setUsage(THREE.DynamicDrawUsage));
exhaustGeo.setAttribute('aSize', new THREE.BufferAttribute(eSize, 1).setUsage(THREE.DynamicDrawUsage));
exhaustGeo.setAttribute('aAlpha', new THREE.BufferAttribute(eAlpha, 1).setUsage(THREE.DynamicDrawUsage));
const exhaustMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    attribute float aSize;
    attribute float aAlpha;
    attribute vec3 aColor;
    varying float vA;
    varying vec3 vC;
    void main() {
      vA = aAlpha;
      vC = aColor;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = aSize * (300.0 / -mv.z);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vA;
    varying vec3 vC;
    void main() {
      float d = length(gl_PointCoord - vec2(0.5));
      float a = smoothstep(0.5, 0.06, d) * vA;
      gl_FragColor = vec4(vC * a, a);
    }
  `,
});
const exhaust = new THREE.Points(exhaustGeo, exhaustMat);
exhaust.frustumCulled = false;
scene.add(exhaust);

let cursor = 0;
let spawnAcc = 0;

function spawn(x, y, z, vx, vy, vz, life, size, kind) {
  const i = cursor;
  cursor = (cursor + 1) % P_COUNT;
  ePos[i * 3] = x;
  ePos[i * 3 + 1] = y;
  ePos[i * 3 + 2] = z;
  eVel[i * 3] = vx;
  eVel[i * 3 + 1] = vy;
  eVel[i * 3 + 2] = vz;
  eLife[i] = life;
  eMaxLife[i] = life;
  eSize0[i] = size;
  eSize[i] = size;
  eAlpha[i] = 0;
  eKind[i] = kind;
}

const fireA = new THREE.Color(1.0, 0.88, 0.55);
const fireB = new THREE.Color(1.0, 0.5, 0.16);
const smokeCol = new THREE.Color(0.38, 0.35, 0.33);
const vacCol = new THREE.Color(0.62, 0.76, 1.0);
const puffCol = new THREE.Color(0.72, 0.74, 0.78);
const tmpCol = new THREE.Color();

function updateExhaust(dt) {
  for (let i = 0; i < P_COUNT; i++) {
    if (eLife[i] <= 0) {
      eAlpha[i] = 0;
      continue;
    }
    eLife[i] -= dt;
    const age = 1 - Math.max(0, eLife[i]) / eMaxLife[i];
    const drag = Math.exp(-1.7 * dt);
    eVel[i * 3] *= drag;
    eVel[i * 3 + 1] *= drag;
    eVel[i * 3 + 2] *= drag;
    ePos[i * 3] += eVel[i * 3] * dt;
    ePos[i * 3 + 1] += eVel[i * 3 + 1] * dt;
    ePos[i * 3 + 2] += eVel[i * 3 + 2] * dt;
    const fadeIn = Math.min(1, age / 0.08);
    eAlpha[i] = fadeIn * (1 - age) * (eKind[i] === 0 ? 0.5 : eKind[i] === 1 ? 0.7 : 0.34);
    eSize[i] = eSize0[i] * (1 + age * 2.8);
    if (eKind[i] === 0) {
      const mix = Math.min(1, Math.max(0, (age - 0.25) / 0.5));
      tmpCol.copy(fireA).lerp(fireB, Math.min(1, age / 0.3)).lerp(smokeCol, mix);
    } else if (eKind[i] === 1) {
      tmpCol.copy(vacCol);
    } else {
      tmpCol.copy(puffCol);
    }
    eColor[i * 3] = tmpCol.r;
    eColor[i * 3 + 1] = tmpCol.g;
    eColor[i * 3 + 2] = tmpCol.b;
  }
  exhaustGeo.attributes.position.needsUpdate = true;
  exhaustGeo.attributes.aColor.needsUpdate = true;
  exhaustGeo.attributes.aSize.needsUpdate = true;
  exhaustGeo.attributes.aAlpha.needsUpdate = true;
}

// --- Stars and clouds -------------------------------------------------------------------------
const starGeo = new THREE.BufferGeometry();
const starPos = new Float32Array(1600 * 3);
for (let i = 0; i < 1600; i++) {
  const v = new THREE.Vector3().randomDirection().multiplyScalar(70 + Math.random() * 20);
  starPos[i * 3] = v.x;
  starPos[i * 3 + 1] = Math.abs(v.y);
  starPos[i * 3 + 2] = v.z;
}
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
const starMat = new THREE.PointsMaterial({ color: 0xcfd8ff, size: 0.3, sizeAttenuation: true, transparent: true, opacity: 0 });
const stars = new THREE.Points(starGeo, starMat);
stars.frustumCulled = false;
scene.add(stars);

function cloudTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}
const cloudTex = cloudTexture();
const clouds = [];
for (let i = 0; i < 7; i++) {
  const cloud = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6 + Math.random() * 2.6, 1.6 + Math.random() * 1.4),
    new THREE.MeshBasicMaterial({ map: cloudTex, transparent: true, opacity: 0, depthWrite: false })
  );
  cloud.position.set((Math.random() - 0.5) * 12, 1.5 + Math.random() * 9, -3 - Math.random() * 4.5);
  cloud.userData.base = 0.3 + Math.random() * 0.28;
  scene.add(cloud);
  clouds.push(cloud);
}

// --- Scroll drive -----------------------------------------------------------------------------
const flight = { p: 0 };
const dayCol = new THREE.Color('#8fb4d6');
const spaceCol = new THREE.Color('#050a18');
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

gsap.set(captions, { autoAlpha: 0 });
gsap.set(captions[0], { autoAlpha: 1 }); // the lift-off caption is on screen from the first frame
const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      const alt = 0.02 + ALT_MAX * Math.pow(p, 1.3);
      const tPlus = Math.round(p * 165);
      const mm = String(Math.floor(tPlus / 60)).padStart(2, '0');
      const ss = String(tPlus % 60).padStart(2, '0');
      teleEl.textContent = `T+${mm}:${ss} · ALT ${alt.toFixed(1).padStart(5, '0')} KM · M ${(p * 5.6).toFixed(1)}`;
      gsap.set(fillEl, { scaleX: p });
    },
  },
});
timeline.to(flight, { p: 1, ease: 'none', duration: 1 }, 0);
timeline.to(captions[0], { autoAlpha: 0, yPercent: -10, duration: 0.07, ease: 'power2.in' }, 0.3);
timeline.fromTo(captions[1], { autoAlpha: 0, yPercent: 14 }, { autoAlpha: 1, yPercent: 0, duration: 0.08, ease: 'power2.out' }, 0.44);
timeline.to(captions[1], { autoAlpha: 0, yPercent: -10, duration: 0.07, ease: 'power2.in' }, 0.66);
timeline.fromTo(captions[2], { autoAlpha: 0, yPercent: 14 }, { autoAlpha: 1, yPercent: 0, duration: 0.08, ease: 'power2.out' }, 0.82);

// --- Frame ------------------------------------------------------------------------------------
function applyProgress(p, t, dt) {
  const worldY = PAD_Y + (0.02 + ALT_MAX * Math.pow(p, 1.3)) * ALT_SCALE;
  rocketGrp.position.y = worldY;

  // Separation: the booster falls behind and tumbles, the upper stage lights its engine.
  const sep = smooth(SEP_START, SEP_END, p);
  boosterGrp.position.y = -sep * 3.2;
  boosterGrp.position.x = -sep * 1.4;
  boosterGrp.rotation.z = sep * 0.55;
  boosterGrp.rotation.x = sep * 0.2;
  const flame = smooth(0.66, 0.74, p);
  upperFlame.scale.set(0.4 + 0.6 * flame, Math.max(0.001, flame), 0.4 + 0.6 * flame);

  // Sky, fog, stars, clouds.
  const skyMix = smooth(0.18, 0.72, p);
  scene.background.copy(dayCol).lerp(spaceCol, skyMix);
  scene.fog.color.copy(scene.background);
  scene.fog.density = 0.01 * (1 - smooth(0.3, 0.6, p));
  starMat.opacity = smooth(0.35, 0.75, p) * 0.9;
  const cloudFade = 1 - smooth(0.45, 0.75, p);
  for (const cloud of clouds) cloud.material.opacity = cloud.userData.base * cloudFade;
  sun.position.set(6 - 2 * p, 8 - 4 * p, 6 + p);

  // Exhaust spawning. Main plume: already lit on the pad, thick through max-Q, cut at meco.
  const ignition = smooth(-0.04, 0.01, p);
  const atmoThick = 1 - smooth(0.55, 0.85, p);
  const mecoCut = 1 - smooth(0.55, 0.62, p);
  const spread = 0.5 + 1.3 * smooth(0.45, 0.9, p);
  const mainRate = ignition * mecoCut * (240 + EXHAUST_RATE * atmoThick);
  const vacRate = smooth(0.66, 0.74, p) * 150;
  const puffRate = p > SEP_START && p < SEP_START + 0.1 ? 420 : 0;
  spawnAcc += (mainRate + vacRate + puffRate) * dt;
  let budget = 220;
  const baseY = worldY + boosterGrp.position.y;
  while (spawnAcc >= 1 && budget > 0) {
    spawnAcc -= 1;
    budget--;
    if (puffRate > 0 && Math.random() < puffRate / (mainRate + vacRate + puffRate)) {
      const a = Math.random() * Math.PI * 2;
      spawn(
        Math.cos(a) * 0.56, worldY + 4.45, Math.sin(a) * 0.56,
        Math.cos(a) * (1.2 + Math.random()), 0.2 + Math.random() * 0.6, Math.sin(a) * (1.2 + Math.random()),
        0.7 + Math.random() * 0.5, 0.3 + Math.random() * 0.3, 2
      );
    } else if (p > 0.64 && Math.random() < vacRate / (vacRate + mainRate + 1e-6) + 0.2) {
      spawn(
        (Math.random() - 0.5) * 0.16, worldY + 4.5, (Math.random() - 0.5) * 0.16,
        (Math.random() - 0.5) * 0.5, -2.2 - Math.random() * 1.4, (Math.random() - 0.5) * 0.5,
        0.45 + Math.random() * 0.4, 0.2 + Math.random() * 0.22, 1
      );
    } else {
      const a = Math.random() * Math.PI * 2;
      const r = 0.22 + Math.random() * 0.2;
      spawn(
        Math.cos(a) * r * 1.4, baseY - 0.2, Math.sin(a) * r * 1.4,
        Math.cos(a) * spread * (0.3 + Math.random()), -2.4 - Math.random() * 1.8, Math.sin(a) * spread * (0.3 + Math.random()),
        0.6 + Math.random() * 0.9, 0.24 + Math.random() * 0.34, 0
      );
    }
  }

  // Camera: a slow crane that stays with the rocket, below it early, level later.
  camera.position.set(
    5.2 - 2.8 * p + Math.sin(t * 0.13) * 0.3,
    worldY - 2.2 + 3.8 * p,
    12.5 + p
  );
  camera.lookAt(0, worldY + 4.4 - sep * 1.2, 0);
}

updateExhaust(0);
applyProgress(0, 0, 0);
renderer.render(scene, camera);

let prev = performance.now() / 1000;
function frameLoop() {
  const now = performance.now() / 1000;
  const dt = Math.min(0.05, now - prev);
  prev = now;
  applyProgress(flight.p, now, dt);
  updateExhaust(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
