/**
 * Glowing trail extruded with a TubeGeometry rebuilt every frame.
 *
 * The head follows a deterministic lissajous path, so the trail needs no history: each
 * frame samples the path at forty times over the last 1.4 seconds, builds a Catmull-Rom
 * curve through them and extrudes a fresh TubeGeometry. The old geometry is disposed, a
 * shader fades the tube from amber at the head to violet at the tail, and a point light
 * rides the head so the floor catches the pass.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const TRAIL_POINTS = 40; // samples along the trail
const TRAIL_LENGTH = 1.4; // seconds of path the tube covers
const TUBE_SEGMENTS = 110; // tubular segments of the extrusion
const TUBE_RADIUS = 0.055; // tube radius
const ORBIT_SCALE = 3.1; // horizontal reach of the path
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const headOut = document.querySelector('[data-head]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0b0b10');
scene.fog = new THREE.FogExp2('#0b0b10', 0.028);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);

const pathAt = (t) =>
  new THREE.Vector3(
    Math.sin(t * 0.9) * ORBIT_SCALE,
    1.8 + Math.sin(t * 1.31 + 1.7) * 1.25,
    Math.cos(t * 0.72) * ORBIT_SCALE
  );

// The tube: rebuilt from scratch every frame.
const tubeMaterial = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      float fade = pow(vUv.x, 1.6);
      vec3 col = mix(vec3(0.45, 0.25, 0.90), vec3(1.0, 0.62, 0.24), vUv.x);
      gl_FragColor = vec4(col * (0.7 + 1.5 * fade), fade * 0.9);
    }
  `,
});

const tube = new THREE.Mesh(new THREE.BufferGeometry(), tubeMaterial);
tube.frustumCulled = false;
scene.add(tube);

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

// The head: a hot sprite plus a light that pools on the floor as it passes.
const head = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: glowTexture('rgba(255,235,200,1)', 'rgba(255,140,50,0)'),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
);
head.scale.setScalar(0.95);
scene.add(head);

const headLight = new THREE.PointLight('#ff9a4d', 34, 13, 2);
scene.add(headLight);

// Floor with faint concentric rings so the moving light has something to reveal.
function ringsTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#131318';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = 'rgba(255,255,255,0.055)';
  ctx.lineWidth = 1.5;
  for (let r = 34; r < 260; r += 34) {
    ctx.beginPath();
    ctx.arc(256, 256, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  return new THREE.CanvasTexture(canvas);
}

const floor = new THREE.Mesh(
  new THREE.CircleGeometry(16, 48),
  new THREE.MeshStandardMaterial({ map: ringsTexture(), roughness: 0.85, metalness: 0.1 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

scene.add(new THREE.HemisphereLight('#454066', '#0b0b10', 0.5));

function layout() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', layout);

const curvePoints = [];
for (let i = 0; i < TRAIL_POINTS; i++) curvePoints.push(new THREE.Vector3());

const format = (v) =>
  '[' + v.x.toFixed(2).padStart(6) + ' ' + v.y.toFixed(2).padStart(6) + ' ' + v.z.toFixed(2).padStart(6) + ']';
let lastHeadText = '';

renderer.setAnimationLoop((timeMs) => {
  const seconds = timeMs / 1000;

  for (let i = 0; i < TRAIL_POINTS; i++) {
    curvePoints[i].copy(pathAt(seconds - (i * TRAIL_LENGTH) / (TRAIL_POINTS - 1)));
  }
  const curve = new THREE.CatmullRomCurve3(curvePoints);
  const old = tube.geometry;
  tube.geometry = new THREE.TubeGeometry(curve, TUBE_SEGMENTS, TUBE_RADIUS, 8, false);
  old.dispose();

  const headPos = pathAt(seconds);
  head.position.copy(headPos);
  headLight.position.copy(headPos).y += 0.25;
  head.material.rotation = seconds * 0.4;
  const pulse = 0.9 + Math.sin(seconds * 6) * 0.08;
  head.scale.setScalar(pulse);

  camera.position.set(8.2 + Math.sin(seconds * 0.05) * 0.7, 5, 9.8 + Math.cos(seconds * 0.04) * 0.5);
  camera.lookAt(0, 1.6, 0);

  const text = format(headPos);
  if (text !== lastHeadText) {
    lastHeadText = text;
    headOut.textContent = text;
  }
  renderer.render(scene, camera);
});

// One synchronous frame so the first capture already shows a formed trail.
{
  const t0 = 2.2;
  for (let i = 0; i < TRAIL_POINTS; i++) curvePoints[i].copy(pathAt(t0 - (i * TRAIL_LENGTH) / (TRAIL_POINTS - 1)));
  tube.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curvePoints), TUBE_SEGMENTS, TUBE_RADIUS, 8, false);
  head.position.copy(pathAt(t0));
  headLight.position.copy(head.position);
  camera.position.set(8.2, 5, 9.8);
  camera.lookAt(0, 1.6, 0);
  renderer.render(scene, camera);
}
