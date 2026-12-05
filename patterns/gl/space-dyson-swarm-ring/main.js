/**
 * Dyson swarm ring.
 *
 * Fourteen thousand mirror collectors are one THREE.Points cloud. Each carries its launch
 * position, a bezier control point and its slot on the ring; a vertex shader blends all
 * three by a per-particle migration window, so the swarm streams into place in staggered
 * waves, then orbits and shimmers forever. A sorted arrival table drives the telemetry
 * counter without touching the particles.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 14000; // mirror collectors
const RING_R = 7.0; // radius of the finished ring
const RING_JITTER = 0.34; // radial looseness of the ring
const WAVE = 4.0; // seconds over which launch windows are spread
const TRAVEL = 1.7; // seconds each mirror spends in flight
const PULSE = 2.6; // seconds per star pulse
// ---------------------------------------------------------------------------------------------

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const frac = (x) => x - Math.floor(x);
const rnd = (i) => frac(Math.sin(i * 127.1) * 43758.5453);

const stage = document.querySelector('[data-stage]');
const countEl = document.querySelector('[data-count]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#05070f');

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 200);

// Soft round dot texture shared by every additive point.
const dotTex = (() => {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.4, 'rgba(255, 255, 255, 0.55)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();

// The star: emissive core, fresnel corona, two additive glow sprites.
const star = new THREE.Mesh(
  new THREE.SphereGeometry(1.55, 40, 28),
  new THREE.MeshBasicMaterial({ color: '#ffe9c4' })
);
scene.add(star);

const corona = new THREE.Mesh(
  new THREE.SphereGeometry(1.85, 40, 28),
  new THREE.ShaderMaterial({
    uniforms: { uPulse: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vN = normalMatrix * normal;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vV = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uPulse;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        float fr = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.4);
        gl_FragColor = vec4(vec3(1.0, 0.62, 0.3) * fr * uPulse, fr * uPulse);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
);
scene.add(corona);

function glowSprite(color, scale, opacity) {
  const spr = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: dotTex,
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  spr.scale.setScalar(scale);
  scene.add(spr);
  return spr;
}
const glowA = glowSprite('#ffb45e', 9.5, 0.5);
const glowB = glowSprite('#fff3d8', 3.4, 0.85);

// Background stars.
{
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(900 * 3);
  for (let i = 0; i < 900; i++) {
    const a = rnd(i) * Math.PI * 2;
    const y = (rnd(i + 5) - 0.5) * 2;
    const r = Math.sqrt(1 - y * y);
    pos[i * 3] = Math.cos(a) * r * (60 + rnd(i + 9) * 25);
    pos[i * 3 + 1] = y * (60 + rnd(i + 9) * 25);
    pos[i * 3 + 2] = Math.sin(a) * r * (60 + rnd(i + 9) * 25);
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const stars = new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      size: 1.6,
      map: dotTex,
      transparent: true,
      opacity: 0.55,
      color: '#9fb2d8',
      sizeAttenuation: false,
      depthWrite: false,
    })
  );
  scene.add(stars);
  stars.userData.spin = true;
  scene.userData.bgStars = stars;
}

// The swarm. position doubles as the launch position.
const start = new Float32Array(COUNT * 3);
const ctrl = new Float32Array(COUNT * 3);
const ring = new Float32Array(COUNT * 3);
const seed = new Float32Array(COUNT);
const delay = new Float32Array(COUNT);
const arrivals = [];
for (let i = 0; i < COUNT; i++) {
  // Launch shell: a wide random sphere far outside the ring.
  const a = rnd(i * 3 + 1) * Math.PI * 2;
  const el = (rnd(i * 3 + 2) - 0.5) * Math.PI * 0.7;
  const sr = 15 + rnd(i * 3 + 3) * 9;
  start[i * 3] = Math.cos(a) * Math.cos(el) * sr;
  start[i * 3 + 1] = Math.sin(el) * sr * 0.6;
  start[i * 3 + 2] = Math.sin(a) * Math.cos(el) * sr;

  // Ring slot with a loose gaussian-ish jitter.
  const ra = rnd(i * 3 + 4) * Math.PI * 2;
  const rr = RING_R + (rnd(i * 3 + 5) + rnd(i * 3 + 6) - 1) * RING_JITTER;
  const ry = (rnd(i * 3 + 7) - 0.5) * 0.5;
  ring[i * 3] = Math.cos(ra) * rr;
  ring[i * 3 + 1] = ry;
  ring[i * 3 + 2] = Math.sin(ra) * rr;

  // Arc control point: midpoint pushed outward.
  const mx = (start[i * 3] + ring[i * 3]) / 2;
  const my = (start[i * 3 + 1] + ring[i * 3 + 1]) / 2 + 1.5;
  const mz = (start[i * 3 + 2] + ring[i * 3 + 2]) / 2;
  const ml = Math.hypot(mx, my, mz) || 1;
  ctrl[i * 3] = mx * (1 + 2.2 / ml);
  ctrl[i * 3 + 1] = my * (1 + 2.2 / ml);
  ctrl[i * 3 + 2] = mz * (1 + 2.2 / ml);

  seed[i] = rnd(i * 7 + 11);
  const d = rnd(i * 7 + 13);
  delay[i] = d;
  arrivals.push(d * WAVE + TRAVEL);
}
arrivals.sort((x, y) => x - y);

const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(start, 3));
geo.setAttribute('aCtrl', new THREE.BufferAttribute(ctrl, 3));
geo.setAttribute('aRing', new THREE.BufferAttribute(ring, 3));
geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
geo.setAttribute('aDelay', new THREE.BufferAttribute(delay, 1));

const swarmMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uTex: { value: dotTex } },
  vertexShader: /* glsl */ `
    attribute vec3 aCtrl;
    attribute vec3 aRing;
    attribute float aSeed;
    attribute float aDelay;
    uniform float uTime;
    varying float vShine;
    varying float vFly;
    varying vec3 vTint;
    void main() {
      float mig = clamp((uTime - aDelay * ${WAVE.toFixed(1)}) / ${TRAVEL.toFixed(1)}, 0.0, 1.0);
      float e = mig * mig * (3.0 - 2.0 * mig);
      float rad = length(aRing.xz);
      float ang = atan(aRing.z, aRing.x) + uTime * (0.05 + fract(aSeed * 13.7) * 0.11);
      vec3 orbit = vec3(cos(ang) * rad, aRing.y, sin(ang) * rad);
      vec3 q0 = mix(position, aCtrl, e);
      vec3 q1 = mix(aCtrl, orbit, e);
      vec3 p = mix(q0, q1, e);
      float shine = 0.7 + 0.5 * sin(uTime * (2.0 + fract(aSeed * 7.3) * 3.0) + aSeed * 61.0);
      vShine = shine;
      vFly = e;
      vTint = mix(vec3(0.72, 0.82, 1.0), vec3(1.0, 0.85, 0.62), step(0.5, fract(aSeed * 3.1)));
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      float base = 1.4 + 1.0 * shine + 2.2 * (1.0 - e);
      gl_PointSize = min(base * (46.0 / max(2.0, -mv.z)), 14.0);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uTex;
    varying float vShine;
    varying float vFly;
    varying vec3 vTint;
    void main() {
      float a = texture2D(uTex, gl_PointCoord).a;
      float alpha = a * (0.45 + 0.55 * vShine) * (0.3 + 0.7 * vFly);
      gl_FragColor = vec4(vTint * (0.55 + 0.45 * vShine), alpha);
    }
  `,
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const swarm = new THREE.Points(geo, swarmMat);
scene.add(swarm);

// Telemetry: advance a pointer through the sorted arrival times as the clock moves.
let locked = 0;
function updateTelemetry(t) {
  while (locked < arrivals.length && arrivals[locked] <= t) locked++;
  countEl.textContent = `${locked.toLocaleString('en-US')} / ${COUNT.toLocaleString('en-US')}`;
  fill.style.transform = `scaleX(${(locked / COUNT).toFixed(4)})`;
}

updateTelemetry(0);
renderer.render(scene, camera);

const t0 = performance.now();
function frame(now) {
  const t = (now - t0) / 1000;
  swarmMat.uniforms.uTime.value = t;

  const pulse = 0.5 + 0.5 * Math.sin((t * Math.PI * 2) / PULSE - Math.PI / 2);
  corona.material.uniforms.uPulse.value = 0.75 + 0.45 * pulse;
  glowA.scale.setScalar(9.0 + pulse * 1.2);
  glowB.scale.setScalar(3.2 + pulse * 0.5);
  star.scale.setScalar(1 + pulse * 0.035);

  scene.userData.bgStars.rotation.y = t * 0.004;

  const ang = t * 0.05 + 0.6;
  camera.position.set(Math.cos(ang) * 13.5, 4.6 + Math.sin(t * 0.11) * 0.5, Math.sin(ang) * 13.5);
  camera.lookAt(0, 0, 0);
  // slide the rig right in frame so the star clears the copy column on the left
  camera.translateX(-2.8);

  updateTelemetry(t);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
