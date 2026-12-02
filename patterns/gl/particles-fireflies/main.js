/**
 * Fireflies glowing at dusk. Fireflies and drifting motes share one GPU point cloud: every
 * point wanders on its own sum of slow sines and blinks on its own phase, above a field of
 * swaying instanced grass blades, with a low moon hanging behind the fog.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const FIREFLY_COUNT = 720; // glowing flies
const MOTE_COUNT = 2200; // dim drifting motes for atmosphere
const DRIFT_MIN = 0.5; // wander amplitude range, units
const DRIFT_MAX = 1.6;
const PULSE_MIN = 0.55; // blink rate range, radians per second
const PULSE_MAX = 1.5;
const GLOW_SIZE = 0.34; // world size of a firefly's glow
const MOTE_SIZE = 0.07; // world size of a mote
const GRASS_COUNT = 2000; // silhouette blades in the meadow
const GRASS_SPAN = 26; // radius of the meadow
const SWAY = 0.1; // grass sway amplitude, radians
// ---------------------------------------------------------------------------------------------

let seed = 44;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const stage = document.querySelector('.stage');
const clockEl = document.querySelector('[data-clock]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0c1a21');
scene.fog = new THREE.FogExp2('#0c1a21', 0.048);

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(0, 2.3, 11);
camera.lookAt(0, 2.2, -4);

scene.add(new THREE.HemisphereLight('#1d3a42', '#050a0c', 1.0));
const moonLight = new THREE.DirectionalLight('#3e5c54', 0.35);
moonLight.position.set(-10, 12, -6);
scene.add(moonLight);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(150, 90),
  new THREE.MeshLambertMaterial({ color: '#0d191e' })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// A low moon: one crisp disc and a soft halo sprite behind it.
const glowCanvas = document.createElement('canvas');
glowCanvas.width = 256;
glowCanvas.height = 256;
const glowCtx = glowCanvas.getContext('2d');
const glowGrad = glowCtx.createRadialGradient(128, 128, 0, 128, 128, 128);
glowGrad.addColorStop(0, 'rgba(214, 236, 220, 0.85)');
glowGrad.addColorStop(0.35, 'rgba(170, 200, 190, 0.25)');
glowGrad.addColorStop(1, 'rgba(170, 200, 190, 0)');
glowCtx.fillStyle = glowGrad;
glowCtx.fillRect(0, 0, 256, 256);
const halo = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(glowCanvas),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    opacity: 0.42,
  })
);
halo.position.set(-12.5, 10.5, -33.5);
halo.scale.set(26, 26, 1);
scene.add(halo);
const moonDisc = new THREE.Mesh(
  new THREE.CircleGeometry(1.15, 40),
  new THREE.MeshBasicMaterial({ color: '#e9f4ec', fog: false })
);
moonDisc.position.set(-12.5, 10.5, -33);
scene.add(moonDisc);

// Grass: instanced triangle blades, dark silhouettes swaying on their own phase.
const bladeGeometry = new THREE.BufferGeometry();
bladeGeometry.setAttribute(
  'position',
  new THREE.BufferAttribute(new Float32Array([-0.05, 0, 0, 0.05, 0, 0, 0.012, 1, 0]), 3)
);
const grassMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
const grass = new THREE.InstancedMesh(bladeGeometry, grassMaterial, GRASS_COUNT);
grass.frustumCulled = false;
scene.add(grass);

const bladeBaseX = new Float32Array(GRASS_COUNT);
const bladeBaseZ = new Float32Array(GRASS_COUNT);
const bladeLeanX = new Float32Array(GRASS_COUNT);
const bladeLeanZ = new Float32Array(GRASS_COUNT);
const bladeRotY = new Float32Array(GRASS_COUNT);
const bladeHeight = new Float32Array(GRASS_COUNT);
const bladePhase = new Float32Array(GRASS_COUNT);
const bladeSway = new Float32Array(GRASS_COUNT);
const GRASS_TINTS = ['#0a1417', '#0c1a16', '#091a1c', '#0d211c'];
const bladeTint = new THREE.Color();
for (let i = 0; i < GRASS_COUNT; i++) {
  const r = 2.2 + random() * (GRASS_SPAN - 2.2);
  const angle = random() * Math.PI * 2;
  bladeBaseX[i] = Math.cos(angle) * r;
  bladeBaseZ[i] = Math.sin(angle) * r - 6;
  bladeLeanX[i] = (random() - 0.5) * 0.24;
  bladeLeanZ[i] = (random() - 0.5) * 0.3;
  bladeRotY[i] = random() * Math.PI * 2;
  bladeHeight[i] = 0.5 + random();
  bladePhase[i] = random() * Math.PI * 2;
  bladeSway[i] = 0.5 + random() * 0.8;
  bladeTint.set(GRASS_TINTS[Math.floor(random() * GRASS_TINTS.length)]);
  grass.setColorAt(i, bladeTint);
}

// One point cloud for fireflies and motes: everything drifts and blinks in the shader.
const TOTAL = FIREFLY_COUNT + MOTE_COUNT;
const basePositions = new Float32Array(TOTAL * 3);
const driftAmp = new Float32Array(TOTAL * 3);
const driftFreq = new Float32Array(TOTAL * 3);
const phases = new Float32Array(TOTAL * 3);
const pulse = new Float32Array(TOTAL);
const glowAmount = new Float32Array(TOTAL);
const sizes = new Float32Array(TOTAL);
for (let i = 0; i < TOTAL; i++) {
  const firefly = i < FIREFLY_COUNT;
  const v = i * 3;
  if (firefly) {
    basePositions[v] = (random() - 0.5) * 34;
    basePositions[v + 1] = 0.4 + Math.pow(random(), 1.4) * 4.6;
    basePositions[v + 2] = -2 - random() * 22;
  } else {
    basePositions[v] = (random() - 0.5) * 40;
    basePositions[v + 1] = 0.2 + random() * 10;
    basePositions[v + 2] = -2 - random() * 24;
  }
  const amp = firefly ? DRIFT_MIN + random() * (DRIFT_MAX - DRIFT_MIN) : 0.3 + random() * 0.7;
  driftAmp[v] = amp;
  driftAmp[v + 1] = amp * 0.6;
  driftAmp[v + 2] = amp;
  driftFreq[v] = 0.15 + random() * 0.45;
  driftFreq[v + 1] = 0.15 + random() * 0.45;
  driftFreq[v + 2] = 0.15 + random() * 0.45;
  phases[v] = random() * Math.PI * 2;
  phases[v + 1] = random() * Math.PI * 2;
  phases[v + 2] = random() * Math.PI * 2;
  pulse[i] = firefly ? PULSE_MIN + random() * (PULSE_MAX - PULSE_MIN) : 0;
  glowAmount[i] = firefly ? 1 : 0;
  sizes[i] = firefly ? GLOW_SIZE * (0.7 + random() * 0.6) : MOTE_SIZE * (0.6 + random() * 0.8);
}
const swarmGeometry = new THREE.BufferGeometry();
swarmGeometry.setAttribute('position', new THREE.BufferAttribute(basePositions, 3));
swarmGeometry.setAttribute('aDriftAmp', new THREE.BufferAttribute(driftAmp, 3));
swarmGeometry.setAttribute('aDriftFreq', new THREE.BufferAttribute(driftFreq, 3));
swarmGeometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 3));
swarmGeometry.setAttribute('aPulse', new THREE.BufferAttribute(pulse, 1));
swarmGeometry.setAttribute('aGlow', new THREE.BufferAttribute(glowAmount, 1));
swarmGeometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
const swarmMaterial = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uScale: { value: 1 } },
  vertexShader: /* glsl */ `
    uniform float uTime;
    uniform float uScale;
    attribute vec3 aDriftAmp;
    attribute vec3 aDriftFreq;
    attribute vec3 aPhase;
    attribute float aPulse;
    attribute float aGlow;
    attribute float aSize;
    varying float vBright;
    varying float vGlow;
    varying float vFog;
    void main() {
      vec3 p = position + vec3(
        sin(uTime * aDriftFreq.x + aPhase.x),
        sin(uTime * aDriftFreq.y + aPhase.y) * 0.6,
        sin(uTime * aDriftFreq.z + aPhase.z)
      ) * aDriftAmp;
      vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
      float s = 0.5 + 0.5 * sin(uTime * aPulse + aPhase.y * 17.0);
      float blink = mix(1.0, 0.1 + 0.9 * smoothstep(0.3, 0.85, s), aGlow);
      vBright = blink;
      vGlow = aGlow;
      float viewDist = max(1.0, -mvPosition.z);
      vFog = exp(-max(0.0, viewDist - 8.0) * 0.055);
      gl_PointSize = aSize * (0.7 + blink * 1.4) * uScale / viewDist;
      gl_Position = projectionMatrix * mvPosition;
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vBright;
    varying float vGlow;
    varying float vFog;
    void main() {
      float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
      float core = exp(-d * d * 3.4);
      float halo = exp(-d * d * 1.1) * 0.55;
      vec3 firefly = mix(vec3(0.55, 0.78, 0.35), vec3(1.0, 0.95, 0.68), core);
      vec3 mote = vec3(0.5, 0.66, 0.7);
      vec3 col = mix(mote, firefly, vGlow);
      float a = (core + halo) * vBright * vFog * mix(0.4, 1.0, vGlow);
      gl_FragColor = vec4(col, a);
    }
  `,
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const swarm = new THREE.Points(swarmGeometry, swarmMaterial);
swarm.frustumCulled = false;
scene.add(swarm);

const setScale = () => {
  swarmMaterial.uniforms.uScale.value = window.innerHeight * Math.min(window.devicePixelRatio || 1, 1.5) * 0.9;
};
setScale();

const dummy = new THREE.Object3D();
const updateGrass = (t) => {
  for (let i = 0; i < GRASS_COUNT; i++) {
    dummy.position.set(bladeBaseX[i], 0, bladeBaseZ[i]);
    dummy.rotation.set(
      bladeLeanX[i] + Math.sin(t * 0.8 + bladePhase[i] * 1.4) * SWAY * 0.5 * bladeSway[i],
      bladeRotY[i],
      bladeLeanZ[i] + Math.sin(t * 1.2 + bladePhase[i]) * SWAY * bladeSway[i]
    );
    dummy.scale.set(1, bladeHeight[i], 1);
    dummy.updateMatrix();
    grass.setMatrixAt(i, dummy.matrix);
  }
  grass.instanceMatrix.needsUpdate = true;
};

const TIME_START = 21 * 3600 + 40 * 60;
renderer.setAnimationLoop((timeMs) => {
  const t = timeMs / 1000;
  swarmMaterial.uniforms.uTime.value = t;
  updateGrass(t);
  const secs = TIME_START + Math.floor(t);
  const hh = String(Math.floor(secs / 3600) % 24).padStart(2, '0');
  const mm = String(Math.floor(secs / 60) % 60).padStart(2, '0');
  const ss = String(secs % 60).padStart(2, '0');
  clockEl.textContent = `${hh}:${mm}:${ss}`;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  setScale();
});
