/**
 * The giant impact that made the Moon, scrubbed by scroll. The page opens at the instant
 * of first contact: a blinding white flash bursts where Theia hits the molten young Earth
 * and fifteen thousand particles spray into an incandescent debris ring that cools and
 * finally accretes into a cold grey Moon beside its parent world. The ring orbits
 * ambiently, so the page never freezes.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = true; // state is a pure function of progress
const IMPACT_AT = 0; // first contact: the page opens at the instant of impact
const RING_COUNT = 15000;
const RING_IN = 1.7; // inner radius of the debris ring
const RING_OUT = 4.6; // outer radius of the debris ring
const MOON_ORBIT = 3.05; // where the Moon accretes
const CAMERA_STOPS = [
  [3.0, 0.55, 3.55],
  [8.7, 5.2, 12.4],
  [-2.4, 1.7, 7.2],
];
const TARGET_STOPS = [
  [-0.83, 0.05, 0.7],
  [-2.7, 0.3, 3.3],
  [-1.2, 0.2, 0.1],
];
// ---------------------------------------------------------------------------------------------

const sm = (a, b, x) => {
  const t = gsap.utils.clamp(0, 1, (x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#05060a');
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 200);
const cameraPath = new THREE.CatmullRomCurve3(CAMERA_STOPS.map((s) => new THREE.Vector3(...s)), false, 'centripetal');
const targetPath = new THREE.CatmullRomCurve3(TARGET_STOPS.map((s) => new THREE.Vector3(...s)), false, 'centripetal');
const camPos = new THREE.Vector3();
const camTgt = new THREE.Vector3();

// Deep-space backdrop with a faint nebula and baked star glints.
const nebulaU = { uTime: { value: 0 } };
const nebula = new THREE.Mesh(
  new THREE.PlaneGeometry(150, 86),
  new THREE.ShaderMaterial({
    uniforms: nebulaU,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      float hashf(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hashf(i), hashf(i + vec2(1.0, 0.0)), u.x),
          mix(hashf(i + vec2(0.0, 1.0)), hashf(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float amp = 0.55;
        for (int i = 0; i < 3; i++) {
          v += amp * vnoise(p);
          p = p * 2.17 + vec2(9.1, 3.7);
          amp *= 0.5;
        }
        return v;
      }
      void main() {
        vec2 p = vUv * 3.2;
        float n = fbm(p + vec2(uTime * 0.002, 0.0));
        float n2 = fbm(p * 2.1 - vec2(0.0, uTime * 0.001));
        vec3 col = mix(vec3(0.016, 0.020, 0.034), vec3(0.045, 0.052, 0.085), n);
        col += vec3(0.05, 0.035, 0.03) * smoothstep(0.55, 0.9, n2) * 0.6;
        vec2 sc = floor(vUv * vec2(220.0, 130.0));
        float sh = hashf(sc);
        vec2 fpt = fract(vUv * vec2(220.0, 130.0)) - 0.5;
        float dotM = smoothstep(0.16, 0.02, length(fpt));
        float star = step(0.993, sh) * dotM * (0.4 + 0.6 * hashf(sc + 3.1));
        col += vec3(0.8, 0.85, 1.0) * star * 0.55;
        gl_FragColor = vec4(col, 1.0);
      }`,
  })
);
nebula.position.set(0, 0, -45);
scene.add(nebula);

// Canvas textures: molten Earth, cratered Moon.
function moltenTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#170b07';
  g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(${40 + ((Math.random() * 30) | 0)},${18 + ((Math.random() * 14) | 0)},${12 + ((Math.random() * 10) | 0)},0.35)`;
    g.beginPath();
    g.arc(Math.random() * 512, Math.random() * 256, 2 + Math.random() * 10, 0, Math.PI * 2);
    g.fill();
  }
  g.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    g.strokeStyle = i % 3 === 0 ? 'rgba(255,196,110,0.95)' : 'rgba(255,110,40,0.85)';
    g.lineWidth = 1 + Math.random() * 2.4;
    g.beginPath();
    let x = Math.random() * 512;
    let y = Math.random() * 256;
    g.moveTo(x, y);
    for (let s = 0; s < 14; s++) {
      x += (Math.random() - 0.5) * 46;
      y += (Math.random() - 0.5) * 30;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
function moonTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#b3b0ac';
  g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 60; i++) {
    g.fillStyle = 'rgba(120,118,116,0.30)';
    g.beginPath();
    g.arc(Math.random() * 512, Math.random() * 256, 10 + Math.random() * 34, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 140; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 256;
    const r = 1.5 + Math.random() * 7;
    g.fillStyle = 'rgba(96,94,92,0.55)';
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(214,212,208,0.5)';
    g.lineWidth = 1;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const earthTex = moltenTexture();
const moonTex = moonTexture();

// Young Earth: dark basalt, glowing cracks via the emissive map.
const earthMat = new THREE.MeshStandardMaterial({
  map: earthTex,
  emissive: new THREE.Color('#ff6a26'),
  emissiveMap: earthTex,
  emissiveIntensity: 1.45,
  roughness: 0.85,
  metalness: 0.05,
});
const earth = new THREE.Mesh(new THREE.SphereGeometry(1.15, 48, 32), earthMat);
scene.add(earth);

// Impact flash: an additive billboard with a hot core and warm halo, parked on the
// upper-right limb of the Earth where Theia makes contact.
const flashU = { uA: { value: 0 } };
const flash = new THREE.Mesh(
  new THREE.PlaneGeometry(1, 1),
  new THREE.ShaderMaterial({
    uniforms: flashU,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uA;
      void main() {
        vec2 d = vUv - 0.5;
        float r2 = d.x * d.x + d.y * d.y;
        float r = sqrt(r2);
        float core = exp(-r2 * 7.0);
        float halo = exp(-r2 * 1.6) * 0.5;
        float edge = smoothstep(0.5, 0.26, r); // fade to zero at the rim: no visible quad seam
        vec3 c = vec3(1.0, 0.92, 0.8) * core + vec3(1.0, 0.55, 0.2) * halo;
        gl_FragColor = vec4(c * uA * edge, 1.0);
      }`,
  })
);
flash.position.set(0.88, 0.74, 0);
flash.visible = false;
scene.add(flash);
const flashLight = new THREE.PointLight('#ffd7a2', 0, 40, 2);
flashLight.position.set(0.9, 0.76, 0);
scene.add(flashLight);

// Debris ring: 15k particles whose spread, heat and accretion are uniform-driven.
const ringU = {
  uTime: { value: 0 },
  uSpread: { value: 0 },
  uAccrete: { value: 0 },
  uCool: { value: 1 },
};
{
  const pos = new Float32Array(RING_COUNT * 3);
  const radius = new Float32Array(RING_COUNT);
  const angle = new Float32Array(RING_COUNT);
  const aY = new Float32Array(RING_COUNT);
  const size = new Float32Array(RING_COUNT);
  const seed = new Float32Array(RING_COUNT);
  const speed = new Float32Array(RING_COUNT);
  for (let i = 0; i < RING_COUNT; i++) {
    const r = RING_IN + Math.pow(Math.random(), 0.7) * (RING_OUT - RING_IN);
    const a = Math.random() * Math.PI * 2;
    radius[i] = r;
    angle[i] = a;
    aY[i] = (Math.random() + Math.random() - 1) * 0.14;
    size[i] = 0.6 + Math.random() * 1.6;
    seed[i] = Math.random();
    speed[i] = 0.55 + Math.random() * 0.7;
    pos[i * 3] = Math.cos(a) * r * 0.25;
    pos[i * 3 + 1] = aY[i] * 0.25;
    pos[i * 3 + 2] = Math.sin(a) * r * 0.25;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aRadius', new THREE.BufferAttribute(radius, 1));
  geo.setAttribute('aAngle', new THREE.BufferAttribute(angle, 1));
  geo.setAttribute('aY', new THREE.BufferAttribute(aY, 1));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));
  const ring = new THREE.Points(
    geo,
    new THREE.ShaderMaterial({
      uniforms: ringU,
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        attribute float aRadius;
        attribute float aAngle;
        attribute float aY;
        attribute float aSize;
        attribute float aSeed;
        attribute float aSpeed;
        uniform float uTime;
        uniform float uSpread;
        uniform float uAccrete;
        uniform float uCool;
        varying float vHeat;
        varying float vFade;
        void main() {
          float t = uTime * 0.001;
          float spread = 0.25 + 0.75 * uSpread;
          float target = ${MOON_ORBIT.toFixed(2)} + (aSeed - 0.5) * 0.5;
          float r = mix(aRadius * spread, target, uAccrete * smoothstep(0.35, 0.9, aSeed));
          float ang = aAngle + t * aSpeed * (6.0 / max(r, 0.6));
          vec3 p = vec3(cos(ang) * r, aY * spread, sin(ang) * r);
          vHeat = clamp(uCool * (1.2 - aRadius * 0.16 + aSeed * 0.25), 0.0, 1.0);
          vFade = (1.0 - uAccrete * 0.92) * smoothstep(0.0, 0.15, uSpread);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = aSize * (26.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying float vHeat;
        varying float vFade;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float m = smoothstep(0.5, 0.05, length(d));
          vec3 hot = mix(vec3(1.0, 0.45, 0.12), vec3(1.0, 0.85, 0.6), vHeat);
          vec3 cold = vec3(0.45, 0.42, 0.40);
          vec3 c = mix(cold, hot, vHeat);
          gl_FragColor = vec4(c, m * vFade * (0.35 + 0.65 * vHeat));
        }`,
    })
  );
  const ringGroup = new THREE.Group();
  ringGroup.rotation.set(0.3, 0, 0.14);
  ringGroup.add(ring);
  scene.add(ringGroup);
}

// The Moon, accreting cold and grey.
const moonMat = new THREE.MeshStandardMaterial({
  map: moonTex,
  emissive: new THREE.Color('#ff9a5a'),
  emissiveMap: moonTex,
  emissiveIntensity: 0.85,
  roughness: 1,
  metalness: 0,
});
const moon = new THREE.Mesh(new THREE.SphereGeometry(0.62, 40, 28), moonMat);
moon.position.set(-2.6, 0.2, 0.6);
moon.scale.setScalar(0.04);
scene.add(moon);

scene.add(new THREE.HemisphereLight('#2c3340', '#05060a', 0.3));
const sun = new THREE.DirectionalLight('#fff2df', 1.5);
sun.position.set(6, 5, 7);
scene.add(sun);

// Scroll: one timeline scrubs a single progress value.
const state = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

// Captions hold on a stop and crossfade while the scene travels.
const stopAt = (index) => index / (captions.length - 1);
captions.forEach((caption, index) => {
  const stop = stopAt(index);
  const first = index === 0;
  const last = index === captions.length - 1;
  const shown = first ? 0 : stop - 0.07;
  const hidden = last ? 1 : stop + 0.16;
  timeline
    .fromTo(caption, { autoAlpha: 0, yPercent: 12 }, { autoAlpha: 1, yPercent: 0, duration: shown - (first ? 0 : stop - 0.12), ease: 'power2.out' }, first ? 0 : stop - 0.12)
    .to(caption, { autoAlpha: 1, duration: hidden - shown }, shown);
  if (!last) timeline.to(caption, { autoAlpha: 0, yPercent: -10, duration: 0.07, ease: 'power2.in' }, hidden);
});

// Dwell easing: linger on each of the three framings.
const dwell = (progress) => {
  const scaled = progress * (captions.length - 1);
  const segment = Math.min(captions.length - 2, Math.floor(scaled));
  const local = scaled - segment;
  return (segment + local * local * (3 - 2 * local)) / (captions.length - 1);
};

renderer.setAnimationLoop((timeMs) => {
  const pr = dwell(state.progress);
  nebulaU.uTime.value = timeMs;
  ringU.uTime.value = timeMs;

  const burst = Math.exp(-Math.pow(pr / 0.085, 2)); // blinding at the top, gone as the ring spreads
  flash.visible = burst > 0.015;
  flashU.uA.value = Math.min(1.7, burst * 1.6);
  const flashScale = 1.0 + 2.2 * burst; // bright core stays inside the frame beside the caption panel
  flash.scale.setScalar(flashScale);
  flash.quaternion.copy(camera.quaternion);
  flashLight.intensity = 1500 * burst;

  ringU.uSpread.value = 0.16 + 0.84 * sm(0.04, 0.5, pr); // first ejecta already leaving the Earth
  ringU.uCool.value = 1 - sm(0.32, 0.8, pr);
  ringU.uAccrete.value = sm(0.6, 0.96, pr);

  earthMat.emissiveIntensity = 1.45 * (1 - sm(0.5, 0.95, pr)) + 0.12;
  const moonGrow = sm(0.6, 0.96, pr);
  moon.scale.setScalar(0.04 + 0.96 * moonGrow);
  moonMat.emissiveIntensity = 0.85 * (1 - sm(0.62, 0.98, pr));

  cameraPath.getPointAt(pr, camPos);
  targetPath.getPointAt(pr, camTgt);
  camera.position.copy(camPos);
  camera.lookAt(camTgt);
  renderer.render(scene, camera);

  const mins = Math.round(pr * 60 * 26);
  const clock = `T+${String(Math.floor(mins / 60)).padStart(2, '0')}H${String(mins % 60).padStart(2, '0')} · DISK ${String(Math.round(ringU.uSpread.value * 100)).padStart(3, '0')}%`;
  if (readout.textContent !== clock) readout.textContent = clock;
  fill.style.transform = `scaleX(${pr})`;
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
