/**
 * Instanced fanned book pages. One bent-plane geometry is drawn PAGE_COUNT times as an
 * InstancedMesh. Every frame the CPU writes three small instanced attributes per page —
 * fan angle, curl amount, phase — and the vertex shader rotates the page about the spine
 * and adds a travelling ruffle wave, so a single draw call riffles through the whole book.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const PAGE_COUNT = 88; // instanced leaves
const PAGE_W = 1.5; // page width from the spine
const PAGE_H = 1.02; // page depth across the spine
const PAGE_SEG_X = 12; // segments along the page width (the ruffle resolution)
const PAGE_SEG_Z = 4; // segments along the spine
const FAN_MIN_DEG = 20; // resting fan angle of the first leaf
const FAN_MAX_DEG = 160; // resting fan angle of the last leaf
const RIPPLE_STEP = 0.06; // seconds between one leaf and the next starting its ruffle
const RIPPLE_LEN = 0.55; // seconds one leaf takes to lift and settle
const RIPPLE_LIFT = 0.55; // radians a ruffled leaf lifts past its fan angle
const RIPPLE_CURL = 0.085; // amplitude of the travelling wave across a ruffling leaf
const LOOP_TAIL = 1.5; // seconds the settled fan holds before the riffle restarts
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const leafReadout = document.querySelector('[data-leaf]');
const totalReadout = document.querySelector('[data-total]');

let seed = 20240517;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const gauss = () => {
  const u = Math.max(random(), 1e-6);
  const v = random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#120c08');

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 3.35, 4.5);

// --- Desk: a warm pool of light with a soft shadow cast by the book ---------------------------
const deskGeometry = new THREE.PlaneGeometry(46, 46);
deskGeometry.rotateX(-Math.PI / 2);
const desk = new THREE.Mesh(
  deskGeometry,
  new THREE.ShaderMaterial({
    vertexShader: `
      varying vec2 vXZ;
      void main() {
        vXZ = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vXZ;
      void main() {
        float d = length(vXZ) / 7.0;
        vec3 col = mix(vec3(0.20, 0.14, 0.09), vec3(0.045, 0.03, 0.02), smoothstep(0.12, 1.15, d));
        float e = length(vec2(vXZ.x / 2.35, vXZ.y / 1.6));
        col *= 1.0 - (1.0 - smoothstep(0.45, 1.3, e)) * 0.52;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
desk.position.y = -0.03;
scene.add(desk);

// --- Boards and spine: a fake-lambert leather shader so the palette stays in one family -------
const coverMaterial = new THREE.ShaderMaterial({
  vertexShader: `
    varying vec3 vNorm;
    varying vec3 vView;
    void main() {
      vNorm = normalize(normalMatrix * normal);
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vView = -mv.xyz;
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: `
    varying vec3 vNorm;
    varying vec3 vView;
    void main() {
      vec3 n = normalize(vNorm);
      vec3 l = normalize(vec3(0.35, 0.85, 0.45));
      float dif = max(dot(n, l), 0.0);
      vec3 col = vec3(0.30, 0.185, 0.12) * (0.3 + 0.85 * dif);
      float rim = pow(1.0 - abs(dot(n, normalize(vView))), 2.5);
      col += vec3(0.45, 0.28, 0.14) * rim * 0.32;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const book = new THREE.Group();
const boardGeometry = new THREE.BoxGeometry(PAGE_W + 0.08, 0.05, PAGE_H + 0.12);
boardGeometry.translate(PAGE_W / 2 + 0.02, 0, 0);
const boardRight = new THREE.Mesh(boardGeometry, coverMaterial);
boardRight.rotation.z = (3.5 * Math.PI) / 180;
boardRight.position.y = -0.015;
const boardLeft = new THREE.Mesh(boardGeometry, coverMaterial);
boardLeft.rotation.z = Math.PI - (3.5 * Math.PI) / 180;
boardLeft.position.y = -0.015;
const spineGeometry = new THREE.CylinderGeometry(0.055, 0.055, PAGE_H + 0.14, 10);
spineGeometry.rotateX(Math.PI / 2);
const spine = new THREE.Mesh(spineGeometry, coverMaterial);
spine.position.y = 0.02;
book.add(boardRight, boardLeft, spine);

// --- The leaves: one geometry, PAGE_COUNT instances, per-instance angle/curl/phase ------------
const pageGeometry = new THREE.PlaneGeometry(PAGE_W, PAGE_H, PAGE_SEG_X, PAGE_SEG_Z);
pageGeometry.rotateX(-Math.PI / 2);
pageGeometry.translate(PAGE_W / 2, 0, 0);

const pagesVertex = `
  uniform float uTime;
  attribute float aAngle;
  attribute float aCurl;
  attribute float aPhase;
  varying float vU;
  varying float vWave;
  varying float vCurl;
  void main() {
    float u = clamp(position.x / ${PAGE_W.toFixed(3)}, 0.0, 1.0);
    vec3 p = position;
    float envelope = sin(u * 3.14159265);
    float wave = sin(u * 9.0 - uTime * 9.0 + aPhase * 6.2831853);
    p.y += wave * aCurl * envelope;
    p.y += aCurl * envelope * 0.55;
    float ca = cos(aAngle);
    float sa = sin(aAngle);
    p = vec3(ca * p.x - sa * p.y, sa * p.x + ca * p.y, p.z);
    vU = u;
    vWave = wave;
    vCurl = aCurl;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
  }
`;
const pagesFragment = `
  varying float vU;
  varying float vWave;
  varying float vCurl;
  void main() {
    vec3 nearSpine = vec3(0.78, 0.70, 0.55);
    vec3 foreEdge = vec3(0.97, 0.93, 0.83);
    vec3 col = mix(nearSpine, foreEdge, smoothstep(0.0, 0.6, vU));
    col *= 1.0 - 3.0 * vCurl * (0.5 + 0.5 * vWave);
    col *= mix(1.0, 0.8, step(0.982, vU));
    gl_FragColor = vec4(col, 1.0);
  }
`;
const pages = new THREE.InstancedMesh(
  pageGeometry,
  new THREE.ShaderMaterial({
    vertexShader: pagesVertex,
    fragmentShader: pagesFragment,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 } },
  }),
  PAGE_COUNT
);
pages.frustumCulled = false;

const angles = new Float32Array(PAGE_COUNT);
const curls = new Float32Array(PAGE_COUNT);
const phases = new Float32Array(PAGE_COUNT);
const baseAngle = new Float32Array(PAGE_COUNT);
const dummy = new THREE.Object3D();
const fanMin = (FAN_MIN_DEG * Math.PI) / 180;
const fanMax = (FAN_MAX_DEG * Math.PI) / 180;
for (let i = 0; i < PAGE_COUNT; i++) {
  baseAngle[i] = fanMin + (fanMax - fanMin) * (i / (PAGE_COUNT - 1)) + gauss() * 0.014;
  angles[i] = baseAngle[i];
  phases[i] = random();
  dummy.position.set(gauss() * 0.006, 0.012 + i * 0.0016, gauss() * 0.006);
  dummy.updateMatrix();
  pages.setMatrixAt(i, dummy.matrix);
}
pages.geometry.setAttribute('aAngle', new THREE.InstancedBufferAttribute(angles, 1).setUsage(THREE.DynamicDrawUsage));
pages.geometry.setAttribute('aCurl', new THREE.InstancedBufferAttribute(curls, 1).setUsage(THREE.DynamicDrawUsage));
pages.geometry.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));
book.add(pages);
scene.add(book);

const LOOP = PAGE_COUNT * RIPPLE_STEP + RIPPLE_LEN + LOOP_TAIL;

function riffle(t) {
  const tl = t % LOOP;
  const angleAttr = pages.geometry.getAttribute('aAngle');
  const curlAttr = pages.geometry.getAttribute('aCurl');
  for (let i = 0; i < PAGE_COUNT; i++) {
    const local = tl - i * RIPPLE_STEP;
    let pulse = 0;
    if (local >= 0 && local <= RIPPLE_LEN) {
      pulse = Math.sin((local / RIPPLE_LEN) * Math.PI) ** 1.35;
    }
    angles[i] = baseAngle[i] + pulse * RIPPLE_LIFT;
    curls[i] = pulse * RIPPLE_CURL;
  }
  angleAttr.needsUpdate = true;
  curlAttr.needsUpdate = true;
  const index = Math.floor(tl / RIPPLE_STEP);
  leafReadout.textContent = index < PAGE_COUNT ? String(index + 1).padStart(3, '0') : '···';
}

totalReadout.textContent = `of ${String(PAGE_COUNT).padStart(3, '0')}`;

function layout() {
  const w = stage.clientWidth || window.innerWidth;
  const h = stage.clientHeight || window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}
window.addEventListener('resize', layout);
layout();

riffle(0);
renderer.render(scene, camera);

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  riffle(t);
  pages.material.uniforms.uTime.value = t;
  book.rotation.y = Math.sin(t * 0.11) * 0.07;
  camera.position.set(Math.sin(t * 0.1) * 0.5, 3.35 + Math.sin(t * 0.07) * 0.12, 4.5);
  camera.lookAt(0, 0.18, 0);
  renderer.render(scene, camera);
});
