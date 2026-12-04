/**
 * Grid of instanced domino slabs tipping in a continuous radial wave.
 *
 * Each slab is pivoted at its base (y = 0) and oriented radially outward from the grid
 * center. As concentric waves propagate outward, every slab tips cleanly forward around
 * its local base hinge—revealing a vivid vermilion back/top finish—and rebounds upright.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const GRID_COLS = 25; // slabs along each axis (25 x 25 = 625)
const SPACING = 0.86; // center-to-center spacing between slabs
const WAVE_SPEED = 2.85; // outward radial wave speed (rad/s)
const WAVE_FREQ = 0.62; // spatial frequency of concentric ripple rings
const MAX_TIP_DEG = 68; // peak tip angle in degrees at wave crest
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const slabsEl = document.querySelector('[data-slabs]');
const radiusEl = document.querySelector('[data-radius]');

const COUNT = GRID_COLS * GRID_COLS;
slabsEl.textContent = String(COUNT);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.4));
renderer.setSize(stage.clientWidth, stage.clientHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#ebe5da');

const camera = new THREE.PerspectiveCamera(36, stage.clientWidth / stage.clientHeight, 0.1, 120);
camera.position.set(14.5, 15.2, 16.8);
camera.lookAt(-1.2, 0.2, 0.6);

// Studio gallery lighting: crisp overhead warm key + soft cool side fill.
scene.add(new THREE.HemisphereLight(0xfffaf2, 0xc9bfb0, 1.15));
const keyLight = new THREE.DirectionalLight(0xfff4e2, 2.1);
keyLight.position.set(12, 22, 10);
scene.add(keyLight);
const fillLight = new THREE.DirectionalLight(0xd7e3f4, 0.7);
fillLight.position.set(-14, 9, -10);
scene.add(fillLight);

// Seamless gallery plinth shadow base that fades smoothly into #ebe5da (no horizon seam).
const floorGeo = new THREE.PlaneGeometry(34, 34);
floorGeo.rotateX(-Math.PI / 2);
const floorMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: {
    uTime: { value: 0 },
    uSpeed: { value: WAVE_SPEED },
    uFreq: { value: WAVE_FREQ },
  },
  vertexShader: /* glsl */ `
    varying vec2 vXZ;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vXZ = wp.xz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform float uSpeed;
    uniform float uFreq;
    varying vec2 vXZ;
    void main() {
      vec2 boxD = abs(vXZ) - vec2(11.1);
      float outside = length(max(boxD, 0.0));
      float plinth = smoothstep(2.2, 0.0, outside);

      float r = length(vXZ);
      float ring = pow(0.5 + 0.5 * sin(r * uFreq - uTime * uSpeed), 4.0);
      vec3 shadowCol = mix(vec3(0.76, 0.72, 0.65), vec3(0.84, 0.42, 0.28), ring * 0.28);
      float alpha = plinth * (0.28 + ring * 0.16);
      gl_FragColor = vec4(shadowCol, alpha);
    }
  `,
});
const floor = new THREE.Mesh(floorGeo, floorMat);
floor.position.set(1.4, -0.01, -0.4);
scene.add(floor);

// Build a non-indexed domino slab pivoted at y = 0 with distinct face colors:
// obsidian charcoal broad front/sides, vivid vermilion top cap & inner back face.
const slabBase = new THREE.BoxGeometry(0.46, 1.38, 0.14).toNonIndexed();
slabBase.translate(0, 0.69, 0);

const normals = slabBase.attributes.normal;
const colors = new Float32Array(normals.count * 3);
const colCharcoal = new THREE.Color('#1c1e24');
const colSide = new THREE.Color('#2b2f38');
const colVermilion = new THREE.Color('#e34723');
const colWarmBack = new THREE.Color('#ec5d35');

for (let i = 0; i < normals.count; i++) {
  const nx = normals.getX(i);
  const ny = normals.getY(i);
  const nz = normals.getZ(i);
  let c = colCharcoal;
  if (ny > 0.5) c = colVermilion; // top cap flashes bright vermilion
  else if (nz < -0.5) c = colWarmBack; // back face revealed when tipping outward
  else if (Math.abs(nx) > 0.5) c = colSide; // sleek graphite edges
  colors[i * 3] = c.r;
  colors[i * 3 + 1] = c.g;
  colors[i * 3 + 2] = c.b;
}
slabBase.setAttribute('color', new THREE.BufferAttribute(colors, 3));

const slabMat = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.34,
  metalness: 0.12,
});

const dominoes = new THREE.InstancedMesh(slabBase, slabMat, COUNT);
dominoes.position.set(1.4, 0, -0.4);
dominoes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
scene.add(dominoes);

// Precompute grid coordinates, radial distance, and outward facing yaw per domino.
const posX = new Float32Array(COUNT);
const posZ = new Float32Array(COUNT);
const radiusArr = new Float32Array(COUNT);
const yawArr = new Float32Array(COUNT);

const half = (GRID_COLS - 1) * 0.5;
let idx = 0;
for (let ix = 0; ix < GRID_COLS; ix++) {
  for (let iz = 0; iz < GRID_COLS; iz++) {
    const x = (ix - half) * SPACING;
    const z = (iz - half) * SPACING;
    posX[idx] = x;
    posZ[idx] = z;
    const r = Math.hypot(x, z);
    radiusArr[idx] = r;
    yawArr[idx] = r < 0.001 ? 0 : Math.atan2(x, z);
    idx++;
  }
}

const dummy = new THREE.Object3D();
dummy.rotation.order = 'YXZ'; // yaw around Y first, then tip forward around local X
const maxTipRad = (MAX_TIP_DEG * Math.PI) / 180;
const startMs = performance.now();

function renderFrame(elapsed) {
  const t = elapsed + 2.2;
  floorMat.uniforms.uTime.value = t;

  for (let i = 0; i < COUNT; i++) {
    const r = radiusArr[i];
    // Continuous outward radial impulse wave with sharp crest and graceful recovery.
    const phase = r * WAVE_FREQ - t * WAVE_SPEED;
    const raw = 0.5 + 0.5 * Math.sin(phase);
    // Asymmetric wave shaping: crisp fall and smooth spring recovery.
    const crest = Math.pow(raw, 2.35);
    const tip = crest * maxTipRad;

    // Slight lift as the slab hinges cleanly without sinking into the gallery floor.
    const yLift = Math.sin(tip) * 0.04;
    dummy.position.set(posX[i], yLift, posZ[i]);
    dummy.rotation.set(tip, yawArr[i], 0);
    dummy.updateMatrix();
    dominoes.setMatrixAt(i, dummy.matrix);
  }
  dominoes.instanceMatrix.needsUpdate = true;

  // Subtle architectural camera orbit to showcase slab sheen and concentric depth.
  const sway = Math.sin(t * 0.25) * 1.4;
  camera.position.set(14.5 + sway, 15.0 + Math.cos(t * 0.2) * 0.5, 16.5 - sway * 0.5);
  camera.lookAt(-0.8, 0.25, 0.5);

  const waveRadius = ((t * WAVE_SPEED) / WAVE_FREQ) % (GRID_COLS * SPACING * 0.65);
  radiusEl.textContent = `${waveRadius.toFixed(1).padStart(4, '0')} m`;

  renderer.render(scene, camera);
}

renderFrame(0);
renderer.setAnimationLoop(() => {
  renderFrame((performance.now() - startMs) / 1000);
});

window.addEventListener('resize', () => {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
});
