/**
 * 3D ring visualiser. Two rings of instanced bars surround a metal disc; each bar's height
 * comes from a layered sine field, so the ring breathes like a spectrum. The whole ring
 * rotates slowly and the play toggle tweens the amplitude between an idle shimmer and a
 * full pulse, with a beat light synced to the low sine. three.js, software-render budget.
 */
import * as THREE from 'three';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BARS_INNER = 64; // bars on the inner ring
const BARS_OUTER = 48; // bars on the outer ring
const RING_INNER = 3.3; // inner ring radius
const RING_OUTER = 4.6; // outer ring radius
const SPIN = 0.22; // radians per second the ring rotates
const BAR_BASE = 0.22; // resting bar height
const BAR_RANGE = 2.3; // extra height at full amplitude
const AMP_IDLE = 0.16; // amplitude while paused
const AMP_LIVE = 1.0; // amplitude while playing
const PULSE_RATE = 5.2; // rad/s of the beat pulse
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const toggleBtn = document.querySelector('[data-toggle]');
const elapsedEl = document.querySelector('[data-elapsed]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0a0b0f');
scene.fog = new THREE.Fog('#0a0b0f', 10, 19);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 4.6, 9.6);
camera.lookAt(0, 0.7, 0);

scene.add(new THREE.AmbientLight(0x8fa3c0, 0.5));
const keyLight = new THREE.PointLight(0x57e6c8, 60, 30, 2);
keyLight.position.set(-6, 6.5, 5);
scene.add(keyLight);
const fillLight = new THREE.PointLight(0xff6ec7, 36, 26, 2);
fillLight.position.set(6.5, 2.5, 6);
scene.add(fillLight);

const group = new THREE.Group();
scene.add(group);

const disc = new THREE.Mesh(
  new THREE.CylinderGeometry(2.3, 2.42, 0.24, 64),
  new THREE.MeshStandardMaterial({ color: 0x161a22, metalness: 0.6, roughness: 0.35 })
);
disc.position.y = -0.12;
group.add(disc);

const rim = new THREE.Mesh(
  new THREE.TorusGeometry(2.32, 0.022, 8, 128),
  new THREE.MeshBasicMaterial({ color: 0x57e6c8, transparent: true, opacity: 0.85 })
);
rim.rotation.x = -Math.PI / 2;
rim.position.y = 0.01;
group.add(rim);

const hubDot = new THREE.Mesh(
  new THREE.CylinderGeometry(0.4, 0.4, 0.3, 32),
  new THREE.MeshStandardMaterial({ color: 0x57e6c8, emissive: 0x1c8f78, metalness: 0.2, roughness: 0.5 })
);
hubDot.position.y = 0.03;
group.add(hubDot);

const COUNT = BARS_INNER + BARS_OUTER;
const bars = new THREE.InstancedMesh(
  new THREE.BoxGeometry(0.15, 1, 0.15),
  new THREE.MeshBasicMaterial({ color: 0xffffff }),
  COUNT
);
const radii = new Float32Array(COUNT);
const angles = new Float32Array(COUNT);
const seeds = new Float32Array(COUNT);
const color = new THREE.Color();
for (let i = 0; i < COUNT; i++) {
  const inner = i < BARS_INNER;
  radii[i] = inner ? RING_INNER : RING_OUTER;
  angles[i] = ((inner ? i : i - BARS_INNER) / (inner ? BARS_INNER : BARS_OUTER)) * Math.PI * 2;
  seeds[i] = (i * 0.618) % 6.283;
  color.setHSL((0.46 + (i / COUNT) * 0.38) % 1, 0.7, 0.56);
  bars.setColorAt(i, color);
}
group.add(bars);

const dummy = new THREE.Object3D();
const state = { amp: AMP_IDLE, playing: false, elapsed: 0, lastSec: -1 };
const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const TOTAL = 520; // 8:40

function updateBars(t) {
  const pulse = state.playing ? 1 + 0.09 * Math.sin(t * PULSE_RATE) : 1;
  for (let i = 0; i < COUNT; i++) {
    const a = angles[i];
    const s = seeds[i];
    const p = 0.5 + 0.5 * Math.sin(a * 3 + t * 2.6 + s);
    const q = 0.5 + 0.5 * Math.sin(s * 9.4 - t * 1.3 + Math.sin(t * 0.6 + s * 2) * 1.2);
    const f = Math.pow(p * q, 1.35);
    const h = BAR_BASE + state.amp * pulse * BAR_RANGE * f;
    dummy.position.set(Math.cos(a) * radii[i], h / 2 - 0.12, Math.sin(a) * radii[i]);
    dummy.scale.set(1, h, 1);
    dummy.updateMatrix();
    bars.setMatrixAt(i, dummy.matrix);
  }
  bars.instanceMatrix.needsUpdate = true;
}

renderer.setAnimationLoop((now) => {
  const t = now / 1000;
  const last = state.last || now;
  const dt = Math.min(0.25, (now - last) / 1000);
  state.last = now;
  if (state.playing) {
    state.elapsed += dt;
    if (state.elapsed >= TOTAL) state.elapsed -= TOTAL;
    const sec = Math.floor(state.elapsed);
    if (sec !== state.lastSec) {
      state.lastSec = sec;
      elapsedEl.textContent = `${fmt(state.elapsed)} / ${fmt(TOTAL)}`;
    }
  }
  group.rotation.y = t * SPIN;
  disc.rotation.y = -t * 0.06;
  keyLight.intensity = 46 + state.amp * 46 * Math.abs(Math.sin(t * PULSE_RATE));
  updateBars(t);
  renderer.render(scene, camera);
});
renderer.render(scene, camera);

toggleBtn.addEventListener('click', () => {
  state.playing = !state.playing;
  toggleBtn.classList.toggle('is-playing', state.playing);
  toggleBtn.setAttribute('aria-label', state.playing ? 'Pause the set' : 'Play the set');
  gsap.to(state, { amp: state.playing ? AMP_LIVE : AMP_IDLE, duration: 1.2, ease: 'power2.out' });
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
