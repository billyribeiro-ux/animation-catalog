/**
 * Floating island waterfall. One 9,000-particle CPU pool plays both roles: each particle
 * spawns at the cliff lip as bright falling water under gravity, then below the mist line it
 * converts in place — drag takes over, size swells, alpha fades — and dissolves into the
 * drifting mist bank before respawning. The island is a jittered low-poly rock cone with a
 * grass cap and pine trees; the sky is a CSS gradient behind a transparent canvas.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const WATER_COUNT = 6400; // particles in the falling column
const MIST_COUNT = 3400; // particles in the mist bank below
const FALL_G = 24; // gravity while falling, units/s²
const MIST_LINE = -13; // height where water becomes mist
const LIP = { x: 6.6, z: 1.3 }; // cliff lip position, half-width along z
const MIST_DAMP = 0.9; // vertical velocity mist relaxes toward
const FONT_SCALE = 1 / (2 * Math.tan((27 * Math.PI) / 180)); // fov 54 -> world size to pixels
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const stage = document.querySelector('.stage');
const flowEl = document.querySelector('[data-flow]');
const mistEl = document.querySelector('[data-mist]');

let seed = 47;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setClearColor(0x000000, 0);
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.1, 300);

// In-scene sky gradient: a clip-space quad drawn behind everything, so the sky never
// depends on how the compositor flattens the CSS background.
const skyQuad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.9999, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vec3 col = mix(vec3(0.95, 0.89, 0.81), vec3(0.86, 0.91, 0.92), smoothstep(0.15, 0.6, vUv.y));
        col = mix(col, vec3(0.63, 0.79, 0.87), smoothstep(0.6, 1.0, vUv.y));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
skyQuad.renderOrder = -100;
skyQuad.frustumCulled = false;
scene.add(skyQuad);

const light = new THREE.DirectionalLight(0xfff3dd, 2.0);
light.position.set(30, 40, 24);
scene.add(light);
scene.add(new THREE.HemisphereLight(0xdfeef2, 0x8a7a66, 0.9));

// The island: grass cap over a jittered inverted rock cone, pines and a pond on top.
const ISLAND_X = 2;
const island = new THREE.Group();
island.position.x = ISLAND_X;
scene.add(island);
{
  const grass = new THREE.Mesh(
    new THREE.CylinderGeometry(6.8, 7.4, 1.4, 28),
    new THREE.MeshStandardMaterial({ color: 0x7cb56a, roughness: 0.9, flatShading: true })
  );
  grass.position.y = 0;
  island.add(grass);

  const rockGeo = new THREE.ConeGeometry(7.4, 12, 28, 4);
  const pos = rockGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setXYZ(
      i,
      pos.getX(i) + (rnd() - 0.5) * 0.5,
      pos.getY(i),
      pos.getZ(i) + (rnd() - 0.5) * 0.5
    );
  }
  rockGeo.computeVertexNormals();
  const rock = new THREE.Mesh(
    rockGeo,
    new THREE.MeshStandardMaterial({ color: 0x8a7666, roughness: 1, flatShading: true })
  );
  rock.rotation.x = Math.PI;
  rock.position.y = -7.3;
  island.add(rock);

  // Pond and the stream that runs to the lip.
  const pond = new THREE.Mesh(
    new THREE.CircleGeometry(1.7, 24),
    new THREE.MeshBasicMaterial({ color: 0x8fc7dd })
  );
  pond.rotation.x = -Math.PI / 2;
  pond.position.set(-2.6, 0.72, 0.2);
  pond.scale.set(1.3, 1, 0.9);
  island.add(pond);
  const stream = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 2.2),
    new THREE.MeshBasicMaterial({ color: 0xa5d4e6 })
  );
  stream.rotation.x = -Math.PI / 2;
  stream.position.set(1.6, 0.71, 0);
  island.add(stream);

  // Pines.
  const trunkMaterial = new THREE.MeshStandardMaterial({ color: 0x6d5138, roughness: 1 });
  const leafMaterial = new THREE.MeshStandardMaterial({ color: 0x4e8a52, roughness: 1, flatShading: true });
  for (const [tx, tz, s] of [[-4.6, 2.2, 1.15], [-2.2, -2.8, 0.9], [3.4, 2.9, 1.3], [-5.2, -1.2, 0.75]]) {
    const pine = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * s, 0.2 * s, 0.9 * s, 6), trunkMaterial);
    trunk.position.y = 0.45 * s;
    pine.add(trunk);
    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.85 * s, 2.1 * s, 8), leafMaterial);
    crown.position.y = 1.7 * s;
    pine.add(crown);
    pine.position.set(tx, 0.7, tz);
    island.add(pine);
  }

  // Small hanging chunks bobbing beneath.
  const chunkMaterial = new THREE.MeshStandardMaterial({ color: 0x7d6b5c, roughness: 1, flatShading: true });
  const chunks = [];
  for (const [cx, cy, cz, s] of [[4.4, -10.5, 1.8, 1.5], [0.5, -12.5, -2, 1.1], [7.4, -8.6, -1.4, 0.8]]) {
    const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), chunkMaterial);
    chunk.position.set(cx, cy, cz);
    chunk.scale.setScalar(s);
    island.add(chunk);
    chunks.push({ mesh: chunk, y0: cy, phase: rnd() * TAU });
  }
}

// One pool, two phases: water falls, then converts to mist and dissolves.
const COUNT = WATER_COUNT + MIST_COUNT;
const positions = new Float32Array(COUNT * 3);
const alphas = new Float32Array(COUNT);
const sizes = new Float32Array(COUNT);
const vx = new Float32Array(COUNT);
const vy = new Float32Array(COUNT);
const vz = new Float32Array(COUNT);
const life = new Float32Array(COUNT); // mist fade, 1 -> 0
const phase = new Float32Array(COUNT); // 0 water, 1 mist
const waters = new Float32Array(COUNT); // 1 while water, 0 once mist

function spawnWater(i, yStart) {
  positions[i * 3] = LIP.x + ISLAND_X + (rnd() - 0.5) * 0.55;
  positions[i * 3 + 1] = yStart;
  positions[i * 3 + 2] = (rnd() - 0.5) * 1.8;
  vx[i] = 0.7 + rnd() * 0.6;
  vy[i] = -(1.5 + rnd() * 2);
  vz[i] = (rnd() - 0.5) * 0.5;
  life[i] = 1;
  phase[i] = 0;
  waters[i] = 1;
  sizes[i] = 0.2 + rnd() * 0.16;
  alphas[i] = 0.95;
}
for (let i = 0; i < WATER_COUNT; i++) {
  // Seed the column from lip to mist line so frame one already shows the fall.
  spawnWater(i, 0.3 - rnd() * (0.3 - MIST_LINE));
}
function spawnMist(i) {
  positions[i * 3] = LIP.x + ISLAND_X + (rnd() - 0.5) * 6.5;
  positions[i * 3 + 1] = MIST_LINE - 1.5 - rnd() * 4.5;
  positions[i * 3 + 2] = (rnd() - 0.5) * 5.5;
  vx[i] = (rnd() - 0.5) * 0.9;
  vy[i] = -MIST_DAMP;
  vz[i] = (rnd() - 0.5) * 0.9;
  life[i] = 0.35 + rnd() * 0.65;
  phase[i] = 1;
  waters[i] = 0;
  sizes[i] = 0.7 + rnd() * 0.9;
  alphas[i] = 0.55 * life[i];
}
for (let i = WATER_COUNT; i < COUNT; i++) spawnMist(i);

const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
geometry.setAttribute('aWater', new THREE.BufferAttribute(waters, 1));
const material = new THREE.ShaderMaterial({
  uniforms: { uScale: { value: 1 } },
  vertexShader: /* glsl */ `
    uniform float uScale;
    attribute float aAlpha;
    attribute float aSize;
    attribute float aWater;
    varying float vAlpha;
    varying float vWater;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = aSize * uScale / -mv.z;
      vAlpha = aAlpha;
      vWater = aWater;
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vAlpha;
    varying float vWater;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float a = smoothstep(0.5, 0.08, d) * vAlpha;
      if (a < 0.01) discard;
      vec3 col = mix(vec3(0.96, 0.97, 0.97), vec3(0.56, 0.78, 0.9), vWater);
      gl_FragColor = vec4(col, a);
    }
  `,
  transparent: true,
  depthWrite: false,
});
const cloud = new THREE.Points(geometry, material);
cloud.frustumCulled = false;
scene.add(cloud);

// Far clouds: soft billboards drifting behind the island.
const cloudCanvas = document.createElement('canvas');
cloudCanvas.width = 128;
cloudCanvas.height = 128;
{
  const ctx = cloudCanvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,0.85)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
}
const cloudTexture = new THREE.CanvasTexture(cloudCanvas);
const farClouds = [];
for (let i = 0; i < 6; i++) {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: cloudTexture, transparent: true, opacity: 0.7, depthWrite: false })
  );
  sprite.position.set(-60 + i * 22 + rnd() * 12, 8 + rnd() * 14, -60 - rnd() * 30);
  sprite.scale.set(18 + rnd() * 16, 6 + rnd() * 5, 1);
  scene.add(sprite);
  farClouds.push(sprite);
}

function layoutScale() {
  material.uniforms.uScale.value = (renderer.domElement.height / renderer.getPixelRatio()) * FONT_SCALE;
}
layoutScale();

renderer.render(scene, camera); // synchronous first frame

let lastMs = 0;
let flowT = 0;

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  const dt = Math.min(0.05, (ms - lastMs) / 1000 || 0.016);
  lastMs = ms;

  // One pool, two phases: gravity while water, drag and fade while mist. Slots swap roles
  // at the mist line and back at the lip, so the counts stay balanced forever.
  for (let i = 0; i < COUNT; i++) {
    if (phase[i] === 0) {
      vy[i] -= FALL_G * dt;
      positions[i * 3] += vx[i] * dt;
      positions[i * 3 + 1] += vy[i] * dt;
      positions[i * 3 + 2] += vz[i] * dt;
      if (positions[i * 3 + 1] < MIST_LINE) spawnMist(i);
    } else {
      life[i] -= dt * 0.42;
      if (life[i] <= 0) {
        spawnWater(i, 0.3);
        continue;
      }
      vy[i] += (-MIST_DAMP - vy[i]) * Math.min(1, dt * 1.8);
      vx[i] += 0.35 * dt;
      positions[i * 3] += (vx[i] + Math.sin(t * 0.7 + i) * 0.16) * dt;
      positions[i * 3 + 1] += vy[i] * dt;
      positions[i * 3 + 2] += vz[i] * dt;
      sizes[i] += dt * 1.1;
      alphas[i] = 0.55 * Math.min(1, life[i] * 1.6);
    }
  }
  geometry.attributes.position.needsUpdate = true;
  geometry.attributes.aAlpha.needsUpdate = true;
  geometry.attributes.aSize.needsUpdate = true;

  // Ambient island motion.
  island.position.y = Math.sin(t * 0.5) * 0.25;
  island.rotation.y = Math.sin(t * 0.11) * 0.05;
  for (const sprite of farClouds) sprite.position.x += dt * 0.25;

  camera.position.set(-10.5 + Math.sin(t * 0.05) * 1.1, 3.6 + Math.sin(t * 0.04) * 0.5, 26);
  camera.lookAt(3.8, -4, 0);
  renderer.render(scene, camera);

  flowT += dt;
  flowEl.textContent = `${(4.2 + Math.sin(flowT * 0.7) * 0.5).toFixed(1)} M³/S`;
  mistEl.textContent = `${Math.round(58 + Math.sin(flowT * 0.35) * 6)}%`;
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  layoutScale();
});
