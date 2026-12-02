/**
 * Curl-noise particle field.
 *
 * A few hundred "trains" of points travel through the volume. The head of a train drifts
 * with the wind; every other point in the train sits one more integration step along the
 * velocity field behind that head. Each train is therefore one real streamline, drawn as a
 * dashed line. The flow is wind plus the curl of two simplex-noise
 * potentials (divergence-free, so tracers swirl without bunching up). Everything is computed
 * in the vertex shader: nothing is integrated on the CPU. Scroll stirs the field: it
 * advances the noise in time, strengthens the turbulence and adds a broad vortex around the
 * view axis that the trains coil around.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 21600; // points in the field
const TRAIN = 36; // points per streamline, one per integration step
const STEPS = TRAIN - 1; // integration steps along one streamline; cost grows with this
const STEP = 0.16; // world units per step, so a streamline is STEPS * STEP long
const VOLUME = [18, 9.6, 7]; // x, y, z extent the trains are seeded in
const TRAVEL = 8; // world units a train's head covers over one life
const LIFE = 18; // seconds a train lives at rest
const WIND = [0.92, 0.16, 0.36]; // direction of the mean flow
const STRENGTH = 0.38; // turbulence strength at rest, relative to the wind
const STIR_STRENGTH = 0.22; // extra turbulence at full scroll
const FREQUENCY = 0.12; // spatial frequency of the noise at rest
const STIR_FREQUENCY = 0.08; // extra frequency at full scroll
const FLOW = 0.075; // how fast the noise itself drifts (ambient)
const SCROLL_TIME = 4.5; // how far one full scroll advances the noise in time
const STIR_SPEED = 1.3; // relative speed-up of the trains at full scroll
const VORTEX = 1.1; // angular speed of the vortex at full scroll
const EYE = [1.9, 0.5]; // x, y position of the vortex eye, to the right of the headline
const SWIRL_RADIUS = 8.5; // distance from the eye at which the vortex fades out
const ORBIT = 1.6; // radians a train's head orbits the eye over one life at full scroll
const SIZE = 44; // sprite size at the focal distance, in pixels
const SCRUB = 1.1; // seconds the field lags behind the scroll
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const chapters = [...document.querySelectorAll('[data-chapter]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const cue = document.querySelector('.cue');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(new THREE.Color('#05070d'), 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0, 11.5);

// Seeded so the field looks the same on every load.
let seed = 11;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// Points are built in trains: TRAIN consecutive points share a seed position, size and tint
// and differ only in how far along the streamline they sit.
const trains = Math.floor(COUNT / TRAIN);
const count = trains * TRAIN;
const base = new Float32Array(count * 3);
const phase = new Float32Array(count);
const along = new Float32Array(count);
const scale = new Float32Array(count);
const tint = new Float32Array(count);
const jitter = new Float32Array(count * 3);
const rand = new Float32Array(count);
for (let index = 0; index < trains; index++) {
  const x = (random() - 0.5) * VOLUME[0];
  const y = (random() - 0.5) * VOLUME[1];
  const z = (random() - 0.5) * VOLUME[2];
  const offset = random();
  const size = 0.7 + Math.pow(random(), 2) * 1.3;
  const colour = random();
  const strength = random();
  for (let step = 0; step < TRAIN; step++) {
    const at = index * TRAIN + step;
    base.set([x, y, z], at * 3);
    phase[at] = offset;
    along[at] = step / (TRAIN - 1);
    scale[at] = size * (0.9 + random() * 0.2);
    tint[at] = colour;
    rand[at] = strength;
  }
}

const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.BufferAttribute(base, 3));
geometry.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
geometry.setAttribute('aAlong', new THREE.BufferAttribute(along, 1));
geometry.setAttribute('aScale', new THREE.BufferAttribute(scale, 1));
geometry.setAttribute('aTint', new THREE.BufferAttribute(tint, 1));
geometry.setAttribute('aRand', new THREE.BufferAttribute(rand, 1));

const uniforms = {
  uTime: { value: 0 },
  uStir: { value: 0 },
  uScroll: { value: 0 },
  uWind: { value: new THREE.Vector3(...WIND).normalize() },
  uTravel: { value: TRAVEL },
  uSpeed: { value: 1 / LIFE },
  uStep: { value: STEP },
  uStrength: { value: STRENGTH },
  uFrequency: { value: FREQUENCY },
  uFlow: { value: FLOW },
  uScrollTime: { value: SCROLL_TIME },
  uVortex: { value: 0 },
  uSwirlRadius: { value: SWIRL_RADIUS },
  uEye: { value: new THREE.Vector2(...EYE) },
  uOrbit: { value: ORBIT },
  uNear: { value: 5 },
  uFar: { value: 18 },
  uSize: { value: SIZE },
  uPixelRatio: { value: renderer.getPixelRatio() },
  uIvory: { value: new THREE.Color('#fff4e2') },
  uEmber: { value: new THREE.Color('#ffa978') },
  uIce: { value: new THREE.Color('#8cc6ff') },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  defines: { STEPS },
  transparent: true,
  depthWrite: false,
  depthTest: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    uniform float uTime;
    uniform float uStir;
    uniform float uScroll;
    uniform vec3 uWind;
    uniform float uTravel;
    uniform float uSpeed;
    uniform float uStep;
    uniform float uStrength;
    uniform float uFrequency;
    uniform float uFlow;
    uniform float uScrollTime;
    uniform float uVortex;
    uniform float uSwirlRadius;
    uniform vec2 uEye;
    uniform float uOrbit;
    uniform float uNear;
    uniform float uFar;
    uniform float uSize;
    uniform float uPixelRatio;

    attribute float aPhase;
    attribute float aAlong;
    attribute float aScale;
    attribute float aTint;
    attribute float aRand;

    varying float vAlpha;
    varying float vWarm;
    varying float vDepth;

    // Simplex noise, 3D (Ashima Arts / Ian McEwan, MIT).
    vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
    vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
    vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
    vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

    float snoise(vec3 v) {
      const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
      const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
      vec3 i = floor(v + dot(v, C.yyy));
      vec3 x0 = v - i + dot(i, C.xxx);
      vec3 g = step(x0.yzx, x0.xyz);
      vec3 l = 1.0 - g;
      vec3 i1 = min(g.xyz, l.zxy);
      vec3 i2 = max(g.xyz, l.zxy);
      vec3 x1 = x0 - i1 + C.xxx;
      vec3 x2 = x0 - i2 + C.yyy;
      vec3 x3 = x0 - D.yyy;
      i = mod289(i);
      vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
      float n_ = 0.142857142857;
      vec3 ns = n_ * D.wyz - D.xzx;
      vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
      vec4 x_ = floor(j * ns.z);
      vec4 y_ = floor(j - 7.0 * x_);
      vec4 x = x_ * ns.x + ns.yyyy;
      vec4 y = y_ * ns.x + ns.yyyy;
      vec4 h = 1.0 - abs(x) - abs(y);
      vec4 b0 = vec4(x.xy, y.xy);
      vec4 b1 = vec4(x.zw, y.zw);
      vec4 s0 = floor(b0) * 2.0 + 1.0;
      vec4 s1 = floor(b1) * 2.0 + 1.0;
      vec4 sh = -step(h, vec4(0.0));
      vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
      vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
      vec3 p0 = vec3(a0.xy, h.x);
      vec3 p1 = vec3(a0.zw, h.y);
      vec3 p2 = vec3(a1.xy, h.z);
      vec3 p3 = vec3(a1.zw, h.w);
      vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
      p0 *= norm.x;
      p1 *= norm.y;
      p2 *= norm.z;
      p3 *= norm.w;
      vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
      m = m * m;
      return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
    }

    // Gradient of one noise field by central differences: six taps.
    vec3 gradient(vec3 p) {
      const float e = 0.1;
      return vec3(
        snoise(p + vec3(e, 0.0, 0.0)) - snoise(p - vec3(e, 0.0, 0.0)),
        snoise(p + vec3(0.0, e, 0.0)) - snoise(p - vec3(0.0, e, 0.0)),
        snoise(p + vec3(0.0, 0.0, e)) - snoise(p - vec3(0.0, 0.0, e))
      ) / (2.0 * e);
    }

    // Curl noise: two noise gradients crossed with fixed axes. Each term is the curl of a
    // vector field, so the sum is divergence-free: tracers swirl but never bunch up.
    vec3 turbulence(vec3 p) {
      const vec3 a1 = vec3(1.0, 0.35, 0.2);
      const vec3 a2 = vec3(-0.3, 1.0, 0.6);
      return cross(gradient(p), a1) + cross(gradient(p + vec3(113.5, 71.2, 47.9)), a2);
    }

    vec3 velocity(vec3 p) {
      float drift = uTime * uFlow + uScroll * uScrollTime;
      vec3 v = uWind + turbulence(p * uFrequency + vec3(0.0, 0.0, drift)) * uStrength;
      // Stir: a broad vortex around a point right of the headline. It fades out towards its
      // rim and pulls gently inward, so the streamlines spiral instead of circling.
      vec2 offset = p.xy - uEye;
      float radius = length(offset);
      float falloff = 1.0 - smoothstep(0.0, uSwirlRadius, radius);
      v.xy += (vec2(-offset.y, offset.x) - offset / max(radius, 0.5) * 0.3) * uVortex * falloff;
      return v;
    }

    void main() {
      // Life phase: a train is born, crosses the field and fades out, then starts again.
      float life = fract(aPhase + uTime * uSpeed);

      // The head of the train drifts with the wind and, once stirred, orbits the eye.
      vec3 head = position + uWind * (life - 0.5) * uTravel;
      float orbit = uStir * (life - 0.5) * uOrbit;
      float cs = cos(orbit);
      float sn = sin(orbit);
      vec2 around = head.xy - uEye;
      head.xy = uEye + mat2(cs, -sn, sn, cs) * around;

      // Integrate the field from the head: bead i sits i steps along the streamline.
      vec3 p = head;
      float reach = aAlong * float(STEPS);
      for (int i = 0; i < STEPS; i++) {
        if (float(i) >= reach) break;
        p += normalize(velocity(p)) * uStep;
      }

      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;

      float distanceToCamera = -mv.z;
      float tail = 1.0 - smoothstep(0.3, 1.0, aAlong) * 0.6; // bright head, fading tail
      gl_PointSize = max(uSize * uPixelRatio * aScale * (0.7 + 0.3 * tail) / distanceToCamera, 1.5);

      // Fade in at birth and out at the end of a life; far trains are dimmer.
      float fade = smoothstep(0.0, 0.16, life) * (1.0 - smoothstep(0.84, 1.0, life));
      float depth = smoothstep(uFar, uNear, distanceToCamera);
      vAlpha = fade * tail * (0.2 + 0.8 * depth) * (0.5 + 0.5 * aRand);
      vWarm = aTint;
      vDepth = depth;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uIvory;
    uniform vec3 uEmber;
    uniform vec3 uIce;
    varying float vAlpha;
    varying float vWarm;
    varying float vDepth;

    void main() {
      float radius = length(gl_PointCoord - 0.5) * 2.0;
      if (radius > 1.0) discard;
      // Soft round sprite: a bright core inside a faint halo.
      float core = 1.0 - smoothstep(0.0, 0.5, radius);
      float halo = (1.0 - smoothstep(0.2, 1.0, radius)) * 0.28;
      vec3 warm = mix(uIvory, uEmber, smoothstep(0.55, 0.95, vWarm));
      vec3 color = mix(uIce, warm, smoothstep(0.05, 0.55, vDepth));
      gl_FragColor = vec4(color * (core + halo) * vAlpha, 1.0);
      #include <colorspace_fragment>
    }
  `,
});

const points = new THREE.Points(geometry, material);
points.frustumCulled = false;
scene.add(points);

// Progress lives on a plain object so one timeline can scrub the field and every chapter.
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

// Chapters hold while their state of the field is on screen and crossfade while it travels.
const HOLD = 0.12; // half-width of a chapter, as a share of the scroll
chapters.forEach((chapter, index) => {
  const centre = index / (chapters.length - 1);
  if (index > 0) {
    timeline.fromTo(chapter, { autoAlpha: 0, yPercent: 10 }, { autoAlpha: 1, yPercent: 0, duration: HOLD, ease: 'power2.out' }, centre - 2 * HOLD);
  }
  if (index < chapters.length - 1) {
    timeline.to(chapter, { autoAlpha: 0, yPercent: -10, duration: HOLD, ease: 'power2.in' }, centre + HOLD);
  }
});
timeline.to(cue, { autoAlpha: 0, duration: 0.2, ease: 'power1.out' }, 0.76);

renderer.setAnimationLoop((time) => {
  const progress = state.progress;
  const stir = progress * progress * (3 - 2 * progress);
  uniforms.uTime.value = time * 0.001;
  uniforms.uStir.value = stir;
  uniforms.uScroll.value = progress;
  uniforms.uSpeed.value = (1 / LIFE) * (1 + stir * STIR_SPEED);
  uniforms.uStrength.value = STRENGTH + stir * STIR_STRENGTH;
  uniforms.uFrequency.value = FREQUENCY + stir * STIR_FREQUENCY;
  uniforms.uVortex.value = stir * VORTEX;
  readout.textContent = String(Math.round(stir * 100)).padStart(3, '0');
  fill.style.transform = 'scaleX(' + stir + ')';
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uPixelRatio.value = renderer.getPixelRatio();
});
