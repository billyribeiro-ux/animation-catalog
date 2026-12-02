/**
 * A small GPGPU fluid: the classic stable-fluids solver, every stage rendered into
 * half-float textures with fullscreen quads. Velocity lives on a 256² grid, dye on a 512²
 * grid; pressure is relaxed with Jacobi iterations. Each frame: splat impulses, curl,
 * vorticity confinement, divergence, pressure solve, gradient subtract, then semi-Lagrangian
 * advection of velocity and dye. The pointer injects momentum and the field wraps around a
 * torus, so an ambient drip keeps it painting forever even when nobody is stirring.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SIM_RES = 256;            // velocity / pressure grid
const DYE_RES = 512;            // dye grid
const PRESSURE_ITERS = 14;      // Jacobi relaxation steps per frame
const PRESSURE_DECAY = 0.8;     // old pressure kept between frames, warm-starts the solve
const CURL = 22;                // vorticity confinement strength; higher = swirlier
const VELOCITY_DISSIPATION = 0.16; // how fast momentum dies
const DYE_DISSIPATION = 0.42;   // how fast the dye fades
const SPLAT_FORCE = 5200;       // impulse per unit of pointer travel
const SPLAT_RADIUS = 0.0032;    // gaussian radius of a splat, in squared-uv units
const DRIP_EVERY = 1.15;        // seconds between ambient drips
const STEP_RATE = 60;           // solver steps per real second
const MAX_STEPS = 3;            // steps run per frame at most
const WARM_STEPS = 26;          // solver steps pre-run at load so the first frame has curls
const PALETTE = ['#ffd39a', '#7ad7f0', '#f38fb8', '#a2f5c4'];
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);

const camera = new THREE.Camera();
const scene = new THREE.Scene();
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
quad.frustumCulled = false;
scene.add(quad);

function pass(material, target) {
  quad.material = material;
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
}

const makeRT = (w, h, filter, wrap) =>
  new THREE.WebGLRenderTarget(w, h, {
    wrapS: wrap,
    wrapT: wrap,
    minFilter: filter,
    magFilter: filter,
    format: THREE.RGBAFormat,
    type: THREE.HalfFloatType,
    depthBuffer: false,
  });

function doubleRT(w, h, filter, wrap) {
  const rt = { read: makeRT(w, h, filter, wrap), write: makeRT(w, h, filter, wrap) };
  rt.swap = () => {
    const t = rt.read;
    rt.read = rt.write;
    rt.write = t;
  };
  return rt;
}

const velocity = doubleRT(SIM_RES, SIM_RES, THREE.LinearFilter, THREE.RepeatWrapping);
const dye = doubleRT(DYE_RES, DYE_RES, THREE.LinearFilter, THREE.RepeatWrapping);
const pressure = doubleRT(SIM_RES, SIM_RES, THREE.NearestFilter, THREE.ClampToEdgeWrapping);
const divergence = makeRT(SIM_RES, SIM_RES, THREE.NearestFilter, THREE.ClampToEdgeWrapping);
const curlRT = makeRT(SIM_RES, SIM_RES, THREE.NearestFilter, THREE.ClampToEdgeWrapping);

const simTexel = new THREE.Vector2(1 / SIM_RES, 1 / SIM_RES);
const dyeTexel = new THREE.Vector2(1 / DYE_RES, 1 / DYE_RES);

const VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec2 vL;
  varying vec2 vR;
  varying vec2 vT;
  varying vec2 vB;
  uniform vec2 uTexel;
  void main() {
    vUv = uv;
    vL = vUv - vec2(uTexel.x, 0.0);
    vR = vUv + vec2(uTexel.x, 0.0);
    vT = vUv + vec2(0.0, uTexel.y);
    vB = vUv - vec2(0.0, uTexel.y);
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const material = ({ fragmentShader, uniforms, texel }) =>
  new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader,
    uniforms: { uTexel: { value: texel }, ...uniforms },
  });

const curlMat = material({
  texel: simTexel,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    varying vec2 vL;
    varying vec2 vR;
    varying vec2 vT;
    varying vec2 vB;
    uniform sampler2D uVelocity;
    void main() {
      float L = texture2D(uVelocity, vL).y;
      float R = texture2D(uVelocity, vR).y;
      float T = texture2D(uVelocity, vT).x;
      float B = texture2D(uVelocity, vB).x;
      gl_FragColor = vec4(0.5 * (R - L - T + B), 0.0, 0.0, 1.0);
    }
  `,
  uniforms: { uVelocity: { value: null } },
});

const vortMat = material({
  texel: simTexel,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    varying vec2 vL;
    varying vec2 vR;
    varying vec2 vT;
    varying vec2 vB;
    uniform sampler2D uVelocity;
    uniform sampler2D uCurl;
    uniform float uCurlStrength;
    uniform float uDt;
    void main() {
      float L = texture2D(uCurl, vL).x;
      float R = texture2D(uCurl, vR).x;
      float T = texture2D(uCurl, vT).x;
      float B = texture2D(uCurl, vB).x;
      float C = texture2D(uCurl, vUv).x;
      vec2 force = 0.5 * vec2(abs(T) - abs(B), abs(R) - abs(L));
      force /= length(force) + 0.0001;
      force *= uCurlStrength * C;
      force.y *= -1.0;
      vec2 vel = texture2D(uVelocity, vUv).xy + force * uDt;
      vel = clamp(vel, -1000.0, 1000.0);
      gl_FragColor = vec4(vel, 0.0, 1.0);
    }
  `,
  uniforms: {
    uVelocity: { value: null },
    uCurl: { value: null },
    uCurlStrength: { value: CURL },
    uDt: { value: 0 },
  },
});

const divMat = material({
  texel: simTexel,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    varying vec2 vL;
    varying vec2 vR;
    varying vec2 vT;
    varying vec2 vB;
    uniform sampler2D uVelocity;
    void main() {
      float L = texture2D(uVelocity, vL).x;
      float R = texture2D(uVelocity, vR).x;
      float T = texture2D(uVelocity, vT).y;
      float B = texture2D(uVelocity, vB).y;
      gl_FragColor = vec4(0.5 * (R - L + T - B), 0.0, 0.0, 1.0);
    }
  `,
  uniforms: { uVelocity: { value: null } },
});

const clearMat = material({
  texel: simTexel,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D uTexture;
    uniform float uValue;
    void main() {
      gl_FragColor = uValue * texture2D(uTexture, vUv);
    }
  `,
  uniforms: { uTexture: { value: null }, uValue: { value: PRESSURE_DECAY } },
});

const pressMat = material({
  texel: simTexel,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    varying vec2 vL;
    varying vec2 vR;
    varying vec2 vT;
    varying vec2 vB;
    uniform sampler2D uPressure;
    uniform sampler2D uDivergence;
    void main() {
      float L = texture2D(uPressure, vL).x;
      float R = texture2D(uPressure, vR).x;
      float T = texture2D(uPressure, vT).x;
      float B = texture2D(uPressure, vB).x;
      float div = texture2D(uDivergence, vUv).x;
      gl_FragColor = vec4((L + R + B + T - div) * 0.25, 0.0, 0.0, 1.0);
    }
  `,
  uniforms: { uPressure: { value: null }, uDivergence: { value: null } },
});

const gradMat = material({
  texel: simTexel,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    varying vec2 vL;
    varying vec2 vR;
    varying vec2 vT;
    varying vec2 vB;
    uniform sampler2D uPressure;
    uniform sampler2D uVelocity;
    void main() {
      float L = texture2D(uPressure, vL).x;
      float R = texture2D(uPressure, vR).x;
      float T = texture2D(uPressure, vT).x;
      float B = texture2D(uPressure, vB).x;
      vec2 vel = texture2D(uVelocity, vUv).xy - vec2(R - L, T - B);
      gl_FragColor = vec4(vel, 0.0, 1.0);
    }
  `,
  uniforms: { uPressure: { value: null }, uVelocity: { value: null } },
});

const advMat = material({
  texel: simTexel,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D uVelocity;
    uniform sampler2D uSource;
    uniform vec2 uVelTexel;
    uniform float uDt;
    uniform float uDissipation;
    void main() {
      vec2 vel = texture2D(uVelocity, vUv).xy;
      vec2 pos = vUv - uDt * vel * uVelTexel;
      vec4 result = texture2D(uSource, pos);
      gl_FragColor = result / (1.0 + uDissipation * uDt);
    }
  `,
  uniforms: {
    uVelocity: { value: null },
    uSource: { value: null },
    uVelTexel: { value: simTexel },
    uDt: { value: 0 },
    uDissipation: { value: 0 },
  },
});

const splatMat = material({
  texel: dyeTexel,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D uTarget;
    uniform float uAspect;
    uniform vec2 uPoint;
    uniform vec3 uColor;
    uniform float uRadius;
    void main() {
      vec2 pm = vUv - uPoint;
      pm.x *= uAspect;
      float g = exp(-dot(pm, pm) / uRadius);
      vec3 base = texture2D(uTarget, vUv).xyz;
      gl_FragColor = vec4(base + g * uColor, 1.0);
    }
  `,
  uniforms: {
    uTarget: { value: null },
    uAspect: { value: window.innerWidth / window.innerHeight },
    uPoint: { value: new THREE.Vector2(0.5, 0.5) },
    uColor: { value: new THREE.Vector3() },
    uRadius: { value: SPLAT_RADIUS },
  },
});

const displayMat = material({
  texel: dyeTexel,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D uDye;
    void main() {
      vec3 dye = texture2D(uDye, vUv).rgb;
      vec3 col = vec3(0.047, 0.058, 0.082);
      col += 1.0 - exp(-dye * 1.5);
      vec2 q = vUv - 0.5;
      col *= 1.0 - dot(q, q) * 0.6;
      float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
      col += (grain - 0.5) * 0.012;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
  uniforms: { uDye: { value: null } },
});

function step(dt) {
  curlMat.uniforms.uVelocity.value = velocity.read.texture;
  pass(curlMat, curlRT);

  vortMat.uniforms.uVelocity.value = velocity.read.texture;
  vortMat.uniforms.uCurl.value = curlRT.texture;
  vortMat.uniforms.uDt.value = dt;
  pass(vortMat, velocity.write);
  velocity.swap();

  divMat.uniforms.uVelocity.value = velocity.read.texture;
  pass(divMat, divergence);

  clearMat.uniforms.uTexture.value = pressure.read.texture;
  pass(clearMat, pressure.write);
  pressure.swap();

  pressMat.uniforms.uDivergence.value = divergence.texture;
  for (let i = 0; i < PRESSURE_ITERS; i++) {
    pressMat.uniforms.uPressure.value = pressure.read.texture;
    pass(pressMat, pressure.write);
    pressure.swap();
  }

  gradMat.uniforms.uPressure.value = pressure.read.texture;
  gradMat.uniforms.uVelocity.value = velocity.read.texture;
  pass(gradMat, velocity.write);
  velocity.swap();

  advMat.uniforms.uVelocity.value = velocity.read.texture;
  advMat.uniforms.uSource.value = velocity.read.texture;
  advMat.uniforms.uVelTexel.value = simTexel;
  advMat.uniforms.uDt.value = dt;
  advMat.uniforms.uDissipation.value = VELOCITY_DISSIPATION;
  pass(advMat, velocity.write);
  velocity.swap();

  advMat.uniforms.uVelocity.value = velocity.read.texture;
  advMat.uniforms.uSource.value = dye.read.texture;
  advMat.uniforms.uDt.value = dt;
  advMat.uniforms.uDissipation.value = DYE_DISSIPATION;
  pass(advMat, dye.write);
  dye.swap();
}

const palette = PALETTE.map((hex) => new THREE.Color(hex));

function splat(x, y, dx, dy, color) {
  splatMat.uniforms.uPoint.value.set(x, y);
  splatMat.uniforms.uRadius.value = SPLAT_RADIUS;
  splatMat.uniforms.uTarget.value = velocity.read.texture;
  splatMat.uniforms.uColor.value.set(dx * SPLAT_FORCE, dy * SPLAT_FORCE, 0.0);
  pass(splatMat, velocity.write);
  velocity.swap();
  splatMat.uniforms.uTarget.value = dye.read.texture;
  splatMat.uniforms.uRadius.value = SPLAT_RADIUS * 2.0;
  splatMat.uniforms.uColor.value.set(color.r * 0.5, color.g * 0.5, color.b * 0.5);
  pass(splatMat, dye.write);
  dye.swap();
}

// Warm start: three composed splats, then let the curls develop before the first frame.
splat(0.36, 0.44, 0.9, 0.25, palette[0]);
splat(0.62, 0.58, -0.85, -0.1, palette[1]);
splat(0.50, 0.30, 0.15, -0.9, palette[2]);
for (let i = 0; i < WARM_STEPS; i++) step(1 / STEP_RATE);

let last = 0;
let owed = 0;
let nextDrip = 400;
let drips = 0;
renderer.setAnimationLoop((ms) => {
  const dt = Math.min((ms - last) / 1000, 0.1);
  last = ms;
  if (ms > nextDrip) {
    const ang = drips * 2.39996;
    const r = 0.16 + 0.07 * Math.sin(drips * 1.7);
    const x = 0.5 + Math.cos(ang) * r * 0.85;
    const y = 0.5 + Math.sin(ang) * r;
    splat(x, y, -Math.sin(ang) * 0.8, Math.cos(ang) * 0.8, palette[drips % palette.length]);
    drips++;
    nextDrip = ms + DRIP_EVERY * 1000;
  }
  owed = Math.min(owed + dt * STEP_RATE, MAX_STEPS);
  const steps = Math.floor(owed);
  owed -= steps;
  for (let i = 0; i < steps; i++) step(1 / STEP_RATE);
  displayMat.uniforms.uDye.value = dye.read.texture;
  pass(displayMat, null);
});

// Humans stir; the gate simply watches the ambient drips.
let px = null;
let py = null;
let lastMove = 0;
window.addEventListener('pointermove', (e) => {
  const now = performance.now();
  const x = e.clientX / window.innerWidth;
  const y = 1 - e.clientY / window.innerHeight;
  if (px !== null && now - lastMove > 40) {
    const dx = Math.max(-0.06, Math.min(0.06, x - px));
    const dy = Math.max(-0.06, Math.min(0.06, y - py));
    if (dx * dx + dy * dy > 0.00004) splat(x, y, dx, dy, palette[drips % palette.length]);
    lastMove = now;
  }
  px = x;
  py = y;
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  splatMat.uniforms.uAspect.value = window.innerWidth / window.innerHeight;
});
