/**
 * Barrier reef in exponential depth fog.
 *
 * One branching-coral geometry, merged from sixteen tapered cylinders, is instanced two
 * hundred times over a displaced sand plain. FogExp2 in the same blue as the background
 * swallows distance exponentially; scroll descends the camera down the reef wall while
 * additive shader planes above shimmer as shafts of surface light.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CORALS = 230; // instanced branching corals
const ROCKS = 26; // instanced boulders
const FOG_DENSITY = 0.052; // exponential fog density
const DESCENT = 22.0; // metres descended over the full scroll
const RAY_STRENGTH = 0.4; // brightness of the shafts
// ---------------------------------------------------------------------------------------------

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const stage = document.querySelector('[data-stage]');
const depthOut = document.querySelector('[data-depth]');
const vizOut = document.querySelector('[data-viz]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const waterColor = '#0d2f42';
scene.background = new THREE.Color(waterColor);
scene.fog = new THREE.FogExp2(waterColor, FOG_DENSITY);

const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.1, 120);

scene.add(new THREE.HemisphereLight('#8fd0e8', '#0a2230', 0.85));
const sun = new THREE.DirectionalLight('#d6ecf2', 1.15);
sun.position.set(4, 22, 8);
scene.add(sun);

let seedState = 90001;
const random = () => {
  seedState = (seedState * 16807) % 2147483647;
  return seedState / 2147483647;
};

const sandHeight = (x, z) =>
  0.55 * Math.sin(x * 0.24) * Math.cos(z * 0.21) + 0.28 * Math.sin(x * 0.61 + z * 0.43);

// The sand plain, displaced before it is rotated flat.
const sandGeo = new THREE.PlaneGeometry(140, 140, 48, 48);
{
  const pos = sandGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setZ(i, sandHeight(x, -y));
  }
  sandGeo.rotateX(-Math.PI / 2);
  sandGeo.computeVertexNormals();
}
scene.add(new THREE.Mesh(sandGeo, new THREE.MeshStandardMaterial({ color: '#2a4a58', roughness: 1 })));

// One branching coral, merged from tapered open cylinders.
function coralGeometry() {
  const parts = [];
  const branch = (rTop, rBottom, length, tilt, turn, attach) => {
    const geo = new THREE.CylinderGeometry(rTop, rBottom, length, 7, 1, true);
    geo.translate(0, length / 2, 0);
    geo.rotateZ(tilt);
    geo.rotateY(turn);
    geo.translate(attach.x, attach.y, attach.z);
    parts.push(geo);
    const direction = new THREE.Vector3(0, 1, 0).applyAxisAngle(new THREE.Vector3(1, 0, 0), tilt);
    direction.applyAxisAngle(new THREE.Vector3(0, 1, 0), -turn);
    return { tip: attach.clone().add(direction.multiplyScalar(length)), direction };
  };
  branch(0.16, 0.26, 1.5, 0.02, random() * Math.PI * 2, new THREE.Vector3(0, 0, 0));
  for (let i = 0; i < 5; i++) {
    const height = 0.5 + random() * 0.95;
    const { tip, direction } = branch(
      0.05, 0.12, 0.8 + random() * 0.55,
      0.55 + random() * 0.5,
      (i / 5) * Math.PI * 2 + random() * 0.7,
      new THREE.Vector3(0, height, 0)
    );
    for (let j = 0; j < 2; j++) {
      branch(
        0.018, 0.055, 0.35 + random() * 0.35,
        0.4 + random() * 0.6,
        random() * Math.PI * 2,
        tip.clone()
      );
    }
  }
  return mergeGeometries(parts);
}

const coralGeo = coralGeometry();
const coralMaterial = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, metalness: 0 });
const corals = new THREE.InstancedMesh(coralGeo, coralMaterial, CORALS);
const palette = ['#c9663e', '#b8483d', '#d0854f', '#4f8f7a', '#c25a43', '#a05a72'].map((hex) => new THREE.Color(hex));
const dummy = new THREE.Object3D();
for (let i = 0; i < CORALS; i++) {
  let x = 0;
  let z = 0;
  for (let attempt = 0; attempt < 12; attempt++) {
    const radius = 6.5 + random() * 26;
    const angle = random() * Math.PI * 2;
    x = Math.cos(angle) * radius;
    z = Math.sin(angle) * radius - 6;
    if (Math.abs(x) > 3.6) break;
  }
  dummy.position.set(x, sandHeight(x, z) - 0.15, z);
  dummy.rotation.y = random() * Math.PI * 2;
  dummy.rotation.z = (random() - 0.5) * 0.35;
  dummy.rotation.x = (random() - 0.5) * 0.3;
  dummy.scale.setScalar(0.65 + random() * 1.5);
  dummy.updateMatrix();
  corals.setMatrixAt(i, dummy.matrix);
  const tint = palette[Math.floor(random() * palette.length)].clone().multiplyScalar(0.75 + random() * 0.5);
  corals.setColorAt(i, tint);
}
corals.instanceMatrix.needsUpdate = true;
if (corals.instanceColor) corals.instanceColor.needsUpdate = true;
scene.add(corals);

const rockGeo = new THREE.DodecahedronGeometry(1, 0);
const rocks = new THREE.InstancedMesh(rockGeo, new THREE.MeshStandardMaterial({ color: '#33505c', roughness: 1 }), ROCKS);
for (let i = 0; i < ROCKS; i++) {
  const radius = 8 + random() * 30;
  const angle = random() * Math.PI * 2;
  const x = Math.cos(angle) * radius;
  const z = Math.sin(angle) * radius - 4;
  dummy.position.set(x, sandHeight(x, z) - 0.4, z);
  dummy.rotation.set(random() * Math.PI, random() * Math.PI, random() * Math.PI);
  dummy.scale.set(0.7 + random() * 1.6, 0.5 + random() * 1.1, 0.7 + random() * 1.6);
  dummy.updateMatrix();
  rocks.setMatrixAt(i, dummy.matrix);
}
rocks.instanceMatrix.needsUpdate = true;
scene.add(rocks);

// God rays: additive planes with a shimmer, faded when seen edge-on.
const rayMaterial = (phase) =>
  new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uColor: { value: new THREE.Color('#9fd8e8') },
      uStrength: { value: RAY_STRENGTH },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying float vFace;
      varying float vDist;
      void main() {
        vUv = uv;
        vec3 wp = (modelMatrix * vec4(position, 1.0)).xyz;
        vec3 wn = normalize(mat3(modelMatrix) * normal);
        vDist = length(cameraPosition - wp);
        vFace = abs(dot(normalize(cameraPosition - wp), wn));
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uPhase;
      uniform vec3 uColor;
      uniform float uStrength;
      varying vec2 vUv;
      varying float vFace;
      varying float vDist;
      void main() {
        float band = smoothstep(0.0, 0.38, vUv.x) * smoothstep(1.0, 0.62, vUv.x);
        float vert = smoothstep(1.0, 0.88, vUv.y) * pow(vUv.y, 1.35);
        float shimmer = 0.55 + 0.45 * sin(uTime * 0.9 + uPhase + vUv.y * 3.2);
        float a = band * vert * shimmer * pow(vFace, 1.4) * uStrength;
        a *= smoothstep(2.0, 7.0, vDist);
        gl_FragColor = vec4(uColor, a);
      }
    `,
  });

const rays = [];
const rayX = [-18, -13.5, -9.5, -6.2, 6.2, 9.5, 13.5, 18];
for (let i = 0; i < rayX.length; i++) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 26), rayMaterial(i * 2.39));
  mesh.position.set(rayX[i], 13, 14 - i * 3.8);
  mesh.rotation.y = (random() - 0.5) * 0.9;
  mesh.rotation.z = 0.16;
  scene.add(mesh);
  rays.push(mesh);
}

function layout() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', layout);

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const progress = () => {
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  return Math.min(1, Math.max(0, window.scrollY / max));
};

const target = new THREE.Vector3();

renderer.setAnimationLoop((timeMs) => {
  const seconds = timeMs / 1000;
  const p = progress();
  const eased = smooth(0, 1, p);

  camera.position.set(
    Math.sin(p * Math.PI) * 3 + Math.sin(seconds * 0.4) * 0.15,
    7.5 - eased * 5.3 + Math.sin(seconds * 0.55) * 0.12,
    26 - eased * 34
  );
  target.set(camera.position.x * 0.4, 3.2 - eased * 2.6, camera.position.z - 11);
  camera.lookAt(target);

  for (const ray of rays) ray.material.uniforms.uTime.value = seconds;

  const depth = 2.5 + eased * DESCENT;
  depthOut.textContent = '−' + depth.toFixed(1) + ' m';
  vizOut.textContent = Math.round(34 - eased * 27) + ' m';
  readout.textContent = String(Math.round(p * 100)).padStart(3, '0');
  fill.style.transform = 'scaleX(' + p.toFixed(4) + ')';

  renderer.render(scene, camera);
});

// One synchronous frame so the first capture never lands on a compiling shader.
camera.position.set(0, 7.5, 26);
camera.lookAt(0, 3.2, 15);
renderer.render(scene, camera);
