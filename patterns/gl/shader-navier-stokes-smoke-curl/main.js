/**
 * GPU velocity-vorticity fluid simulation curling pale smoke trails.
 *
 * Extends a 2D Navier-Stokes solver with explicit curl calculation and vorticity confinement
 * so rising smoke plumes roll into crisp, swirling eddies.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SIM_RES = 160; // velocity, curl & pressure grid resolution
const DYE_RES = 256; // smoke density framebuffer resolution
const CURL_STRENGTH = 28.0; // vorticity confinement strength
const PRESSURE_ITERS = 12; // Jacobi pressure-projection iterations
const SMOKE_DISSIPATION = 0.986; // smoke retention per step
const WARMUP_FRAMES = 44; // synchronous warmup frames so smoke curls are visible at frame 0
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const frameEl = document.querySelector('[data-frame]');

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
const smoke = makeFBO(DYE_RES);
const singleOpts = {
  type: THREE.HalfFloatType,
  minFilter: THREE.NearestFilter,
  magFilter: THREE.NearestFilter,
  depthBuffer: false,
  stencilBuffer: false,
};
const curlRT = new THREE.WebGLRenderTarget(SIM_RES, SIM_RES, singleOpts);
const divRT = new THREE.WebGLRenderTarget(SIM_RES, SIM_RES, singleOpts);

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
    uRadius: { value: 0.0038 },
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

const curlMat = new THREE.ShaderMaterial({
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
      float L = texture2D(uVelocity, vUv - vec2(uTexel.x, 0.0)).y;
      float R = texture2D(uVelocity, vUv + vec2(uTexel.x, 0.0)).y;
      float B = texture2D(uVelocity, vUv - vec2(0.0, uTexel.y)).x;
      float T = texture2D(uVelocity, vUv + vec2(0.0, uTexel.y)).x;
      float vorticity = 0.5 * (R - L - T + B);
      gl_FragColor = vec4(vorticity, 0.0, 0.0, 1.0);
    }
  `,
});

const vorticityMat = new THREE.ShaderMaterial({
  vertexShader: baseVert,
  uniforms: {
    uVelocity: { value: null },
    uCurl: { value: curlRT.texture },
    uTexel: { value: new THREE.Vector2(1 / SIM_RES, 1 / SIM_RES) },
    uStrength: { value: CURL_STRENGTH },
    uDt: { value: 0.016 },
  },
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uVelocity;
    uniform sampler2D uCurl;
    uniform vec2 uTexel;
    uniform float uStrength;
    uniform float uDt;
    void main() {
      float L = abs(texture2D(uCurl, vUv - vec2(uTexel.x, 0.0)).x);
      float R = abs(texture2D(uCurl, vUv + vec2(uTexel.x, 0.0)).x);
      float B = abs(texture2D(uCurl, vUv - vec2(0.0, uTexel.y)).x);
      float T = abs(texture2D(uCurl, vUv + vec2(0.0, uTexel.y)).x);
      float C = texture2D(uCurl, vUv).x;
      vec2 force = 0.5 * vec2(T - B, L - R);
      force /= length(force) + 0.0001;
      force *= uStrength * C;
      vec2 vel = texture2D(uVelocity, vUv).xy + force * uDt;
      gl_FragColor = vec4(vel, 0.0, 1.0);
    }
  `,
});

const divMat = new THREE.ShaderMaterial({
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
      gl_FragColor = vec4(0.5 * (R - L + T - B), 0.0, 0.0, 1.0);
    }
  `,
});

const pressureMat = new THREE.ShaderMaterial({
  vertexShader: baseVert,
  uniforms: {
    uPressure: { value: null },
    uDivergence: { value: divRT.texture },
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
  uniforms: { uSmoke: { value: null } },
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uSmoke;
    void main() {
      float d = texture2D(uSmoke, vUv).r;
      vec3 bg = mix(vec3(0.045, 0.052, 0.065), vec3(0.075, 0.084, 0.10), vUv.y);
      vec3 mist = vec3(0.76, 0.80, 0.85);
      vec3 wisp = vec3(0.96, 0.94, 0.90);
      vec3 col = mix(bg, mist, smoothstep(0.04, 0.65, d) * 0.85);
      col = mix(col, wisp, smoothstep(0.45, 1.35, d) * 0.68);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

function pass(mat, target) {
  quad.material = mat;
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
}

function stepSmoke(simTime) {
  // Twin swaying incense emitters at the lower half
  const sources = [
    { x: 0.38 + Math.sin(simTime * 0.9) * 0.12, y: 0.18, vx: Math.cos(simTime * 1.4) * 0.55, vy: 1.35 },
    { x: 0.68 + Math.cos(simTime * 0.75) * 0.11, y: 0.16, vx: -Math.sin(simTime * 1.2) * 0.6, vy: 1.25 },
  ];

  for (const s of sources) {
    splatMat.uniforms.uTarget.value = velocity.read.texture;
    splatMat.uniforms.uPoint.value.set(s.x, s.y);
    splatMat.uniforms.uValue.value.set(s.vx, s.vy, 0);
    splatMat.uniforms.uRadius.value = 0.004;
    pass(splatMat, velocity.write);
    velocity.swap();

    splatMat.uniforms.uTarget.value = smoke.read.texture;
    splatMat.uniforms.uValue.value.set(0.32, 0.32, 0.32);
    splatMat.uniforms.uRadius.value = 0.0048;
    pass(splatMat, smoke.write);
    smoke.swap();
  }

  // Curl & vorticity confinement
  curlMat.uniforms.uVelocity.value = velocity.read.texture;
  pass(curlMat, curlRT);

  vorticityMat.uniforms.uVelocity.value = velocity.read.texture;
  pass(vorticityMat, velocity.write);
  velocity.swap();

  // Divergence & pressure projection
  divMat.uniforms.uVelocity.value = velocity.read.texture;
  pass(divMat, divRT);

  for (let i = 0; i < PRESSURE_ITERS; i++) {
    pressureMat.uniforms.uPressure.value = pressure.read.texture;
    pass(pressureMat, pressure.write);
    pressure.swap();
  }

  gradSubMat.uniforms.uPressure.value = pressure.read.texture;
  gradSubMat.uniforms.uVelocity.value = velocity.read.texture;
  pass(gradSubMat, velocity.write);
  velocity.swap();

  // Advect velocity & smoke
  advectMat.uniforms.uVelocity.value = velocity.read.texture;
  advectMat.uniforms.uSource.value = velocity.read.texture;
  advectMat.uniforms.uDissipation.value = 0.985;
  pass(advectMat, velocity.write);
  velocity.swap();

  advectMat.uniforms.uVelocity.value = velocity.read.texture;
  advectMat.uniforms.uSource.value = smoke.read.texture;
  advectMat.uniforms.uDissipation.value = SMOKE_DISSIPATION;
  pass(advectMat, smoke.write);
  smoke.swap();
}

let simTime = 0;
let frameCount = 0;
for (let i = 0; i < WARMUP_FRAMES; i++) {
  simTime += 0.04;
  stepSmoke(simTime);
}

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function renderFrame() {
  simTime += 0.035;
  frameCount++;
  stepSmoke(simTime);
  displayMat.uniforms.uSmoke.value = smoke.read.texture;
  pass(displayMat, null);
  if (frameEl) frameEl.textContent = String(frameCount).padStart(3, '0');
}

renderFrame();
renderer.setAnimationLoop(renderFrame);
