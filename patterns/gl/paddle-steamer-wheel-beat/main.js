/**
 * Paddle steamer on a gold river. Every part of the scene is a pure function of one
 * scroll-scrubbed value: the wheel angle drives the foam crown at the guards and the
 * flash on each paddle, the stacks puff on the same beat, and the wake braids astern
 * as it lengthens. The camera rides three stops: broadside, wheel close, astern wake.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the scene lags behind the scroll
const WHEEL_TURNS = 2.4; // wheel revolutions across the whole scroll
const PADDLES = 12;
const WHEEL_X = -4.7;
const WHEEL_Z = 2.15;
const CAMERA_STOPS = [
  [0.5, 3.5, 19],
  [-9.8, 2.4, 9.6],
  [-19.5, 8.8, 2.6],
];
const TARGET_STOPS = [
  [2.2, 2.3, 0],
  [-3.6, 1.5, 0.6],
  [-2.5, 1.4, -0.4],
];
const FOV_KEYS = [42, 44, 46];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const TAU = Math.PI * 2;
const clamp01 = (v) => Math.min(1, Math.max(0, v));

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#e9c391');
scene.fog = new THREE.FogExp2('#e9c391', 0.028);

const camera = new THREE.PerspectiveCamera(FOV_KEYS[0], window.innerWidth / window.innerHeight, 0.1, 400);

function softPuffTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 5, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 250, 238, 0.95)');
  grad.addColorStop(0.55, 'rgba(255, 250, 238, 0.38)');
  grad.addColorStop(1, 'rgba(255, 250, 238, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const puffTex = softPuffTexture();

// --- River ------------------------------------------------------------------------------------
const waterUniforms = {
  uProgress: { value: 0 },
  uWheel: { value: 0 },
  uCrown: { value: 0.5 },
  uDeep: { value: new THREE.Color('#17372f') },
  uSky: { value: new THREE.Color('#ecca9d') },
  uFoam: { value: new THREE.Color('#fff3da') },
  uFogColor: { value: new THREE.Color('#e9c391') },
  uFogDensity: { value: 0.028 },
  uWheelPos: { value: new THREE.Vector2(WHEEL_X, WHEEL_Z) },
};
const water = new THREE.Mesh(
  new THREE.PlaneGeometry(320, 320),
  new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uProgress;
      uniform float uWheel;
      uniform float uCrown;
      uniform vec3 uDeep;
      uniform vec3 uSky;
      uniform vec3 uFoam;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec2 uWheelPos;
      varying vec3 vWorld;
      float hash01(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 q = f * f * (3.0 - 2.0 * f);
        float a = hash01(i);
        float b = hash01(i + vec2(1.0, 0.0));
        float c = hash01(i + vec2(0.0, 1.0));
        float d = hash01(i + vec2(1.0, 1.0));
        return mix(mix(a, b, q.x), mix(c, d, q.x), q.y);
      }
      void main() {
        vec2 q = vWorld.xz;
        float ripple = vnoise(q * 0.32 + vec2(uProgress * 2.6, uProgress * 1.2)) * 0.6
                     + vnoise(q * 1.15 + vec2(uProgress * 4.2, -uProgress * 2.0)) * 0.4;
        vec3 col = mix(uDeep, uSky, 0.16 + 0.2 * ripple);
        float glint = vnoise(q * 1.6 + vec2(uProgress * 3.1, 0.0));
        col += uSky * pow(max(glint - 0.58, 0.0) * 2.4, 2.0) * 0.45;

        // braided wake running aft from the stern: two strands cross and recross
        float along = clamp((-6.9 - vWorld.x) / 30.0, 0.0, 1.0);
        float wob = vWorld.x * 1.42 + uProgress * 5.5;
        float amp = 0.5 + 2.6 * along;
        float s = abs(sin(wob)) * amp;
        float m = abs(vWorld.z - 0.9);
        float froth = 0.6 + 0.4 * vnoise(q * 3.2 + vec2(uProgress * 3.0, vWorld.x * 0.4));
        float strand = 1.0 - smoothstep(0.12, 0.36, abs(m - s));
        float gap = smoothstep(0.5, 0.95, s - m);
        float wakeAmt = smoothstep(0.02, 0.3, uProgress)
                      * smoothstep(0.0, 0.03, along)
                      * (1.0 - smoothstep(0.5, 0.95, along));
        float churn = (1.0 - smoothstep(0.0, 2.9, length(vec2(vWorld.x + 7.6, (vWorld.z - 1.1) * 1.5)))) * 0.34;
        col = mix(col, uDeep, gap * wakeAmt * 0.4);
        float foam = clamp(strand * wakeAmt * (0.62 + 0.38 * froth) + churn * (0.4 + 0.45 * uProgress), 0.0, 0.88);
        col = mix(col, uFoam, foam);

        // foam crown churned out by the paddle wheel
        vec2 dw = vec2(vWorld.x - uWheelPos.x, (vWorld.z - uWheelPos.y) * 1.3);
        float pulse = 0.4 + 0.6 * pow(abs(sin(uWheel * 6.0)), 1.6);
        float crown = (1.0 - smoothstep(0.35, 2.6 * pulse + 0.5, length(dw))) * uCrown * pulse;
        crown *= 0.6 + 0.4 * vnoise(q * 3.0 + vec2(uProgress * 6.0, 0.0));
        col = mix(col, uFoam, clamp(crown, 0.0, 0.92));

        // bow wave (hugs the hull; fades out astern so the wake stays gold water)
        float bow = (1.0 - smoothstep(0.0, 0.55, abs(vWorld.z) - max(0.0, 6.9 - vWorld.x) * 0.4))
                  * (1.0 - smoothstep(4.4, 7.2, vWorld.x)) * (0.3 + 0.35 * uProgress)
                  * smoothstep(-9.0, -6.2, vWorld.x);
        col = mix(col, uFoam, bow);

        float dist = length(vWorld - cameraPosition);
        float fogF = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
        col = mix(col, uFogColor, clamp(fogF, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
);
water.rotation.x = -Math.PI / 2;
scene.add(water);

// --- Steamer ----------------------------------------------------------------------------------
{
  const s = new THREE.Shape();
  s.moveTo(-6.2, 0);
  s.quadraticCurveTo(-6.55, 1.05, -4.4, 1.42);
  s.lineTo(3.6, 1.5);
  s.quadraticCurveTo(5.7, 1.3, 6.7, 0);
  s.quadraticCurveTo(5.7, -1.3, 3.6, -1.5);
  s.lineTo(-4.4, -1.42);
  s.quadraticCurveTo(-6.55, -1.05, -6.2, 0);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 1.75,
    bevelEnabled: true,
    bevelThickness: 0.3,
    bevelSize: 0.2,
    bevelSegments: 2,
    steps: 1,
  });
  geo.rotateX(Math.PI / 2);
  const hull = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#182b21', roughness: 0.6, metalness: 0.08 }));
  hull.position.y = 1.2;
  scene.add(hull);
}

const cabinMat = new THREE.MeshStandardMaterial({ color: '#ece0c8', roughness: 0.55 });
const trimMat = new THREE.MeshStandardMaterial({ color: '#1d2320', roughness: 0.4 });
const roofMat = new THREE.MeshStandardMaterial({ color: '#8a5a34', roughness: 0.7 });
const whiteMat = new THREE.MeshStandardMaterial({ color: '#e8dcc2', roughness: 0.6 });
function addBox(w, h, d, x, y, z, mat) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  scene.add(m);
  return m;
}
addBox(8.8, 1.25, 2.3, 0.4, 2.14, 0, cabinMat);
addBox(8.3, 0.38, 2.38, 0.4, 2.42, 0, trimMat);
addBox(9.6, 0.12, 2.62, 0.2, 2.84, 0, roofMat);
addBox(5.2, 0.95, 1.9, -0.9, 3.37, 0, cabinMat);
addBox(4.8, 0.3, 1.98, -0.9, 3.55, 0, trimMat);
addBox(5.9, 0.1, 2.14, -0.9, 3.9, 0, roofMat);
addBox(1.6, 0.95, 1.5, 4.55, 3.0, 0, whiteMat);
addBox(1.95, 0.1, 1.72, 4.55, 3.53, 0, roofMat);
addBox(10.9, 0.06, 0.07, 0.2, 1.82, 1.66, whiteMat);
addBox(10.9, 0.06, 0.07, 0.2, 1.82, -1.66, whiteMat);

const stackPos = [
  [-1.0, 0.45],
  [-2.4, -0.45],
];
for (const [sx, sz] of stackPos) {
  const stack = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.34, 2.4, 16),
    new THREE.MeshStandardMaterial({ color: '#17130e', roughness: 0.5 })
  );
  stack.position.set(sx, 5.1, sz);
  scene.add(stack);
  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(0.33, 0.33, 0.22, 16),
    new THREE.MeshStandardMaterial({ color: '#b57f2e', roughness: 0.4, metalness: 0.4, emissive: '#4a3306', emissiveIntensity: 0.6 })
  );
  band.position.set(sx, 5.9, sz);
  scene.add(band);
}

// --- Paddle wheel -----------------------------------------------------------------------------
const wheelGroup = new THREE.Group();
wheelGroup.position.set(WHEEL_X, 1.1, WHEEL_Z);
scene.add(wheelGroup);
const paddleMats = [];
{
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 2.5, 12),
    new THREE.MeshStandardMaterial({ color: '#3a3f45', roughness: 0.5, metalness: 0.6 })
  );
  hub.rotation.x = Math.PI / 2;
  wheelGroup.add(hub);
  const armGeo = new THREE.BoxGeometry(1.15, 0.09, 0.09);
  const armMat = new THREE.MeshStandardMaterial({ color: '#6b4a2c', roughness: 0.7 });
  const paddleGeo = new THREE.BoxGeometry(0.62, 0.1, 1.7);
  const ringGeo = new THREE.TorusGeometry(1.64, 0.05, 8, 44);
  const ringMat = new THREE.MeshStandardMaterial({ color: '#4c5860', roughness: 0.45, metalness: 0.6 });
  for (let i = 0; i < PADDLES; i++) {
    const a = (i / PADDLES) * TAU;
    const arm = new THREE.Mesh(armGeo, armMat);
    arm.position.set(Math.cos(a) * 0.78, Math.sin(a) * 0.78, 0);
    arm.rotation.z = a;
    wheelGroup.add(arm);
    const mat = new THREE.MeshStandardMaterial({ color: '#e2d3b4', roughness: 0.62, emissive: '#d98e35', emissiveIntensity: 0 });
    paddleMats.push(mat);
    const paddle = new THREE.Mesh(paddleGeo, mat);
    paddle.position.set(Math.cos(a) * 1.62, Math.sin(a) * 1.62, 0);
    paddle.rotation.z = a;
    wheelGroup.add(paddle);
  }
  for (const zOff of [-0.62, 0.62]) {
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.z = zOff;
    wheelGroup.add(ring);
  }
  const beamMat = new THREE.MeshStandardMaterial({ color: '#4a3623', roughness: 0.75 });
  for (const yOff of [0.5, -0.5]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.9), beamMat);
    beam.position.set(0, yOff, -0.25);
    wheelGroup.add(beam);
  }
}

// --- Banks and tree line ----------------------------------------------------------------------
{
  const treeGeo = new THREE.ConeGeometry(1, 1, 6);
  treeGeo.translate(0, 0.5, 0);
  const trees = new THREE.InstancedMesh(
    treeGeo,
    new THREE.MeshStandardMaterial({ color: '#15251b', roughness: 0.95 }),
    30
  );
  let seed = 9;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const dum = new THREE.Object3D();
  for (let i = 0; i < 30; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const s = 1.6 + rnd() * 2.6;
    dum.position.set(-75 + rnd() * 115, 0.1, side * (20 + rnd() * 5));
    dum.scale.set(s * (0.7 + rnd() * 0.5), s * (1.6 + rnd() * 1.6), s);
    dum.rotation.y = rnd() * TAU;
    dum.updateMatrix();
    trees.setMatrixAt(i, dum.matrix);
  }
  scene.add(trees);
  const bankMat = new THREE.MeshStandardMaterial({ color: '#14231a', roughness: 0.95 });
  for (const side of [-1, 1]) {
    const bank = new THREE.Mesh(new THREE.BoxGeometry(220, 0.9, 3.4), bankMat);
    bank.position.set(-20, 0, side * 23);
    scene.add(bank);
  }
}

// --- Lights -----------------------------------------------------------------------------------
scene.add(new THREE.HemisphereLight('#f6dfb4', '#24312a', 0.55));
const sun = new THREE.DirectionalLight('#ffd9a4', 2.1);
sun.position.set(-10, 7, 7);
scene.add(sun);
const fillLight = new THREE.DirectionalLight('#d8e2da', 0.35);
fillLight.position.set(8, 4, -5);
scene.add(fillLight);

// --- Spray at the wheel -----------------------------------------------------------------------
const SPRAY_COUNT = 240;
const sprayGeo = new THREE.BufferGeometry();
sprayGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPRAY_COUNT * 3), 3));
{
  const thetas = new Float32Array(SPRAY_COUNT);
  const seeds = new Float32Array(SPRAY_COUNT);
  for (let i = 0; i < SPRAY_COUNT; i++) {
    thetas[i] = Math.PI * (0.72 + Math.random() * 1.56);
    seeds[i] = Math.random();
  }
  sprayGeo.setAttribute('aTheta', new THREE.BufferAttribute(thetas, 1));
  sprayGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
}
const sprayUniforms = {
  uWheel: { value: 0 },
  uCrown: { value: 0.5 },
  uPx: { value: renderer.getPixelRatio() },
  uOrigin: { value: new THREE.Vector3(WHEEL_X, 0.15, WHEEL_Z) },
  uFoam: { value: new THREE.Color('#fff3da') },
};
const spray = new THREE.Points(
  sprayGeo,
  new THREE.ShaderMaterial({
    uniforms: sprayUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      attribute float aTheta;
      attribute float aSeed;
      uniform float uWheel;
      uniform float uCrown;
      uniform float uPx;
      uniform vec3 uOrigin;
      varying float vFade;
      void main() {
        float t = fract(aSeed * 7.31 + uWheel * (0.55 + 0.45 * aSeed) * 0.5);
        float ang = aTheta - uWheel * (0.9 + 0.2 * aSeed);
        float rad = 1.6 + t * (1.0 + 0.9 * aSeed);
        vec3 p;
        p.x = uOrigin.x + cos(ang) * rad;
        p.y = uOrigin.y + sin(ang) * rad * 0.85 + sin(min(t * 2.4, 3.1416)) * (0.7 + 1.2 * aSeed) - t * t * 1.7;
        p.z = uOrigin.z + (aSeed - 0.5) * 1.3;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vFade = (1.0 - t) * uCrown;
        gl_PointSize = clamp((2.4 + 2.8 * aSeed) * uPx * 150.0 / max(1.0, -mv.z), 1.0, 11.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uFoam;
      varying float vFade;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        float a = (1.0 - smoothstep(0.1, 0.5, d)) * vFade;
        if (a < 0.02) discard;
        gl_FragColor = vec4(uFoam, a * 0.85);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
);
scene.add(spray);

// --- Smoke ------------------------------------------------------------------------------------
const puffs = [];
for (const [sx, sz] of stackPos) {
  for (let i = 0; i < 26; i++) {
    const mat = new THREE.SpriteMaterial({ map: puffTex, transparent: true, opacity: 0, depthWrite: false });
    const sp = new THREE.Sprite(mat);
    scene.add(sp);
    puffs.push({ mat, sp, x: sx, z: sz, i });
  }
}

// --- Scroll rig -------------------------------------------------------------------------------
const cameraPath = new THREE.CatmullRomCurve3(CAMERA_STOPS.map((s) => new THREE.Vector3(...s)));
const targetPath = new THREE.CatmullRomCurve3(TARGET_STOPS.map((s) => new THREE.Vector3(...s)));
const fovPath = new THREE.CatmullRomCurve3(FOV_KEYS.map((f) => new THREE.Vector3(f, 0, 0)));

const move = { progress: 0 };
const dwell = (p) => {
  const scaled = p * (captions.length - 1);
  const segment = Math.min(captions.length - 2, Math.floor(scaled));
  const local = scaled - segment;
  return (segment + local * local * (3 - 2 * local)) / (captions.length - 1);
};

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      const deg = String(Math.round((p * WHEEL_TURNS * 360) % 360)).padStart(3, '0');
      const beat = String(Math.floor(2.5 + (p * WHEEL_TURNS * TAU) / Math.PI)).padStart(2, '0');
      readout.textContent = `WHEEL ${deg}° · BEAT ${beat}`;
      gsap.set(fill, { scaleX: p });
    },
  },
});
timeline.to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

const stopAt = (i) => i / (captions.length - 1);
captions.forEach((caption, i) => {
  const stop = stopAt(i);
  const first = i === 0;
  const last = i === captions.length - 1;
  const shown = first ? 0 : stop - 0.07;
  const hidden = last ? 1 : stop + 0.16;
  timeline
    .fromTo(
      caption,
      { autoAlpha: 0, yPercent: 12 },
      { autoAlpha: 1, yPercent: 0, duration: shown - (first ? 0 : stop - 0.12), ease: 'power2.out' },
      first ? 0 : stop - 0.12
    )
    .to(caption, { autoAlpha: 1, duration: hidden - shown }, shown);
  if (!last) timeline.to(caption, { autoAlpha: 0, yPercent: -10, duration: 0.07, ease: 'power2.in' }, hidden);
});

const camPos = new THREE.Vector3();
const camTgt = new THREE.Vector3();
renderer.setAnimationLoop(() => {
  const p = dwell(clamp01(move.progress));
  const wheelA = p * WHEEL_TURNS * TAU;
  waterUniforms.uProgress.value = p;
  waterUniforms.uWheel.value = wheelA;
  waterUniforms.uCrown.value = 0.55 + 0.45 * Math.sin(Math.PI * clamp01((p - 0.06) / 0.88));
  sprayUniforms.uWheel.value = wheelA;
  sprayUniforms.uCrown.value = waterUniforms.uCrown.value;
  wheelGroup.rotation.z = -wheelA;
  for (let i = 0; i < PADDLES; i++) {
    const a = (i / PADDLES) * TAU;
    paddleMats[i].emissiveIntensity = Math.pow(Math.max(0, Math.sin(a - wheelA - 0.55)), 5) * 1.6;
  }
  const beat = 2.5 + wheelA / Math.PI;
  for (const pf of puffs) {
    const age = beat - pf.i * 0.185;
    const on = age > 0 && age < 4.6;
    const u = clamp01(age / 4.6);
    pf.mat.opacity = on ? 0.4 * Math.pow(1 - u, 1.35) * Math.min(1, age * 5) : 0;
    const s = on ? 0.6 + u * 2.3 : 0.001;
    pf.sp.scale.set(s, s, 1);
    pf.sp.position.set(pf.x - u * 3.4, 6.4 + u * 5.6, pf.z + Math.sin(pf.i * 2.1) * 0.3 * u);
  }
  const dt = clamp01(p);
  cameraPath.getPoint(dt, camPos);
  targetPath.getPoint(dt, camTgt);
  camera.position.copy(camPos);
  camera.lookAt(camTgt);
  camera.fov = fovPath.getPoint(dt).x;
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
