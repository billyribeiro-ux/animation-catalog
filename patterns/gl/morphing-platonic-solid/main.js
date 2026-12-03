/**
 * Morphing Platonic Solid.
 *
 * A shared parametric grid mesh stores two exact geometric targets per vertex: a 20-faced
 * regular icosahedron (computed via radial projection onto the 20 icosahedral face planes)
 * and a 3-lobed twisted torus. A vertex shader morphs positions and normals smoothly with a
 * helical mid-transition twist, rendered as both a matte-graphite solid and copper wireframe.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const U_SEGMENTS = 64; // longitudinal mesh divisions
const V_SEGMENTS = 32; // latitudinal mesh divisions
const MORPH_SPEED = 1.25; // angular speed of the icosahedron <-> torus cycle
const MID_TWIST = 1.15; // torsional swirl applied at the midpoint of the morph
const TORUS_MAJOR = 1.78; // major radius of the twisted torus target
const TORUS_MINOR = 0.66; // minor tube radius of the twisted torus target
const ICOSA_SCALE = 2.05; // bounding radius of the regular icosahedron target
const MESH_OFFSET_X = 1.55; // horizontal offset balancing the left editorial block
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const fillEl = document.querySelector('[data-fill]');
const pctEl = document.querySelector('[data-pct]');
const stateEl = document.querySelector('[data-state]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#f2eee6');

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0.4, 9.4);
camera.lookAt(0, 0, 0);

// Exact 20 outward face normals of a regular icosahedron (dual = dodecahedron vertices)
const PHI = (1 + Math.sqrt(5)) / 2;
const INV_PHI = 1 / PHI;
const rawFaceDirs = [
  [1, 1, 1], [1, 1, -1], [1, -1, 1], [1, -1, -1],
  [-1, 1, 1], [-1, 1, -1], [-1, -1, 1], [-1, -1, -1],
  [0, INV_PHI, PHI], [0, INV_PHI, -PHI], [0, -INV_PHI, PHI], [0, -INV_PHI, -PHI],
  [INV_PHI, PHI, 0], [INV_PHI, -PHI, 0], [-INV_PHI, PHI, 0], [-INV_PHI, -PHI, 0],
  [PHI, 0, INV_PHI], [PHI, 0, -INV_PHI], [-PHI, 0, INV_PHI], [-PHI, 0, -INV_PHI],
];
const icosaNormals = rawFaceDirs.map(([x, y, z]) => new THREE.Vector3(x, y, z).normalize());

// Project any unit sphere direction onto the exact regular icosahedron boundary
function projectIcosahedron(u, v, outPos, outNorm) {
  const theta = u * Math.PI * 2;
  const phi = v * Math.PI;
  const sinP = Math.sin(phi);
  const dx = sinP * Math.cos(theta);
  const dy = Math.cos(phi);
  const dz = sinP * Math.sin(theta);

  let maxDot = 0.001;
  let bestIdx = 0;
  for (let i = 0; i < icosaNormals.length; i++) {
    const n = icosaNormals[i];
    const d = dx * n.x + dy * n.y + dz * n.z;
    if (d > maxDot) {
      maxDot = d;
      bestIdx = i;
    }
  }
  const r = (ICOSA_SCALE * 0.79465) / maxDot;
  outPos.set(dx * r, dy * r, dz * r);
  outNorm.copy(icosaNormals[bestIdx]);
}

// Compute a 3-lobe twisted torus point and finite-difference surface normal
function evalTwistedTorus(u, v, outPos) {
  const a = u * Math.PI * 2;
  const b = v * Math.PI * 2;
  const lobe = 1.0 + 0.24 * Math.cos(3.0 * b + 2.0 * a);
  const r = TORUS_MINOR * lobe;
  const ring = TORUS_MAJOR + r * Math.cos(b);
  const x = ring * Math.cos(a);
  const y = r * Math.sin(b) * 1.12;
  const z = ring * Math.sin(a);
  // Slight diagonal orientation so the torus hole reads immediately
  const tilt = 0.58;
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  outPos.set(x, y * ct - z * st, y * st + z * ct);
}

const vertCount = (U_SEGMENTS + 1) * (V_SEGMENTS + 1);
const posA = new Float32Array(vertCount * 3);
const normA = new Float32Array(vertCount * 3);
const posB = new Float32Array(vertCount * 3);
const normB = new Float32Array(vertCount * 3);

const tmpPos = new THREE.Vector3();
const tmpNorm = new THREE.Vector3();
const tmpU = new THREE.Vector3();
const tmpV = new THREE.Vector3();
const eps = 0.002;

let idx = 0;
for (let j = 0; j <= V_SEGMENTS; j++) {
  const v = j / V_SEGMENTS;
  for (let i = 0; i <= U_SEGMENTS; i++) {
    const u = i / U_SEGMENTS;

    projectIcosahedron(u, v, tmpPos, tmpNorm);
    posA[idx] = tmpPos.x;
    posA[idx + 1] = tmpPos.y;
    posA[idx + 2] = tmpPos.z;
    normA[idx] = tmpNorm.x;
    normA[idx + 1] = tmpNorm.y;
    normA[idx + 2] = tmpNorm.z;

    evalTwistedTorus(u, v, tmpPos);
    evalTwistedTorus(u + eps, v, tmpU);
    evalTwistedTorus(u, v + eps, tmpV);
    tmpU.sub(tmpPos);
    tmpV.sub(tmpPos);
    tmpNorm.crossVectors(tmpV, tmpU).normalize();

    posB[idx] = tmpPos.x;
    posB[idx + 1] = tmpPos.y;
    posB[idx + 2] = tmpPos.z;
    normB[idx] = tmpNorm.x;
    normB[idx + 1] = tmpNorm.y;
    normB[idx + 2] = tmpNorm.z;

    idx += 3;
  }
}

const indices = [];
for (let j = 0; j < V_SEGMENTS; j++) {
  for (let i = 0; i < U_SEGMENTS; i++) {
    const a = j * (U_SEGMENTS + 1) + i;
    const b = a + 1;
    const c = a + (U_SEGMENTS + 1);
    const d = c + 1;
    indices.push(a, c, b);
    indices.push(b, c, d);
  }
}

const morphGeo = new THREE.BufferGeometry();
morphGeo.setIndex(indices);
morphGeo.setAttribute('position', new THREE.BufferAttribute(posA, 3));
morphGeo.setAttribute('normal', new THREE.BufferAttribute(normA, 3));
morphGeo.setAttribute('aTargetPos', new THREE.BufferAttribute(posB, 3));
morphGeo.setAttribute('aTargetNorm', new THREE.BufferAttribute(normB, 3));

const morphUniforms = {
  uMorph: { value: 0 },
  uTwist: { value: MID_TWIST },
  uTime: { value: 0 },
};

const morphVertexChunk = /* glsl */ `
  attribute vec3 aTargetPos;
  attribute vec3 aTargetNorm;

  uniform float uMorph;
  uniform float uTwist;

  vec3 rotateY(vec3 p, float a) {
    float c = cos(a);
    float s = sin(a);
    return vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c);
  }
`;

// 1. Solid faceted architectural graphite core
const solidMaterial = new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  uniforms: morphUniforms,
  vertexShader: /* glsl */ `
    ${morphVertexChunk}
    varying vec3 vWorldNormal;
    varying vec3 vWorldPos;
    varying float vMorphFactor;

    void main() {
      float m = uMorph;
      float bell = sin(m * 3.14159265);
      vec3 p = mix(position, aTargetPos, m);
      vec3 n = normalize(mix(normal, aTargetNorm, m));

      float swirl = bell * uTwist * p.y * 0.55;
      p = rotateY(p, swirl);
      n = normalize(rotateY(n, swirl));

      vec4 wp = modelMatrix * vec4(p, 1.0);
      vWorldPos = wp.xyz;
      vWorldNormal = normalize(mat3(modelMatrix) * n);
      vMorphFactor = m;

      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec3 vWorldNormal;
    varying vec3 vWorldPos;
    varying float vMorphFactor;

    void main() {
      // Flat-facet micro-crispness blended with smooth morph normal
      vec3 flatN = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos)));
      vec3 N = normalize(mix(flatN, normalize(vWorldNormal), vMorphFactor * 0.65));
      if (!gl_FrontFacing) N = -N;
      vec3 V = normalize(cameraPosition - vWorldPos);

      vec3 keyL = normalize(vec3( 0.65,  0.85,  0.60));
      vec3 fillL = normalize(vec3(-0.80, -0.25,  0.45));
      vec3 rimL = normalize(vec3( 0.15,  0.40, -0.90));

      float diffKey = max(dot(N, keyL), 0.0);
      float diffFill = max(dot(N, fillL), 0.0);
      float spec = pow(max(dot(N, normalize(keyL + V)), 0.0), 42.0);
      float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0);
      float rimBack = max(dot(N, rimL), 0.0);

      // Refined matte architectural charcoal with warm alabaster bounce & terracotta rim
      vec3 base = vec3(0.11, 0.11, 0.125);
      vec3 col = base
        + vec3(0.24, 0.23, 0.22) * diffKey
        + vec3(0.13, 0.12, 0.10) * diffFill
        + vec3(0.95, 0.88, 0.78) * spec * 0.48
        + vec3(0.84, 0.38, 0.18) * fresnel * 0.58
        + vec3(0.42, 0.36, 0.30) * rimBack * 0.25;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

// 2. Crisp copper wireframe cage riding cleanly outside the solid faces
const wireMaterial = new THREE.ShaderMaterial({
  wireframe: true,
  transparent: true,
  uniforms: morphUniforms,
  vertexShader: /* glsl */ `
    ${morphVertexChunk}
    varying float vEdgeGlow;

    void main() {
      float m = uMorph;
      float bell = sin(m * 3.14159265);
      vec3 p = mix(position, aTargetPos, m);
      vec3 n = normalize(mix(normal, aTargetNorm, m));

      float swirl = bell * uTwist * p.y * 0.55;
      p = rotateY(p, swirl);
      n = normalize(rotateY(n, swirl));

      // Offset slightly outward along normal so wireframe never z-fights the solid surface
      p += n * 0.016;
      vec4 wp = modelMatrix * vec4(p, 1.0);
      vec3 V = normalize(cameraPosition - wp.xyz);
      vec3 wn = normalize(mat3(modelMatrix) * n);
      vEdgeGlow = 0.45 + 0.55 * pow(1.0 - clamp(dot(wn, V), 0.0, 1.0), 1.6);

      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying float vEdgeGlow;

    void main() {
      vec3 copper = mix(vec3(0.76, 0.32, 0.14), vec3(0.98, 0.72, 0.44), vEdgeGlow);
      gl_FragColor = vec4(copper, 0.78);
    }
  `,
});

const sculpture = new THREE.Group();
sculpture.position.set(MESH_OFFSET_X, 0.05, 0);
sculpture.add(new THREE.Mesh(morphGeo, solidMaterial));
sculpture.add(new THREE.Mesh(morphGeo, wireMaterial));
scene.add(sculpture);

// Subtle architectural ground shadow disc beneath the floating solid
const shadowMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(5.6, 5.6),
  new THREE.ShaderMaterial({
    transparent: true,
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
        float d = length((vUv - 0.5) * 2.0);
        float a = exp(-d * d * 3.8) * 0.18;
        gl_FragColor = vec4(0.12, 0.10, 0.08, a);
      }
    `,
  })
);
shadowMesh.rotation.x = -Math.PI / 2;
shadowMesh.position.set(MESH_OFFSET_X, -2.55, 0);
scene.add(shadowMesh);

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
  const elapsed = (now - startTime) * 0.001;
  const phase = elapsed * MORPH_SPEED;
  // Smooth ease-in-out oscillation between 0 (icosahedron) and 1 (twisted torus)
  const raw = 0.5 - 0.5 * Math.cos(phase);
  const morph = raw * raw * (3 - 2 * raw);

  morphUniforms.uTime.value = elapsed;
  morphUniforms.uMorph.value = morph;

  pointer.x += (pointer.tx - pointer.x) * 0.06;
  pointer.y += (pointer.ty - pointer.y) * 0.06;

  sculpture.rotation.y = elapsed * 0.52 + pointer.x * 0.45;
  sculpture.rotation.x = 0.25 + Math.sin(elapsed * 0.42) * 0.22 + pointer.y * 0.28;
  sculpture.position.y = 0.05 + Math.sin(elapsed * 1.1) * 0.12;

  const pct = Math.round(morph * 100);
  fillEl.style.transform = `scaleX(${morph.toFixed(3)})`;
  pctEl.textContent = `MORPH ${String(pct).padStart(2, '0')}%`;
  stateEl.textContent = pct < 25 ? 'STATE · ICOSAHEDRON' : pct > 75 ? 'STATE · TWISTED TORUS' : 'STATE · INTERPOLATING';

  renderer.render(scene, camera);
}

renderAt(performance.now());

function frame(now) {
  renderAt(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
