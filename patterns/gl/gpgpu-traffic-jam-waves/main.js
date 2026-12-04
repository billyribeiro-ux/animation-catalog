/**
 * Stop-and-go traffic waves on a ring road, simulated on the GPU.
 *
 * Each car is one texel of a 64x1 float texture holding (arclength, speed, brake). A
 * ping-pong pass evaluates the Intelligent Driver Model per car: desired gap, safe
 * following distance, acceleration, one scheduled hard braker as the perturbation. The
 * instanced render fetches the same texture in its vertex shader, so bodies, tail-light
 * bars and head-light bars all place and light themselves from simulation state alone.
 */
import * as THREE from 'three';
import { GPUComputationRenderer } from 'three/addons/misc/GPUComputationRenderer.js';

// --- Tunables ---------------------------------------------------------------------------------
const CARS = 64; // cars, and texels of the state texture
const RING = 2.75; // ring radius in world units
const CARLEN = 0.15; // car length in world units (geometry only)
const V0 = 0.75; // desired speed, world units per sim second
const ACCEL = 0.4; // IDM a: maximum acceleration
const BRAKE = 0.9; // IDM b: comfortable deceleration
const HEADWAY = 0.75; // IDM T: desired time headway in sim seconds
const MIN_GAP = 0.055; // IDM s0: standstill gap
const SIM_DT = 0.045; // seconds per simulation step
const SPEEDUP = 3; // sim seconds per real second
const PERTURB_PERIOD = 8.5; // seconds between scheduled hard brakes
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const clockEl = document.querySelector('[data-clock]');
const brakerEl = document.querySelector('[data-braker]');
const CIRC = 2 * Math.PI * RING;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#090c11');
scene.fog = new THREE.Fog('#090c11', 6.5, 13);

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 40);

// --- Simulation -------------------------------------------------------------------------------
const gpu = new GPUComputationRenderer(CARS, 1, renderer);
const stateVar = gpu.addVariable(
  'textureState',
  /* glsl */ `
    uniform float uDt;
    uniform float uCirc;
    uniform float uPulse;
    uniform float uBraker;
    uniform float uCars;

    void main() {
      vec2 uv = gl_FragCoord.xy / resolution;
      vec2 e = vec2(1.0 / resolution.x, 0.0);
      vec4 me = texture2D(textureState, uv);
      float s = me.x;
      float v = me.y;
      float br = me.z;

      vec4 lead = texture2D(textureState, vec2(fract(uv.x + e.x), uv.y));
      float gap = fract(lead.x - s) * uCirc - ${CARLEN.toFixed(4)};
      gap = max(gap, 0.01);
      float dv = v - lead.y;
      float sStar = ${MIN_GAP.toFixed(4)} + max(0.0, ${HEADWAY.toFixed(3)} * v + v * dv / (2.0 * sqrt(${ACCEL.toFixed(3)} * ${BRAKE.toFixed(3)})));
      float acc = ${ACCEL.toFixed(3)} * (1.0 - pow(v / ${V0.toFixed(3)}, 4.0) - (sStar * sStar) / (gap * gap));

      float id = (gl_FragCoord.x - 0.5) / resolution.x * uCars;
      float isBraker = 1.0 - step(0.5, abs(id - uBraker));
      acc -= uPulse * 1.7 * isBraker;

      br = clamp(br * 0.9 + step(0.12, -acc) * 0.55 + uPulse * isBraker, 0.0, 1.0);
      v = clamp(v + acc * uDt, 0.0, ${V0.toFixed(3)});
      s = fract(s + v * uDt / uCirc);
      gl_FragColor = vec4(s, v, br, id / uCars);
    }
  `,
  (() => {
    const texture = gpu.createTexture();
    const data = texture.image.data;
    for (let i = 0; i < CARS; i++) {
      data[i * 4 + 0] = i / CARS;
      data[i * 4 + 1] = 0.1 + Math.random() * 0.05;
      data[i * 4 + 2] = 0;
      data[i * 4 + 3] = i / CARS;
    }
    return texture;
  })()
);
gpu.setVariableDependencies(stateVar, [stateVar]);
stateVar.material.uniforms.uDt = { value: SIM_DT };
stateVar.material.uniforms.uCirc = { value: CIRC };
stateVar.material.uniforms.uPulse = { value: 0 };
stateVar.material.uniforms.uBraker = { value: 0 };
stateVar.material.uniforms.uCars = { value: CARS };
const gpuError = gpu.init();
if (gpuError !== null) console.error(gpuError);

// --- Car meshes: bodies, tail bars, head bars, all placed in the vertex shader -----------------
const stateUniform = { value: null };
const carVertex = /* glsl */ `
  attribute float aId;
  uniform sampler2D uState;
  uniform float uCars;
  uniform float uRing;
  varying vec3 vN;
  varying float vSpeed;
  varying float vBrake;
  varying float vHue;
  void main() {
    vec4 st = texture2D(uState, vec2((aId + 0.5) / uCars, 0.5));
    float ang = st.x * 6.2831853;
    vec3 radial = vec3(cos(ang), 0.0, sin(ang));
    vec3 tg = vec3(-sin(ang), 0.0, cos(ang));
    vec3 wp = radial * uRing + tg * position.x + vec3(0.0, 1.0, 0.0) * position.y + radial * position.z;
    vN = tg * normal.x + vec3(0.0, 1.0, 0.0) * normal.y + radial * normal.z;
    vSpeed = st.y;
    vBrake = st.z;
    vHue = fract(sin(aId * 12.99) * 437.5);
    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  }
`;
const carFragment = /* glsl */ `
  uniform float uMode;
  varying vec3 vN;
  varying float vSpeed;
  varying float vBrake;
  varying float vHue;
  void main() {
    vec3 n = normalize(vN);
    float dif = max(dot(n, normalize(vec3(0.4, 0.9, 0.3))), 0.0);
    vec3 col;
    if (uMode < 0.5) {
      vec3 paint = mix(vec3(0.15, 0.18, 0.23), vec3(0.34, 0.26, 0.19), vHue);
      col = paint * (0.32 + 0.8 * dif);
      col += vec3(0.6, 0.7, 0.8) * pow(max(dot(n, normalize(vec3(0.3, 1.0, 0.4))), 0.0), 30.0) * 0.5;
      col += vec3(0.05, 0.07, 0.1) * vSpeed * 3.0;
    } else if (uMode < 1.5) {
      col = vec3(0.32, 0.05, 0.04) * (0.3 + dif * 0.4) + vec3(1.0, 0.12, 0.05) * vBrake * 2.6;
    } else {
      col = vec3(1.0, 0.85, 0.6) * (1.15 + dif * 0.3);
    }
    gl_FragColor = vec4(col, 1.0);
  }
`;
const makeCarMesh = (geometry, mode) => {
  const material = new THREE.ShaderMaterial({
    uniforms: { uState: stateUniform, uCars: { value: CARS }, uRing: { value: RING }, uMode: { value: mode } },
    vertexShader: carVertex,
    fragmentShader: carFragment,
  });
  const ids = new Float32Array(CARS);
  for (let i = 0; i < CARS; i++) ids[i] = i;
  geometry.setAttribute('aId', new THREE.InstancedBufferAttribute(ids, 1));
  const mesh = new THREE.InstancedMesh(geometry, material, CARS);
  mesh.frustumCulled = false;
  return mesh;
};
scene.add(makeCarMesh(new THREE.BoxGeometry(CARLEN, 0.05, 0.075), 0));
scene.add(makeCarMesh(new THREE.BoxGeometry(0.02, 0.028, 0.062).translate(-CARLEN / 2 + 0.01, 0.016, 0), 1));
scene.add(makeCarMesh(new THREE.BoxGeometry(0.02, 0.024, 0.056).translate(CARLEN / 2 - 0.01, 0.02, 0), 2));

// --- Road and scene ---------------------------------------------------------------------------
const roadMat = new THREE.ShaderMaterial({
  uniforms: { uRing: { value: RING } },
  vertexShader: /* glsl */ `
    varying vec3 vW;
    void main() {
      vW = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uRing;
    varying vec3 vW;
    float hash01(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }
    void main() {
      float rad = length(vW.xz);
      float ang = atan(vW.z, vW.x);
      float grain = hash01(floor(vec2(ang * 46.0, rad * 46.0)));
      vec3 col = vec3(0.05, 0.06, 0.07) * (0.85 + 0.3 * grain);
      float mid = exp(-pow((rad - uRing) * 30.0, 2.0));
      float dash = step(0.5, fract(ang * uRing / 0.19));
      col += vec3(0.85, 0.8, 0.65) * mid * dash * 0.22;
      float edge = exp(-pow((abs(rad - uRing) - 0.125) * 46.0, 2.0));
      col += vec3(0.9, 0.32, 0.2) * edge * 0.14;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const road = new THREE.Mesh(new THREE.RingGeometry(RING - 0.15, RING + 0.15, 160, 1), roadMat);
road.rotation.x = -Math.PI / 2;
road.position.y = 0.01;
scene.add(road);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(46, 46), new THREE.MeshBasicMaterial({ color: '#0b0f15' }));
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

const lampTex = (() => {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
const lampMat = new THREE.SpriteMaterial({
  map: lampTex,
  color: 0xffb26b,
  transparent: true,
  opacity: 0.3,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
for (let i = 0; i < 8; i++) {
  const lamp = new THREE.Sprite(lampMat.clone());
  const a = (i / 8) * Math.PI * 2 + 0.35;
  lamp.position.set(Math.cos(a) * 3.6, 0.55, Math.sin(a) * 3.6);
  lamp.scale.setScalar(1.7);
  scene.add(lamp);
}

// --- Loop -------------------------------------------------------------------------------------
let lastNow = performance.now() / 1000;
let simTime = 0;
let simDebt = 0;
let orbit = 0.85;

const pulseCurve = (local) => {
  const rise = Math.min(1, local / 0.5);
  const fall = Math.max(0, Math.min(1, (1.6 - local) / 0.6));
  return Math.max(0, Math.min(rise, fall));
};

const frame = () => {
  const now = performance.now() / 1000;
  const dt = Math.min(0.1, now - lastNow);
  lastNow = now;
  simTime += dt * SPEEDUP;

  const idx = Math.floor(simTime / PERTURB_PERIOD);
  const local = simTime % PERTURB_PERIOD;
  stateVar.material.uniforms.uPulse.value = pulseCurve(local);
  stateVar.material.uniforms.uBraker.value = idx % CARS;

  simDebt += dt * SPEEDUP;
  let steps = 0;
  while (simDebt >= SIM_DT && steps < 8) {
    gpu.compute();
    simDebt -= SIM_DT;
    steps++;
  }
  stateUniform.value = gpu.getCurrentRenderTarget(stateVar).texture;

  orbit += dt * 0.03;
  camera.position.set(Math.sin(orbit) * 5.3, 3.0, Math.cos(orbit) * 5.3);
  camera.lookAt(0, -0.15, 0);
  renderer.render(scene, camera);

  const mins = Math.floor(simTime / 60);
  const secs = Math.floor(simTime % 60);
  clockEl.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  brakerEl.textContent = stateVar.material.uniforms.uPulse.value > 0.25 ? `car ${stateVar.material.uniforms.uBraker.value.toFixed(0)} braking hard` : 'clear flow';
};
renderer.setAnimationLoop(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
