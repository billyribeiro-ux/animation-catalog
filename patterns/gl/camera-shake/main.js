/**
 * Handheld camera. Scroll walks the camera up the approach to the pagoda along a spline,
 * and a layer of slow drift plus finer tremor is added on top of that move. The shake
 * scales with how fast the camera is travelling, so it is calm at a stop and rougher
 * mid-move. A viewfinder overlay plots the roll as it happens.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const CAMERA_STOPS = [[-2.8, 1.7, 36], [-0.6, 2.2, 27], [-2.2, 3, 19]]; // where the walk starts, drifts and ends
const TARGET_STOPS = [[0, 6, 0], [0, 6.5, 0], [0, 6.8, 0]]; // where the lens is aimed along the way
const SCRUB = 1.2; // seconds the camera lags behind the scroll
const SWAY = 0.09; // world units of positional drift while the camera rests
const TREMBLE = 0.02; // radians of roll at rest, a little over one degree
const GAIN = 5; // how much the shake grows with the speed of the move
const NIGHT = '#0a0e22';
// ---------------------------------------------------------------------------------------------

const hud = Object.fromEntries(['timecode', 'roll', 'level', 'trace'].map((name) => [name, document.querySelector(`[data-${name}]`)]));
const plot = hud.trace.getContext('2d');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.querySelector('[data-stage]').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(NIGHT, 0.018);
const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 700);

const texture = (width, height, paint) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
};
let seed = 11;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// Sky: a gradient on a backdrop sphere, a haloed moon and a scatter of stars.
const sky = texture(4, 256, (brush) => {
  const gradient = brush.createLinearGradient(0, 0, 0, 256);
  gradient.addColorStop(0, '#05071a');
  gradient.addColorStop(0.46, '#131b44');
  gradient.addColorStop(0.5, '#2b3568');
  gradient.addColorStop(0.56, NIGHT);
  gradient.addColorStop(1, '#04050e');
  brush.fillStyle = gradient;
  brush.fillRect(0, 0, 4, 256);
});
scene.add(new THREE.Mesh(new THREE.SphereGeometry(300, 24, 16), new THREE.MeshBasicMaterial({ map: sky, side: THREE.BackSide, fog: false })));

const glow = texture(128, 128, (brush) => {
  const gradient = brush.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.4, 'rgba(255,255,255,0.28)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  brush.fillStyle = gradient;
  brush.fillRect(0, 0, 128, 128);
});
const halo = (color, size) => {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
  sprite.scale.setScalar(size);
  return sprite;
};
const moon = new THREE.Mesh(new THREE.CircleGeometry(13, 48), new THREE.MeshBasicMaterial({ color: '#f1eadb', fog: false }));
moon.position.set(-110, 70, -260);
moon.lookAt(0, 2, 30);
const moonGlow = halo('#8fa4ff', 110);
moonGlow.position.copy(moon.position);
scene.add(moon, moonGlow);

const starPositions = new Float32Array(420 * 3);
for (let i = 0; i < 420; i++) {
  const angle = random() * Math.PI * 2;
  const rise = 0.06 + random() * 0.9;
  const radius = Math.sqrt(1 - rise * rise) * 270;
  starPositions.set([Math.cos(angle) * radius, rise * 270, Math.sin(angle) * radius], i * 3);
}
scene.add(
  new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(starPositions, 3)),
    new THREE.PointsMaterial({ color: '#c8d2ff', size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.75, fog: false }),
  ),
);

// Ground, the stone approach and the steps up to the pagoda.
const rock = new THREE.MeshStandardMaterial({ color: '#20263a', roughness: 0.95 });
scene.add(new THREE.Mesh(new THREE.CircleGeometry(280, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#0c1120', roughness: 1 })));
const path = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, 36.5), rock);
path.position.set(0, 0.06, 26.1);
scene.add(path, new THREE.Mesh(new THREE.BoxGeometry(11, 1.4, 11), rock).translateY(0.7));
[0, 1, 2].forEach((step) => {
  scene.add(new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.47, 1.1), rock).translateY(0.235 + step * 0.47).translateZ(7.2 - step * 0.75));
});

// A pagoda roof: a square pyramid with concave, upturned eaves. Each side is its own strip
// of triangles, so the four ridges stay crisp while the slope shades smoothly.
function roof(radius, height) {
  const profile = [[0, 1], [0.3, 0.6], [0.62, 0.28], [0.88, 0.08], [1, 0.17], [1, 0], [0.6, -0.12], [0, -0.12]];
  const samples = new THREE.CatmullRomCurve3(profile.map(([r, y]) => new THREE.Vector3(r * radius, y * height, 0)), false, 'centripetal').getPoints(18);
  const positions = [];
  const indices = [];
  for (let side = 0; side < 4; side++) {
    const angle = (side * Math.PI) / 2;
    const base = side * samples.length * 2;
    samples.forEach((point) => {
      const half = Math.max(0, point.x) / Math.SQRT2;
      for (const x of [-half, half]) {
        positions.push(x * Math.cos(angle) + half * Math.sin(angle), point.y, -x * Math.sin(angle) + half * Math.cos(angle));
      }
    });
    for (let i = 0; i < samples.length - 1; i++) {
      const at = base + i * 2;
      indices.push(at, at + 2, at + 3, at, at + 3, at + 1);
    }
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)).setIndex(indices).computeVertexNormals();
}

const windows = texture(128, 64, (brush) => {
  brush.fillStyle = '#000';
  brush.fillRect(0, 0, 128, 64);
  brush.fillStyle = '#fff';
  for (let column = 0; column < 4; column++) {
    for (const top of [12, 38]) brush.fillRect(8 + column * 30, top, 22, 14);
  }
});
const wood = new THREE.MeshStandardMaterial({ color: '#1a1210', roughness: 0.8, emissive: '#ff9d45', emissiveIntensity: 2.4, emissiveMap: windows });
const tile = new THREE.MeshStandardMaterial({ color: '#141827', roughness: 0.5, metalness: 0.2 });
const bronze = new THREE.MeshStandardMaterial({ color: '#6b5a3a', roughness: 0.4, metalness: 0.8 });
const pagoda = new THREE.Group();
let level = 0;
[6.2, 5.6, 5, 4.4, 3.8].forEach((width, tier) => {
  const body = new THREE.Mesh(new THREE.BoxGeometry(width, 2.1, width), wood);
  body.position.y = level + 1.05;
  const eave = new THREE.Mesh((roof((width / 2 + 1.15) * Math.SQRT2, 1.9 - tier * 0.1)), tile);
  eave.position.y = level + 2.1;
  pagoda.add(body, eave);
  level += 2.85;
});
const apex = level + 0.75;
const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.13, 3.2, 8), bronze);
spire.position.y = apex + 1.4;
pagoda.add(spire);
for (let ring = 0; ring < 5; ring++) {
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.44 - ring * 0.06, 0.05, 6, 20), bronze);
  hoop.rotation.x = Math.PI / 2;
  hoop.position.y = apex + 0.5 + ring * 0.45;
  pagoda.add(hoop);
}
pagoda.position.y = 1.4;
pagoda.scale.setScalar(0.8);
scene.add(pagoda);

// Stone lanterns along the approach, each with an additive halo and a pool of light.
const lampStone = new THREE.MeshStandardMaterial({ color: '#2b3044', roughness: 0.95 });
const lamp = new THREE.MeshStandardMaterial({ color: '#ffd9a0', emissive: '#ff9a3c', emissiveIntensity: 2.8 });
const pool = new THREE.MeshBasicMaterial({ map: glow, color: '#ff8a3a', transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false });
for (const z of [12, 19, 26, 33]) {
  for (const x of [-2.8, 2.8]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.1, 0.5), lampStone);
    post.position.set(x, 0.55, z);
    const light = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.6, 0.72), lamp);
    light.position.set(x, 1.4, z);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.42, 4), lampStone);
    cap.position.set(x, 1.91, z);
    cap.rotation.y = Math.PI / 4;
    const aura = halo('#ff9a3c', 3.6);
    aura.position.set(x, 1.4, z);
    scene.add(post, light, cap, aura);
  }
  const wash = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), pool);
  wash.rotation.x = -Math.PI / 2;
  wash.position.set(0, 0.13, z);
  scene.add(wash);
}

// Pines: three stacked cones on a trunk, instanced, kept clear of the path and the pagoda.
const trees = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 7), new THREE.MeshStandardMaterial({ color: '#0f2a2b', roughness: 1, flatShading: true }), 120);
const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.18, 1, 6), new THREE.MeshStandardMaterial({ color: '#1a1210', roughness: 1 }), 40);
const dummy = new THREE.Object3D();
const place = (mesh, index, x, y, z, width, height) => {
  dummy.position.set(x, y, z);
  dummy.scale.set(width, height, width);
  dummy.rotation.y = random() * Math.PI;
  dummy.updateMatrix();
  mesh.setMatrixAt(index, dummy.matrix);
};
for (let i = 0; i < 40; i++) {
  const z = -40 + random() * 100;
  const clearance = Math.abs(z) < 10 ? 10 : z > 4 ? 9 : 7;
  const x = (i % 2 ? 1 : -1) * (clearance + random() * 40);
  const height = 5 + random() * 6;
  place(trunks, i, x, height * 0.25, z, 1, height * 0.5);
  [0.3, 0.58, 0.84].forEach((lift, layer) => place(trees, i * 3 + layer, x, height * lift, z, 2.8 - layer * 0.75, height * 0.5));
}
scene.add(trees, trunks);

scene.add(new THREE.HemisphereLight('#33427f', '#05060c', 1.1));
const moonLight = new THREE.DirectionalLight('#a9bdff', 1.4);
moonLight.position.set(-40, 60, -30);
scene.add(moonLight, new THREE.PointLight('#ffa95a', 90, 40, 2).translateY(4).translateZ(9));

// Progress lives on a plain object so ScrollTrigger can scrub it like any other value.
const move = { progress: 0 };
gsap
  .timeline({ scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB } })
  .to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

const cameraPath = new THREE.CatmullRomCurve3(CAMERA_STOPS.map((stop) => new THREE.Vector3(...stop)), false, 'centripetal');
const targetPath = new THREE.CatmullRomCurve3(TARGET_STOPS.map((stop) => new THREE.Vector3(...stop)), false, 'centripetal');
const look = new THREE.Vector3();
const right = new THREE.Vector3();

// Three incommensurate sines per channel: the slow one drifts, the fast ones tremble.
const wobble = (time, seed, a, b, c) => Math.sin(time * a + seed) * 0.62 + Math.sin(time * b + seed * 2.3) * 0.27 + Math.sin(time * c + seed * 4.1) * 0.11;

const history = new Float32Array(150);
let cursor = 0;
let last = 0;
let pace = 0;
const clock = new THREE.Clock();

renderer.setAnimationLoop((time) => {
  const delta = Math.min(clock.getDelta(), 0.1);
  const seconds = time / 1000;

  // The base move, then the shake on top of it. Its amplitude follows the speed of the move,
  // so a settled camera only breathes while a travelling one is rough.
  pace += (THREE.MathUtils.clamp((Math.abs(move.progress - last) / Math.max(delta, 0.001)) * 2.2, 0, 1) - pace) * Math.min(1, delta * 5);
  last = move.progress;
  const amplitude = 1 + GAIN * pace;
  cameraPath.getPointAt(move.progress, camera.position);
  targetPath.getPointAt(move.progress, look);
  camera.lookAt(look);
  camera.position.x += wobble(seconds, 1.3, 0.9, 2.1, 4.7) * SWAY * amplitude;
  camera.position.y += wobble(seconds, 4.1, 1.2, 2.7, 5.3) * SWAY * amplitude;
  camera.rotateY(wobble(seconds, 2.2, 0.7, 1.9, 4.1) * TREMBLE * 0.6 * amplitude);
  camera.rotateX(wobble(seconds, 5.6, 1.1, 2.4, 5.9) * TREMBLE * 0.5 * amplitude);
  camera.rotateZ(wobble(seconds, 0.4, 0.5, 1.6, 3.7) * TREMBLE * amplitude);

  // Read the roll back off the camera's right axis and plot its recent history.
  camera.updateMatrixWorld();
  right.setFromMatrixColumn(camera.matrixWorld, 0);
  const degrees = THREE.MathUtils.radToDeg(Math.atan2(right.y, Math.hypot(right.x, right.z)));
  history[cursor] = degrees;
  cursor = (cursor + 1) % history.length;
  plot.clearRect(0, 0, hud.trace.width, hud.trace.height);
  plot.strokeStyle = '#ff9d4a';
  plot.lineWidth = 1.5;
  plot.beginPath();
  for (let i = 0; i < history.length; i++) {
    const x = (i / (history.length - 1)) * hud.trace.width;
    const y = hud.trace.height / 2 - (history[(cursor + i) % history.length] / 7) * hud.trace.height * 0.9;
    i ? plot.lineTo(x, y) : plot.moveTo(x, y);
  }
  plot.stroke();
  hud.roll.textContent = `${degrees >= 0 ? '+' : '-'}${Math.abs(degrees).toFixed(1)}°`;
  hud.level.style.transform = `rotate(${-degrees}deg)`;
  hud.timecode.textContent = [seconds / 3600, seconds / 60, seconds, (seconds % 1) * 24]
    .map((unit) => String(Math.floor(unit) % 60).padStart(2, '0'))
    .join(':');

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
