/**
 * Hamon quench — a scroll-scrubbed forge sequence in three.js. One plain-object progress
 * value drives three stages: the clay-wrapped blade sinks into the oil trough while smoke
 * plumes, the oil flares gold and throws sparks, then the blade rises polished as a milky
 * hamon wave fades in along its edge. Smoke and sparks are pure functions of the clock, so
 * the motion never stalls on a slow frame, and scrub is instant so every scroll stop shows
 * exactly its own stage.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 600; // scroll track height in viewport heights
const PLUNGE_END = 0.3; // progress where the blade reaches full depth
const FLARE_IN = 0.3; // flare ramps up from here
const FLARE_OUT = 0.72; // and back down by here
const POLISH_IN = 0.62; // polish and hamon fade in across
const POLISH_OUT = 0.9; // this window
const SMOKE_COUNT = 1200;
const SPARK_COUNT = 700;
const LIFT = 1.5; // how far the polished blade rises out of the oil
const OIL_LIGHT_PEAK = 320; // point-light intensity at flare peak (physical units)
const CAMERA_STOPS = [
  [2.4, 4.1, 8.8],
  [0.4, 4.8, 6.2],
  [-2.2, 3.6, 8.4],
];
const TARGET_STOPS = [
  [-1.2, 1.7, 0],
  [-2.4, 1.0, 0],
  [0.4, 2.7, 0],
];
const FOV_KEYS = [44, 46, 40];
// ---------------------------------------------------------------------------------------------

const stageEl = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stageEl.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0d0b09');
scene.fog = new THREE.FogExp2('#0d0b09', 0.028);

const camera = new THREE.PerspectiveCamera(FOV_KEYS[0], window.innerWidth / window.innerHeight, 0.1, 60);

const stone = new THREE.MeshStandardMaterial({ color: 0x272019, metalness: 0.05, roughness: 0.9 });
const brass = new THREE.MeshStandardMaterial({ color: 0x8a6d3b, metalness: 0.7, roughness: 0.35 });
const tongMat = new THREE.MeshStandardMaterial({ color: 0x141518, metalness: 0.4, roughness: 0.5 });

// Backdrop wall, floor, and a warm pool of glow so the dark frame keeps its forms.
const backdrop = new THREE.Mesh(
  new THREE.PlaneGeometry(30, 16),
  new THREE.MeshStandardMaterial({ color: 0x17130e, roughness: 1 })
);
backdrop.position.set(0, 5, -7);
scene.add(backdrop);
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(40, 24),
  new THREE.MeshStandardMaterial({ color: 0x0f0d0b, roughness: 0.95 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

const glowCanvas = document.createElement('canvas');
glowCanvas.width = glowCanvas.height = 256;
const gctx = glowCanvas.getContext('2d');
const grad = gctx.createRadialGradient(128, 128, 8, 128, 128, 128);
grad.addColorStop(0, 'rgba(255, 150, 70, 0.55)');
grad.addColorStop(0.5, 'rgba(160, 80, 30, 0.18)');
grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
gctx.fillStyle = grad;
gctx.fillRect(0, 0, 256, 256);
const glowTex = new THREE.CanvasTexture(glowCanvas);
glowTex.colorSpace = THREE.SRGBColorSpace;
const glowMat = new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false, opacity: 0.3 });
const glow = new THREE.Mesh(new THREE.PlaneGeometry(11, 8), glowMat);
glow.position.set(-1.2, 2.6, -5.5);
scene.add(glow);

// The flare itself: an additive flame card above the plunge point, lit only while the
// oil burns.
const flameCanvas = document.createElement('canvas');
flameCanvas.width = flameCanvas.height = 256;
const fctx = flameCanvas.getContext('2d');
const fgrad = fctx.createRadialGradient(128, 150, 10, 128, 150, 125);
fgrad.addColorStop(0, 'rgba(255, 232, 160, 0.9)');
fgrad.addColorStop(0.3, 'rgba(255, 150, 60, 0.55)');
fgrad.addColorStop(0.65, 'rgba(255, 90, 20, 0.22)');
fgrad.addColorStop(1, 'rgba(255, 80, 10, 0)');
fctx.fillStyle = fgrad;
fctx.fillRect(0, 0, 256, 256);
const flameTex = new THREE.CanvasTexture(flameCanvas);
flameTex.colorSpace = THREE.SRGBColorSpace;
const flameMat = new THREE.MeshBasicMaterial({
  map: flameTex,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  opacity: 0,
});
const flame = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.3), flameMat);
flame.position.set(-2.6, 2.0, 0.2);
scene.add(flame);

// The oil trough.
const trough = new THREE.Mesh(new THREE.BoxGeometry(13, 1.3, 3.4), stone);
trough.position.set(0, 0.65, 0);
scene.add(trough);

const oilUniforms = {
  uTime: { value: 0 },
  uRipple: { value: 0.4 },
  uFlare: { value: 0 },
  uHit: { value: new THREE.Vector2(0.286, 0.5) },
};
const oil = new THREE.Mesh(
  new THREE.PlaneGeometry(12.6, 3.1),
  new THREE.ShaderMaterial({
    uniforms: oilUniforms,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uTime;
      uniform float uRipple;
      uniform float uFlare;
      uniform vec2 uHit;
      varying vec2 vUv;
      void main() {
        vec2 span = vec2(12.6, 3.1);
        float d = distance(vUv * span, uHit * span);
        float ring = sin(d * 9.0 - uTime * 8.0) * exp(-d * 0.5) * uRipple;
        float shimmer = 0.5 + 0.5 * sin(vUv.x * 46.0 - uTime * 1.3 + sin(vUv.y * 26.0 + uTime * 0.7) * 2.2);
        shimmer *= 0.6 + 0.4 * sin(vUv.x * 23.0 + uTime * 0.5);
        vec3 col = mix(vec3(0.030, 0.032, 0.026), vec3(0.11, 0.10, 0.07), shimmer);
        col += vec3(0.30, 0.28, 0.24) * pow(abs(ring), 1.4) * 0.55;
        col += vec3(0.42, 0.40, 0.34) * pow(max(0.0, 1.0 - abs(vUv.x - 0.40) * 5.5), 3.0) * (0.22 + 0.08 * sin(uTime * 0.8));
        float glowUp = exp(-d * 1.35);
        col += vec3(1.0, 0.55, 0.16) * glowUp * uFlare * (1.9 + 0.5 * sin(uTime * 13.0));
        col += vec3(1.0, 0.72, 0.30) * uFlare * 0.16;
        gl_FragColor = vec4(col, 1.0);
      }`,
  })
);
oil.rotation.x = -Math.PI / 2;
oil.position.y = 1.21;
scene.add(oil);

// The blade: extruded outline, custom shader for the forged-to-polished hamon reveal.
const bladeShape = new THREE.Shape();
bladeShape.moveTo(3.3, 0.2);
bladeShape.lineTo(-1.55, 0.2);
bladeShape.lineTo(-2.75, 0.085);
bladeShape.lineTo(-1.55, -0.2);
bladeShape.lineTo(2.6, -0.2);
bladeShape.lineTo(3.3, -0.14);
bladeShape.closePath();
const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
  depth: 0.07,
  bevelEnabled: true,
  bevelThickness: 0.012,
  bevelSize: 0.012,
  bevelSegments: 1,
  curveSegments: 4,
});
bladeGeo.translate(0, 0, -0.035);

const bladeUniforms = {
  uTime: { value: 0 },
  uPolish: { value: 0 },
  uHeat: { value: 0.3 },
  uCam: { value: new THREE.Vector3(...CAMERA_STOPS[0]) },
};
const blade = new THREE.Mesh(
  bladeGeo,
  new THREE.ShaderMaterial({
    uniforms: bladeUniforms,
    vertexShader: `
      varying vec2 vB;
      varying vec3 vWorld;
      varying vec3 vNorm;
      void main() {
        float spineY = 0.20 - 0.11 * smoothstep(-2.75, -1.7, position.x);
        float edgeY = mix(0.085, -0.20, smoothstep(-2.75, -1.55, position.x));
        float across = clamp((spineY - position.y) / (spineY - edgeY), 0.0, 1.0);
        float along = clamp((position.x + 2.75) / 5.5, 0.0, 1.0);
        vB = vec2(along, across);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vNorm = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform float uTime;
      uniform float uPolish;
      uniform float uHeat;
      uniform vec3 uCam;
      varying vec2 vB;
      varying vec3 vWorld;
      varying vec3 vNorm;
      void main() {
        vec3 N = normalize(vNorm);
        vec3 V = normalize(uCam - vWorld);
        vec3 R = reflect(-V, N);
        float envMix = pow(clamp(R.y * 0.5 + 0.5, 0.0, 1.0), 1.7);
        vec3 env = mix(vec3(0.05, 0.05, 0.06), vec3(0.42, 0.44, 0.48), envMix);
        env += vec3(1.0, 0.94, 0.84) * pow(max(dot(R, normalize(vec3(0.35, 0.55, 0.55))), 0.0), 26.0) * 0.9;
        float streak = 0.72 + 0.28 * sin(vB.x * 220.0 + sin(vB.y * 36.0) * 1.6);
        vec3 forged = vec3(0.052, 0.055, 0.062) * streak;
        vec3 col = mix(forged, env, clamp(uPolish * 0.92 + 0.10, 0.0, 1.0));
        float w = 0.46 + 0.12 * sin(vB.x * 6.5 + 1.3) + 0.05 * sin(vB.x * 14.0 + 4.0) + 0.04 * sin(vB.x * 27.0 + 2.0);
        float hamon = smoothstep(w - 0.03, w + 0.03, vB.y);
        float sparkle = 0.86 + 0.22 * sin(vB.x * 90.0 + vB.y * 60.0);
        vec3 milk = vec3(0.80, 0.82, 0.84) * sparkle;
        milk += vec3(0.9, 0.92, 0.95) * pow(max(dot(N, normalize(vec3(0.3, 0.8, 0.45))), 0.0), 9.0) * 0.35;
        col = mix(col, milk, hamon * uPolish);
        float edgeHot = smoothstep(0.55, 1.0, vB.y) * uHeat;
        col += vec3(1.0, 0.42, 0.10) * edgeHot * (0.55 + 0.45 * sin(uTime * 7.0 + vB.x * 24.0));
        gl_FragColor = vec4(col, 1.0);
      }`,
  })
);
const bladeGroup = new THREE.Group();
bladeGroup.add(blade);
const collar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.52, 0.16), brass);
collar.position.set(2.45, 0, 0);
bladeGroup.add(collar);
const jawA = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 0.18), tongMat);
jawA.position.set(2.9, 0.15, 0);
jawA.rotation.z = 0.06;
const jawB = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 0.18), tongMat);
jawB.position.set(2.9, -0.15, 0);
jawB.rotation.z = -0.06;
const grip = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.14, 0.22), tongMat);
grip.position.set(5.2, 0, 0);
bladeGroup.add(jawA, jawB, grip);
bladeGroup.position.set(-0.13, 2.24, 0);
bladeGroup.rotation.z = 0.4;
scene.add(bladeGroup);

// Lights.
scene.add(new THREE.DirectionalLight(0xfff1e0, 1.05).translateX(5).translateY(8).translateZ(7));
scene.add(new THREE.DirectionalLight(0x8fa0c0, 0.4).translateX(-7).translateY(5).translateZ(-3));
scene.add(new THREE.HemisphereLight(0x35302a, 0x0c0a08, 0.5));
const oilLight = new THREE.PointLight(0xff8a2a, 0, 12, 2);
oilLight.position.set(-2.6, 1.0, 0.6);
scene.add(oilLight);
const emberLight = new THREE.PointLight(0xffa04a, 5, 16, 2);
emberLight.position.set(-1.2, 2.6, 2.4);
scene.add(emberLight);

// Soft round sprite texture shared by smoke and sparks.
const puffCanvas = document.createElement('canvas');
puffCanvas.width = puffCanvas.height = 128;
const pctx = puffCanvas.getContext('2d');
const pgrad = pctx.createRadialGradient(64, 64, 4, 64, 64, 64);
pgrad.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
pgrad.addColorStop(0.55, 'rgba(255, 255, 255, 0.32)');
pgrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
pctx.fillStyle = pgrad;
pctx.fillRect(0, 0, 128, 128);
const puffTex = new THREE.CanvasTexture(puffCanvas);

const pointsVertex = `
  attribute float aSize;
  attribute float aAlpha;
  varying float vA;
  void main() {
    vA = aAlpha;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = clamp(aSize * (540.0 / -mv.z), 1.5, 110.0);
    gl_Position = projectionMatrix * mv;
  }`;
const pointsFragment = `
  uniform sampler2D uMap;
  uniform vec3 uColor;
  varying float vA;
  void main() {
    float a = texture2D(uMap, gl_PointCoord).a * vA;
    if (a < 0.004) discard;
    gl_FragColor = vec4(uColor, a);
  }`;

// Smoke: a steady stream of puffs that sway as they rise, thinning out once polished.
const HIT = new THREE.Vector3(-2.7, 1.3, 0.15);
const smokeSeed = new Float32Array(SMOKE_COUNT * 4);
let smokeSeedValue = 13;
const smokeRandom = () => {
  smokeSeedValue = (smokeSeedValue * 16807) % 2147483647;
  return smokeSeedValue / 2147483647;
};
for (let i = 0; i < SMOKE_COUNT * 4; i++) smokeSeed[i] = smokeRandom();
const smokePos = new Float32Array(SMOKE_COUNT * 3);
const smokeSize = new Float32Array(SMOKE_COUNT);
const smokeAlpha = new Float32Array(SMOKE_COUNT);
const smokeGeo = new THREE.BufferGeometry();
smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3));
smokeGeo.setAttribute('aSize', new THREE.BufferAttribute(smokeSize, 1));
smokeGeo.setAttribute('aAlpha', new THREE.BufferAttribute(smokeAlpha, 1));
const smoke = new THREE.Points(
  smokeGeo,
  new THREE.ShaderMaterial({
    uniforms: { uMap: { value: puffTex }, uColor: { value: new THREE.Color(0.8, 0.78, 0.75) } },
    vertexShader: pointsVertex,
    fragmentShader: pointsFragment,
    transparent: true,
    depthWrite: false,
  })
);
smoke.frustumCulled = false;
scene.add(smoke);

// Sparks: short-lived embers thrown up during the flare, multiplied by its intensity.
const sparkSeed = new Float32Array(SPARK_COUNT * 4);
const sparkVel = new Float32Array(SPARK_COUNT * 3);
let sparkSeedValue = 41;
const sparkRandom = () => {
  sparkSeedValue = (sparkSeedValue * 16807) % 2147483647;
  return sparkSeedValue / 2147483647;
};
for (let i = 0; i < SPARK_COUNT; i++) {
  sparkSeed[i * 4] = sparkRandom();
  sparkSeed[i * 4 + 1] = sparkRandom();
  sparkSeed[i * 4 + 2] = sparkRandom();
  sparkSeed[i * 4 + 3] = sparkRandom();
  sparkVel[i * 3] = (sparkSeed[i * 4 + 2] - 0.5) * 3.4;
  sparkVel[i * 3 + 1] = 3.6 + sparkSeed[i * 4 + 3] * 2.6;
  sparkVel[i * 3 + 2] = (sparkSeed[i * 4] - 0.5) * 2.0;
}
const sparkPos = new Float32Array(SPARK_COUNT * 3);
const sparkSize = new Float32Array(SPARK_COUNT);
const sparkAlpha = new Float32Array(SPARK_COUNT);
const sparkGeo = new THREE.BufferGeometry();
sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
sparkGeo.setAttribute('aSize', new THREE.BufferAttribute(sparkSize, 1));
sparkGeo.setAttribute('aAlpha', new THREE.BufferAttribute(sparkAlpha, 1));
const sparks = new THREE.Points(
  sparkGeo,
  new THREE.ShaderMaterial({
    uniforms: { uMap: { value: puffTex }, uColor: { value: new THREE.Color(1.0, 0.62, 0.2) } },
    vertexShader: pointsVertex,
    fragmentShader: pointsFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
);
sparks.frustumCulled = false;
scene.add(sparks);

// Progress lives on a plain object so ScrollTrigger can scrub it like any other value.
const state = { progress: 0 };
const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: true,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

// Captions hold on a stop and crossfade while the stage turns.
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

// Dwell easing: linger on each stop, travel quickly between them.
const dwell = (progress) => {
  const scaled = progress * (captions.length - 1);
  const segment = Math.min(captions.length - 2, Math.floor(scaled));
  const local = scaled - segment;
  return (segment + local * local * (3 - 2 * local)) / (captions.length - 1);
};

const smooth01 = (x) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
const smoothRange = (a, b, x) => smooth01((x - a) / (b - a));

const cameraPath = new THREE.CatmullRomCurve3(CAMERA_STOPS.map((stop) => new THREE.Vector3(...stop)), false, 'centripetal');
const targetPath = new THREE.CatmullRomCurve3(TARGET_STOPS.map((stop) => new THREE.Vector3(...stop)), false, 'centripetal');
const fovCurve = new THREE.CatmullRomCurve3(FOV_KEYS.map((fov) => new THREE.Vector3(fov, 0, 0)), false, 'centripetal');
const camPos = new THREE.Vector3();
const camTgt = new THREE.Vector3();

renderer.setAnimationLoop((timeMs) => {
  const t = timeMs / 1000;
  const p = dwell(state.progress);
  const plungeT = 0.25 + 0.75 * smoothRange(0.02, PLUNGE_END, p);
  const polish = smoothRange(POLISH_IN, POLISH_OUT, p);
  const flare = smoothRange(FLARE_IN, 0.44, p) * (1 - smoothRange(0.56, FLARE_OUT, p));
  const lift = smoothRange(0.66, 0.94, p) * LIFT;
  const heat = (1 - polish) * (0.28 + 0.72 * flare);

  bladeGroup.position.y = 2.24 - plungeT * 0.85 + lift;
  bladeGroup.rotation.z = 0.4 + plungeT * 0.07 - lift * 0.06;
  bladeUniforms.uTime.value = t;
  bladeUniforms.uPolish.value = polish;
  bladeUniforms.uHeat.value = heat;

  oilUniforms.uTime.value = t;
  oilUniforms.uRipple.value = (0.3 + 0.6 * plungeT) * (1 - polish) + flare * 0.5;
  oilUniforms.uFlare.value = flare;
  oilLight.intensity = flare * OIL_LIGHT_PEAK;
  emberLight.intensity = 5 + flare * 70 + heat * 20;
  glowMat.opacity = 0.3 + flare * 0.6 + heat * 0.15;
  flameMat.opacity = flare * (0.7 + 0.25 * Math.sin(t * 17.0));
  flame.scale.setScalar(1 + 0.08 * Math.sin(t * 13.0));

  const rate = (0.35 + 0.65 * plungeT) * (1 - polish * 0.88);
  for (let i = 0; i < SMOKE_COUNT; i++) {
    const a = smokeSeed[i * 4];
    const b = smokeSeed[i * 4 + 1];
    const c = smokeSeed[i * 4 + 2];
    const life = 2.0 + a * 1.6;
    const age = (t * 0.9 + b * life) % life;
    const k = age / life;
    const sway = Math.sin(age * (1.2 + c * 0.9) + a * 40.0);
    smokePos[i * 3] = HIT.x + sway * (0.12 + age * 0.3);
    smokePos[i * 3 + 1] = HIT.y + age * (0.85 + b * 0.55);
    smokePos[i * 3 + 2] = HIT.z + Math.sin(age * 0.8 + a * 17.0) * (0.05 + age * 0.2);
    smokeSize[i] = 0.1 + k * 0.85;
    smokeAlpha[i] = Math.pow(Math.sin(Math.PI * k), 1.5) * 0.38 * rate;
  }
  smokeGeo.attributes.position.needsUpdate = true;
  smokeGeo.attributes.aSize.needsUpdate = true;
  smokeGeo.attributes.aAlpha.needsUpdate = true;

  for (let i = 0; i < SPARK_COUNT; i++) {
    const a = sparkSeed[i * 4];
    const d = sparkSeed[i * 4 + 3];
    const age = (t + b_of(a, d)) % 0.9;
    const k = age / 0.9;
    sparkPos[i * 3] = HIT.x + sparkVel[i * 3] * age;
    sparkPos[i * 3 + 1] = HIT.y + sparkVel[i * 3 + 1] * age - 4.9 * age * age;
    sparkPos[i * 3 + 2] = HIT.z + 0.15 + sparkVel[i * 3 + 2] * age;
    sparkSize[i] = 0.045 + d * 0.05;
    sparkAlpha[i] = flare * (1 - k) * (1 - k) * 0.85;
  }
  sparkGeo.attributes.position.needsUpdate = true;
  sparkGeo.attributes.aSize.needsUpdate = true;
  sparkGeo.attributes.aAlpha.needsUpdate = true;

  cameraPath.getPointAt(p, camPos);
  camera.position.copy(camPos);
  targetPath.getPointAt(p, camTgt);
  camera.lookAt(camTgt);
  camera.fov = fovCurve.getPointAt(p).x;
  camera.updateProjectionMatrix();
  bladeUniforms.uCam.value.copy(camera.position);

  renderer.render(scene, camera);
});

function b_of(a, d) {
  return d * 0.9 + a * 0.37;
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// One synchronous frame so the very first capture already shows the warm scene.
camera.position.set(...CAMERA_STOPS[0]);
camera.lookAt(...TARGET_STOPS[0]);
renderer.render(scene, camera);
