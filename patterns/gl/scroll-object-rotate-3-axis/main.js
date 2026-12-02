/**
 * Multi-axis object rotation, scrubbed by scroll. One timeline keys rotation.x, rotation.y
 * and rotation.z of the probe to three separate journeys over the same 0..1 range — each
 * with its own total turns and easing — while a gimbal ring counter-rotates on x. A small
 * orthographic axis triad rendered in the corner mirrors the live orientation.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the pose lags behind the scroll
const TURNS = { x: 0.4, y: 1, z: -0.18 }; // revolutions per axis across the scroll
const EASE_X = 'sine.inOut';
const EASE_Y = 'none';
const EASE_Z = 'sine.inOut';
const GIMBAL_TURNS = -0.6; // gimbal revolutions on x (negative = counter-rotation)
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readouts = {
  x: document.querySelector('[data-ax-x]'),
  y: document.querySelector('[data-ax-y]'),
  z: document.querySelector('[data-ax-z]'),
};
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.autoClear = false;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0e0f12');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 3.1, 9.2);
camera.lookAt(0, 2.5, 0);

// Floor pool and contact shadow.
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(28, 48),
  new THREE.MeshStandardMaterial({ color: 0x121317, roughness: 0.9, metalness: 0.1 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);
const shadowCanvas = document.createElement('canvas');
shadowCanvas.width = 128;
shadowCanvas.height = 128;
const shadowCtx = shadowCanvas.getContext('2d');
const shadowGradient = shadowCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
shadowGradient.addColorStop(0, 'rgba(0, 0, 0, 0.6)');
shadowGradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
shadowCtx.fillStyle = shadowGradient;
shadowCtx.fillRect(0, 0, 128, 128);
const shadow = new THREE.Mesh(
  new THREE.PlaneGeometry(8.5, 8.5),
  new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false })
);
shadow.rotation.x = -Math.PI / 2;
shadow.position.y = 0.02;
scene.add(shadow);

// The probe: steel knot outside, wire icosahedron mid, lit octahedron core.
const probe = new THREE.Group();
probe.position.set(0, 2.7, 0);
scene.add(probe);
const steel = new THREE.MeshStandardMaterial({ color: 0xc4c8d2, metalness: 0.9, roughness: 0.22 });
probe.add(new THREE.Mesh(new THREE.TorusKnotGeometry(1.5, 0.42, 240, 32), steel));
const wire = new THREE.LineSegments(
  new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(1.04, 1)),
  new THREE.LineBasicMaterial({ color: 0xff6b3d, transparent: true, opacity: 0.5 })
);
probe.add(wire);
const core = new THREE.Mesh(
  new THREE.OctahedronGeometry(0.52),
  new THREE.MeshStandardMaterial({ color: 0x1a1c22, emissive: 0xff5a1f, emissiveIntensity: 1.6, roughness: 0.3 })
);
probe.add(core);

// Gimbal ring, counter-rotating on x.
const gimbal = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.035, 8, 90), new THREE.MeshStandardMaterial({ color: 0x6a6f7a, metalness: 0.8, roughness: 0.4 }));
gimbal.position.copy(probe.position);
scene.add(gimbal);

scene.add(new THREE.DirectionalLight(0xffe3c0, 1.6).translateX(6).translateY(9).translateZ(6));
scene.add(new THREE.DirectionalLight(0x9db8ff, 1.1).translateX(-7).translateY(4).translateZ(-6));

// The scroll track: one spine value plus three same-length axis tweens, so progress maps
// across the full duration for every axis.
const state = { progress: 0 };
const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(state, { progress: 1 }, 0);
timeline.to(probe.rotation, { x: TURNS.x * Math.PI * 2, ease: EASE_X }, 0);
timeline.to(probe.rotation, { y: TURNS.y * Math.PI * 2, ease: EASE_Y }, 0);
timeline.to(probe.rotation, { z: TURNS.z * Math.PI * 2, ease: EASE_Z }, 0);

captions.forEach((caption, index) => {
  const stop = index / (captions.length - 1);
  const first = index === 0;
  const last = index === captions.length - 1;
  if (first) {
    // Standalone set: a timeline tween positioned at 0 still renders its start state
    // when the scrub sits exactly at 0, leaving the opening caption hidden in frame one.
    gsap.set(caption, { autoAlpha: 1, y: 0 });
  } else {
    timeline.fromTo(
      caption,
      { autoAlpha: 0, y: 24 },
      { autoAlpha: 1, y: 0, duration: 0.1, ease: 'power2.out' },
      stop - 0.12
    );
  }
  if (!last) timeline.to(caption, { autoAlpha: 0, y: -14, duration: 0.06, ease: 'power2.in' }, stop + 0.16);
});

// Corner triad: an orthographic overlay that mirrors the probe's orientation.
const gizmoScene = new THREE.Scene();
const gizmoCamera = new THREE.OrthographicCamera(-1.7, 1.7, 1.7, -1.7, 0.1, 10);
gizmoCamera.position.set(0, 0, 5);
const gizmoGroup = new THREE.Group();
gizmoScene.add(gizmoGroup);
[
  [new THREE.Vector3(1.15, 0, 0), 0xff5a5f],
  [new THREE.Vector3(0, 1.15, 0), 0x8ce99a],
  [new THREE.Vector3(0, 0, 1.15), 0x74a8ff],
].forEach(([end, color]) => {
  const line = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), end]),
    new THREE.LineBasicMaterial({ color })
  );
  gizmoGroup.add(line);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), new THREE.MeshBasicMaterial({ color }));
  tip.position.copy(end);
  gizmoGroup.add(tip);
});
const gizmoCenter = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), new THREE.MeshBasicMaterial({ color: 0xe8e9ec }));
gizmoScene.add(gizmoCenter);

const formatDegrees = (radians) => {
  const degrees = (((radians * 180) / Math.PI) % 360 + 360) % 360;
  return `${String(Math.round(degrees)).padStart(3, '0')}°`;
};

renderer.setAnimationLoop(() => {
  const p = state.progress;
  gimbal.rotation.x = p * GIMBAL_TURNS * Math.PI * 2;

  readouts.x.textContent = formatDegrees(probe.rotation.x);
  readouts.y.textContent = formatDegrees(probe.rotation.y);
  readouts.z.textContent = formatDegrees(probe.rotation.z);

  renderer.clear();
  renderer.render(scene, camera);
  gizmoGroup.rotation.copy(probe.rotation);
  renderer.clearDepth();
  const size = 110;
  renderer.setViewport(window.innerWidth - size - 26, 26, size, size);
  renderer.render(gizmoScene, gizmoCamera);
  renderer.setViewport(0, 0, window.innerWidth, window.innerHeight);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
