/**
 * Elevator shaft ascent. Scroll scrubs the ride: a caged camera climbs a concrete shaft
 * while looking out through the cage at the shaft wall, so floor slabs, painted badges,
 * strip lights and guide rails whip past vertically. Velocity comes from the scrubbed
 * progress, and one vertical smear pass stretches the frame by that speed, so the whoosh
 * exists only while the lift is moving and every stop reads sharp.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.15;       // seconds of lag; keeps the ride moving after the jump lands
const FLOOR_COUNT = 8;
const FLOOR_HEIGHT = 7.2; // metres between slabs
const BLUR_GAIN = 1.4;    // how fast velocity saturates the smear
const SMEAR = 150;        // max smear travel in pixels
const LEVEL_NAMES = ['L1 · CONCOURSE', 'L2 · MEZZANINE', 'L3 · ARCHIVE', 'L4 · STUDIO', 'L5 · PRINT ROOM', 'L6 · GALLERY', 'L7 · PENTHOUSE', 'R · PLANT DECK'];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const levelEl = document.querySelector('[data-level]');
const altEl = document.querySelector('[data-alt]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(1);
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#08090c');
scene.fog = new THREE.FogExp2('#08090c', 0.022);
const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 120);

const START_Y = 3.2; // cage floor height at progress 0
const TRAVEL = (FLOOR_COUNT - 1) * FLOOR_HEIGHT;
const EYE = 1.6; // eye height above the cage floor
const BADGE_BASE = START_Y + EYE; // badge centres sit at eye height per floor

// Concrete: panels with seams, speckle and stain streaks.
function concreteTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#96938c';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const v = (110 + Math.random() * 50) | 0;
    g.fillStyle = `rgba(${v},${v},${v - 5},${0.1 + Math.random() * 0.18})`;
    g.fillRect(Math.random() * 256, Math.random() * 256, 1.8, 1.8);
  }
  for (let i = 0; i < 6; i++) {
    const x = Math.random() * 256;
    const w = 4 + Math.random() * 12;
    g.fillStyle = `rgba(52,50,46,${0.08 + Math.random() * 0.1})`;
    g.fillRect(x, Math.random() * 60, w, 120 + Math.random() * 120);
  }
  g.strokeStyle = 'rgba(40,38,34,0.55)';
  g.lineWidth = 3;
  g.strokeRect(1.5, 1.5, 253, 253);
  g.strokeStyle = 'rgba(255,255,255,0.09)';
  g.lineWidth = 1;
  g.strokeRect(6.5, 6.5, 243, 243);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const concrete = concreteTexture();
concrete.repeat.set(2, 10);
const wallMat = new THREE.MeshStandardMaterial({ map: concrete, roughness: 0.92 });
const wallGeo = new THREE.PlaneGeometry(6, 66);
[[-3, 30, 0, Math.PI / 2], [3, 30, 0, -Math.PI / 2], [0, 30, -3, 0], [0, 30, 3, Math.PI]].forEach(([x, y, z, ry]) => {
  const wall = new THREE.Mesh(wallGeo, wallMat);
  wall.position.set(x, y, z);
  wall.rotation.y = ry;
  scene.add(wall);
});

const slabMat = new THREE.MeshStandardMaterial({ color: 0x6b6862, roughness: 0.9 });
const slabGeo = new THREE.BoxGeometry(6.3, 0.42, 6.3);
const roof = new THREE.Mesh(new THREE.BoxGeometry(6.3, 0.5, 6.3), slabMat);
roof.position.set(0, FLOOR_COUNT * FLOOR_HEIGHT + 0.4, 0);
scene.add(roof);
scene.add(new THREE.Mesh(slabGeo, slabMat)); // ground slab
for (let k = 1; k < FLOOR_COUNT; k++) {
  const slab = new THREE.Mesh(slabGeo, slabMat);
  slab.position.set(0, k * FLOOR_HEIGHT, 0);
  scene.add(slab);
}

const stripMat = new THREE.MeshBasicMaterial({ color: 0xffe2b0 });
const stripGeo = new THREE.BoxGeometry(0.14, 0.06, 4.6);
for (let k = 1; k <= FLOOR_COUNT; k++) {
  const strip = new THREE.Mesh(stripGeo, stripMat);
  strip.position.set(2.88, k * FLOOR_HEIGHT - 0.5, 0);
  scene.add(strip);
}

// Guide rails and conduits on the viewed wall: strong vertical cues whipping past.
// They hug the shaft corners so they never cross the copy column or the badges.
const railMat = new THREE.MeshStandardMaterial({ color: 0x3d3f45, roughness: 0.45, metalness: 0.6 });
[-2.55, 2.55].forEach((z) => {
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 64, 0.18), railMat);
  rail.position.set(2.7, 31, z);
  scene.add(rail);
});
const pipeMat = new THREE.MeshStandardMaterial({ color: 0x4d5348, roughness: 0.55, metalness: 0.4 });
[-2.45, 2.4].forEach((z) => {
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 62, 10), pipeMat);
  pipe.position.set(2.82, 31, z);
  scene.add(pipe);
});

// An orange looping cable between the conduits, mid-shaft: a colour accent the
// between-floors stops can hold on to. Its sweep stays in the frame's right half.
const hoseCurve = new THREE.QuadraticBezierCurve3(
  new THREE.Vector3(2.86, BADGE_BASE + 3.3 * FLOOR_HEIGHT, -0.6),
  new THREE.Vector3(2.62, BADGE_BASE + 3.5 * FLOOR_HEIGHT, 0.5),
  new THREE.Vector3(2.86, BADGE_BASE + 3.7 * FLOOR_HEIGHT, 1.5)
);
const hose = new THREE.Mesh(
  new THREE.TubeGeometry(hoseCurve, 32, 0.05, 8),
  new THREE.MeshStandardMaterial({ color: 0xb8622a, roughness: 0.6 })
);
scene.add(hose);

// A painted badge per floor on the viewed wall, plus a big stencilled storey number.
const badgeRedraws = [];
function makeBadge(index) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const draw = () => {
    const g = c.getContext('2d');
    g.clearRect(0, 0, 256, 128);
    g.fillStyle = '#e3ddd1';
    g.beginPath();
    g.roundRect(6, 6, 244, 116, 10);
    g.fill();
    g.strokeStyle = '#3a352c';
    g.lineWidth = 4;
    g.stroke();
    g.fillStyle = '#241f18';
    g.font = '700 64px Inter, sans-serif';
    g.fillText(index === FLOOR_COUNT - 1 ? 'R' : String(index + 1).padStart(2, '0'), 26, 86);
    g.font = '600 17px Inter, sans-serif';
    const name = LEVEL_NAMES[index].split('·')[1].trim();
    g.fillText(name, 118, 58);
    g.fillStyle = '#8a6a44';
    g.fillText('SERVICE B', 118, 84);
  };
  draw();
  badgeRedraws.push(draw);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.85), new THREE.MeshBasicMaterial({ map: tex }));
  mesh.position.set(2.96, BADGE_BASE + index * FLOOR_HEIGHT, 0.6);
  mesh.rotation.y = -Math.PI / 2;
  scene.add(mesh);

  // stencilled numeral, directly on the concrete, above and right of the badge
  const s = document.createElement('canvas');
  s.width = 256;
  s.height = 128;
  const sg = s.getContext('2d');
  sg.fillStyle = 'rgba(30,27,22,0.4)';
  sg.font = '700 150px Inter, sans-serif';
  sg.fillText(index === FLOOR_COUNT - 1 ? 'R' : String(index + 1).padStart(2, '0'), 16, 124);
  const stex = new THREE.CanvasTexture(s);
  stex.colorSpace = THREE.SRGBColorSpace;
  const stencil = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.75), new THREE.MeshBasicMaterial({ map: stex, transparent: true }));
  stencil.position.set(2.97, BADGE_BASE + index * FLOOR_HEIGHT + 1.5, 1.55);
  stencil.rotation.y = -Math.PI / 2;
  scene.add(stencil);
}
for (let i = 0; i < FLOOR_COUNT; i++) makeBadge(i);
document.fonts.ready.then(() => badgeRedraws.forEach((draw) => draw()));

// The plant deck gets a hazard-striped band so the top of the ride reads differently.
(function hazardBand() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#c8a03a';
  g.fillRect(0, 0, 256, 64);
  g.fillStyle = '#26221a';
  for (let x = -64; x < 300; x += 64) {
    g.beginPath();
    g.moveTo(x, 64);
    g.lineTo(x + 32, 0);
    g.lineTo(x + 64, 0);
    g.lineTo(x + 32, 64);
    g.closePath();
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.x = 2;
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.55), new THREE.MeshBasicMaterial({ map: tex }));
  mesh.position.set(2.95, BADGE_BASE + (FLOOR_COUNT - 1) * FLOOR_HEIGHT - 1.15, 1.2);
  mesh.rotation.y = -Math.PI / 2;
  scene.add(mesh);
})();

// The cage around the camera: corner posts, rails, a ceiling and its lamp.
const cage = new THREE.Group();
const barMat = new THREE.MeshStandardMaterial({ color: 0x2e2b27, roughness: 0.5, metalness: 0.4 });
[[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]].forEach(([x, z]) => {
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.7, 0.1), barMat);
  post.position.set(x, 1.35, z);
  cage.add(post);
});
[[0, -1.5, 3.1, 0], [0, 1.5, 3.1, 0], [-1.5, 0, 3.1, Math.PI / 2], [1.5, 0, 3.1, Math.PI / 2]].forEach(([x, z, len, ry]) => {
  const rail = new THREE.Mesh(new THREE.BoxGeometry(ry ? 0.08 : len, 0.08, ry ? len : 0.08), barMat);
  rail.position.set(x, 2.7, z);
  cage.add(rail);
  const waist = new THREE.Mesh(new THREE.BoxGeometry(ry ? 0.06 : len, 0.06, ry ? len : 0.06), barMat);
  waist.position.set(x, 0.95, z);
  cage.add(waist);
});
const ceiling = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.09, 3.2), barMat);
ceiling.position.y = 2.78;
cage.add(ceiling);
const lampPanel = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ color: 0xfff0d0 }));
lampPanel.rotation.x = Math.PI / 2;
lampPanel.position.y = 2.7;
cage.add(lampPanel);
const lamp = new THREE.PointLight(0xffe4b8, 30, 18, 2);
lamp.position.set(0, 2.3, 0);
cage.add(lamp);
scene.add(cage);
scene.add(new THREE.AmbientLight(0x454c5c, 0.6));
scene.add(new THREE.HemisphereLight(0x8a93a8, 0x54483a, 0.5));

// Velocity-driven vertical smear: one pass over the scene target.
function makeRT() {
  return new THREE.WebGLRenderTarget(
    Math.max(2, Math.round(window.innerWidth * 0.85)),
    Math.max(2, Math.round(window.innerHeight * 0.85)),
  );
}
let rt = makeRT();
const uniforms = {
  tScene: { value: rt.texture },
  uTexel: { value: new THREE.Vector2(1 / rt.width, 1 / rt.height) },
  uVel: { value: 0 },
  uSmear: { value: SMEAR },
};
const post = new THREE.Scene();
const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
post.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D tScene;
    uniform vec2 uTexel;
    uniform float uVel;
    uniform float uSmear;

    void main() {
      vec3 base = pow(texture2D(tScene, vUv).rgb, vec3(0.4545));
      vec3 blur = base;
      float wsum = 1.0;
      for (int i = 1; i <= 6; i++) {
        float t = float(i) / 6.0;
        float off = t * t * uVel * uSmear * uTexel.y;
        float w = 1.0 - t * 0.55;
        blur += (pow(texture2D(tScene, vUv + vec2(0.0, off)).rgb, vec3(0.4545))
               + pow(texture2D(tScene, vUv - vec2(0.0, off)).rgb, vec3(0.4545))) * w;
        wsum += 2.0 * w;
      }
      blur /= wsum;
      vec3 col = mix(base, blur, clamp(uVel * 1.15, 0.0, 1.0));
      col *= vec3(0.98, 0.99, 1.05); // cool the grade slightly
      float vig = 1.0 - smoothstep(0.45, 0.95, length((vUv - 0.5) * vec2(1.2, 1.0)));
      col *= 0.72 + 0.28 * vig;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
})));

const move = { progress: 0 };
gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: true,
    onUpdate(self) {
      move.progress = self.progress;
      const index = Math.min(FLOOR_COUNT - 1, Math.round(self.progress * (FLOOR_COUNT - 1)));
      levelEl.textContent = LEVEL_NAMES[index];
      altEl.textContent = `${(START_Y + self.progress * TRAVEL).toFixed(1).padStart(5, '0')}M`;
    },
  },
});

let cam = 0;
let motion = 0;
let lastNow = 0;
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.1, (now - lastNow) / 1000 || 0.016);
  lastNow = now;
  // Exponential catch-up: fast start, smooth landing inside the settle window.
  const velInst = ((move.progress - cam) * (1 - Math.exp(-dt / SCRUB))) / dt;
  cam += (move.progress - cam) * (1 - Math.exp(-dt / SCRUB));
  // The smear remembers recent motion a little longer than the position lag,
  // so stills keep a trace of the whoosh while staying legible.
  motion = Math.max(motion * Math.exp(-dt * 1.8), Math.min(1, Math.abs(velInst) * BLUR_GAIN));
  const uVel = motion;

  const camY = START_Y + cam * TRAVEL;
  const eye = camY + EYE + Math.sin(now * 0.0022) * 0.02 * uVel;
  camera.position.set(0.45, eye, 0.25);
  camera.lookAt(3.4, camY + EYE - 0.03, -0.3);
  camera.rotateZ(-uVel * 0.02 + Math.sin(now * 0.0004) * 0.004);
  camera.fov = 58 + uVel * 6;
  camera.updateProjectionMatrix();
  cage.position.y = camY;
  uniforms.uVel.value = uVel;

  renderer.setRenderTarget(rt);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.render(post, postCam);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  rt.dispose();
  rt = makeRT();
  uniforms.tScene.value = rt.texture;
  uniforms.uTexel.value.set(1 / rt.width, 1 / rt.height);
});
