/**
 * Polar clock. A long-exposure night over a ridgeline: every star is a point on a circle
 * around the pole star, and scroll opens the shutter — each arc grows at the same angular
 * rate, so short arcs stack into half rings and, at the end of the scroll, a whole night of
 * complete circles. The arcs are one merged line drawing whose fragment shader reveals each
 * star's circle up to the current exposure; the ridge occludes whatever dips below it.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const STARS = 520;      // trailing stars
const ARC_SEG = 56;     // segments in each star's circle
const SPAN_MIN = 0.055; // fraction of a full circle already exposed at scroll 0
const POLE = new THREE.Vector2(1.4, 3.4); // pole star on the sky plane
const SKY_Z = -14;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const exposureEl = document.querySelector('[data-exposure]');
const arcEl = document.querySelector('[data-arc]');
const fillEl = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#03050a');

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 0.4, 10);
camera.lookAt(0, 1.1, 0);

// Sky: a vertical gradient plane far behind everything.
const sky = new THREE.Mesh(
  new THREE.PlaneGeometry(52, 32),
  new THREE.ShaderMaterial({
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      void main() {
        vec3 top = vec3(0.010, 0.014, 0.030);
        vec3 hor = vec3(0.055, 0.075, 0.120);
        float g = smoothstep(0.15, 0.62, vUv.y);
        gl_FragColor = vec4(mix(hor, top, g), 1.0);
      }
    `,
  })
);
sky.position.set(0, 7, SKY_Z);
scene.add(sky);

// Star catalogue: radius and starting angle around the pole, colour, brightness.
let seed = 23;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const starR = [];
const starA = [];
const starCol = [];
const starAlpha = [];
for (let i = 0; i < STARS; i++) {
  starR.push(0.55 + 9.3 * Math.sqrt(rnd()));
  starA.push(rnd() * Math.PI * 2);
  const c = rnd();
  let col = [0.78, 0.84, 1.0];
  if (c > 0.85) col = [1.0, 0.83, 0.62];
  else if (c > 0.78) col = [1.0, 0.7, 0.52];
  starCol.push(col);
  starAlpha.push(0.18 + Math.pow(rnd(), 1.5) * 0.5);
}

// Trails: one merged LineSegments drawing; the shader reveals each arc up to uProgress.
const VERTS = STARS * ARC_SEG * 2;
const posArr = new Float32Array(VERTS * 3);
const colArr = new Float32Array(VERTS * 3);
const parArr = new Float32Array(VERTS);
const alpArr = new Float32Array(VERTS);
let vi = 0;
let pi = 0;
for (let i = 0; i < STARS; i++) {
  const r = starR[i];
  const a0 = starA[i];
  const col = starCol[i];
  const al = starAlpha[i];
  for (let k = 0; k < ARC_SEG; k++) {
    const ta = a0 + (k / ARC_SEG) * Math.PI * 2;
    const tb = a0 + ((k + 1) / ARC_SEG) * Math.PI * 2;
    posArr[vi * 3] = POLE.x + Math.cos(ta) * r;
    posArr[vi * 3 + 1] = POLE.y + Math.sin(ta) * r;
    posArr[vi * 3 + 2] = SKY_Z + 0.1;
    posArr[vi * 3 + 3] = POLE.x + Math.cos(tb) * r;
    posArr[vi * 3 + 4] = POLE.y + Math.sin(tb) * r;
    posArr[vi * 3 + 5] = SKY_Z + 0.1;
    colArr[vi * 3] = col[0]; colArr[vi * 3 + 1] = col[1]; colArr[vi * 3 + 2] = col[2];
    colArr[vi * 3 + 3] = col[0]; colArr[vi * 3 + 4] = col[1]; colArr[vi * 3 + 5] = col[2];
    parArr[pi] = k / ARC_SEG;
    parArr[pi + 1] = (k + 1) / ARC_SEG;
    alpArr[pi] = al;
    alpArr[pi + 1] = al;
    vi += 2;
    pi += 2;
  }
}
const trailGeo = new THREE.BufferGeometry();
trailGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
trailGeo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
trailGeo.setAttribute('aParam', new THREE.BufferAttribute(parArr, 1));
trailGeo.setAttribute('aAlpha', new THREE.BufferAttribute(alpArr, 1));
const trailMat = new THREE.ShaderMaterial({
  uniforms: { uProgress: { value: SPAN_MIN }, uGain: { value: 1.0 } },
  vertexShader: `
    attribute float aParam;
    attribute float aAlpha;
    varying float vParam;
    varying float vAlpha;
    varying vec3 vColor;
    void main() {
      vColor = color;
      vParam = aParam;
      vAlpha = aAlpha;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform float uProgress;
    uniform float uGain;
    varying float vParam;
    varying float vAlpha;
    varying vec3 vColor;
    void main() {
      if (vParam > uProgress) discard;
      float edge = smoothstep(uProgress, uProgress - 0.05, vParam);
      gl_FragColor = vec4(vColor * uGain, vAlpha * edge);
    }
  `,
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  vertexColors: true,
});
scene.add(new THREE.LineSegments(trailGeo, trailMat));

// Star heads: the leading dot of each arc, updated as the exposure grows.
function glowTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.4)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const headPos = new Float32Array(STARS * 3);
const headCol = new Float32Array(STARS * 3);
for (let i = 0; i < STARS; i++) {
  headCol[i * 3] = starCol[i][0] * (0.6 + starAlpha[i]);
  headCol[i * 3 + 1] = starCol[i][1] * (0.6 + starAlpha[i]);
  headCol[i * 3 + 2] = starCol[i][2] * (0.6 + starAlpha[i]);
}
const headGeo = new THREE.BufferGeometry();
headGeo.setAttribute('position', new THREE.BufferAttribute(headPos, 3));
headGeo.setAttribute('color', new THREE.BufferAttribute(headCol, 3));
const heads = new THREE.Points(headGeo, new THREE.PointsMaterial({
  map: glowTexture(),
  size: 0.085,
  transparent: true,
  opacity: 0.95,
  vertexColors: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  sizeAttenuation: true,
}));
scene.add(heads);

// Faint static stars for depth — the sky is never empty even before the exposure.
const STATIC = 240;
const staticPos = new Float32Array(STATIC * 3);
for (let i = 0; i < STATIC; i++) {
  staticPos[i * 3] = (rnd() - 0.5) * 30;
  staticPos[i * 3 + 1] = -2 + rnd() * 16;
  staticPos[i * 3 + 2] = SKY_Z + 0.05;
}
const staticGeo = new THREE.BufferGeometry();
staticGeo.setAttribute('position', new THREE.BufferAttribute(staticPos, 3));
scene.add(new THREE.Points(staticGeo, new THREE.PointsMaterial({
  map: glowTexture(),
  color: 0x9fb2d8,
  size: 0.05,
  transparent: true,
  opacity: 0.5,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  sizeAttenuation: true,
})));

// Pole star itself.
const poleStar = new THREE.Sprite(new THREE.SpriteMaterial({
  map: glowTexture(),
  color: 0xdfe8ff,
  transparent: true,
  opacity: 0.95,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
}));
poleStar.position.set(POLE.x, POLE.y, SKY_Z + 0.2);
poleStar.scale.setScalar(0.6);
scene.add(poleStar);
const poleHalo = new THREE.Sprite(new THREE.SpriteMaterial({
  map: glowTexture(),
  color: 0x8fa8ff,
  transparent: true,
  opacity: 0.22,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
}));
poleHalo.position.copy(poleStar.position);
poleHalo.scale.setScalar(1.8);
scene.add(poleHalo);

// Ridgelines: dark silhouettes in front of the sky, occluding everything below them.
const ridgeFar = (x) =>
  -1.7 + Math.sin(x * 0.3 + 2.1) * 0.55 + Math.sin(x * 0.117 + 0.6) * 0.85 + Math.sin(x * 0.71) * 0.14;
const ridgeNear = (x) =>
  -1.05 + Math.sin(x * 0.23 + 1.0) * 0.62 + Math.sin(x * 0.52 + 3.0) * 0.3 + Math.sin(x * 0.83 + 1.4) * 0.1;
function ridgeMesh(fn, z, color) {
  const shape = new THREE.Shape();
  shape.moveTo(-26, -10);
  for (let i = 0; i <= 72; i++) {
    const x = -26 + (i / 72) * 52;
    shape.lineTo(x, fn(x));
  }
  shape.lineTo(26, -10);
  shape.closePath();
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color }));
  mesh.position.z = z;
  scene.add(mesh);
  return mesh;
}
ridgeMesh(ridgeFar, -7, 0x11151f);
ridgeMesh(ridgeNear, -5, 0x060810);

// A small warm tent watching from the near ridge.
const tentBase = ridgeNear(-3.4);
const tent = new THREE.Mesh(
  new THREE.ConeGeometry(0.52, 0.62, 4),
  new THREE.MeshBasicMaterial({ color: 0x171310 })
);
tent.rotation.y = Math.PI / 4;
tent.position.set(-3.4, tentBase + 0.29, -4.6);
scene.add(tent);
const tentDoor = new THREE.Mesh(
  new THREE.PlaneGeometry(0.13, 0.17),
  new THREE.MeshBasicMaterial({ color: 0xffb45c })
);
tentDoor.position.set(-3.34, tentBase + 0.2, -4.33);
tentDoor.rotation.y = 0.35;
scene.add(tentDoor);
const tentGlow = new THREE.Sprite(new THREE.SpriteMaterial({
  map: glowTexture(),
  color: 0xff9d4e,
  transparent: true,
  opacity: 0.6,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
}));
tentGlow.position.set(-3.3, tentBase + 0.22, -4.2);
tentGlow.scale.setScalar(0.75);
scene.add(tentGlow);

// Scroll opens the shutter.
const state = { p: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: 1.0,
  },
});
timeline.to(state, { p: 1, ease: 'none', duration: 1 }, 0);

function render() {
  const p = state.p;
  const span = (SPAN_MIN + (1 - SPAN_MIN) * p) * Math.PI * 2;
  trailMat.uniforms.uProgress.value = span / (Math.PI * 2);
  trailMat.uniforms.uGain.value = 0.9 + 0.35 * p;
  for (let i = 0; i < STARS; i++) {
    const th = starA[i] + span;
    headPos[i * 3] = POLE.x + Math.cos(th) * starR[i];
    headPos[i * 3 + 1] = POLE.y + Math.sin(th) * starR[i];
    headPos[i * 3 + 2] = SKY_Z + 0.12;
  }
  headGeo.attributes.position.needsUpdate = true;

  const hours = (span / (Math.PI * 2)) * 24;
  const hh = Math.floor(hours);
  const mm = Math.floor((hours - hh) * 60);
  exposureEl.textContent = `${hh}h ${String(mm).padStart(2, '0')}m`;
  arcEl.textContent = `${Math.round(p * 100)}% ARC`;
  gsap.set(fillEl, { scaleX: p });

  renderer.render(scene, camera);
}
render();
renderer.setAnimationLoop(render);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
