/**
 * Elevator shaft ascent. Scroll scrubs the ride: a caged camera climbs a concrete shaft
 * while floor badges and strip lights whip past. Velocity comes from the scrubbed progress,
 * and one vertical smear pass stretches the frame by that speed, so the whoosh exists only
 * while the lift is moving and every stop reads sharp.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 2;          // seconds of lag: the ride keeps moving after the jump lands
const FLOOR_COUNT = 8;
const FLOOR_HEIGHT = 7.2; // metres between slabs
const BLUR_GAIN = 9;      // how fast velocity saturates the smear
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
scene.fog = new THREE.FogExp2('#08090c', 0.03);
const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 120);

const START_Y = 2.6;
const TOP_Y = START_Y + (FLOOR_COUNT - 1) * FLOOR_HEIGHT - 3.1;

// Concrete: panels with seams, speckle and stain streaks.
function concreteTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#8d8a84';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const v = (105 + Math.random() * 45) | 0;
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
const wallMat = new THREE.MeshStandardMaterial({ map: concrete, roughness: 0.95 });
const wallGeo = new THREE.PlaneGeometry(6, 66);
[[-3, 30, 0, Math.PI / 2], [3, 30, 0, -Math.PI / 2], [0, 30, -3, 0], [0, 30, 3, Math.PI]].forEach(([x, y, z, ry]) => {
  const wall = new THREE.Mesh(wallGeo, wallMat);
  wall.position.set(x, y, z);
  wall.rotation.y = ry;
  scene.add(wall);
});

const slabMat = new THREE.MeshStandardMaterial({ color: 0x5f5c56, roughness: 0.9 });
const slabGeo = new THREE.BoxGeometry(6.3, 0.42, 6.3);
const stripGeo = new THREE.BoxGeometry(5.2, 0.06, 0.14);
const stripMat = new THREE.MeshBasicMaterial({ color: 0xffe2b0 });
const roof = new THREE.Mesh(new THREE.BoxGeometry(6.3, 0.5, 6.3), slabMat);
roof.position.set(0, FLOOR_COUNT * FLOOR_HEIGHT + 0.4, 0);
scene.add(roof);
scene.add(new THREE.Mesh(slabGeo, slabMat)); // ground slab

// A painted badge per floor on the right-hand wall.
const badgeRedraws = [];
function makeBadge(index) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const draw = () => {
    const g = c.getContext('2d');
    g.clearRect(0, 0, 256, 128);
    g.fillStyle = '#ded8cc';
    g.beginPath();
    g.roundRect(6, 6, 244, 116, 10);
    g.fill();
    g.strokeStyle = '#3a352c';
    g.lineWidth = 4;
    g.stroke();
    g.fillStyle = '#241f18';
    g.font = '700 64px Inter, sans-serif';
    g.fillText(String(index + 1).padStart(2, '0'), 26, 86);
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
  mesh.position.set(2.94, START_Y + index * FLOOR_HEIGHT + 2.1, -0.4);
  mesh.rotation.y = -Math.PI / 2;
  scene.add(mesh);
}
for (let i = 0; i < FLOOR_COUNT; i++) makeBadge(i);
document.fonts.ready.then(() => badgeRedraws.forEach((draw) => draw()));
// strip light ahead of the cage at every slab edge
for (let i = 0; i <= FLOOR_COUNT; i++) {
  const strip = new THREE.Mesh(stripGeo, stripMat);
  strip.position.set(0, i * FLOOR_HEIGHT + 0.5, -2.82);
  scene.add(strip);
}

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
const lamp = new THREE.PointLight(0xffe4b8, 16, 16, 2);
lamp.position.set(0, 2.35, 0);
cage.add(lamp);
scene.add(cage);
scene.add(new THREE.AmbientLight(0x39404e, 0.5));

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
      col *= 0.68 + 0.32 * vig;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
})));

const move = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const index = Math.min(FLOOR_COUNT - 1, Math.round(self.progress * (FLOOR_COUNT - 1)));
      levelEl.textContent = LEVEL_NAMES[index];
      altEl.textContent = `${(START_Y + self.progress * (TOP_Y - START_Y)).toFixed(1).padStart(5, '0')}M`;
    },
  },
});
timeline.to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

let lastP = 0;
let lastNow = 0;
let velSm = 0;
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.1, (now - lastNow) / 1000 || 0.016);
  lastNow = now;
  const p = move.progress;
  const vel = (p - lastP) / dt;
  lastP = p;
  velSm += (vel - velSm) * Math.min(1, dt * 6);
  const uVel = THREE.MathUtils.clamp(velSm * BLUR_GAIN, 0, 1);

  const camY = START_Y + p * (TOP_Y - START_Y);
  camera.position.set(0, camY + 1.75, 0.55);
  camera.lookAt(0, camY + 1.55, -6);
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
