/**
 * Depth-sorted transparency.
 *
 * Nine hundred translucent leaves live in one BufferGeometry and one draw call. The vertex
 * shader animates the fall, sway and tumble as a pure function of the clock; the CPU
 * mirrors just the centre-path math, projects every leaf along the view direction, and
 * rewrites the geometry's index buffer back-to-front each frame. Alpha blending is only
 * correct in that order, so sorting the indices is the whole technique — no depth write,
 * no order-independent tricks.
 */
import * as THREE from 'three';

THREE.ColorManagement.enabled = false;

// --- Tunables ---------------------------------------------------------------------------------
const LEAF_COUNT = 900;
const LEAF_SIZE_MIN = 0.15;
const LEAF_SIZE_MAX = 0.3;
const SWAY_AMOUNT = 0.42;  // horizontal drift amplitude while falling
const TOP_Y = 5.2;         // height leaves spawn at
const SPAN_Y = 6.6;        // vertical range the fall wraps within
const CAM_POS = [0, 0.85, 6.6];
const CAM_TARGET = [0, 1.05, 0];
const FOV = 45;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x120d10, 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(...CAM_POS);
camera.lookAt(...CAM_TARGET);

// Backdrop: warm glow through the canopy, fully opaque so the sorted quads blend over it.
const backdropMat = new THREE.ShaderMaterial({
  depthWrite: true,
  vertexShader: /* glsl */ `
    varying vec2 vUvB;
    void main() {
      vUvB = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUvB;
    void main() {
      vec2 q = vUvB - vec2(0.5, 0.42);
      float glow = exp(-dot(q, q) * 7.0);
      vec3 col = mix(vec3(0.075, 0.055, 0.05), vec3(0.14, 0.098, 0.08), vUvB.y);
      col += vec3(0.55, 0.32, 0.16) * glow * 0.55;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(30, 18), backdropMat);
backdrop.position.set(0, 1.2, -8);
scene.add(backdrop);

// One merged geometry: four vertices and six indices per leaf, plus per-leaf attributes.
let seed = 23;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const PALETTE = ['#c65a32', '#d98e32', '#b8452a', '#e0b64b', '#a8552e', '#c98a4b'].map(
  (hex) => new THREE.Color(hex)
);
// CPU copies hold one entry per leaf; the GPU attributes hold one entry per VERTEX
// (four corners per leaf), because an attribute buffer shorter than the vertex count
// reads out of bounds and turns half the cloud into garbage geometry.
const leafCenters = new Float32Array(LEAF_COUNT * 3);
const leafData = new Float32Array(LEAF_COUNT * 4); // phase, fall speed, yaw speed, pitch speed
const centers = new Float32Array(LEAF_COUNT * 4 * 3);
const data = new Float32Array(LEAF_COUNT * 4 * 4);
const positions = new Float32Array(LEAF_COUNT * 4 * 3);
const uvs = new Float32Array(LEAF_COUNT * 4 * 2);
const cols = new Float32Array(LEAF_COUNT * 4 * 3);
const scales = new Float32Array(LEAF_COUNT * 4);
const CORNERS = [
  [-0.5, -0.5],
  [0.5, -0.5],
  [-0.5, 0.5],
  [0.5, 0.5],
];
const CORNER_UV = [
  [0, 0],
  [1, 0],
  [0, 1],
  [1, 1],
];
for (let i = 0; i < LEAF_COUNT; i++) {
  const cx = (random() + random() - 1) * 2.9;
  const cy0 = TOP_Y - random() * SPAN_Y;
  const cz = (random() + random() - 1) * 1.9;
  const phase = random();
  const fall = 0.55 + random() * 0.8;
  const yawS = (0.35 + random() * 0.9) * (random() < 0.5 ? -1 : 1);
  const pitchS = 0.7 + random() * 1.4;
  leafCenters[i * 3] = cx;
  leafCenters[i * 3 + 1] = cy0;
  leafCenters[i * 3 + 2] = cz;
  leafData[i * 4] = phase;
  leafData[i * 4 + 1] = fall;
  leafData[i * 4 + 2] = yawS;
  leafData[i * 4 + 3] = pitchS;
  const c = PALETTE[Math.floor(random() * PALETTE.length)];
  const s = LEAF_SIZE_MIN + random() * (LEAF_SIZE_MAX - LEAF_SIZE_MIN);
  for (let v = 0; v < 4; v++) {
    const base = i * 4 + v;
    positions[base * 3] = CORNERS[v][0];
    positions[base * 3 + 1] = CORNERS[v][1];
    positions[base * 3 + 2] = 0;
    centers[base * 3] = cx;
    centers[base * 3 + 1] = cy0;
    centers[base * 3 + 2] = cz;
    data[base * 4] = phase;
    data[base * 4 + 1] = fall;
    data[base * 4 + 2] = yawS;
    data[base * 4 + 3] = pitchS;
    uvs[base * 2] = CORNER_UV[v][0];
    uvs[base * 2 + 1] = CORNER_UV[v][1];
    cols[base * 3] = c.r;
    cols[base * 3 + 1] = c.g;
    cols[base * 3 + 2] = c.b;
    scales[base] = s;
  }
}
const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
geo.setAttribute('aColor', new THREE.BufferAttribute(cols, 3));
geo.setAttribute('aCenter', new THREE.BufferAttribute(centers, 3));
geo.setAttribute('aData', new THREE.BufferAttribute(data, 4));
geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
const index = new Uint16Array(LEAF_COUNT * 6);
for (let i = 0; i < LEAF_COUNT; i++) {
  const v = i * 4;
  const o = i * 6;
  index[o] = v;
  index[o + 1] = v + 1;
  index[o + 2] = v + 2;
  index[o + 3] = v + 2;
  index[o + 4] = v + 1;
  index[o + 5] = v + 3;
}
geo.setIndex(new THREE.Uint16BufferAttribute(index, 1));
geo.index.setUsage(THREE.DynamicDrawUsage);

const leafUniforms = {
  uTime: { value: 0 },
  uTopY: { value: TOP_Y },
  uSpanY: { value: SPAN_Y },
  uSway: { value: SWAY_AMOUNT },
};
const leafMat = new THREE.ShaderMaterial({
  uniforms: leafUniforms,
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    uniform float uTime;
    uniform float uTopY;
    uniform float uSpanY;
    uniform float uSway;
    attribute vec3 aCenter;
    attribute vec4 aData;
    attribute float aScale;
    attribute vec3 aColor;
    varying vec2 vUv;
    varying vec3 vColor;
    varying float vWorldY;
    void main() {
      vUv = uv;
      vColor = aColor;
      float ph = aData.x;
      vec3 c = aCenter;
      c.y = uTopY - mod(uTopY - aCenter.y + uTime * aData.y, uSpanY);
      c.x += sin(uTime * 0.62 + ph * 7.0) * uSway;
      c.z += cos(uTime * 0.48 + ph * 11.0) * uSway * 0.8;
      float yaw = ph * 6.2831853 + uTime * aData.z;
      float pitch = 0.4 + sin(uTime * aData.w + ph * 5.0) * 0.9;
      vec3 p = position * aScale;
      float cp = cos(pitch);
      float sp = sin(pitch);
      float py = p.y * cp - p.z * sp;
      float pz = p.y * sp + p.z * cp;
      p.y = py;
      p.z = pz;
      float cy = cos(yaw);
      float sy = sin(yaw);
      float px = p.x * cy + p.z * sy;
      pz = -p.x * sy + p.z * cy;
      p.x = px;
      p.z = pz;
      vec3 w = c + p;
      vWorldY = w.y;
      gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTopY;
    varying vec2 vUv;
    varying vec3 vColor;
    varying float vWorldY;
    void main() {
      vec2 q = (vUv - 0.5) * 2.0;
      float taper = sqrt(max(0.0, 1.0 - q.y * q.y));
      float body = 1.0 - smoothstep(-0.05, 0.07, abs(q.x) - 0.62 * taper);
      float vein = (1.0 - smoothstep(0.0, 0.10, abs(q.x))) * 0.28;
      vec3 col = vColor * (1.0 - vein) + vec3(0.10, 0.06, 0.04) * vein;
      col *= 0.85 + 0.3 * taper;
      float a = body;
      a *= smoothstep(-1.7, -0.8, vWorldY);
      a *= 1.0 - smoothstep(uTopY - 0.9, uTopY + 0.4, vWorldY);
      if (a < 0.004) discard;
      gl_FragColor = vec4(col, a * 0.92);
    }
  `,
});
const leaves = new THREE.Mesh(geo, leafMat);
leaves.frustumCulled = false;
scene.add(leaves);

// The sort: mirror the vertex shader's centre path, project along the view direction,
// order far-to-near and rewrite the index buffer.
const order = Array.from({ length: LEAF_COUNT }, (_, i) => i);
const depth = new Float32Array(LEAF_COUNT);
const camDir = new THREE.Vector3();
renderer.render(scene, camera); // one synchronous frame before the first capture

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  leafUniforms.uTime.value = t;
  camera.getWorldDirection(camDir);
  for (let i = 0; i < LEAF_COUNT; i++) {
    const ph = leafData[i * 4];
    const cy = TOP_Y - ((TOP_Y - leafCenters[i * 3 + 1] + t * leafData[i * 4 + 1]) % SPAN_Y);
    const cx = leafCenters[i * 3] + Math.sin(t * 0.62 + ph * 7) * SWAY_AMOUNT;
    const cz = leafCenters[i * 3 + 2] + Math.cos(t * 0.48 + ph * 11) * SWAY_AMOUNT * 0.8;
    const dx = cx - camera.position.x;
    const dy = cy - camera.position.y;
    const dz = cz - camera.position.z;
    depth[i] = dx * camDir.x + dy * camDir.y + dz * camDir.z;
  }
  order.sort((a, b) => depth[b] - depth[a]);
  for (let k = 0; k < LEAF_COUNT; k++) {
    const v = order[k] * 4;
    const o = k * 6;
    index[o] = v;
    index[o + 1] = v + 1;
    index[o + 2] = v + 2;
    index[o + 3] = v + 2;
    index[o + 4] = v + 1;
    index[o + 5] = v + 3;
  }
  geo.index.needsUpdate = true;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
