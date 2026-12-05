/**
 * Pendulum over a chasm. The camera hangs from a rope pivoted on a beam at the cliff edge.
 * Scroll scrubs the swing: amplitude ramps up like a pumped swing while the phase advances,
 * and at RELEASE_AT the rope unclips — the camera flies the rest of the scroll on a
 * ballistic arc computed from the release position and tangential velocity, then eases onto
 * the far ledge while the rope is left dangling from the beam. Everything is a pure
 * function of scroll progress, so scrubbing and captures are exact.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the swing lags behind the scroll
const ROPE_LENGTH = 6.5; // pivot to harness, world units
const MAX_ANGLE = 1.25; // full pumped amplitude, radians (~72°)
const SWINGS = 5.75; // swing periods across the whole scroll
const RAMP_END = 0.5; // progress where amplitude reaches MAX_ANGLE
const RELEASE_AT = 0.72; // progress where the rope unclips
const RELEASE_SPEED = 13; // tangential speed at release, units per tau
const GRAVITY = 14; // ballistic gravity in tau units
const PIVOT = new THREE.Vector3(-3.45, 8.8, 0);
const LAND_POINT = new THREE.Vector3(7.4, 9.3, 0);
const LAND_LOOK = new THREE.Vector3(14, 8.2, 0);
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const swingEl = document.querySelector('[data-swing]');
const stateEl = document.querySelector('[data-state]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const captions = [...document.querySelectorAll('[data-caption]')];

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#1b2030');
scene.fog = new THREE.FogExp2('#1b2030', 0.026);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 400);

const hemi = new THREE.HemisphereLight(0x39435c, 0x1c1410, 0.7);
scene.add(hemi);
const sunLight = new THREE.DirectionalLight(0xffb37a, 1.1);
sunLight.position.set(30, 6, -20);
scene.add(sunLight);
scene.add(new THREE.AmbientLight(0x2a2f40, 0.5));

const sun = new THREE.Mesh(new THREE.SphereGeometry(6.5, 24, 16), new THREE.MeshBasicMaterial({ color: 0xff9a4a, fog: false }));
sun.position.set(75, 8, -150);
scene.add(sun);

// --- Chasm: two stratified cliffs, a river far below, mist, and a few floating rocks -------------
const rockMat = (hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.95 });
function buildCliff(centerX, topWidth) {
  const group = new THREE.Group();
  const palette = [0x4a392f, 0x553f31, 0x3e2f27, 0x4c3a2e];
  const layers = 9;
  const layerH = 3.75;
  for (let i = 0; i < layers; i++) {
    const stratum = new THREE.Mesh(new THREE.BoxGeometry(topWidth - i * 0.4, layerH, 11), rockMat(palette[i % palette.length]));
    stratum.position.set(0, -25.6 + i * layerH + layerH / 2, 0);
    group.add(stratum);
  }
  const cap = new THREE.Mesh(new THREE.BoxGeometry(topWidth - layers * 0.4 + 0.5, 0.7, 11.6), rockMat(0x55603c));
  cap.position.y = -25.6 + layers * layerH + 0.35;
  group.add(cap);
  group.position.x = centerX;
  return group;
}
scene.add(buildCliff(-9.1, 8.6));
scene.add(buildCliff(10.2, 8.4));

const beam = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.26, 0.5), rockMat(0x5a4632));
beam.position.set(-5.1, 8.95, 0);
scene.add(beam);

const river = new THREE.Mesh(new THREE.PlaneGeometry(26, 13), new THREE.MeshBasicMaterial({ color: 0x1c4a55, fog: false }));
river.rotation.x = -Math.PI / 2;
river.position.set(0.6, -26, 0);
scene.add(river);

[[0.5, -6, 1.5, 0.8], [-1, -12, -2, 0.5], [3, -17, 2.5, 0.6]].forEach(([x, y, z, r]) => {
  const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), rockMat(0x3a2e26));
  rock.position.set(x, y, z);
  scene.add(rock);
});

const mistMats = [];
[[-9, 0.05], [-15, 0.07], [-21, 0.045]].forEach(([y, opacity]) => {
  const mat = new THREE.MeshBasicMaterial({
    color: 0x9fb4c4,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
  const mist = new THREE.Mesh(new THREE.PlaneGeometry(24, 12), mat);
  mist.rotation.x = -Math.PI / 2;
  mist.position.set(0.5, y, 0);
  mistMats.push(mat);
  scene.add(mist);
});

// --- Rope, harness and the dangle after release ---------------------------------------------------
const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 8), new THREE.MeshStandardMaterial({ color: 0xcaa46a, roughness: 0.8 }));
scene.add(rope);
const UP = new THREE.Vector3(0, 1, 0);

const dangleGeo = new THREE.BufferGeometry();
const danglePts = new Float32Array(12 * 3);
dangleGeo.setAttribute('position', new THREE.BufferAttribute(danglePts, 3));
const dangle = new THREE.Line(dangleGeo, new THREE.LineBasicMaterial({ color: 0xcaa46a }));
dangle.visible = false;
scene.add(dangle);

const harness = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 12), new THREE.MeshStandardMaterial({ color: 0x8d939e, metalness: 0.8, roughness: 0.4 }));
scene.add(harness);

// --- Swing and release maths ----------------------------------------------------------------------
const swingTheta = (p) => {
  // Asymmetric pump: theta stays on the chasm side of vertical so the camera never enters rock.
  const amp = MAX_ANGLE * THREE.MathUtils.smoothstep(p, 0.02, RAMP_END);
  return amp * (0.05 + 0.95 * (0.5 + 0.5 * Math.sin(p * Math.PI * 2 * SWINGS)));
};
const THETA_R = swingTheta(RELEASE_AT);
const RELEASE_POS = new THREE.Vector3(PIVOT.x + Math.sin(THETA_R) * ROPE_LENGTH, PIVOT.y - Math.cos(THETA_R) * ROPE_LENGTH, 0);
const RELEASE_VEL = new THREE.Vector3(Math.cos(THETA_R), Math.sin(THETA_R), 0).multiplyScalar(RELEASE_SPEED);

const pos = new THREE.Vector3();
const look = new THREE.Vector3();
const vel = new THREE.Vector3();
const ropeDir = new THREE.Vector3();

// --- Scroll rig ---------------------------------------------------------------------------------
gsap.set(captions[0], { autoAlpha: 1 });
gsap.set(captions.slice(1), { autoAlpha: 0 });

const state = { p: 0 };
const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(state, { p: 1 }, 0);
timeline.to(captions[0], { autoAlpha: 0, yPercent: -10, duration: 0.06, ease: 'power2.in' }, 0.24);
timeline.fromTo(
  captions[1],
  { autoAlpha: 0, yPercent: 12 },
  { autoAlpha: 1, yPercent: 0, duration: 0.06, ease: 'power2.out', immediateRender: false },
  0.56
);

// --- Frame loop ---------------------------------------------------------------------------------
renderer.setAnimationLoop((timeMs) => {
  const elapsed = timeMs / 1000;
  const p = state.p;
  let roll = 0;

  if (p < RELEASE_AT) {
    const theta = swingTheta(p);
    pos.set(PIVOT.x + Math.sin(theta) * ROPE_LENGTH, PIVOT.y - Math.cos(theta) * ROPE_LENGTH, 0);
    roll = theta * 0.5;
    look.set(pos.x + 3.6, pos.y - 0.6, 0);
    const deg = Math.round((theta * 180) / Math.PI);
    swingEl.textContent = (deg >= 0 ? '+' : '−') + String(Math.abs(deg)).padStart(3, '0') + '°';
    stateEl.textContent = 'TETHERED';
    rope.visible = true;
    dangle.visible = false;
    harness.visible = true;
    harness.position.copy(pos);
    ropeDir.subVectors(pos, PIVOT);
    const len = ropeDir.length();
    rope.scale.set(1, len, 1);
    rope.quaternion.setFromUnitVectors(UP, ropeDir.normalize());
    rope.position.copy(PIVOT).addScaledVector(ropeDir, len / 2);
  } else {
    const tau = (p - RELEASE_AT) / (1 - RELEASE_AT);
    pos.copy(RELEASE_POS).addScaledVector(RELEASE_VEL, tau);
    pos.y -= 0.5 * GRAVITY * tau * tau;
    const landBlend = THREE.MathUtils.smoothstep(tau, 0.86, 1);
    pos.lerp(LAND_POINT, landBlend);
    vel.copy(RELEASE_VEL);
    vel.y -= GRAVITY * tau;
    const speed = vel.length();
    roll = THREE.MathUtils.clamp(vel.y * 0.016, -0.3, 0.3) * (1 - landBlend);
    look.copy(pos).addScaledVector(vel.normalize(), 5).lerp(LAND_LOOK, landBlend);
    swingEl.textContent = 'AIRBORNE · ' + speed.toFixed(1).padStart(4, '0') + ' M/S';
    stateEl.textContent = 'FREE FLIGHT';
    rope.visible = false;
    dangle.visible = true;
    for (let k = 0; k < 12; k++) {
      danglePts[k * 3] = PIVOT.x + Math.sin(elapsed * 1.1 + k * 0.55) * 0.02 * k;
      danglePts[k * 3 + 1] = PIVOT.y - k * 0.42;
      danglePts[k * 3 + 2] = 0;
    }
    dangleGeo.attributes.position.needsUpdate = true;
    const shrink = 1 - THREE.MathUtils.smoothstep(tau, 0, 0.06);
    harness.visible = shrink > 0.01;
    harness.scale.setScalar(Math.max(0.001, shrink));
    harness.position.copy(RELEASE_POS);
  }

  camera.position.set(pos.x, pos.y, 2.7);
  camera.up.set(Math.sin(roll), Math.cos(roll), 0);
  camera.lookAt(look);

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
