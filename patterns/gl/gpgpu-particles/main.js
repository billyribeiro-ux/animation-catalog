/**
 * GPGPU particles with ping-pong render targets. Particle state (position in .xyz, life
 * in .w) lives in a half-float texture. Each frame a simulation pass reads the previous
 * state texture and writes the next one into the other target; the two targets swap, and
 * the point cloud's vertex shader fetches positions from the freshly written texture.
 * An attractor wanders a lissajous path, so the swarm streams after it forever.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SIM = 128;            // simulation texture side; SIM*SIM particles
const FIELD = { x: 7.5, y: 4.2, z: 5.5 }; // half extents of the swarm's bounds
const SWIRL = 0.62;         // strength of the orbital current
const PULL = 1.1;           // strength of the attractor
const DT_CAP = 0.05;        // largest simulation step, seconds
const POINT_SIZE = 5.0;     // base point size in px at unit distance
const ORBIT = { x: 3.1, y: 1.1, z: 2.3 }; // radii of the attractor's lissajous path
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor('#06080f', 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 0.4, 12.5);
camera.lookAt(0, 0, 0);

// --- Simulation targets ------------------------------------------------------------------------
const rtOpts = {
  type: THREE.HalfFloatType,
  format: THREE.RGBAFormat,
  minFilter: THREE.NearestFilter,
  magFilter: THREE.NearestFilter,
  depthBuffer: false,
  stencilBuffer: false,
};
let rtA = new THREE.WebGLRenderTarget(SIM, SIM, rtOpts);
let rtB = new THREE.WebGLRenderTarget(SIM, SIM, rtOpts);

const simCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quadGeo = new THREE.PlaneGeometry(2, 2);

const passVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const hashGLSL = /* glsl */ `
  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }
  vec3 hash3(vec2 p) {
    return vec3(hash(p), hash(p + 17.17), hash(p + 43.7));
  }
`;

const initMaterial = new THREE.ShaderMaterial({
  vertexShader: passVertex,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    ${hashGLSL}
    void main() {
      float a = vUv.x * 18.85 + hash(vUv) * 0.9;
      float r = 2.2 + hash(vUv + 0.3) * 3.4;
      vec3 p = vec3(cos(a) * r, (hash(vUv + 0.7) - 0.5) * 2.8, sin(a) * r * 0.8);
      float life = 0.25 + 0.75 * hash(vUv + 1.1);
      gl_FragColor = vec4(p, life);
    }
  `,
});

const simUniforms = {
  uState: { value: null },
  uTime: { value: 0 },
  uDt: { value: 0 },
  uTarget: { value: new THREE.Vector3() },
};
const simMaterial = new THREE.ShaderMaterial({
  uniforms: simUniforms,
  vertexShader: passVertex,
  fragmentShader: /* glsl */ `
    uniform sampler2D uState;
    uniform float uTime;
    uniform float uDt;
    uniform vec3 uTarget;
    varying vec2 vUv;
    ${hashGLSL}
    void main() {
      vec4 s = texture2D(uState, vUv);
      vec3 p = s.xyz;
      float life = s.w;
      vec3 jitter = (hash3(vUv * 91.7 + fract(uTime) * 13.1) - 0.5) * 0.5;
      vec3 swirl = vec3(-p.z, 0.6 * sin(p.x * 0.6 + uTime * 0.7), p.x) * SWIRL;
      vec3 toA = uTarget - p;
      float dl = length(toA) + 0.0001;
      vec3 pull = toA / dl * PULL * (0.55 + 0.45 * sin(uTime * 0.9));
      p += (swirl + pull + jitter) * uDt;
      p = clamp(p, vec3(-${FIELD.x.toFixed(1)}, -${FIELD.y.toFixed(1)}, -${FIELD.z.toFixed(1)}), vec3(${FIELD.x.toFixed(1)}, ${FIELD.y.toFixed(1)}, ${FIELD.z.toFixed(1)}));
      life -= uDt * (0.10 + 0.18 * hash(vUv + fract(uTime * 0.31)));
      if (life <= 0.0) {
        p = uTarget + (hash3(vUv * 7.7 + fract(uTime)) - 0.5) * 3.4;
        life = 1.0;
      }
      gl_FragColor = vec4(p, life);
    }
  `,
  defines: { SWIRL: SWIRL.toFixed(2), PULL: PULL.toFixed(2) },
});

const simScene = new THREE.Scene();
const quad = new THREE.Mesh(quadGeo, initMaterial);
simScene.add(quad);

// Seed the first state texture once, on the GPU.
renderer.setRenderTarget(rtA);
renderer.render(simScene, simCam);
renderer.setRenderTarget(null);

// --- Point cloud --------------------------------------------------------------------------------
const COUNT = SIM * SIM;
const refs = new Float32Array(COUNT * 2);
const seeds = new Float32Array(COUNT);
for (let i = 0; i < COUNT; i++) {
  refs[i * 2] = ((i % SIM) + 0.5) / SIM;
  refs[i * 2 + 1] = (Math.floor(i / SIM) + 0.5) / SIM;
  seeds[i] = Math.random();
}
const pointsGeo = new THREE.BufferGeometry();
pointsGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3));
pointsGeo.setAttribute('aRef', new THREE.BufferAttribute(refs, 2));
pointsGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

const pointsUniforms = {
  uState: { value: rtA.texture },
  uSize: { value: POINT_SIZE },
};
const pointsMaterial = new THREE.ShaderMaterial({
  uniforms: pointsUniforms,
  vertexShader: /* glsl */ `
    attribute vec2 aRef;
    attribute float aSeed;
    uniform sampler2D uState;
    uniform float uSize;
    varying float vLife;
    varying float vSeed;
    void main() {
      vec4 s = texture2D(uState, aRef);
      vec4 mv = modelViewMatrix * vec4(s.xyz, 1.0);
      gl_PointSize = min(uSize * (0.5 + 1.7 * s.w * s.w) * (12.0 / -mv.z), 14.0);
      gl_Position = projectionMatrix * mv;
      vLife = s.w;
      vSeed = aSeed;
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vLife;
    varying float vSeed;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float a = smoothstep(0.5, 0.08, d);
      vec3 col = mix(vec3(1.0, 0.62, 0.22), vec3(1.0, 0.93, 0.78), fract(vSeed * 7.31));
      col = mix(col * 0.4, col * 1.1, vLife);
      gl_FragColor = vec4(col, a * (0.12 + 0.42 * vLife));
    }
  `,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});

const cloud = new THREE.Points(pointsGeo, pointsMaterial);
cloud.frustumCulled = false;
scene.add(cloud);

// --- Loop ---------------------------------------------------------------------------------------
const target = new THREE.Vector3();
let lastMs = performance.now();

function frame(ms) {
  const t = ms / 1000;
  const dt = Math.min(DT_CAP, Math.max(0.001, (ms - lastMs) / 1000));
  lastMs = ms;

  target.set(
    ORBIT.x * Math.sin(t * 0.55),
    ORBIT.y * Math.sin(t * 1.1 + 1.3),
    ORBIT.z * Math.cos(t * 0.42)
  );
  simUniforms.uState.value = rtA.texture;
  simUniforms.uTime.value = t;
  simUniforms.uDt.value = dt;
  simUniforms.uTarget.value.copy(target);

  renderer.setRenderTarget(rtB);
  quad.material = simMaterial;
  renderer.render(simScene, simCam);
  renderer.setRenderTarget(null);

  const swap = rtA;
  rtA = rtB;
  rtB = swap;
  pointsUniforms.uState.value = rtA.texture;

  cloud.rotation.y = t * 0.06;
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
