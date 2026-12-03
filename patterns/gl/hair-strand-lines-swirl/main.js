/**
 * Hair strand lines in a vortex.
 *
 * A LineSegments cloud where every strand is exactly two vertices: a head that rides a
 * differential-rotation orbit (inner strands lap the outer ones), and a tail stretched
 * backwards along the head's velocity. Colour is keyed to tangential speed, alpha tapers
 * from tip to root, and the whole flow is evaluated per vertex on the GPU from a seed.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const STRANDS = 16384; // line segments
const CORE_RADIUS = 0.35; // innermost orbit
const OUTER_RADIUS = 3.2; // outermost orbit
const SWIRL_SPEED = 1.7; // angular speed scale, divided by (0.4 + r)
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0a0812');

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 50);
camera.position.set(0, 0.6, 7.8);

const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(STRANDS * 2 * 3), 3));
const seeds = new Float32Array(STRANDS * 2 * 4);
const tips = new Float32Array(STRANDS * 2);
let seedState = 777003;
const random = () => {
  seedState = (seedState * 16807) % 2147483647;
  return seedState / 2147483647;
};
for (let i = 0; i < STRANDS; i++) {
  const seed = [random(), random(), random(), random()];
  seeds.set(seed, i * 8);
  seeds.set(seed, i * 8 + 4); // both vertices of a strand share its seed
  tips[i * 2] = 0;
  tips[i * 2 + 1] = 1;
}
geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
geometry.setAttribute('aTip', new THREE.BufferAttribute(tips, 1));

const material = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 } },
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    uniform float uTime;
    attribute vec4 aSeed;
    attribute float aTip;
    varying vec3 vCol;
    varying float vAlpha;

    void main() {
      float r = mix(${CORE_RADIUS.toFixed(2)}, ${OUTER_RADIUS.toFixed(2)}, pow(aSeed.x, 0.75));
      float omega = ${SWIRL_SPEED.toFixed(2)} / (0.4 + r);
      float th = aSeed.y * 6.2831853 + uTime * omega;
      float breathe = 1.0 + 0.1 * sin(uTime * 0.5 + r * 2.2);
      vec3 head = vec3(
        cos(th) * r * breathe,
        mix(-1.05, 1.25, aSeed.w) + sin(uTime * omega + aSeed.z * 6.2831853) * 0.22,
        sin(th) * r * breathe
      );
      float speed = r * omega;
      vec3 dir = normalize(vec3(-sin(th), 0.3 * sin(uTime * 0.6 + aSeed.y * 20.0), cos(th)));
      vec3 tail = head - dir * (0.14 + 0.2 * aSeed.z) * (0.6 + speed * 0.14);
      vec3 p = mix(tail, head, aTip);

      float fast = smoothstep(0.75, 1.5, speed);
      vCol = mix(vec3(0.35, 0.23, 0.70), vec3(1.0, 0.70, 0.32), fast);
      vCol = mix(vCol, vec3(1.0, 0.93, 0.86), smoothstep(0.6, 0.0, r) * 0.65);
      vAlpha = aTip * mix(0.9, 0.3, (r - ${CORE_RADIUS.toFixed(2)}) / ${(OUTER_RADIUS - CORE_RADIUS).toFixed(2)});

      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vCol;
    varying float vAlpha;
    void main() {
      gl_FragColor = vec4(vCol * 1.5, vAlpha);
    }
  `,
});

const strands = new THREE.LineSegments(geometry, material);
strands.frustumCulled = false;
scene.add(strands);

// A faint violet core so the vortex eye reads as depth, not emptiness.
function glowTexture(inner, outer) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  gradient.addColorStop(0, inner);
  gradient.addColorStop(1, outer);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

const core = new THREE.Mesh(
  new THREE.PlaneGeometry(4.4, 4.4),
  new THREE.MeshBasicMaterial({
    map: glowTexture('rgba(150,110,255,0.32)', 'rgba(0,0,0,0)'),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
);
core.position.z = -1.6;
scene.add(core);

function layout() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', layout);

renderer.setAnimationLoop((timeMs) => {
  const seconds = timeMs / 1000;
  material.uniforms.uTime.value = seconds;
  camera.position.x = Math.sin(seconds * 0.07) * 0.9;
  camera.position.y = 0.6 + Math.sin(seconds * 0.11) * 0.25;
  camera.lookAt(0, 0.1, 0);
  renderer.render(scene, camera);
});

// One synchronous frame so the first capture shows the swirl.
material.uniforms.uTime.value = 0.6;
renderer.render(scene, camera);
