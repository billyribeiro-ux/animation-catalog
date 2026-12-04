/**
 * Floating instanced crystal shards orbiting a glowing central core.
 *
 * A double-terminated 6-sided crystal prism (24 flat-shaded triangles) is instanced 460
 * times across inclined orbital shells. Each shard orbits, tumbles, and catches radial
 * light and prismatic Fresnel sheen from the pulsing energy core in a single GPU draw call.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SHARD_COUNT = 460; // number of instanced faceted crystal shards
const INNER_ORBIT = 3.6; // inner shell radius around the core
const OUTER_ORBIT = 8.4; // outer shell radius
const ORBIT_SPEED = 0.52; // base orbital angular velocity
const PULSE_FREQ = 2.1; // central core resonance frequency
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const shardsEl = document.querySelector('[data-shards]');
const fluxEl = document.querySelector('[data-flux]');
shardsEl.textContent = String(SHARD_COUNT);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.4));
renderer.setSize(stage.clientWidth, stage.clientHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#06060d');

const camera = new THREE.PerspectiveCamera(42, stage.clientWidth / stage.clientHeight, 0.1, 160);
camera.position.set(-1.6, 2.4, 16.2);

const coreCenter = new THREE.Vector3(2.9, 0.08, 0);

// Deterministic PRNG.
let seed = 7717;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Glowing central crystal energy core with animated internal plasma veins.
const coreMat = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uPulseFreq: { value: PULSE_FREQ },
  },
  vertexShader: /* glsl */ `
    uniform float uTime;
    uniform float uPulseFreq;
    varying vec3 vNormalW;
    varying vec3 vPosW;
    varying vec3 vLocal;
    void main() {
      float pulse = 1.0 + 0.045 * sin(uTime * uPulseFreq)
                  + 0.03 * sin(position.y * 5.0 - uTime * 3.1) * cos(position.x * 4.5 + uTime * 2.2);
      vec3 displaced = position * pulse;
      vLocal = displaced;
      vec4 wp = modelMatrix * vec4(displaced, 1.0);
      vPosW = wp.xyz;
      vNormalW = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform float uPulseFreq;
    varying vec3 vNormalW;
    varying vec3 vPosW;
    varying vec3 vLocal;
    void main() {
      vec3 n = normalize(vNormalW);
      vec3 v = normalize(cameraPosition - vPosW);
      float fres = pow(1.0 - max(dot(n, v), 0.0), 2.2);

      float bands = sin(vLocal.x * 4.6 + uTime * 2.4)
                  * cos(vLocal.y * 5.2 - uTime * 2.0)
                  + sin(vLocal.z * 5.8 + uTime * 1.7);
      float vein = smoothstep(-0.2, 0.85, bands);
      float pulse = 0.82 + 0.18 * sin(uTime * uPulseFreq);

      vec3 innerWhite = vec3(0.92, 0.99, 1.0);
      vec3 cyan = vec3(0.32, 0.89, 1.0);
      vec3 violet = vec3(0.62, 0.34, 1.0);

      vec3 col = mix(violet, cyan, vein);
      col = mix(col, innerWhite, (1.0 - fres) * 0.72 * pulse);
      col += cyan * fres * 0.95;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const coreMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1.42, 4), coreMat);
coreMesh.position.copy(coreCenter);
scene.add(coreMesh);

// Additive soft volumetric glow halo around the central core.
const haloMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: {
    uTime: { value: 0 },
    uPulseFreq: { value: PULSE_FREQ },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform float uPulseFreq;
    varying vec2 vUv;
    void main() {
      float d = length(vUv - 0.5) * 2.0;
      float pulse = 0.88 + 0.14 * sin(uTime * uPulseFreq);
      float inner = exp(-d * 4.2) * 0.95 * pulse;
      float outer = exp(-d * 1.85) * 0.42;
      vec3 col = vec3(0.45, 0.92, 1.0) * inner + vec3(0.58, 0.28, 0.98) * outer;
      float mask = smoothstep(1.0, 0.1, d);
      gl_FragColor = vec4(col * mask, clamp((inner + outer) * mask, 0.0, 1.0));
    }
  `,
});
const coreHalo = new THREE.Mesh(new THREE.PlaneGeometry(13.5, 13.5), haloMat);
coreHalo.position.copy(coreCenter);
scene.add(coreHalo);

// Build a non-indexed double-terminated hexagonal crystal prism (24 flat facets).
function buildCrystalGeometry() {
  const sides = 6;
  const ringR = 0.34;
  const waistY = 0.52;
  const tipY = 1.05;

  const topPts = [];
  const botPts = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    const asym = 0.88 + 0.22 * ((i % 2) * 2 - 1) * 0.35;
    topPts.push(new THREE.Vector3(Math.cos(a) * ringR * asym, waistY, Math.sin(a) * ringR * asym));
    botPts.push(new THREE.Vector3(Math.cos(a + 0.14) * ringR * 0.9, -waistY, Math.sin(a + 0.14) * ringR * 0.9));
  }
  const apexTop = new THREE.Vector3(0, tipY, 0);
  const apexBot = new THREE.Vector3(0, -tipY, 0);

  const verts = [];
  const pushTri = (a, b, c) => {
    verts.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };

  for (let i = 0; i < sides; i++) {
    const n = (i + 1) % sides;
    // Top pyramid facet
    pushTri(topPts[i], topPts[n], apexTop);
    // Shaft quad (2 triangles)
    pushTri(botPts[i], botPts[n], topPts[n]);
    pushTri(botPts[i], topPts[n], topPts[i]);
    // Bottom pyramid facet
    pushTri(botPts[n], botPts[i], apexBot);
  }

  const base = new THREE.BufferGeometry();
  base.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  base.computeVertexNormals();

  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', base.attributes.position);
  geo.setAttribute('normal', base.attributes.normal);

  const aOrbit = new Float32Array(SHARD_COUNT * 4); // radius, angle0, tiltX, tiltZ
  const aSpin = new Float32Array(SHARD_COUNT * 4); // spinSpeed, spinPhase, scaleY, hueMix

  for (let i = 0; i < SHARD_COUNT; i++) {
    // Group crystals into 3 sculptural inclined orbital shells.
    const shell = i % 3;
    const u = Math.pow(random(), 0.78);
    const radius = INNER_ORBIT + u * (OUTER_ORBIT - INNER_ORBIT);
    const angle0 = random() * Math.PI * 2;

    const baseTiltX = shell === 0 ? 0.32 : shell === 1 ? -0.52 : 0.78;
    const baseTiltZ = shell === 0 ? -0.24 : shell === 1 ? 0.44 : -0.58;
    const tiltX = baseTiltX + (random() - 0.5) * 0.45;
    const tiltZ = baseTiltZ + (random() - 0.5) * 0.45;

    aOrbit[i * 4] = radius;
    aOrbit[i * 4 + 1] = angle0;
    aOrbit[i * 4 + 2] = tiltX;
    aOrbit[i * 4 + 3] = tiltZ;

    aSpin[i * 4] = (0.45 + random() * 1.15) * (random() > 0.5 ? 1 : -1);
    aSpin[i * 4 + 1] = random() * Math.PI * 2;
    aSpin[i * 4 + 2] = 0.26 + Math.pow(random(), 1.7) * 0.58;
    aSpin[i * 4 + 3] = random();
  }

  geo.setAttribute('aOrbit', new THREE.InstancedBufferAttribute(aOrbit, 4));
  geo.setAttribute('aSpin', new THREE.InstancedBufferAttribute(aSpin, 4));
  geo.instanceCount = SHARD_COUNT;
  return geo;
}

const shardMat = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uOrbitSpeed: { value: ORBIT_SPEED },
    uPulseFreq: { value: PULSE_FREQ },
    uCorePos: { value: coreCenter },
  },
  vertexShader: /* glsl */ `
    attribute vec4 aOrbit;
    attribute vec4 aSpin;

    uniform float uTime;
    uniform float uOrbitSpeed;
    uniform float uPulseFreq;
    uniform vec3 uCorePos;

    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    varying float vHueMix;
    varying float vRadial;
    varying float vPulseWave;

    mat3 rotX(float a) {
      float c = cos(a); float s = sin(a);
      return mat3(1.0, 0.0, 0.0,  0.0, c, -s,  0.0, s, c);
    }
    mat3 rotY(float a) {
      float c = cos(a); float s = sin(a);
      return mat3(c, 0.0, s,  0.0, 1.0, 0.0,  -s, 0.0, c);
    }
    mat3 rotZ(float a) {
      float c = cos(a); float s = sin(a);
      return mat3(c, -s, 0.0,  s, c, 0.0,  0.0, 0.0, 1.0);
    }

    void main() {
      float rad = aOrbit.x;
      float ang0 = aOrbit.y;
      float tiltX = aOrbit.z;
      float tiltZ = aOrbit.w;

      float spinSpd = aSpin.x;
      float phase = aSpin.y;
      float sScale = aSpin.z;
      vHueMix = aSpin.w;
      vRadial = rad;

      // Keplerian shell orbit + subtle vertical harmonic levitation.
      float angVel = uOrbitSpeed * pow(3.8 / rad, 0.82);
      float ang = ang0 + uTime * angVel;
      float bob = sin(uTime * 1.4 + phase) * 0.28;
      vec3 ringPos = vec3(cos(ang) * rad, bob, sin(ang) * rad);

      mat3 shellTilt = rotZ(tiltZ) * rotX(tiltX);
      vec3 orbitOffset = shellTilt * ringPos;

      // Outward radial energy pulse nudges shards subtly as waves pass.
      float wave = 0.5 + 0.5 * sin(rad * 1.1 - uTime * uPulseFreq);
      vPulseWave = wave;
      orbitOffset *= 1.0 + wave * 0.045;

      // Tumble each crystal shard smoothly around its own faceted axis.
      mat3 shardRot = rotY(ang + uTime * spinSpd * 0.7)
                    * rotX(phase + uTime * spinSpd * 0.55)
                    * rotZ(phase * 0.7 - uTime * spinSpd * 0.35);

      vec3 scaled = vec3(position.x * sScale * 0.72, position.y * sScale * 1.15, position.z * sScale * 0.72);
      vec3 worldPos = uCorePos + orbitOffset + shardRot * scaled;
      vWorldPos = worldPos;
      vWorldNormal = normalize(shardRot * normal);

      gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uCorePos;

    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    varying float vHueMix;
    varying float vRadial;
    varying float vPulseWave;

    void main() {
      vec3 n = normalize(vWorldNormal);
      vec3 v = normalize(cameraPosition - vWorldPos);

      // Direct radial illumination from the glowing central core.
      vec3 toCore = uCorePos - vWorldPos;
      float distCore = max(length(toCore), 0.1);
      vec3 lCore = toCore / distCore;
      float coreAtten = 1.0 / (0.35 + distCore * distCore * 0.055);
      float coreDiff = max(dot(n, lCore), 0.0);
      vec3 hCore = normalize(lCore + v);
      float coreSpec = pow(max(dot(n, hCore), 0.0), 34.0);

      // Subtle cool studio rim light from upper-left so outer facets stay sculptural.
      vec3 lKey = normalize(vec3(-0.7, 0.65, 0.55));
      float keyDiff = max(dot(n, lKey), 0.0);
      vec3 hKey = normalize(lKey + v);
      float keySpec = pow(max(dot(n, hKey), 0.0), 28.0);

      // Prismatic Fresnel iridescence along razor-sharp crystal edges.
      float fres = pow(1.0 - max(dot(n, v), 0.0), 2.4);

      vec3 deepBase = mix(vec3(0.08, 0.11, 0.22), vec3(0.16, 0.09, 0.26), vHueMix);
      vec3 cyanTint = vec3(0.32, 0.90, 1.0);
      vec3 violetTint = vec3(0.68, 0.36, 1.0);
      vec3 prismCol = mix(cyanTint, violetTint, clamp(vHueMix * 0.75 + fres * 0.35, 0.0, 1.0));

      vec3 col = deepBase * (0.45 + keyDiff * 0.65);
      col += prismCol * coreDiff * coreAtten * (1.25 + 0.45 * vPulseWave);
      col += vec3(0.88, 0.98, 1.0) * coreSpec * coreAtten * 1.45;
      col += vec3(0.76, 0.84, 1.0) * keySpec * 0.55;
      col += mix(cyanTint, vec3(0.95, 0.76, 1.0), vHueMix) * fres * (0.42 + 0.58 * vPulseWave);

      // Soft depth fade into dark obsidian void.
      float fog = smoothstep(14.0, 32.0, length(cameraPosition - vWorldPos));
      col = mix(col, vec3(0.024, 0.024, 0.051), fog * 0.65);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const shardsMesh = new THREE.Mesh(buildCrystalGeometry(), shardMat);
shardsMesh.frustumCulled = false;
scene.add(shardsMesh);

// Orbiting crystalline dust glints around the core.
const sparkCount = 320;
const sparkPos = new Float32Array(sparkCount * 3);
for (let i = 0; i < sparkCount; i++) {
  const th = random() * Math.PI * 2;
  const r = 2.4 + random() * 9.5;
  sparkPos[i * 3] = Math.cos(th) * r;
  sparkPos[i * 3 + 1] = (random() - 0.5) * 6.5;
  sparkPos[i * 3 + 2] = Math.sin(th) * r;
}
const sparkGeo = new THREE.BufferGeometry();
sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
const sparks = new THREE.Points(
  sparkGeo,
  new THREE.PointsMaterial({
    color: 0x9ceeff,
    size: 0.09,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
);
sparks.position.copy(coreCenter);
scene.add(sparks);

const startMs = performance.now();
function renderFrame(elapsed) {
  const t = elapsed + 2.5;
  coreMat.uniforms.uTime.value = t;
  haloMat.uniforms.uTime.value = t;
  shardMat.uniforms.uTime.value = t;

  sparks.rotation.y = t * 0.14;
  sparks.rotation.x = Math.sin(t * 0.18) * 0.15;

  const camX = -1.6 + Math.sin(t * 0.24) * 1.1;
  const camY = 2.4 + Math.cos(t * 0.21) * 0.55;
  camera.position.set(camX, camY, 17.8);
  camera.lookAt(1.5, 0.05, 0);
  coreHalo.lookAt(camera.position);

  const thz = 1.24 + 0.36 * (0.5 + 0.5 * Math.sin(t * PULSE_FREQ));
  fluxEl.textContent = `${thz.toFixed(2)} THz`;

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
