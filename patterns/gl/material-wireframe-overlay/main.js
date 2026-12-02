/**
 * Wireframe overlay. The solid and the wireframe share one geometry; the solid carries a
 * polygon offset so the lines sit cleanly on top instead of z-fighting. Pointer proximity
 * drives the overlay from a whisper to full inspect strength and tints the lines toward the
 * accent colour, while the form keeps a slow turntable spin so the page never sits still.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const WIRE_IDLE = 0.18; // overlay opacity when the pointer is away
const WIRE_HOVER = 1; // overlay opacity while inspected
const HOVER_RADIUS = 0.62; // NDC distance from the form's centre that counts as a hover
const SPIN = 0.28; // idle turntable speed, radians per second
const TILT_RANGE = 0.32; // how far the pointer can tilt the form, radians
const BOB = 0.07; // idle vertical drift, metres
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const wireReadout = document.querySelector('[data-wire]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#f2efe8');

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.35, 6.4);
camera.lookAt(0, 0, 0);

const geometry = new THREE.TorusKnotGeometry(1.42, 0.46, 220, 36);

const solid = new THREE.Mesh(
  geometry,
  new THREE.MeshStandardMaterial({
    color: '#e9e4da',
    roughness: 0.34,
    metalness: 0.06,
    polygonOffset: true,
    polygonOffsetFactor: 1.5,
    polygonOffsetUnits: 1.5,
  })
);
scene.add(solid);

const INK = new THREE.Color('#26282e');
const ACCENT = new THREE.Color('#d8471e');
const wireMaterial = new THREE.MeshBasicMaterial({
  color: INK.clone(),
  wireframe: true,
  transparent: true,
  opacity: WIRE_IDLE,
});
const wire = new THREE.Mesh(geometry, wireMaterial);
wire.scale.setScalar(1.002);
scene.add(wire);

// Soft contact shadow so the form sits on the paper backdrop instead of floating in it.
const shadowCanvas = document.createElement('canvas');
shadowCanvas.width = shadowCanvas.height = 128;
const shadowCtx = shadowCanvas.getContext('2d');
const shade = shadowCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
shade.addColorStop(0, 'rgba(31, 30, 28, 0.4)');
shade.addColorStop(1, 'rgba(31, 30, 28, 0)');
shadowCtx.fillStyle = shade;
shadowCtx.fillRect(0, 0, 128, 128);
const shadow = new THREE.Mesh(
  new THREE.PlaneGeometry(5.6, 5.6),
  new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false })
);
shadow.rotation.x = -Math.PI / 2;
shadow.position.y = -2.55;
scene.add(shadow);

scene.add(new THREE.HemisphereLight('#ffffff', '#cfc8ba', 1.05));
const key = new THREE.DirectionalLight('#fff6e8', 2.1);
key.position.set(4.5, 6, 5);
scene.add(key);
const fill = new THREE.DirectionalLight('#dfe7f0', 0.7);
fill.position.set(-5, 2.5, -3);
scene.add(fill);

// Pointer state: NDC position, plus eased overlay strength and tilt.
const pointer = { x: 0, y: 0, active: false };
const state = { wire: WIRE_IDLE, tiltX: 0, tiltY: 0 };
const ease = (current, target, dt, rate) => current + (target - current) * (1 - Math.exp(-rate * dt));

const clock = { last: performance.now() / 1000, t: 0 };
renderer.setAnimationLoop(() => {
  const now = performance.now() / 1000;
  const dt = Math.min(0.1, now - clock.last);
  clock.last = now;
  clock.t += dt;

  const hovered = pointer.active && Math.hypot(pointer.x, pointer.y) < HOVER_RADIUS;
  state.wire = ease(state.wire, hovered ? WIRE_HOVER : WIRE_IDLE, dt, 7);
  state.tiltX = ease(state.tiltX, pointer.active ? -pointer.y * TILT_RANGE : 0, dt, 5);
  state.tiltY = ease(state.tiltY, pointer.active ? pointer.x * TILT_RANGE : 0, dt, 5);

  const lift = (state.wire - WIRE_IDLE) / (WIRE_HOVER - WIRE_IDLE);
  wireMaterial.opacity = state.wire;
  wireMaterial.color.copy(INK).lerp(ACCENT, lift);

  solid.rotation.y = clock.t * SPIN + state.tiltY;
  solid.rotation.x = Math.sin(clock.t * 0.6) * 0.14 + state.tiltX;
  solid.position.y = Math.sin(clock.t * 0.9) * BOB;
  wire.rotation.copy(solid.rotation);
  wire.position.copy(solid.position);

  const share = `${Math.round(state.wire * 100)}%`;
  if (wireReadout.textContent !== share) wireReadout.textContent = share;

  renderer.render(scene, camera);
});

const trackPointer = (event) => {
  pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -((event.clientY / window.innerHeight) * 2 - 1);
  pointer.active = true;
};
window.addEventListener('pointermove', trackPointer);
window.addEventListener('mousemove', trackPointer);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
