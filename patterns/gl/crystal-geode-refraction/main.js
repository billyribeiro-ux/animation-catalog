/**
 * Crystal Geode Refraction.
 *
 * A procedural Three.js cluster of tapered hexagonal crystal prisms emerging from a faceted
 * mineral core. Each crystal uses a flat-shaded custom shader combining chromatic Fresnel
 * rim dispersion, sharp facet speculars, and pulsing internal emissive energy veins.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const CRYSTAL_COUNT = 24; // number of faceted crystal prisms in the cluster
const ROTATION_SPEED = 0.62; // radians per second for cluster rotation
const VEIN_SPEED = 1.85; // speed of internal emissive pulses along crystal axes
const FRESNEL_POWER = 3.2; // sharpness of the grazing-angle Fresnel rim glow
const DISPERSION = 0.24; // chromatic hue split across crystal facets
const CLUSTER_OFFSET_X = 1.65; // horizontal offset to frame left editorial copy
const MOTES_COUNT = 260; // floating crystalline dust particles around the geode
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const angleEl = document.querySelector('[data-angle]');
const veinEl = document.querySelector('[data-vein]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 1.1, 9.6);
camera.lookAt(0, 0, 0);

// Deterministic PRNG for reproducible sculptural arrangement
let seed = 4219;
const nextRand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Studio gradient backdrop rendered directly in WebGL (no transparency washout)
const backdrop = new THREE.Mesh(
  new THREE.PlaneGeometry(46, 28),
  new THREE.ShaderMaterial({
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      void main() {
        vec2 c = vUv - vec2(0.62, 0.50);
        float d = length(c * vec2(1.4, 1.0));
        vec3 centerCol = vec3(0.115, 0.055, 0.205);
        vec3 outerCol = vec3(0.024, 0.015, 0.045);
        vec3 col = mix(centerCol, outerCol, smoothstep(0.0, 0.92, d));
        col += vec3(0.06, 0.14, 0.22) * exp(-d * 3.8) * 0.45;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
backdrop.position.set(0, 0, -14);
scene.add(backdrop);

// Build a tapered hexagonal crystal prism with a faceted pyramid termination
function createCrystalGeometry(radius, length, sides = 6) {
  const shaftLen = length * 0.72;
  const tipLen = length * 0.28;
  const positions = [];
  const axisCoord = [];

  const ringBase = [];
  const ringShoulder = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    const jitter = 0.88 + nextRand() * 0.24;
    const r0 = radius * jitter;
    const r1 = r0 * 0.82;
    ringBase.push(new THREE.Vector3(Math.cos(a) * r0, 0, Math.sin(a) * r0));
    ringShoulder.push(new THREE.Vector3(Math.cos(a) * r1, shaftLen, Math.sin(a) * r1));
  }
  const tip = new THREE.Vector3(
    (nextRand() - 0.5) * radius * 0.25,
    shaftLen + tipLen,
    (nextRand() - 0.5) * radius * 0.25
  );

  const pushTri = (a, b, c, ya, yb, yc) => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    axisCoord.push(ya, yb, yc);
  };

  for (let i = 0; i < sides; i++) {
    const n = (i + 1) % sides;
    const b0 = ringBase[i];
    const b1 = ringBase[n];
    const s0 = ringShoulder[i];
    const s1 = ringShoulder[n];

    // Shaft quad (2 flat-shaded triangles, outward winding)
    pushTri(b0, s0, s1, 0.0, 0.72, 0.72);
    pushTri(b0, s1, b1, 0.0, 0.72, 0.0);

    // Pyramid tip facet
    pushTri(s0, tip, s1, 0.72, 1.0, 0.72);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aAxis', new THREE.Float32BufferAttribute(axisCoord, 1));
  geo.computeVertexNormals();
  return geo;
}

const crystalUniforms = {
  uTime: { value: 0 },
  uVeinSpeed: { value: VEIN_SPEED },
  uFresnelPow: { value: FRESNEL_POWER },
  uDispersion: { value: DISPERSION },
};

const crystalMaterial = new THREE.ShaderMaterial({
  uniforms: crystalUniforms,
  vertexShader: /* glsl */ `
    attribute float aAxis;

    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    varying vec3 vLocalPos;
    varying float vAxis;

    void main() {
      vAxis = aAxis;
      vLocalPos = position;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      vWorldNormal = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    uniform float uTime;
    uniform float uVeinSpeed;
    uniform float uFresnelPow;
    uniform float uDispersion;

    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    varying vec3 vLocalPos;
    varying float vAxis;

    float hash31(vec3 p) {
      p = fract(p * 0.1031);
      p += dot(p, p.yzx + 33.33);
      return fract((p.x + p.y) * p.z);
    }

    float noise3(vec3 p) {
      vec3 i = floor(p);
      vec3 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float n000 = hash31(i);
      float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
      float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
      float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
      float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
      float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
      float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
      float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
      float nx00 = mix(n000, n100, f.x);
      float nx10 = mix(n010, n110, f.x);
      float nx01 = mix(n001, n101, f.x);
      float nx11 = mix(n011, n111, f.x);
      return mix(mix(nx00, nx10, f.y), mix(nx01, nx11, f.y), f.z);
    }

    void main() {
      vec3 N = normalize(vWorldNormal);
      vec3 V = normalize(cameraPosition - vWorldPos);
      float NdotV = clamp(dot(N, V), 0.0, 1.0);
      float fresnel = pow(1.0 - NdotV, uFresnelPow);

      // Simulated refracted interior sample shifted along -V and N
      vec3 refr = refract(-V, N, 0.65);
      vec3 interiorCoord = vLocalPos * 2.4 + refr * 1.45;
      float nA = noise3(interiorCoord + vec3(0.0, -uTime * 0.45, 0.0));
      float nB = noise3(interiorCoord * 2.1 - vec3(uTime * 0.3, uTime * 0.65, 0.0));

      // Sharp internal glowing crystalline veins pulsing from base to tip
      float ridge = 1.0 - abs(nA * 2.0 - 1.0);
      float veinMask = pow(clamp(ridge, 0.0, 1.0), 5.5);
      float pulse = 0.62 + 0.38 * sin(vAxis * 8.0 - uTime * uVeinSpeed + nB * 3.5);
      float coreHeat = smoothstep(0.95, 0.05, vAxis) * 0.65 + veinMask * 1.25 * pulse;

      // Chromatic refraction body palette (deep violet-indigo to cyan-ice tips)
      vec3 bodyDeep = vec3(0.10, 0.04, 0.24);
      vec3 bodyMid = vec3(0.32, 0.14, 0.62);
      vec3 tipIce = vec3(0.38, 0.78, 0.98);
      vec3 col = mix(bodyDeep, bodyMid, smoothstep(0.0, 0.65, vAxis));
      col = mix(col, tipIce, smoothstep(0.55, 1.0, vAxis) * 0.55);

      // Internal emissive magma-amethyst & electric-aqua veins
      vec3 veinCol = mix(vec3(0.95, 0.28, 0.88), vec3(0.36, 0.94, 1.0), smoothstep(0.25, 0.9, vAxis));
      col += veinCol * coreHeat * 0.85;

      // Three crisp studio directional lights for glassy facet flashes
      vec3 l1 = normalize(vec3( 0.7,  0.85,  0.55));
      vec3 l2 = normalize(vec3(-0.85, 0.35,  0.42));
      vec3 l3 = normalize(vec3( 0.15, -0.6, -0.8));

      float spec1 = pow(max(dot(N, normalize(l1 + V)), 0.0), 84.0);
      float spec2 = pow(max(dot(N, normalize(l2 + V)), 0.0), 48.0);
      float diff1 = max(dot(N, l1), 0.0);
      float diff2 = max(dot(N, l2), 0.0);
      float backGlow = pow(max(dot(N, l3), 0.0), 2.0);

      col += vec3(0.22, 0.16, 0.38) * diff1 * 0.55;
      col += vec3(0.14, 0.32, 0.48) * diff2 * 0.42;
      col += vec3(0.55, 0.22, 0.85) * backGlow * 0.35;

      // Chromatic Fresnel edge highlights (prismatic split on grazing facets)
      vec3 prismEdge = vec3(
        pow(1.0 - NdotV, max(uFresnelPow - uDispersion, 1.2)),
        pow(1.0 - NdotV, uFresnelPow),
        pow(1.0 - NdotV, uFresnelPow + uDispersion)
      );
      vec3 edgeTint = mix(vec3(0.72, 0.95, 1.0), vec3(1.0, 0.56, 0.98), clamp(N.y * 0.5 + 0.5, 0.0, 1.0));
      col += edgeTint * prismEdge * 1.45;
      col += vec3(1.0, 0.97, 1.0) * (spec1 * 1.65 + spec2 * 0.75);

      // Subtle facet edge definition using derivatives of the normal
      float facetFlash = clamp(fresnel * 0.45 + spec1, 0.0, 1.0);
      col += vec3(0.65, 0.88, 1.0) * facetFlash * 0.18;

      // Filmic tone curve
      col = col / (col + vec3(0.85)) * 1.32;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const cluster = new THREE.Group();
cluster.position.set(CLUSTER_OFFSET_X, -0.15, 0);
scene.add(cluster);

// Dark basaltic geode base core
const coreGeo = new THREE.IcosahedronGeometry(1.12, 2).toNonIndexed();
const corePos = coreGeo.attributes.position;
for (let i = 0; i < corePos.count; i++) {
  const vx = corePos.getX(i);
  const vy = corePos.getY(i);
  const vz = corePos.getZ(i);
  const lump = 0.88 + 0.22 * Math.sin(vx * 3.1 + vy * 2.4) * Math.cos(vz * 2.9);
  corePos.setXYZ(i, vx * lump, vy * lump * 0.76, vz * lump);
}
coreGeo.computeVertexNormals();

const coreMat = new THREE.ShaderMaterial({
  uniforms: crystalUniforms,
  vertexShader: /* glsl */ `
    varying vec3 vNormal;
    varying vec3 vWorldPos;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      vNormal = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    uniform float uTime;
    varying vec3 vNormal;
    varying vec3 vWorldPos;
    void main() {
      vec3 N = normalize(vNormal);
      vec3 V = normalize(cameraPosition - vWorldPos);
      vec3 L = normalize(vec3(0.6, 0.9, 0.5));
      float d = max(dot(N, L), 0.0);
      float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
      vec3 base = vec3(0.045, 0.038, 0.072) + vec3(0.08, 0.06, 0.14) * d;
      base += vec3(0.42, 0.18, 0.74) * rim * (0.65 + 0.25 * sin(uTime * 2.0));
      gl_FragColor = vec4(base, 1.0);
    }
  `,
});
const coreMesh = new THREE.Mesh(coreGeo, coreMat);
coreMesh.position.y = -0.35;
cluster.add(coreMesh);

// Arrange primary spires + medium radial shards + small collar crystals
const upVec = new THREE.Vector3(0, 1, 0);
for (let i = 0; i < CRYSTAL_COUNT; i++) {
  const isHero = i < 5;
  const isMid = i >= 5 && i < 14;
  const radius = isHero ? 0.34 + nextRand() * 0.16 : isMid ? 0.20 + nextRand() * 0.12 : 0.12 + nextRand() * 0.08;
  const length = isHero ? 2.55 + nextRand() * 1.15 : isMid ? 1.55 + nextRand() * 0.95 : 0.85 + nextRand() * 0.65;
  const sides = nextRand() > 0.25 ? 6 : 5;

  const geo = createCrystalGeometry(radius, length, sides);
  const mesh = new THREE.Mesh(geo, crystalMaterial);

  const golden = i * 2.3999632;
  const tilt = isHero
    ? 0.08 + nextRand() * 0.36
    : isMid
      ? 0.42 + nextRand() * 0.52
      : 0.82 + nextRand() * 0.58;

  const dir = new THREE.Vector3(
    Math.sin(tilt) * Math.cos(golden),
    Math.cos(tilt),
    Math.sin(tilt) * Math.sin(golden)
  ).normalize();

  mesh.quaternion.setFromUnitVectors(upVec, dir);
  mesh.position.copy(dir).multiplyScalar(isHero ? 0.25 : 0.58);
  mesh.position.y -= 0.35;
  cluster.add(mesh);
}

// Orbiting refractive crystal motes
const motePositions = new Float32Array(MOTES_COUNT * 3);
const motePhases = new Float32Array(MOTES_COUNT);
for (let i = 0; i < MOTES_COUNT; i++) {
  const r = 2.6 + nextRand() * 3.8;
  const theta = nextRand() * Math.PI * 2;
  const y = (nextRand() - 0.5) * 4.8;
  motePositions[i * 3] = Math.cos(theta) * r;
  motePositions[i * 3 + 1] = y;
  motePositions[i * 3 + 2] = Math.sin(theta) * r;
  motePhases[i] = nextRand() * Math.PI * 2;
}
const moteGeo = new THREE.BufferGeometry();
moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
moteGeo.setAttribute('aPhase', new THREE.BufferAttribute(motePhases, 1));

const motes = new THREE.Points(
  moteGeo,
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: crystalUniforms,
    vertexShader: /* glsl */ `
      attribute float aPhase;
      uniform float uTime;
      varying float vTwinkle;
      void main() {
        vec3 p = position;
        p.y += sin(uTime * 0.9 + aPhase) * 0.25;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vTwinkle = 0.45 + 0.55 * sin(uTime * 2.6 + aPhase * 3.0);
        gl_PointSize = (22.0 / max(-mv.z, 1.0)) * (0.65 + 0.5 * vTwinkle);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying float vTwinkle;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float glow = smoothstep(0.5, 0.0, d);
        vec3 col = mix(vec3(0.75, 0.48, 1.0), vec3(0.55, 0.94, 1.0), vTwinkle);
        gl_FragColor = vec4(col, glow * vTwinkle * 0.85);
      }
    `,
  })
);
cluster.add(motes);

const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
window.addEventListener('pointermove', (event) => {
  pointer.tx = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.ty = (event.clientY / window.innerHeight) * 2 - 1;
});

function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', resize);

const startTime = performance.now();

function renderAt(now) {
  const t = (now - startTime) * 0.001 + 1.2;
  crystalUniforms.uTime.value = t;

  pointer.x += (pointer.tx - pointer.x) * 0.06;
  pointer.y += (pointer.ty - pointer.y) * 0.06;

  cluster.rotation.y = t * ROTATION_SPEED + pointer.x * 0.45;
  cluster.rotation.x = Math.sin(t * 0.42) * 0.16 + pointer.y * 0.22;
  cluster.rotation.z = Math.cos(t * 0.35) * 0.08;
  cluster.position.y = -0.15 + Math.sin(t * 0.9) * 0.14;

  const deg = String(Math.round(((cluster.rotation.y * 180) / Math.PI) % 360 + 360) % 360).padStart(3, '0');
  const flux = (78 + Math.sin(t * VEIN_SPEED) * 14).toFixed(1);
  angleEl.textContent = `AZIMUTH ${deg}°`;
  veinEl.textContent = `${flux}%`;

  renderer.render(scene, camera);
}

renderAt(performance.now());

function frame(now) {
  renderAt(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
