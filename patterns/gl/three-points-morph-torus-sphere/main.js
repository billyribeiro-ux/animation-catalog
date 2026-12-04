/**
 * GPU point-cloud morph between a sphere, a torus and a double helix. Each vertex carries
 * all three target positions as attributes; the vertex shader chains two mixes through the
 * cycle — sphere→torus, torus→helix, helix→sphere — driven by one continuous phase uniform.
 * A per-point seed offsets the phase, so points arrive staggered and the shape resolves
 * organically. The loop wraps at the sphere, where phase 0 and phase 3 are the same shape,
 * so the stagger never pops.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const POINTS = 16000; // points in the cloud
const SEGMENT = 3.0; // seconds per shape-to-shape segment (transition eased inside it)
const SPHERE_R = 1.55;
const TORUS_R = 1.12; // major radius of the torus
const TORUS_r = 0.46; // minor radius of the torus
const HELIX_R = 0.62; // radius of each helix strand
const HELIX_TURNS = 2.3; // turns of the helix over its height
const HELIX_H = 3.6; // height of the helix
const WOBBLE = 0.02; // idle jitter so holds still breathe
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const stateReadout = document.querySelector('[data-state]');
const dots = [...document.querySelectorAll('[data-dot]')];

let seed = 4451;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const renderer = new THREE.WebGLRenderer({ powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0c0e11');
const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 40);
camera.position.set(0, 0.4, 4.4);

// Three targets per point: position holds the sphere (so three.js sees a position attribute),
// aTorus the torus, aHelix the double helix.
const sphere = new Float32Array(POINTS * 3);
const torus = new Float32Array(POINTS * 3);
const helix = new Float32Array(POINTS * 3);
const seeds = new Float32Array(POINTS);
const scales = new Float32Array(POINTS);
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
for (let i = 0; i < POINTS; i++) {
  // fibonacci sphere
  const y = 1 - (i / (POINTS - 1)) * 2;
  const ringR = Math.sqrt(Math.max(0, 1 - y * y));
  const theta = i * GOLDEN;
  sphere[i * 3] = Math.cos(theta) * ringR * SPHERE_R;
  sphere[i * 3 + 1] = y * SPHERE_R;
  sphere[i * 3 + 2] = Math.sin(theta) * ringR * SPHERE_R;
  // torus
  const u = random() * Math.PI * 2;
  const v = random() * Math.PI * 2;
  const tr = TORUS_R + TORUS_r * Math.cos(v);
  torus[i * 3] = Math.cos(u) * tr;
  torus[i * 3 + 1] = TORUS_r * Math.sin(v);
  torus[i * 3 + 2] = Math.sin(u) * tr;
  // double helix: two strands, points running bottom to top with slight jitter
  const strand = i % 2;
  const tH = random();
  const hy = -HELIX_H / 2 + tH * HELIX_H;
  const hAng = tH * HELIX_TURNS * Math.PI * 2 + strand * Math.PI;
  helix[i * 3] = Math.cos(hAng) * HELIX_R + (random() - 0.5) * 0.09;
  helix[i * 3 + 1] = hy + (random() - 0.5) * 0.06;
  helix[i * 3 + 2] = Math.sin(hAng) * HELIX_R + (random() - 0.5) * 0.09;
  seeds[i] = random();
  scales[i] = 0.65 + random() * 0.85;
}

const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.BufferAttribute(sphere, 3));
geometry.setAttribute('aTorus', new THREE.BufferAttribute(torus, 3));
geometry.setAttribute('aHelix', new THREE.BufferAttribute(helix, 3));
geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
geometry.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));

const material = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: {
    uTime: { value: 0 },
    uPhase: { value: 0 },
    uPixel: { value: 1 },
  },
  vertexShader: `
    uniform float uTime;
    uniform float uPhase;
    uniform float uPixel;
    attribute vec3 aTorus;
    attribute vec3 aHelix;
    attribute float aSeed;
    attribute float aScale;
    varying vec3 vCol;
    varying float vSoft;
    void main() {
      float pe = mod(uPhase + aSeed * 0.55, 3.0);
      float t01 = smoothstep(0.12, 0.88, clamp(pe, 0.0, 1.0));
      float t12 = smoothstep(0.12, 0.88, clamp(pe - 1.0, 0.0, 1.0));
      float t20 = smoothstep(0.12, 0.88, clamp(pe - 2.0, 0.0, 1.0));
      vec3 p = mix(mix(mix(position, aTorus, t01), aHelix, t12), position, t20);
      p += WOBBLE * vec3(
        sin(uTime * 1.7 + aSeed * 31.0),
        cos(uTime * 1.3 + aSeed * 17.0),
        sin(uTime * 2.1 + aSeed * 23.0)
      );
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_PointSize = clamp(3.6 * aScale * uPixel * (4.6 / max(0.1, -mv.z)), 1.0, 8.0);
      vCol = mix(vec3(1.0, 0.46, 0.3), vec3(0.68, 0.88, 1.0), clamp(p.y * 0.28 + 0.5, 0.0, 1.0));
      vSoft = 0.7 + 0.3 * sin(uTime * 2.2 + aSeed * 40.0);
      gl_Position = projectionMatrix * mv;
    }
  `.replace('WOBBLE', WOBBLE.toFixed(3)),
  fragmentShader: `
    varying vec3 vCol;
    varying float vSoft;
    void main() {
      vec2 q = gl_PointCoord - vec2(0.5);
      float r2 = dot(q, q);
      if (r2 > 0.25) discard;
      float a = exp(-r2 * 12.0) * vSoft * 1.3;
      gl_FragColor = vec4(vCol * a, a);
    }
  `,
});
const cloud = new THREE.Points(geometry, material);
cloud.frustumCulled = false;
scene.add(cloud);

const NAMES = ['sphere', 'torus', 'double helix'];
const LOOP = SEGMENT * 3;

function updateState(phase) {
  const seg = Math.floor(phase);
  const f = phase - seg;
  const from = seg % 3;
  const to = (seg + 1) % 3;
  const dominant = f < 0.5 ? from : to;
  stateReadout.textContent = f >= 0.5 ? NAMES[to] : NAMES[from];
  dots.forEach((dot, i) => dot.classList.toggle('on', i === dominant));
}

let pixelScale = 1;
function layout() {
  const w = stage.clientWidth || window.innerWidth;
  const h = stage.clientHeight || window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  pixelScale = Math.max(0.6, Math.min(1.6, h / 720));
  material.uniforms.uPixel.value = pixelScale;
}
window.addEventListener('resize', layout);
layout();

updateState(0);
renderer.render(scene, camera);

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  const phase = (t % LOOP) / SEGMENT;
  material.uniforms.uTime.value = t;
  material.uniforms.uPhase.value = phase;
  updateState(phase);
  cloud.rotation.y = t * 0.16;
  camera.position.x = Math.sin(t * 0.1) * 0.5;
  camera.position.y = 0.5 + Math.sin(t * 0.13) * 0.25;
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
});
