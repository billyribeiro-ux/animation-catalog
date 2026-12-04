/**
 * Glass Klein bottle with Fresnel edge highlights.
 *
 * The bottle is the classic figure-eight Klein immersion built as a ParametricGeometry.
 * Its material is a small additive shader: contribution is keyed to 1 − |dot(normal,
 * view)|, so faces seen head-on stay almost invisible and surfaces grazing the view glow
 * at the rim — the classic glass-ghost look, without a transmission pass. Duplicate
 * vertices along the parametric seam are welded so the shading never shows a fold.
 */
import * as THREE from 'three';
import { ParametricGeometry } from 'three/addons/geometries/ParametricGeometry.js';

// --- Tunables ---------------------------------------------------------------------------------
const NECK_RADIUS = 2.1; // figure-eight offset of the immersion
const SHAPE_SCALE = 0.94;
const SURF_U = 240; // segments around the bottle
const SURF_V = 64; // segments across the tube
const FRESNEL_POWER = 2.8; // higher = tighter, brighter rim
const EDGE_STRENGTH = 1.5; // rim brightness
const BODY_STRENGTH = 0.16; // faint body so the silhouette reads
const SPIN = 0.3; // yaw, radians per second
const TILT = 0.3; // amplitude of the slow pitch wobble
const BOB = 0.14; // vertical float amplitude
const OFFSET_X = 1.35; // keeps the silhouette right of the copy column
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const spinReadout = document.querySelector('[data-spin]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#060b14');

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.2, 9.6);
camera.lookAt(0, 0, 0);

// Figure-eight Klein bottle immersion.
function kleinPoint(u, v, target) {
  const ang = u * Math.PI * 2;
  const t = v * Math.PI * 2;
  const cosHalf = Math.cos(ang / 2);
  const sinHalf = Math.sin(ang / 2);
  const sinT = Math.sin(t);
  const sin2T = Math.sin(2 * t);
  const r = NECK_RADIUS + cosHalf * sinT - sinHalf * sin2T;
  target.set(r * Math.cos(ang) * SHAPE_SCALE, r * Math.sin(ang) * SHAPE_SCALE, (sinHalf * sinT + cosHalf * sin2T) * SHAPE_SCALE);
}

function weldNormals(geo) {
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const buckets = new Map();
  for (let i = 0; i < pos.count; i++) {
    const key = `${pos.getX(i).toFixed(4)}|${pos.getY(i).toFixed(4)}|${pos.getZ(i).toFixed(4)}`;
    const acc = buckets.get(key) || new THREE.Vector3();
    acc.x += nor.getX(i);
    acc.y += nor.getY(i);
    acc.z += nor.getZ(i);
    buckets.set(key, acc);
  }
  for (let i = 0; i < pos.count; i++) {
    const key = `${pos.getX(i).toFixed(4)}|${pos.getY(i).toFixed(4)}|${pos.getZ(i).toFixed(4)}`;
    const acc = buckets.get(key).normalize();
    nor.setXYZ(i, acc.x, acc.y, acc.z);
  }
  nor.needsUpdate = true;
}

const bottleGeo = new ParametricGeometry(kleinPoint, SURF_U, SURF_V);
weldNormals(bottleGeo);

const glassMat = new THREE.ShaderMaterial({
  uniforms: {
    uBody: { value: new THREE.Color(0.02, 0.17, 0.24) },
    uEdge: { value: new THREE.Color(0.62, 0.95, 1.0) },
    uPower: { value: FRESNEL_POWER },
    uStrength: { value: EDGE_STRENGTH },
    uBodyStrength: { value: BODY_STRENGTH },
  },
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    varying vec3 vNormal;
    varying vec3 vViewDir;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vNormal = normalize(normalMatrix * normal);
      vViewDir = normalize(-mv.xyz);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uBody;
    uniform vec3 uEdge;
    uniform float uPower;
    uniform float uStrength;
    uniform float uBodyStrength;
    varying vec3 vNormal;
    varying vec3 vViewDir;
    void main() {
      float ndv = abs(dot(normalize(vNormal), normalize(vViewDir)));
      float rim = pow(clamp(1.0 - ndv, 0.0, 1.0), uPower);
      float body = pow(clamp(ndv, 0.0, 1.0), 2.2);
      vec3 col = uBody * body * uBodyStrength * 6.0 + uEdge * rim * uStrength;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const bottle = new THREE.Mesh(bottleGeo, glassMat);
bottle.position.x = OFFSET_X;
scene.add(bottle);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Warm the shader with one synchronous frame before the first capture.
renderer.render(scene, camera);

let lastDeg = -1;
renderer.setAnimationLoop((ms) => {
  const time = ms / 1000;
  bottle.rotation.y = time * SPIN;
  bottle.rotation.x = Math.sin(time * 0.21) * TILT;
  bottle.position.y = Math.sin(time * 0.6) * BOB;
  const deg = Math.floor(((time * SPIN) % 1) * 360);
  if (deg !== lastDeg) {
    lastDeg = deg;
    spinReadout.textContent = `${String(deg).padStart(3, '0')}°`;
  }
  renderer.render(scene, camera);
});
