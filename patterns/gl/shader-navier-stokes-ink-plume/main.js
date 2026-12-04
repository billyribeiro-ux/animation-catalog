/**
 * 2D GPU fluid solver advecting colorful ink plumes from moving emitters.
 *
 * Implements Stable Fluids (splat -> divergence -> Jacobi pressure projection ->
 * gradient subtraction -> semi-Lagrangian advection) in ping-pong HalfFloat FBOs.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SIM_RES = 160; // velocity & pressure grid resolution
const DYE_RES = 256; // pigment FBO resolution
const PRESSURE_ITERS = 12; // Jacobi pressure-projection iterations per step
const VEL_DISSIPATION = 0.985; // velocity retention per step
const DYE_DISSIPATION = 0.988; // ink retention per step
const SPLAT_RADIUS = 0.0042; // emitter nozzle Gaussian radius
const WARMUP_FRAMES = 36; // synchronous frames on load so plumes are rich at frame 0
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const clockEl = document.querySelector('[data-clock]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.0));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quadGeo = new THREE.PlaneGeometry(2, 2);
const scene = new THREE.Scene();
const quad = new THREE.Mesh(quadGeo);
scene.add(quad);

function makeFBO(size) {
  const opts = {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    wrapS: THREE.ClampToEdgeWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
    depthBuffer: false,
    stencilBuffer: false,
  };
  return {
    read: new THREE.WebGLRenderTarget(size, size, opts),
    write: new THREE.WebGLRenderTarget(size, size, opts),
    swap() {
      const tmp = this.read;
      this.read = this.write;
      this.write = tmp;
    },
  };
}

const velocity = makeFBO(SIM_RES);
const pressure = makeFBO(SIM_RES);
const dye = makeFBO(DYE_RES);
const divergence = new THREE.WebGLRenderTarget(SIM_RES, SIM_RES, {
  type: THREE.HalfFloatType,
  minFilter: THREE.NearestFilter,
  magFilter: THREE.NearestFilter,
  depthBuffer: false,
  stencilBuffer: false,
});

const baseVert = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const splatMat = new THREE.ShaderMaterial({
  vertexShader: baseVert,
  uniforms: {
    uTarget: { value: null },
    uPoint: { value: new THREE.Vector2() },
    uValue: { value: new THREE.Vector3() },
    uRadius: { value: SPLAT_RADIUS },
  },
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uTarget;
    uniform vec2 uPoint;
    uniform vec3 uValue;
    uniform float uRadius;
    void main() {
      vec2 p = vUv - uPoint;
      float splat = exp(-dot(p, p) / uRadius);
      vec3 base = texture2D(uTarget, vUv).rgb;
      gl_FragColor = vec4(base + splat * uValue, 1.0);
    }
  `,
});

const divergenceMat = new THREE.ShaderMaterial({
  vertexShader: baseVert,
  uniforms: {
    uVelocity: { value: null },
    uTexel: { value: new THREE.Vector2(1 / SIM_RES, 1 / SIM_RES) },
  },
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uVelocity;
    uniform vec2 uTexel;
    void main() {
      float L = texture2D(uVelocity, vUv - vec2(uTexel.x, 0.0)).x;
      float R = texture2D(uVelocity, vUv + vec2(uTexel.x, 0.0)).x;
      float B = texture2D(uVelocity, vUv - vec2(0.0, uTexel.y)).y;
      float T = texture2D(uVelocity, vUv + vec2(0.0, uTexel.y)).y;
      float div = 0.5 * (R - L + T - B);
      gl_FragColor = vec4(div, 0.0, 0.0, 1.0);
    }
  `,
});

const pressureMat = new THREE.ShaderMaterial({
  vertexShader: baseVert,
  uniforms: {
    uPressure: { value: null },
    uDivergence: { value: divergence.texture },
    uTexel: { value: new THREE.Vector2(1 / SIM_RES, 1 / SIM_RES) },
  },
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uPressure;
    uniform sampler2D uDivergence;
    uniform vec2 uTexel;
    void main() {
      float L = texture2D(uPressure, vUv - vec2(uTexel.x, 0.0)).x;
      float R = texture2D(uPressure, vUv + vec2(uTexel.x, 0.0)).x;
      float B = texture2D(uPressure, vUv - vec2(0.0, uTexel.y)).x;
      float T = texture2D(uPressure, vUv + vec2(0.0, uTexel.y)).x;
      float div = texture2D(uDivergence, vUv).x;
      gl_FragColor = vec4((L + R + B + T - div) * 0.25, 0.0, 0.0, 1.0);
    }
  `,
});

const gradSubMat = new THREE.ShaderMaterial({
  vertexShader: baseVert,
  uniforms: {
    uPressure: { value: null },
    uVelocity: { value: null },
    uTexel: { value: new THREE.Vector2(1 / SIM_RES, 1 / SIM_RES) },
  },
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uPressure;
    uniform sampler2D uVelocity;
    uniform vec2 uTexel;
    void main() {
      float L = texture2D(uPressure, vUv - vec2(uTexel.x, 0.0)).x;
      float R = texture2D(uPressure, vUv + vec2(uTexel.x, 0.0)).x;
      float B = texture2D(uPressure, vUv - vec2(0.0, uTexel.y)).x;
      float T = texture2D(uPressure, vUv + vec2(0.0, uTexel.y)).x;
      vec2 vel = texture2D(uVelocity, vUv).xy - 0.5 * vec2(R - L, T - B);
      gl_FragColor = vec4(vel, 0.0, 1.0);
    }
  `,
});

const advectMat = new THREE.ShaderMaterial({
  vertexShader: baseVert,
  uniforms: {
    uVelocity: { value: null },
    uSource: { value: null },
    uDt: { value: 0.016 },
    uDissipation: { value: 1.0 },
  },
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uVelocity;
    uniform sampler2D uSource;
    uniform float uDt;
    uniform float uDissipation;
    void main() {
      vec2 coord = vUv - uDt * texture2D(uVelocity, vUv).xy;
      gl_FragColor = texture2D(uSource, clamp(coord, 0.002, 0.998)) * uDissipation;
    }
  `,
});

const displayMat = new THREE.ShaderMaterial({
  vertexShader: baseVert,
  uniforms: { uDye: { value: null } },
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uDye;
    void main() {
      vec3 c = texture2D(uDye, vUv).rgb;
      // Soft filmic rolloff over deep studio obsidian
      c = vec3(0.028, 0.032, 0.048) + c / (1.0 + c * 0.45);
      gl_FragColor = vec4(c, 1.0);
    }
  `,
});

function pass(mat, target) {
  quad.material = mat;
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
}

const emitters = [
  { phase: 0.0, rx: 0.24, ry: 0.22, speed: 1.15, color: [0.12, 0.85, 1.0] },
  { phase: 2.1, rx: 0.28, ry: 0.18, speed: -0.92, color: [1.0, 0.24, 0.62] },
  { phase: 4.2, rx: 0.2, ry: 0.26, speed: 0.78, color: [1.0, 0.72, 0.16] },
];

function stepFluid(simTime) {
  // 1. Splat velocity and ink from moving emitters
  for (const em of emitters) {
    const a = simTime * em.speed + em.phase;
    const x = 0.54 + Math.cos(a) * em.rx;
    const y = 0.5 + Math.sin(a * 1.3) * em.ry;
    const vx = -Math.sin(a) * em.speed * 1.45;
    const vy = Math.cos(a * 1.3) * em.speed * 1.45;

    splatMat.uniforms.uTarget.value = velocity.read.texture;
    splatMat.uniforms.uPoint.value.set(x, y);
    splatMat.uniforms.uValue.value.set(vx, vy, 0);
    splatMat.uniforms.uRadius.value = SPLAT_RADIUS;
    pass(splatMat, velocity.write);
    velocity.swap();

    splatMat.uniforms.uTarget.value = dye.read.texture;
    splatMat.uniforms.uValue.value.set(em.color[0] * 0.42, em.color[1] * 0.42, em.color[2] * 0.42);
    splatMat.uniforms.uRadius.value = SPLAT_RADIUS * 1.35;
    pass(splatMat, dye.write);
    dye.swap();
  }

  // 2. Divergence
  divergenceMat.uniforms.uVelocity.value = velocity.read.texture;
  pass(divergenceMat, divergence);

  // 3. Jacobi pressure solve
  for (let i = 0; i < PRESSURE_ITERS; i++) {
    pressureMat.uniforms.uPressure.value = pressure.read.texture;
    pass(pressureMat, pressure.write);
    pressure.swap();
  }

  // 4. Subtract pressure gradient
  gradSubMat.uniforms.uPressure.value = pressure.read.texture;
  gradSubMat.uniforms.uVelocity.value = velocity.read.texture;
  pass(gradSubMat, velocity.write);
  velocity.swap();

  // 5. Advect velocity & dye
  advectMat.uniforms.uVelocity.value = velocity.read.texture;
  advectMat.uniforms.uSource.value = velocity.read.texture;
  advectMat.uniforms.uDissipation.value = VEL_DISSIPATION;
  pass(advectMat, velocity.write);
  velocity.swap();

  advectMat.uniforms.uVelocity.value = velocity.read.texture;
  advectMat.uniforms.uSource.value = dye.read.texture;
  advectMat.uniforms.uDissipation.value = DYE_DISSIPATION;
  pass(advectMat, dye.write);
  dye.swap();
}

let simTime = 0;
for (let i = 0; i < WARMUP_FRAMES; i++) {
  simTime += 0.04;
  stepFluid(simTime);
}

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const start = performance.now();
function renderFrame(now) {
  simTime += 0.032;
  stepFluid(simTime);
  displayMat.uniforms.uDye.value = dye.read.texture;
  pass(displayMat, null);
  if (clockEl) clockEl.textContent = `${((now - start) * 0.001).toFixed(2).padStart(5, '0')}s`;
}

renderFrame(start);
renderer.setAnimationLoop(renderFrame);
