/**
 * Instanced koi school under a rippling water surface. The pond floor carries a procedural
 * caustic shader, the surface is a translucent plane with animated normal perturbation and a
 * sun streak, and the school is one InstancedMesh: a light CPU flocking pass (cohesion,
 * separation, containment) writes each koi's matrix per frame, while an injected vertex-shader
 * wave bends every tail at its own phase.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// --- Tunables ---------------------------------------------------------------------------------
const KOI_COUNT = 44;
const POND_RADIUS = 9.5;
const SWIM_SPEED = 1.05; // forward speed, world units per second
const TURN_RATE = 1.5; // how fast a koi turns toward its desired heading
const SURFACE_Y = 1.9;
const DEPTH_BAND = [0.5, 1.35]; // swim depth range
const CAUSTIC_SCALE = 0.5; // spatial frequency of the floor caustics
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const headingEl = document.querySelector('[data-heading]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0a1c20');

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 4.8, 10.8);
camera.lookAt(0, 0.4, -1.5);

scene.add(new THREE.HemisphereLight(0x9fd8d2, 0x14251f, 0.95));
const sun = new THREE.DirectionalLight(0xfff2d8, 1.15);
sun.position.set(-6, 12, 5);
scene.add(sun);

// --- Pond floor with procedural caustics ------------------------------------------------------
const floorMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 } },
  vertexShader: `
    varying vec3 vW;
    void main() {
      vec4 w = modelMatrix * vec4(position, 1.0);
      vW = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }
  `,
  fragmentShader: `
    uniform float uTime;
    varying vec3 vW;
    void main() {
      vec2 p = vW.xz * ${CAUSTIC_SCALE.toFixed(2)};
      float v = sin(p.x * 3.0 + sin(p.y * 2.3 + uTime * 0.7) * 1.6)
              + sin(p.y * 2.7 + sin(p.x * 2.2 - uTime * 0.5) * 1.3);
      float ca = pow(clamp(0.5 + 0.25 * v, 0.0, 1.0), 5.0);
      float rim = smoothstep(6.0, ${POND_RADIUS.toFixed(1)}, length(vW.xz));
      vec3 sand = mix(vec3(0.34, 0.27, 0.2), vec3(0.12, 0.11, 0.1), rim);
      vec3 col = sand * (0.45 + ca * 1.15) + vec3(0.5, 0.78, 0.76) * ca * 0.4;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const floor = new THREE.Mesh(new THREE.CircleGeometry(POND_RADIUS + 3.5, 48), floorMat);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.6;
scene.add(floor);

// --- Water surface: translucent, rippled, sun streak ------------------------------------------
const surfaceMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 } },
  transparent: true,
  depthWrite: false,
  vertexShader: `
    varying vec3 vW;
    void main() {
      vec4 w = modelMatrix * vec4(position, 1.0);
      vW = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }
  `,
  fragmentShader: `
    uniform float uTime;
    varying vec3 vW;
    void main() {
      vec2 p = vW.xz * 0.55;
      float n1 = sin(p.x * 2.2 + uTime * 0.9 + sin(p.y * 1.7 - uTime * 0.6) * 1.4);
      float n2 = sin(p.y * 2.6 - uTime * 0.7 + sin(p.x * 2.0 + uTime * 0.5) * 1.2);
      vec3 N = normalize(vec3(n1 * 0.22, 1.0, n2 * 0.22));
      vec3 V = normalize(cameraPosition - vW);
      float fres = pow(1.0 - max(dot(N, V), 0.0), 2.2);
      vec3 base = mix(vec3(0.03, 0.17, 0.19), vec3(0.06, 0.3, 0.32), 0.5 + 0.25 * n1 * n2);
      vec3 col = mix(base, vec3(0.58, 0.76, 0.78), fres * 0.6);
      vec3 L = normalize(vec3(-0.35, 0.8, 0.3));
      float spec = pow(max(dot(N, normalize(L + V)), 0.0), 240.0);
      col += vec3(1.0, 0.95, 0.8) * spec * 2.0;
      gl_FragColor = vec4(col, 0.4 + fres * 0.42);
    }
  `,
});
const surface = new THREE.Mesh(new THREE.PlaneGeometry(30, 24, 72, 56), surfaceMat);
surface.rotation.x = -Math.PI / 2;
surface.position.y = SURFACE_Y;
surface.renderOrder = 2;
scene.add(surface);

// --- Rim rocks and lily pads ------------------------------------------------------------------
const rocks = new THREE.InstancedMesh(
  new THREE.IcosahedronGeometry(0.55, 0),
  new THREE.MeshStandardMaterial({ color: 0x232830, roughness: 1, flatShading: true }),
  34
);
{
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2 + Math.sin(i * 7.3) * 0.2;
    const r = POND_RADIUS + 0.7 + Math.sin(i * 13.1) * 0.9;
    dummy.position.set(Math.cos(a) * r, -0.25 + Math.sin(i * 3.7) * 0.18, Math.sin(a) * (r - 1.2) - 1);
    dummy.scale.set(1 + Math.sin(i * 5.1) * 0.5, 0.7 + Math.sin(i * 9.7) * 0.3, 1 + Math.cos(i * 2.3) * 0.5);
    dummy.rotation.y = i * 2.1;
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
  }
}
scene.add(rocks);

const padMat = new THREE.MeshStandardMaterial({ color: 0x1d3a26, roughness: 0.7, side: THREE.DoubleSide });
for (let i = 0; i < 6; i++) {
  const pad = new THREE.Mesh(new THREE.CircleGeometry(0.4 + (i % 3) * 0.12, 22, 0.4, 5.4), padMat);
  const a = i * 1.9 + 0.6;
  pad.rotation.x = -Math.PI / 2;
  pad.rotation.z = i * 1.3;
  pad.position.set(Math.cos(a) * (2.5 + i * 1.1), SURFACE_Y + 0.015, Math.sin(a) * (2 + i * 0.8) - 2);
  pad.renderOrder = 3;
  scene.add(pad);
}

// --- The koi: one merged geometry, one InstancedMesh ------------------------------------------
function fin(points) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(points.flat()), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(points.length * 2), 2));
  g.computeVertexNormals();
  return g;
}
const body = new THREE.SphereGeometry(0.5, 18, 10);
body.scale(1.7, 0.52, 0.62);
const tail = fin([[-0.8, 0, 0], [-1.5, 0.2, 0], [-1.5, -0.16, 0]]);
const dorsal = fin([[-0.15, 0.24, 0], [-0.72, 0.3, 0], [-0.5, 0.52, 0]]);
const fishGeo = mergeGeometries([body.toNonIndexed(), tail, dorsal], false);
const phases = new Float32Array(KOI_COUNT);
for (let i = 0; i < KOI_COUNT; i++) phases[i] = Math.random() * Math.PI * 2;
fishGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));

const koiMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.38, metalness: 0.05 });
const swimTime = { value: 0 };
koiMat.onBeforeCompile = (shader) => {
  shader.uniforms.uSwim = swimTime;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float aPhase;\nuniform float uSwim;')
    .replace(
      '#include <begin_vertex>',
      [
        'vec3 transformed = vec3( position );',
        'float along = smoothstep(0.2, -1.45, position.x);',
        'float swim = sin(uSwim * 7.0 + aPhase + position.x * 2.6);',
        'transformed.z += swim * 0.17 * along;',
        'transformed.x *= 1.0 + swim * 0.05 * along;',
      ].join('\n')
    );
};
const school = new THREE.InstancedMesh(fishGeo, koiMat, KOI_COUNT);
school.frustumCulled = false;
scene.add(school);

const TINTS = ['#f4f0e6', '#e8632c', '#c94a2a', '#f0b45c', '#eadfce'].map((c) => new THREE.Color(c));
const koi = [];
for (let i = 0; i < KOI_COUNT; i++) {
  const a = Math.random() * Math.PI * 2;
  const r = 2 + Math.random() * (POND_RADIUS - 4);
  koi.push({
    x: Math.cos(a) * r,
    z: Math.sin(a) * r,
    dir: Math.random() * Math.PI * 2,
    phase: phases[i],
    tint: TINTS[i % TINTS.length],
  });
  school.setColorAt(i, koi[i].tint);
}
school.instanceColor.needsUpdate = true;

const wrapAngle = (a) => {
  let x = (a + Math.PI) % (Math.PI * 2);
  if (x < 0) x += Math.PI * 2;
  return x - Math.PI;
};

const dummy = new THREE.Object3D();
const euler = new THREE.Euler(0, 0, 0, 'YZX');
function swimSchool(dt, t) {
  let cx = 0;
  let cz = 0;
  for (const k of koi) {
    cx += k.x;
    cz += k.z;
  }
  cx /= KOI_COUNT;
  cz /= KOI_COUNT;
  for (let i = 0; i < KOI_COUNT; i++) {
    const k = koi[i];
    let steer = 0;
    // cohesion: lean toward the school centroid
    steer += wrapAngle(Math.atan2(cz - k.z, cx - k.x) - k.dir) * 0.55;
    // separation from nearby koi
    for (const o of koi) {
      if (o === k) continue;
      const dx = k.x - o.x;
      const dz = k.z - o.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < 1.44 && d2 > 1e-4) steer += wrapAngle(Math.atan2(dz, dx) - k.dir) * 0.5;
    }
    // containment inside the pond
    const r = Math.hypot(k.x, k.z);
    if (r > POND_RADIUS - 1.6) {
      steer += wrapAngle(Math.atan2(-k.z, -k.x) - k.dir) * ((r - (POND_RADIUS - 1.6)) * 2.2);
    }
    // wander
    steer += Math.sin(t * 0.6 + k.phase * 5.0) * 0.3 + Math.sin(t * 0.23 + k.phase * 13.0) * 0.22;
    const turn = Math.max(-TURN_RATE * dt * 3, Math.min(TURN_RATE * dt * 3, steer * dt * 2.4));
    k.dir += turn;
    k.x += Math.cos(k.dir) * SWIM_SPEED * dt;
    k.z += Math.sin(k.dir) * SWIM_SPEED * dt;
    const y = 0.9 + Math.sin(t * 0.5 + k.phase * 7) * 0.38;
    const pitch = Math.cos(t * 0.5 + k.phase * 7) * 0.14;
    euler.set(turn * 5, -k.dir, pitch);
    dummy.position.set(k.x, y, k.z);
    dummy.rotation.copy(euler);
    dummy.scale.setScalar(0.62);
    dummy.updateMatrix();
    school.setMatrixAt(i, dummy.matrix);
  }
  school.instanceMatrix.needsUpdate = true;
  const hd = ((Math.atan2(cz, cx) * 180) / Math.PI + 360) % 360;
  headingEl.textContent = `${String(Math.floor(hd)).padStart(3, '0')}°`;
}

function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', resize);

let last = performance.now() / 1000;
renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  const dt = Math.min(0.05, Math.max(0.001, t - last));
  last = t;
  swimTime.value = t;
  floorMat.uniforms.uTime.value = t;
  surfaceMat.uniforms.uTime.value = t;
  swimSchool(dt, t);
  camera.position.x = Math.sin(t * 0.1) * 1.4;
  camera.lookAt(0, 0.4, -1.5);
  renderer.render(scene, camera);
});
renderer.render(scene, camera);
