/**
 * Rotating ring of instanced faceted asteroids lit by a warm rim sun.
 *
 * Two InstancedMeshes (main jagged asteroids + finer debris fragments) orbit a central
 * shadowed planetoid with Keplerian velocity falloff (inner bodies move faster than outer
 * ones) while an off-axis solar rim light carves bright amber crescents across every facet.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const ROCK_COUNT = 950; // faceted main-belt asteroids
const SHARD_COUNT = 550; // smaller orbiting debris shards
const INNER_RADIUS = 6.2; // inner edge of the asteroid belt
const OUTER_RADIUS = 13.8; // outer edge of the asteroid belt
const ORBIT_SPEED = 0.38; // base Keplerian angular velocity
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const bodiesEl = document.querySelector('[data-bodies]');
const epochEl = document.querySelector('[data-epoch]');
bodiesEl.textContent = (ROCK_COUNT + SHARD_COUNT).toLocaleString('en-US');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.4));
renderer.setSize(stage.clientWidth, stage.clientHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#06070c');

const camera = new THREE.PerspectiveCamera(42, stage.clientWidth / stage.clientHeight, 0.1, 240);
camera.position.set(-2.4, 5.2, 19.5);
camera.lookAt(1.8, -0.3, 0);

// Deterministic PRNG.
let seed = 31415;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Tilted belt container so the ring cuts diagonally across the widescreen frame.
const beltRoot = new THREE.Group();
beltRoot.position.set(2.4, -0.3, 0);
beltRoot.rotation.set(0.28, 0.0, -0.18);
scene.add(beltRoot);

// Lighting: strong warm solar rim from upper-right-back + cool shadow fill.
const sunPos = new THREE.Vector3(24, 9, -22);
const sunDir = sunPos.clone().normalize();
const sunLight = new THREE.DirectionalLight(0xff9b4a, 4.2);
sunLight.position.copy(sunPos);
scene.add(sunLight);

const warmRim = new THREE.PointLight(0xff6b24, 180, 70, 1.4);
warmRim.position.set(16, 4.5, -14);
scene.add(warmRim);

const coolFill = new THREE.DirectionalLight(0x3a5fa8, 0.95);
coolFill.position.set(-16, -6, 14);
scene.add(coolFill);
scene.add(new THREE.AmbientLight(0x181f30, 0.55));

// Glowing warm rim sun + atmospheric halo in the distance.
const sunCore = new THREE.Mesh(
  new THREE.SphereGeometry(2.3, 24, 18),
  new THREE.MeshBasicMaterial({ color: 0xffe4b8 })
);
sunCore.position.copy(sunPos).multiplyScalar(1.15);
scene.add(sunCore);

const haloGeo = new THREE.PlaneGeometry(28, 28);
const haloMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      float d = length(vUv - 0.5) * 2.0;
      float core = exp(-d * 4.8);
      float aura = exp(-d * 1.9) * 0.48;
      vec3 col = vec3(1.0, 0.72, 0.36) * core + vec3(0.95, 0.38, 0.12) * aura;
      float alpha = clamp((core + aura) * smoothstep(1.0, 0.12, d), 0.0, 1.0);
      gl_FragColor = vec4(col, alpha);
    }
  `,
});
const sunHalo = new THREE.Mesh(haloGeo, haloMat);
sunHalo.position.copy(sunCore.position);
sunHalo.lookAt(camera.position);
scene.add(sunHalo);

// Central shadowed planetoid with a warm solar crescent atmosphere.
const planet = new THREE.Mesh(
  new THREE.SphereGeometry(3.2, 40, 28),
  new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: { value: sunDir },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vPosW;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vPosW = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      varying vec3 vNormalW;
      varying vec3 vPosW;
      void main() {
        vec3 n = normalize(vNormalW);
        vec3 v = normalize(cameraPosition - vPosW);
        float ndl = dot(n, uSunDir);
        float day = smoothstep(-0.18, 0.55, ndl);
        float fresnel = pow(1.0 - max(dot(n, v), 0.0), 3.4);
        float sunRim = fresnel * smoothstep(-0.25, 0.6, ndl + 0.25);

        vec3 darkSide = vec3(0.03, 0.04, 0.08);
        vec3 litRock = vec3(0.26, 0.21, 0.19);
        vec3 col = mix(darkSide, litRock, day);
        col += vec3(1.0, 0.54, 0.20) * sunRim * 1.65;
        col += vec3(0.18, 0.32, 0.62) * fresnel * (1.0 - day) * 0.45;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
beltRoot.add(planet);

// Build a jagged, flat-shaded rocky asteroid geometry by displacing vertices along normals.
function makeAsteroidGeometry(detail) {
  const base = new THREE.IcosahedronGeometry(1, detail);
  const pos = base.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n =
      Math.sin(v.x * 3.7 + 0.5) * Math.cos(v.y * 4.1 - 0.3) * 0.2 +
      Math.sin(v.z * 5.3 + v.x * 2.1) * 0.12;
    v.multiplyScalar(0.86 + n);
    v.y *= 0.84;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  const faceted = base.toNonIndexed();
  faceted.computeVertexNormals();
  return faceted;
}

const rockMat = new THREE.MeshStandardMaterial({
  roughness: 0.78,
  metalness: 0.16,
  flatShading: true,
});

const mainRocks = new THREE.InstancedMesh(makeAsteroidGeometry(1), rockMat, ROCK_COUNT);
const shards = new THREE.InstancedMesh(makeAsteroidGeometry(0), rockMat, SHARD_COUNT);
mainRocks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
shards.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
beltRoot.add(mainRocks, shards);

const rockPalette = [
  new THREE.Color('#6a645d'),
  new THREE.Color('#8e7b68'),
  new THREE.Color('#535863'),
  new THREE.Color('#9c7052'),
  new THREE.Color('#77716a'),
  new THREE.Color('#47454a'),
];

function createOrbitData(count, minScale, maxScale, ySpread, mesh) {
  const radius = new Float32Array(count);
  const angle0 = new Float32Array(count);
  const speed = new Float32Array(count);
  const yOff = new Float32Array(count);
  const rx = new Float32Array(count);
  const ry = new Float32Array(count);
  const rz = new Float32Array(count);
  const sx = new Float32Array(count);
  const sy = new Float32Array(count);
  const sz = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    // Gaussian-like concentration near the middle of the ring.
    const band = (random() + random()) * 0.5;
    const r = INNER_RADIUS + band * (OUTER_RADIUS - INNER_RADIUS);
    radius[i] = r;
    angle0[i] = random() * Math.PI * 2;
    speed[i] = ORBIT_SPEED * Math.pow(INNER_RADIUS / r, 1.25);
    yOff[i] = (random() - 0.5) * ySpread * (0.45 + Math.sin(band * Math.PI) * 0.85);

    rx[i] = (random() - 0.5) * 1.4;
    ry[i] = (random() - 0.5) * 1.6;
    rz[i] = (random() - 0.5) * 1.2;

    const baseSize = minScale + Math.pow(random(), 2.2) * (maxScale - minScale);
    sx[i] = baseSize * (0.75 + random() * 0.65);
    sy[i] = baseSize * (0.62 + random() * 0.55);
    sz[i] = baseSize * (0.72 + random() * 0.62);

    mesh.setColorAt(i, rockPalette[Math.floor(random() * rockPalette.length)]);
  }
  mesh.instanceColor.needsUpdate = true;
  return { count, radius, angle0, speed, yOff, rx, ry, rz, sx, sy, sz };
}

const mainData = createOrbitData(ROCK_COUNT, 0.14, 0.62, 1.55, mainRocks);
const shardData = createOrbitData(SHARD_COUNT, 0.05, 0.16, 2.35, shards);

// Deep-space starfield.
const starCount = 850;
const starPos = new Float32Array(starCount * 3);
const starCol = new Float32Array(starCount * 3);
const cTmp = new THREE.Color();
for (let i = 0; i < starCount; i++) {
  const th = random() * Math.PI * 2;
  const ph = Math.acos(2 * random() - 1);
  const rad = 75 + random() * 55;
  starPos[i * 3] = rad * Math.sin(ph) * Math.cos(th);
  starPos[i * 3 + 1] = rad * Math.cos(ph);
  starPos[i * 3 + 2] = rad * Math.sin(ph) * Math.sin(th);
  cTmp.setHSL(0.58 + (random() - 0.5) * 0.45, 0.25, 0.6 + random() * 0.38);
  starCol[i * 3] = cTmp.r;
  starCol[i * 3 + 1] = cTmp.g;
  starCol[i * 3 + 2] = cTmp.b;
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
scene.add(
  new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ size: 0.26, vertexColors: true, transparent: true, opacity: 0.85 })
  )
);

const dummy = new THREE.Object3D();
function updateRing(mesh, data, t) {
  for (let i = 0; i < data.count; i++) {
    const a = data.angle0[i] + t * data.speed[i];
    const r = data.radius[i];
    dummy.position.set(
      Math.cos(a) * r,
      data.yOff[i] + Math.sin(a * 2 + i * 0.1) * 0.12,
      Math.sin(a) * r
    );
    dummy.rotation.set(t * data.rx[i] + i, t * data.ry[i], t * data.rz[i]);
    dummy.scale.set(data.sx[i], data.sy[i], data.sz[i]);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
}

const startMs = performance.now();
function renderFrame(elapsed) {
  const t = elapsed + 3.0;
  updateRing(mainRocks, mainData, t);
  updateRing(shards, shardData, t);

  const camDrift = Math.sin(t * 0.24) * 1.1;
  camera.position.set(-2.6 + camDrift, 5.1 + Math.cos(t * 0.2) * 0.4, 19.2);
  camera.lookAt(1.9, -0.35, 0);
  sunHalo.lookAt(camera.position);

  const deg = ((t * ORBIT_SPEED * 180) / Math.PI) % 360;
  epochEl.textContent = `${deg.toFixed(1).padStart(5, '0')}°`;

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
