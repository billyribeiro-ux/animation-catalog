/**
 * Roche-limit shredding, scrubbed by scroll.
 *
 * One encounter, driven end to end by a single scrubbed progress value: an intact moon
 * approaches a banded gas giant, crosses the Roche limit (the dashed guide circle),
 * stretches and cracks under the tidal gradient, then unspools into thousands of
 * fragments that arc around the planet and settle into a crisp gold-grey equatorial
 * ring. Every stage is a pure function of progress, so each scroll stop settles into a
 * still, composed frame. All clocks are seconds.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1;          // seconds the scene lags behind the scroll
const ROCHE_RADIUS = 4.3;   // radius of the dashed tidal-limit guide circle
const RING_INNER = 2.45;    // inner radius of the debris ring
const RING_OUTER = 3.6;     // outer radius of the debris ring
const STRETCH_MAX = 0.6;    // tidal elongation of the moon at breakup
const CRACK_AT = 0.34;      // progress where the moon crosses the limit and starts failing
const SHRED_START = 0.52;   // progress where the moon begins shedding mass
const SHRED_END = 0.88;     // progress where the moon is fully consumed
const MOON_R = 1.0;         // intact moon radius
const DEBRIS = 15000;       // fragments in the newborn ring
const TILT = 0.42;          // radians the ring plane is tilted toward the camera
// ---------------------------------------------------------------------------------------------

const sstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const stage = document.querySelector('.stage');
const chipStage = document.querySelector('[data-stage]');
const chipValue = document.querySelector('[data-value]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#05070c');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(1.235, 3.682, 10.505);
camera.lookAt(3.6, 0.8, 0);

const PLANET = new THREE.Vector3(5.4, 0.4, 0);
const MOON_A = new THREE.Vector3(3.9, -1.5, 1.5);  // offset from planet at progress 0
const MOON_B = new THREE.Vector3(2.95, -0.45, 1.4);  // offset inside the limit at progress 0.5

// --- Textures (drawn once, SRGB) --------------------------------------------------------------
function planetTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d');
  const bands = ['#28374f', '#33465e', '#6d4a56', '#b5906b', '#3d5a5c', '#8c6f58', '#223146', '#d9c4a0'];
  let seed = 9;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  let y = 0;
  while (y < 256) {
    const h = 6 + rnd() * 30;
    g.fillStyle = bands[Math.floor(rnd() * bands.length)];
    g.fillRect(0, y, 512, h + 1);
    y += h;
  }
  for (let i = 0; i < 240; i++) {
    g.globalAlpha = 0.05 + rnd() * 0.1;
    g.fillStyle = rnd() > 0.5 ? '#e8d7b4' : '#101a2c';
    g.fillRect(rnd() * 512, rnd() * 256, 30 + rnd() * 160, 1 + rnd() * 2);
  }
  g.globalAlpha = 0.5;
  g.fillStyle = '#e3cba1';
  g.beginPath();
  g.ellipse(360, 168, 26, 12, 0, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 0.35;
  g.fillStyle = '#1c2740';
  g.beginPath();
  g.ellipse(360, 168, 18, 7, 0, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function moonTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#9aa0a6';
  g.fillRect(0, 0, 256, 256);
  let seed = 4;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 16; i++) {
    g.globalAlpha = 0.18 + rnd() * 0.2;
    g.fillStyle = '#6f757c';
    g.beginPath();
    g.ellipse(rnd() * 256, rnd() * 256, 14 + rnd() * 40, 10 + rnd() * 26, rnd() * 3, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  for (let i = 0; i < 26; i++) {
    const x = rnd() * 256;
    const y = rnd() * 256;
    const r = 3 + rnd() * 9;
    g.fillStyle = 'rgba(74, 79, 86, 0.75)';
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(214, 218, 222, 0.5)';
    g.lineWidth = 1.4;
    g.beginPath();
    g.arc(x, y, r, Math.PI * 1.1, Math.PI * 1.9);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function crackTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, 256, 256);
  let seed = 31;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const centers = [[128, 128], [60, 90], [190, 170]];
  for (const [cx, cy] of centers) {
    const arms = 5 + Math.floor(rnd() * 3);
    for (let a = 0; a < arms; a++) {
      let x = cx;
      let y = cy;
      let ang = rnd() * Math.PI * 2;
      g.lineCap = 'round';
      for (const pass of [[11, 'rgba(255, 179, 107, 0.22)'], [3.5, '#ffb36b']]) {
        x = cx;
        y = cy;
        ang = rnd() * Math.PI * 2;
        g.beginPath();
        g.moveTo(x, y);
        for (let s = 0; s < 6; s++) {
          ang += (rnd() - 0.5) * 1.4;
          x += Math.cos(ang) * (10 + rnd() * 22);
          y += Math.sin(ang) * (10 + rnd() * 22);
          g.lineTo(x, y);
        }
        g.strokeStyle = pass[1];
        g.lineWidth = pass[0];
        g.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function glowTexture(rgb) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, `rgba(${rgb}, 0.85)`);
  grad.addColorStop(0.4, `rgba(${rgb}, 0.28)`);
  grad.addColorStop(1, `rgba(${rgb}, 0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function dotTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.6)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

// --- Planet -----------------------------------------------------------------------------------
const planet = new THREE.Mesh(
  new THREE.SphereGeometry(2.9, 64, 48),
  new THREE.MeshStandardMaterial({ map: planetTexture(), roughness: 0.96, metalness: 0 })
);
planet.position.copy(PLANET);
scene.add(planet);

const halo = new THREE.Sprite(new THREE.SpriteMaterial({
  map: glowTexture('86, 122, 168'),
  color: 0x2e3f5e,
  transparent: true,
  opacity: 0.55,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
}));
halo.scale.set(17, 17, 1);
halo.position.copy(PLANET);
scene.add(halo);

// --- Ring plane: guide circle, old faint band, debris -----------------------------------------
const ringGroup = new THREE.Group();
ringGroup.rotation.x = TILT;
scene.add(ringGroup);

// Nothing the scene draws may enter the copy block (x 60-440, y 100-500 at 1280x720):
// guide line, old dust band and debris all fade out across its border in NDC space.
const FADE_GLSL = `
  uniform vec2 uCopyMin;
  uniform vec2 uCopyMax;
  float copyFade (vec2 ndc) {
    vec2 dOut = max(uCopyMin - ndc, ndc - uCopyMax);
    return smoothstep(0.0, 0.02, max(dOut.x, dOut.y));
  }
`;
const copyUniforms = {
  uCopyMin: { value: new THREE.Vector2(-0.915, -0.397) },
  uCopyMax: { value: new THREE.Vector2(-0.304, 0.730) },
};

const guideGeo = new THREE.BufferGeometry().setFromPoints(
  new THREE.EllipseCurve(0, 0, ROCHE_RADIUS, ROCHE_RADIUS, 0, Math.PI * 2, false, 0).getPoints(160)
);
const guide = new THREE.LineLoop(
  guideGeo,
  new THREE.ShaderMaterial({
    uniforms: copyUniforms,
    transparent: true,
    vertexShader: FADE_GLSL + `
      attribute float lineDistance;
      varying float vLineDist;
      varying vec2 vNdc;
      void main () {
        vLineDist = lineDistance;
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        vNdc = p.xy / p.w;
        gl_Position = p;
      }
    `,
    fragmentShader: FADE_GLSL + `
      varying float vLineDist;
      varying vec2 vNdc;
      void main () {
        float dash = step(fract(vLineDist / 0.38), 0.58);
        float a = 0.4 * dash * copyFade(vNdc);
        if (a < 0.004) discard;
        gl_FragColor = vec4(0.851, 0.627, 0.357, a);
      }
    `,
  })
);
guide.computeLineDistances();
guide.rotation.x = -Math.PI / 2;
ringGroup.add(guide);

const oldCount = 1200;
const oldPos = new Float32Array(oldCount * 3);
for (let i = 0; i < oldCount; i++) {
  const a = Math.random() * Math.PI * 2;
  const r = 2.05 + Math.random() * 0.4;
  oldPos[i * 3] = Math.cos(a) * r;
  oldPos[i * 3 + 1] = (Math.random() - 0.5) * 0.06;
  oldPos[i * 3 + 2] = Math.sin(a) * r;
}
const oldGeo = new THREE.BufferGeometry();
oldGeo.setAttribute('position', new THREE.BufferAttribute(oldPos, 3));
const oldRing = new THREE.Points(oldGeo, new THREE.ShaderMaterial({
  uniforms: { uMap: { value: dotTexture() }, uCopyMin: copyUniforms.uCopyMin, uCopyMax: copyUniforms.uCopyMax },
  transparent: true,
  depthWrite: false,
  vertexShader: FADE_GLSL + `
    varying vec2 vNdc;
    void main () {
      vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      vNdc = p.xy / p.w;
      gl_PointSize = 2.0;
      gl_Position = p;
    }
  `,
  fragmentShader: FADE_GLSL + `
    uniform sampler2D uMap;
    varying vec2 vNdc;
    void main () {
      float a = texture2D(uMap, gl_PointCoord).a * 0.35 * copyFade(vNdc);
      gl_FragColor = vec4(0.463, 0.478, 0.533, a);
    }
  `,
}));
ringGroup.add(oldRing);

const debrisGeo = new THREE.BufferGeometry();
const startPos = new Float32Array(DEBRIS * 3);
const dirArr = new Float32Array(DEBRIS * 3);
const relArr = new Float32Array(DEBRIS);
const slotArr = new Float32Array(DEBRIS);
const radArr = new Float32Array(DEBRIS);
const sizeArr = new Float32Array(DEBRIS);
const tintArr = new Float32Array(DEBRIS);
for (let i = 0; i < DEBRIS; i++) {
  const u = Math.random() * 2 - 1;
  const ph = Math.random() * Math.PI * 2;
  const s = Math.sqrt(1 - u * u);
  dirArr[i * 3] = s * Math.cos(ph);
  dirArr[i * 3 + 1] = u;
  dirArr[i * 3 + 2] = s * Math.sin(ph);
  startPos[i * 3] = MOON_R * dirArr[i * 3];
  startPos[i * 3 + 1] = MOON_R * dirArr[i * 3 + 1];
  startPos[i * 3 + 2] = MOON_R * dirArr[i * 3 + 2];
  relArr[i] = 0.4 + Math.random() * 0.38;
  slotArr[i] = Math.random() * Math.PI * 2;
  const g = (Math.random() + Math.random() + Math.random()) / 3;
  radArr[i] = RING_INNER + (RING_OUTER - RING_INNER) * g;
  sizeArr[i] = 0.032 + Math.random() * 0.115;
  tintArr[i] = Math.random();
}
debrisGeo.setAttribute('position', new THREE.BufferAttribute(startPos, 3));
debrisGeo.setAttribute('aDir', new THREE.BufferAttribute(dirArr, 3));
debrisGeo.setAttribute('aRel', new THREE.BufferAttribute(relArr, 1));
debrisGeo.setAttribute('aSlot', new THREE.BufferAttribute(slotArr, 1));
debrisGeo.setAttribute('aRad', new THREE.BufferAttribute(radArr, 1));
debrisGeo.setAttribute('aSize', new THREE.BufferAttribute(sizeArr, 1));
debrisGeo.setAttribute('aTint', new THREE.BufferAttribute(tintArr, 1));

scene.updateMatrixWorld(true);
const planetLocal = ringGroup.worldToLocal(PLANET.clone());
guide.position.copy(planetLocal);
oldRing.position.copy(planetLocal);

const debrisUniforms = {
  uP: { value: 0 },
  uMoonPos: { value: new THREE.Vector3() },
  uMoonScale: { value: 1 },
  uPlanet: { value: planetLocal },
  uCopyMin: copyUniforms.uCopyMin,
  uCopyMax: copyUniforms.uCopyMax,
};
const debrisMat = new THREE.ShaderMaterial({
  uniforms: debrisUniforms,
  transparent: true,
  depthWrite: false,
  vertexShader: FADE_GLSL + `
    attribute vec3 aDir;
    attribute float aRel;
    attribute float aSlot;
    attribute float aRad;
    attribute float aSize;
    attribute float aTint;
    uniform float uP;
    uniform vec3 uMoonPos;
    uniform float uMoonScale;
    uniform vec3 uPlanet;
    varying float vT;
    varying float vTint;
    varying float vVis;
    varying float vFade;
    void main() {
      float t = smoothstep(aRel, aRel + 0.16, uP);
      float e = t * t * (3.0 - 2.0 * t);
      vT = e;
      vTint = aTint;
      vVis = smoothstep(aRel - 0.03, aRel, uP);
      float loose = 1.0 - e;
      float ang = aSlot + loose * 1.1;
      float wob = sin(aSlot * 17.0 + aRad * 9.0) * 0.5 + sin(aSlot * 7.0 - aRad * 3.0) * 0.5;
      vec3 slot = vec3(cos(ang) * aRad, 0.0, sin(ang) * aRad);
      slot.xz += vec2(cos(ang), sin(ang)) * wob * 0.45 * loose;
      slot.y += wob * 0.3 * loose;
      vec3 startP = uMoonPos + aDir * uMoonScale;
      vec3 pos = mix(startP, uPlanet + slot, e);
      pos.y += sin(e * 3.14159265) * (0.25 + aRad * 0.05);
      vec4 mv = modelViewMatrix * vec4(pos, 1.0);
      vec4 pr = projectionMatrix * mv;
      vFade = copyFade(pr.xy / pr.w);
      gl_PointSize = aSize * (1104.0 / -mv.z);
      gl_Position = pr;
    }
  `,
  fragmentShader: `
    varying float vT;
    varying float vTint;
    varying float vVis;
    varying float vFade;
    void main() {
      vec2 c = gl_PointCoord - 0.5;
      float d = length(c);
      float a = smoothstep(0.5, 0.16, d) * vVis * 0.95 * vFade;
      vec3 grey = vec3(0.62, 0.63, 0.66);
      vec3 gold = vec3(0.93, 0.78, 0.5);
      vec3 col = mix(grey, gold, vTint);
      col += vec3(1.0, 0.6, 0.24) * sin(vT * 3.14159265) * 0.55;
      gl_FragColor = vec4(col, a);
    }
  `,
});
const debris = new THREE.Points(debrisGeo, debrisMat);
debris.frustumCulled = false;
debris.renderOrder = 2;
ringGroup.add(debris);

// --- Stars and breakup flash ------------------------------------------------------------------
const starCount = 750;
const starPos = new Float32Array(starCount * 3);
for (let i = 0; i < starCount; i++) {
  const u = Math.random() * 2 - 1;
  const ph = Math.random() * Math.PI * 2;
  const s = Math.sqrt(1 - u * u);
  const r = 60 + Math.random() * 35;
  starPos[i * 3] = s * Math.cos(ph) * r;
  starPos[i * 3 + 1] = u * r;
  starPos[i * 3 + 2] = s * Math.sin(ph) * r;
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({
  map: dotTexture(),
  size: 2.4,
  sizeAttenuation: false,
  transparent: true,
  opacity: 0.85,
  color: 0xc7cede,
  depthWrite: false,
})));

const flash = new THREE.Sprite(new THREE.SpriteMaterial({
  map: glowTexture('255, 179, 107'),
  transparent: true,
  opacity: 0,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
}));
flash.scale.set(1.6, 1.6, 1);
scene.add(flash);

// --- Moon -------------------------------------------------------------------------------------
const moonMat = new THREE.MeshStandardMaterial({
  map: moonTexture(),
  roughness: 0.95,
  metalness: 0,
  emissiveMap: crackTexture(),
  emissive: 0xffffff,
  emissiveIntensity: 0,
});
const moon = new THREE.Mesh(new THREE.SphereGeometry(MOON_R, 40, 28), moonMat);
scene.add(moon);

scene.add(new THREE.HemisphereLight(0x93a7c4, 0x11131a, 0.55));
const sun = new THREE.DirectionalLight(0xffe2bd, 2.3);
sun.position.set(-7, 8, 9);
scene.add(sun);

// --- Scroll rig --------------------------------------------------------------------------------
const state = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

gsap.from('[data-rise]', { y: 26, autoAlpha: 0, duration: 0.8, stagger: 0.1, ease: 'power2.out', delay: 0.15 });

const STAGES = [
  { at: 0.0, name: 'APPROACH', value: 'RANGE 7.3 R · ORBIT STABLE' },
  { at: 0.34, name: 'ROCHE BREACH', value: 'TIDAL GRADIENT RISING' },
  { at: 0.52, name: 'SHREDDING', value: 'CRUST FAILING · MASS TRANSFER' },
  { at: 0.8, name: 'RING FORMED', value: 'DEBRIS SETTLED · BAND STABLE' },
];
let stageIdx = -1;
const tmp = new THREE.Vector3();
const moonPos = new THREE.Vector3();

function update() {
  const p = Math.min(1, Math.max(0, state.progress));
  const travel = Math.min(1, p / 0.6);
  moonPos.copy(MOON_A).lerp(MOON_B, travel);
  moonPos.y += Math.sin(travel * Math.PI) * 0.35;
  moon.position.copy(PLANET).add(moonPos);
  moon.lookAt(PLANET);
  const stretch = STRETCH_MAX * sstep(CRACK_AT, 0.68, p);
  const s = 1 - 0.92 * sstep(SHRED_START, SHRED_END, p);
  moon.scale.set(s * (1 - stretch * 0.3), s * (1 - stretch * 0.3), s * (1 + stretch));
  moonMat.emissiveIntensity = 2.6 * sstep(CRACK_AT, 0.52, p) * (1 - 0.65 * sstep(0.78, 0.97, p));

  tmp.copy(moon.position);
  ringGroup.worldToLocal(tmp);
  debrisUniforms.uMoonPos.value.copy(tmp);
  debrisUniforms.uMoonScale.value = Math.max(0.08, s);
  debrisUniforms.uP.value = p;

  const fl = sstep(0.44, 0.5, p) * (1 - sstep(0.56, 0.7, p));
  flash.material.opacity = fl * 0.85;
  const fs = 2.4 + 2.4 * sstep(0.44, 0.62, p);
  flash.scale.set(fs, fs, 1);
  flash.position.copy(moon.position);

  let idx = 0;
  for (let i = 0; i < STAGES.length; i++) if (p >= STAGES[i].at) idx = i;
  if (idx !== stageIdx) {
    stageIdx = idx;
    chipStage.textContent = STAGES[idx].name;
    chipValue.textContent = STAGES[idx].value;
  }

  renderer.render(scene, camera);
}

renderer.setAnimationLoop(update);
update();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
