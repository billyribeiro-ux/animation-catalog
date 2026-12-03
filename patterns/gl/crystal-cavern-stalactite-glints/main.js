/**
 * Crystal cavern. Stalactites and stalagmites are one InstancedMesh of cones scattered over
 * the ceiling and floor; crystals are emissive octahedra in clusters, each cluster owning a
 * point light and a soft additive pool on the ground. Glints are a small Points cloud pinned
 * to crystal tips whose size and alpha are a sharp pow-sine twinkle on individual clocks;
 * the drifting motes are a 2,600-particle cloud whose whole wander is computed in the vertex
 * shader. The camera dollies slowly so the parallax keeps the cavern alive.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const STALACTITES = 220;
const STALAGMITES = 120;
const CLUSTERS = 5;
const CRYSTALS_PER_CLUSTER = 6;
const GLINT_COUNT = 90;
const MOTE_COUNT = 2600;
const FOG_COLOR = '#0a0714';
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const stage = document.querySelector('.stage');
const formEl = document.querySelector('[data-form]');
const airEl = document.querySelector('[data-air]');
const lumenEl = document.querySelector('[data-lumen]');

let seed = 61;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const hash2 = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const vnoise2 = (x, y) => {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
};

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(FOG_COLOR);
scene.fog = new THREE.FogExp2(FOG_COLOR, 0.024);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 200);

scene.add(new THREE.HemisphereLight(0x2a2340, 0x0d0918, 0.55));
const moon = new THREE.DirectionalLight(0x8fb8d8, 0.35);
moon.position.set(-30, 40, 20);
scene.add(moon);

// Rock shell: displaced floor and ceiling, enclosing wall.
const rockMaterial = new THREE.MeshStandardMaterial({ color: 0x332845, roughness: 0.95, flatShading: true });
{
  const floorGeo = new THREE.PlaneGeometry(90, 64, 72, 48);
  floorGeo.rotateX(-Math.PI / 2);
  const fp = floorGeo.attributes.position;
  for (let i = 0; i < fp.count; i++) {
    fp.setY(i, (vnoise2(fp.getX(i) * 0.09, fp.getZ(i) * 0.09) - 0.5) * 2.4);
  }
  floorGeo.computeVertexNormals();
  scene.add(new THREE.Mesh(floorGeo, rockMaterial));

  const ceilGeo = new THREE.PlaneGeometry(90, 64, 72, 48);
  ceilGeo.rotateX(Math.PI / 2);
  const cp = ceilGeo.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    cp.setY(i, 9 + (vnoise2(cp.getX(i) * 0.11 + 40, cp.getZ(i) * 0.11) - 0.5) * 2.6);
  }
  ceilGeo.computeVertexNormals();
  scene.add(new THREE.Mesh(ceilGeo, rockMaterial));

  const wall = new THREE.Mesh(
    new THREE.CylinderGeometry(42, 42, 46, 24, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x1c1428, roughness: 1, side: THREE.BackSide })
  );
  wall.position.y = 14;
  scene.add(wall);
}

// Stalactites (hanging cones) and stalagmites (rising cones), one instanced mesh each.
const dummy = new THREE.Object3D();
const floorY = (x, z) => (vnoise2(x * 0.09, z * 0.09) - 0.5) * 2.4;
const ceilY = (x, z) => 9 + (vnoise2(x * 0.11 + 40, z * 0.11) - 0.5) * 2.6;
{
  const coneGeo = new THREE.ConeGeometry(0.3, 1, 7);
  const hangs = new THREE.InstancedMesh(coneGeo, rockMaterial, STALACTITES);
  for (let i = 0; i < STALACTITES; i++) {
    const x = (rnd() - 0.5) * 52;
    const z = (rnd() - 0.5) * 36;
    const len = 0.8 + rnd() * 3;
    dummy.position.set(x, ceilY(x, z) - len * 0.42, z);
    dummy.rotation.set((rnd() - 0.5) * 0.24, rnd() * TAU, (rnd() - 0.5) * 0.24);
    dummy.scale.set(0.5 + rnd() * 0.9, len, 0.5 + rnd() * 0.9);
    dummy.updateMatrix();
    hangs.setMatrixAt(i, dummy.matrix);
  }
  scene.add(hangs);

  const rises = new THREE.InstancedMesh(coneGeo, rockMaterial, STALAGMITES);
  for (let i = 0; i < STALAGMITES; i++) {
    const x = (rnd() - 0.5) * 50;
    const z = (rnd() - 0.5) * 34;
    const len = 0.5 + rnd() * 2.2;
    dummy.position.set(x, floorY(x, z) + len * 0.42, z);
    dummy.rotation.set(0, rnd() * TAU, 0);
    dummy.scale.set(0.5 + rnd() * 1.0, len, 0.5 + rnd() * 1.0);
    dummy.updateMatrix();
    rises.setMatrixAt(i, dummy.matrix);
  }
  scene.add(rises);
}

// Crystal clusters: emissive octahedra, a point light and a floor pool each.
const CRYSTAL_COLORS = [0x38e1ff, 0xb06cff, 0x57ffc2];
const crystalMaterials = CRYSTAL_COLORS.map(
  (color) =>
    new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 1.4,
      metalness: 0.15,
      roughness: 0.18,
      flatShading: true,
    })
);
const glowPools = [];
const clusterCenters = [];
for (let c = 0; c < CLUSTERS; c++) {
  const cx = -8 + c * 4.2 + (rnd() - 0.5) * 2;
  const cz = -5 + (rnd() - 0.5) * 7;
  const cy = floorY(cx, cz);
  clusterCenters.push(new THREE.Vector3(cx, cy, cz));
  const color = CRYSTAL_COLORS[c % CRYSTAL_COLORS.length];

  const light = new THREE.PointLight(color, 13, 18, 2);
  light.position.set(cx, cy + 2.4, cz);
  scene.add(light);

  const poolMaterial = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) } },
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
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float a = (1.0 - smoothstep(0.1, 0.95, d)) * 0.3;
        gl_FragColor = vec4(uColor * a, a);
      }
    `,
  });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 6.5), poolMaterial);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(cx, cy + 0.06, cz);
  pool.renderOrder = 1;
  scene.add(pool);
  glowPools.push(poolMaterial);

  for (let k = 0; k < CRYSTALS_PER_CLUSTER; k++) {
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), crystalMaterials[c % CRYSTAL_COLORS.length]);
    crystal.scale.set(0.9 + rnd() * 0.7, 2.2 + rnd() * 1.6, 0.9 + rnd() * 0.7);
    crystal.position.set(cx + (rnd() - 0.5) * 1.8, cy + 0.8, cz + (rnd() - 0.5) * 1.8);
    crystal.rotation.set((rnd() - 0.5) * 0.5, rnd() * TAU, (rnd() - 0.5) * 0.5);
    scene.add(crystal);
  }
}

// Glints pinned to cluster centers: sharp pow-sine twinkles on individual clocks.
{
  const positions = new Float32Array(GLINT_COUNT * 3);
  const colors = new Float32Array(GLINT_COUNT * 3);
  const aPhase = new Float32Array(GLINT_COUNT);
  const aSpeed = new Float32Array(GLINT_COUNT);
  const tmp = new THREE.Color();
  for (let i = 0; i < GLINT_COUNT; i++) {
    const center = clusterCenters[i % CLUSTERS];
    positions[i * 3] = center.x + (rnd() - 0.5) * 3;
    positions[i * 3 + 1] = center.y + 0.4 + rnd() * 2.6;
    positions[i * 3 + 2] = center.z + (rnd() - 0.5) * 3;
    tmp.setHex(CRYSTAL_COLORS[(i / CLUSTERS) % CRYSTAL_COLORS.length | 0]);
    colors[i * 3] = 0.6 + tmp.r * 0.4;
    colors[i * 3 + 1] = 0.6 + tmp.g * 0.4;
    colors[i * 3 + 2] = 0.6 + tmp.b * 0.4;
    aPhase[i] = rnd() * TAU;
    aSpeed[i] = (TAU / 1.6) * (0.7 + rnd() * 0.8); // one to three second cycles
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(aPhase, 1));
  geo.setAttribute('aSpeed', new THREE.BufferAttribute(aSpeed, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute float aPhase;
      attribute float aSpeed;
      varying float vTwinkle;
      varying vec3 vColor;
      void main() {
        vTwinkle = pow(max(0.0, sin(uTime * aSpeed + aPhase)), 8.0);
        vColor = color;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = (3.0 + 26.0 * vTwinkle) * (30.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vTwinkle;
      varying vec3 vColor;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.05, d) * (0.12 + vTwinkle);
        gl_FragColor = vec4(vColor * (0.3 + vTwinkle * 1.6), a);
      }
    `,
    vertexColors: true,
  });
  const glints = new THREE.Points(geo, material);
  glints.frustumCulled = false;
  scene.add(glints);
  var glintMaterial = material;
}

// Drifting motes: the wander lives entirely in the vertex shader.
{
  const positions = new Float32Array(MOTE_COUNT * 3);
  const aSeed = new Float32Array(MOTE_COUNT * 4);
  for (let i = 0; i < MOTE_COUNT; i++) {
    positions[i * 3] = (rnd() - 0.5) * 56;
    positions[i * 3 + 1] = 0.4 + rnd() * 8;
    positions[i * 3 + 2] = (rnd() - 0.5) * 38;
    aSeed[i * 4] = rnd() * TAU;
    aSeed[i * 4 + 1] = rnd() * TAU;
    aSeed[i * 4 + 2] = 0.4 + rnd() * 1.2;
    aSeed[i * 4 + 3] = 0.6 + rnd() * 1.4;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(aSeed, 4));
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute vec4 aSeed;
      varying float vFade;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.11 * aSeed.z + aSeed.x) * 1.3;
        p.y += sin(uTime * 0.09 * aSeed.z + aSeed.y) * 0.7;
        p.z += cos(uTime * 0.1 * aSeed.z + aSeed.x * 1.7) * 1.1;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = aSeed.w * (26.0 / -mv.z);
        vFade = smoothstep(60.0, 18.0, -mv.z);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vFade;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.15, d) * 0.4 * vFade;
        gl_FragColor = vec4(vec3(0.65, 0.9, 0.95), a);
      }
    `,
  });
  const motes = new THREE.Points(geo, material);
  motes.frustumCulled = false;
  scene.add(motes);
  var moteMaterial = material;
}

const cameraBase = new THREE.Vector3(-7.5, 3.2, 12);
const lookAt = new THREE.Vector3(2.5, 2.4, -4.5);

renderer.render(scene, camera); // synchronous first frame

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  glintMaterial.uniforms.uTime.value = t;
  moteMaterial.uniforms.uTime.value = t;
  crystalMaterials.forEach((m, i) => {
    m.emissiveIntensity = 1.2 + 0.45 * Math.sin(t * 0.9 + i * 2.1);
  });

  camera.position.set(
    cameraBase.x + Math.sin(t * 0.04) * 1.4,
    cameraBase.y + Math.sin(t * 0.031) * 0.5,
    cameraBase.z
  );
  camera.lookAt(lookAt);
  renderer.render(scene, camera);

  formEl.textContent = `${CLUSTERS} clusters`;
  airEl.textContent = `${MOTE_COUNT.toLocaleString('en-US')} motes`;
  lumenEl.textContent = `${(210 + Math.sin(t * 0.8) * 30).toFixed(0)} LM`;
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
