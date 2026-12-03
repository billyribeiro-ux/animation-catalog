/**
 * Obsidian Shard Levitation.
 *
 * Procedurally sculpted, flat-faceted volcanic glass monoliths levitate and turn slowly inside
 * a dark gallery space. A custom obsidian GLSL shader computes sharp flat-face normals, dark
 * mirror reflections and high-contrast gold Fresnel rim highlights swept by two orbiting lamps.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SHARD_COUNT = 11; // faceted obsidian monolith shards in the floating cluster
const LEVITATION_AMP = 0.42; // vertical levitation travel in world units
const ROTATION_SPEED = 0.55; // base shard rotation velocity (rad/s)
const GOLD_RIM_POWER = 3.85; // Fresnel sharpness for the gold edge reflections
const LIGHT_ORBIT_SPEED = 0.85; // angular velocity of the orbiting golden rim lights
const DUST_COUNT = 420; // subtle gold specular dust motes drifting upward
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const azimuthEl = document.querySelector('[data-azimuth]');
const altitudeEl = document.querySelector('[data-altitude]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor('#08070a', 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 0.35, 11.2);

// Subtle warm obsidian studio backdrop disc to anchor depth without a horizon seam.
const backdropMat = new THREE.ShaderMaterial({
  depthWrite: false,
  uniforms: { uTime: { value: 0 } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    varying vec2 vUv;
    void main() {
      vec2 p = vUv * 2.0 - 1.0;
      float r = length(p);
      float glow = exp(-r * r * 2.6) * (0.14 + 0.03 * sin(uTime * 1.1));
      vec3 baseCol = vec3(0.031, 0.027, 0.039);
      vec3 warmCol = vec3(0.36, 0.24, 0.09);
      gl_FragColor = vec4(baseCol + warmCol * glow, 1.0);
    }
  `,
});
const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(34, 22), backdropMat);
backdrop.position.set(0.8, 0.2, -9.5);
scene.add(backdrop);

// Deterministic PRNG for procedural shard silhouettes.
let seed = 91827;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

/**
 * Builds a sharp, elongated faceted obsidian monolith geometry with non-indexed flat faces.
 */
function buildObsidianGeometry(radius, height, radialSides) {
  const base = new THREE.CylinderGeometry(radius * 0.14, radius * 0.2, height, radialSides, 4, false);
  const pos = base.attributes.position;
  const ringTwist = [];
  for (let i = 0; i < radialSides; i++) {
    ringTwist.push(0.68 + rand() * 0.62);
  }
  const shearX = (rand() - 0.5) * 0.26;
  const shearZ = (rand() - 0.5) * 0.26;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const ny = y / (height * 0.5); // -1 to 1
    // Taper sharply at top and bottom, bulge asymmetrically in the middle.
    const profile = ny > 0.15
      ? Math.max(0.03, 1.0 - Math.pow((ny - 0.15) / 0.85, 1.35))
      : Math.max(0.04, 1.0 - Math.pow((-ny + 0.15) / 1.15, 1.55));
    const angle = Math.atan2(z, x);
    const sector = Math.abs(Math.floor(((angle + Math.PI) / (Math.PI * 2)) * radialSides)) % radialSides;
    const facetScale = ringTwist[sector];

    x = x * (0.35 + profile * 4.2) * facetScale + y * shearX;
    z = z * (0.35 + profile * 4.2) * facetScale + y * shearZ;
    // Slight angular chiseled step along height.
    const notch = Math.sin(ny * 3.8 + sector * 1.4) * 0.08 * radius;
    x += Math.cos(angle) * notch;
    z += Math.sin(angle) * notch;
    pos.setXYZ(i, x, y, z);
  }

  const flat = base.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

// --- Obsidian & Gold Rim Shader ---------------------------------------------------------------
const obsidianVertex = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const obsidianFragment = /* glsl */ `
  uniform vec3 uKeyLight;
  uniform vec3 uRimLight;
  uniform float uRimPower;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L1 = normalize(uKeyLight - vWorldPos);
    vec3 L2 = normalize(uRimLight - vWorldPos);

    float ndotv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, uRimPower);
    float sharpEdge = pow(1.0 - ndotv, uRimPower * 2.1);

    // Mirror-like jet-black volcanic glass body with faint cool obsidian sheen.
    vec3 R = reflect(-V, N);
    float envBand = smoothstep(-0.2, 0.85, R.y) * 0.08 + pow(max(0.0, R.x * 0.5 + 0.5), 6.0) * 0.04;
    vec3 obsidianBase = vec3(0.014, 0.014, 0.019) + vec3(0.048, 0.052, 0.068) * envBand;

    // Two orbiting gold specular lights for razor-sharp facet glints.
    vec3 H1 = normalize(L1 + V);
    vec3 H2 = normalize(L2 + V);
    float spec1 = pow(max(dot(N, H1), 0.0), 96.0);
    float spec2 = pow(max(dot(N, H2), 0.0), 54.0);
    float diff1 = max(dot(N, L1), 0.0);

    vec3 deepGold = vec3(0.88, 0.62, 0.22);
    vec3 brightGold = vec3(1.0, 0.88, 0.52);
    vec3 whiteGold = vec3(1.0, 0.97, 0.84);

    // Directional grazing rim weight so bright gold hugs the edges while faces stay deep black.
    float rimMask1 = smoothstep(-0.15, 0.85, dot(N, L1) * 0.65 + 0.35);
    float rimMask2 = smoothstep(-0.15, 0.85, dot(N, L2) * 0.65 + 0.35);
    float rimCatch = max(rimMask1, rimMask2 * 0.85);

    vec3 col = obsidianBase;
    col += vec3(0.06, 0.05, 0.045) * diff1;
    col += mix(deepGold, brightGold, fresnel) * fresnel * (0.28 + 1.45 * rimCatch);
    col += whiteGold * sharpEdge * (0.45 + 1.55 * rimCatch);
    col += brightGold * spec1 * 1.65 + deepGold * spec2 * 0.9;

    // Subtle cool-indigo fill from below to define shadow facets.
    float underFill = max(dot(N, normalize(vec3(-0.3, -1.0, 0.2))), 0.0);
    col += vec3(0.025, 0.032, 0.055) * underFill;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const sharedUniforms = {
  uKeyLight: { value: new THREE.Vector3(6, 4, 5) },
  uRimLight: { value: new THREE.Vector3(-6, -2, 3) },
  uRimPower: { value: GOLD_RIM_POWER },
};

const obsidianMat = new THREE.ShaderMaterial({
  vertexShader: obsidianVertex,
  fragmentShader: obsidianFragment,
  uniforms: sharedUniforms,
});

const edgeMat = new THREE.LineBasicMaterial({
  color: 0xf7cf74,
  transparent: true,
  opacity: 0.46,
});

const cluster = new THREE.Group();
scene.add(cluster);

// Hand-composed core hero monoliths + surrounding levitating satellite shards.
const layoutSpecs = [
  { x: 0.0, y: 0.2, z: 0.4, r: 0.56, h: 4.15, sides: 6, tiltZ: 0.08 },
  { x: -1.55, y: -0.3, z: -0.35, r: 0.38, h: 2.9, sides: 5, tiltZ: -0.22 },
  { x: 1.6, y: 0.6, z: -0.2, r: 0.41, h: 3.15, sides: 6, tiltZ: 0.19 },
  { x: -0.8, y: 1.5, z: -1.25, r: 0.28, h: 2.1, sides: 5, tiltZ: -0.14 },
  { x: 0.92, y: -1.25, z: 0.85, r: 0.27, h: 1.9, sides: 5, tiltZ: 0.28 },
  { x: 2.75, y: -0.45, z: -1.05, r: 0.3, h: 2.3, sides: 6, tiltZ: 0.32 },
  { x: -2.65, y: 0.85, z: -1.1, r: 0.27, h: 2.0, sides: 5, tiltZ: -0.34 },
  { x: 0.25, y: -1.85, z: -1.55, r: 0.22, h: 1.5, sides: 5, tiltZ: 0.11 },
  { x: 2.2, y: 1.8, z: -1.8, r: 0.21, h: 1.45, sides: 5, tiltZ: -0.25 },
  { x: -1.9, y: -1.5, z: 0.5, r: 0.2, h: 1.3, sides: 5, tiltZ: 0.38 },
  { x: -0.35, y: 2.2, z: 0.55, r: 0.18, h: 1.2, sides: 5, tiltZ: -0.2 },
];

const shards = [];
const count = Math.min(SHARD_COUNT, layoutSpecs.length);
for (let i = 0; i < count; i++) {
  const spec = layoutSpecs[i];
  const geom = buildObsidianGeometry(spec.r, spec.h, spec.sides);
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(geom, obsidianMat);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geom, 24), edgeMat);
  group.add(mesh);
  group.add(edges);

  group.position.set(spec.x, spec.y, spec.z);
  group.rotation.set((rand() - 0.5) * 0.3, rand() * Math.PI * 2, spec.tiltZ);
  cluster.add(group);

  shards.push({
    group,
    baseY: spec.y,
    baseX: spec.x,
    baseZ: spec.z,
    phase: i * 0.92 + rand() * 1.4,
    spinY: (i % 2 === 0 ? 1 : -1) * (0.65 + rand() * 0.7),
    spinX: (rand() - 0.5) * 0.3,
    ampScale: i === 0 ? 0.72 : 0.85 + rand() * 0.55,
  });
}

// --- Floating Gold Specular Dust --------------------------------------------------------------
const dustGeom = new THREE.BufferGeometry();
const dustPos = new Float32Array(DUST_COUNT * 3);
const dustPhase = new Float32Array(DUST_COUNT);
for (let i = 0; i < DUST_COUNT; i++) {
  dustPos[i * 3] = (rand() - 0.5) * 11.5;
  dustPos[i * 3 + 1] = (rand() - 0.5) * 8.0;
  dustPos[i * 3 + 2] = (rand() - 0.5) * 6.5 - 0.5;
  dustPhase[i] = rand();
}
dustGeom.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
dustGeom.setAttribute('aPhase', new THREE.BufferAttribute(dustPhase, 1));

const dustMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: {
    uTime: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.5) },
  },
  vertexShader: /* glsl */ `
    attribute float aPhase;
    uniform float uTime;
    uniform float uPixelRatio;
    varying float vTwinkle;
    void main() {
      vec3 p = position;
      p.y = mod(p.y + uTime * (0.28 + aPhase * 0.25) + 4.0, 8.0) - 4.0;
      p.x += sin(uTime * 0.7 + aPhase * 12.0) * 0.16;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      vTwinkle = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * 3.1 + aPhase * 28.0), 2.0);
      gl_PointSize = (6.5 + 7.5 * aPhase) * uPixelRatio / max(-mv.z, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vTwinkle;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      if (d > 0.5) discard;
      float soft = pow(1.0 - d * 2.0, 2.2);
      gl_FragColor = vec4(vec3(1.0, 0.82, 0.45) * soft, soft * vTwinkle * 0.78);
    }
  `,
});
cluster.add(new THREE.Points(dustGeom, dustMat));

// --- Pointer Sway & Resize --------------------------------------------------------------------
const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
window.addEventListener('pointermove', (event) => {
  pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
});

function handleResize() {
  const aspect = window.innerWidth / window.innerHeight;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  cluster.position.x = aspect > 1.2 ? 1.15 : 0;
  cluster.position.y = aspect > 1.2 ? 0.3 : 0.2;
}
handleResize();

const startSec = performance.now() / 1000;

function renderFrame(t) {
  pointer.sx += (pointer.x - pointer.sx) * 0.06;
  pointer.sy += (pointer.y - pointer.sy) * 0.06;

  cluster.rotation.y = Math.sin(t * 0.38) * 0.26 + pointer.sx * 0.28;
  cluster.rotation.x = Math.cos(t * 0.31) * 0.08 + pointer.sy * 0.14;

  // Orbiting gold lights sweep bright highlights across the faceted obsidian faces.
  const keyAngle = t * LIGHT_ORBIT_SPEED + 0.5;
  sharedUniforms.uKeyLight.value.set(
    Math.cos(keyAngle) * 7.8,
    3.2 + Math.sin(t * 0.6) * 2.1,
    Math.sin(keyAngle) * 6.5 + 3.0
  );
  const rimAngle = -t * LIGHT_ORBIT_SPEED * 0.72 + 2.6;
  sharedUniforms.uRimLight.value.set(
    Math.cos(rimAngle) * 7.2,
    -2.2 + Math.cos(t * 0.55) * 1.8,
    Math.sin(rimAngle) * 5.8 + 1.5
  );

  for (let i = 0; i < shards.length; i++) {
    const s = shards[i];
    const lift = Math.sin(t * 1.35 + s.phase) * LEVITATION_AMP * s.ampScale;
    s.group.position.y = s.baseY + lift;
    s.group.position.x = s.baseX + Math.cos(t * 0.65 + s.phase) * 0.09;
    s.group.rotation.y = s.phase + t * ROTATION_SPEED * s.spinY;
    s.group.rotation.x = Math.sin(t * 0.7 + s.phase) * 0.16 + s.spinX;
  }

  backdropMat.uniforms.uTime.value = t;
  dustMat.uniforms.uTime.value = t;

  const az = String(Math.round(((keyAngle * 180) / Math.PI) % 360 + 360) % 360).padStart(3, '0');
  azimuthEl.textContent = `AZIMUTH ${az}°`;
  const alt = (Math.sin(t * 1.35) * LEVITATION_AMP).toFixed(2);
  altitudeEl.textContent = `ALT ${alt >= 0 ? '+' : ''}${alt} M`;

  renderer.render(scene, camera);
}

renderFrame(0.6);

function loop() {
  renderFrame(performance.now() / 1000 - startSec + 0.6);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

window.addEventListener('resize', handleResize);
