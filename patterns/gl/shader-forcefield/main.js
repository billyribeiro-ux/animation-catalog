/**
 * Force-field shield. The sphere carries a fresnel rim, a drifting panel grid and climbing
 * energy bands. Pointer strikes are raycast onto the sphere and spawn ripple rings that
 * expand from the exact impact direction; the field charges while the pointer stays over
 * it, and an emitter keeps firing ambient impacts when it is idle.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const IMPACT_SPEED = 1.35; // radians per second an impact ring expands across the sphere
const RING_WIDTH = 0.16; // angular width of the impact ring
const PANEL_DENSITY = 26; // panel cells around the equator
const FLOW_SPEED = 0.55; // how fast energy bands climb the shield
const AUTO_IMPACT_EVERY = 2.2; // seconds between ambient impacts when idle
const CHARGE_RISE = 2.2; // charge gained per second while the pointer is on the field
const CHARGE_DECAY = 1.3; // charge lost per second after the pointer leaves
const RIPPLES = 3; // simultaneous impact ripples kept
const SHIELD_RADIUS = 1.75;
const WARMUP = 2.1; // seconds of field time already elapsed when the page opens
const IDLE_CHARGE = 0.14; // ambient charge pulse floor while nothing is hovering
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const integrityEl = document.querySelector('[data-integrity]');
const integrityBar = document.querySelector('[data-integrity-bar]');
const chargeEl = document.querySelector('[data-charge]');
const impactEl = document.querySelector('[data-impact]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#05090f');
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.15, 6.3);

// The dark core and the bright reactor the shield protects.
scene.add(new THREE.Mesh(new THREE.SphereGeometry(0.96, 48, 32), new THREE.MeshBasicMaterial({ color: '#081519' })));
const reactor = new THREE.Mesh(new THREE.SphereGeometry(0.34, 24, 16), new THREE.MeshBasicMaterial({ color: '#9dfce9' }));
scene.add(reactor);

// A sparse dust shell gives the field a sense of volume.
const DUST_COUNT = 900;
const dustPositions = new Float32Array(DUST_COUNT * 3);
const dustDir = new THREE.Vector3();
for (let i = 0; i < DUST_COUNT; i++) {
  dustDir.randomDirection();
  const r = 2.7 + Math.random() * 2.1;
  dustPositions[i * 3] = dustDir.x * r;
  dustPositions[i * 3 + 1] = dustDir.y * r * 0.72;
  dustPositions[i * 3 + 2] = dustDir.z * r;
}
const dustGeometry = new THREE.BufferGeometry();
dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
const dust = new THREE.Points(dustGeometry, new THREE.PointsMaterial({
  color: '#2b6a63',
  size: 0.022,
  transparent: true,
  opacity: 0.5,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
}));
scene.add(dust);

// The shield itself: one additive shell, three impact slots.
const impacts = Array.from({ length: RIPPLES }, () => new THREE.Vector4(0, 1, 0, -100));
const shieldUniforms = {
  uTime: { value: WARMUP },
  uCharge: { value: 0 },
  uImpacts: { value: impacts },
  uDensity: { value: PANEL_DENSITY },
  uFlow: { value: FLOW_SPEED },
  uImpactSpeed: { value: IMPACT_SPEED },
  uRingWidth: { value: RING_WIDTH },
  uColorA: { value: new THREE.Color('#17a89c') },
  uColorB: { value: new THREE.Color('#4fe3cd') },
  uColorFlash: { value: new THREE.Color('#fff6e8') },
};
const shield = new THREE.Mesh(
  new THREE.IcosahedronGeometry(SHIELD_RADIUS, 5),
  new THREE.ShaderMaterial({
    uniforms: shieldUniforms,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vNormal;
      varying vec3 vView;
      varying vec3 vObj;
      void main() {
        vObj = normalize(position);
        vec3 n = normalize(normal);
        float wobble =
          sin(n.y * 5.0 + uTime * 1.6) * 0.012 +
          sin(n.x * 7.0 - uTime * 1.1) * 0.008 +
          sin(n.z * 6.0 + uTime * 2.0) * 0.006;
        vec4 world = modelMatrix * vec4(position + n * wobble, 1.0);
        vNormal = normalize(mat3(modelMatrix) * n);
        vView = cameraPosition - world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uCharge;
      uniform vec4 uImpacts[${RIPPLES}];
      uniform float uDensity;
      uniform float uFlow;
      uniform float uImpactSpeed;
      uniform float uRingWidth;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform vec3 uColorFlash;
      varying vec3 vNormal;
      varying vec3 vView;
      varying vec3 vObj;
      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(vView);
        vec3 D = normalize(vObj);
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 2.3);

        // Panel lattice in spherical coordinates, faded near the poles where it would pinch.
        float u = atan(D.z, D.x);
        float v = asin(clamp(D.y, -1.0, 1.0));
        vec2 cell = vec2(u * (uDensity / 6.2831853), v * (uDensity / 3.14159265) * 0.62);
        vec2 gf = abs(fract(cell) - 0.5);
        float line = smoothstep(0.42, 0.5, max(gf.x, gf.y));
        line *= 1.0 - smoothstep(1.15, 1.52, abs(v));

        // Energy climbing from the south pole to the north.
        float band = pow(0.5 + 0.5 * sin(v * 7.0 - uTime * uFlow * 4.0 + sin(u * 3.0 + uTime * 0.6) * 0.8), 3.0);

        // Impact ripples: a ring expanding in angular distance from each impact direction.
        float ripple = 0.0;
        float flash = 0.0;
        for (int i = 0; i < ${RIPPLES}; i++) {
          vec4 im = uImpacts[i];
          float age = uTime - im.w;
          if (age < 0.0 || age > 2.4) continue;
          float dist = acos(clamp(dot(D, im.xyz), -1.0, 1.0));
          float e = (dist - age * uImpactSpeed) / uRingWidth;
          ripple += exp(-e * e) * exp(-age * 1.7);
          flash += exp(-dist * 5.5) * exp(-age * 3.2);
        }

        vec3 rimCol = mix(uColorA * 2.2, uColorB * 1.4, fresnel);
        float energy = line * (0.3 + 0.7 * band) * (0.45 + 0.55 * uCharge);
        vec3 col = rimCol * fresnel * (0.9 + uCharge * 1.8);
        col += uColorB * energy * 0.95;
        col += uColorB * ripple * 2.1;
        col += uColorFlash * flash * 1.5;
        col += uColorA * 0.07;
        float alpha = clamp(fresnel * 0.9 + energy * 0.7 + ripple * 0.9 + flash * 0.9 + 0.07, 0.0, 1.0);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
);
scene.add(shield);

// --- Pointer state -----------------------------------------------------------------------------
let charge = 0;
let charging = false;
let impactSlot = 0;
let lastImpact = -10;
const pointer = new THREE.Vector2(0, 0); // -0.5..0.5, drives a small camera parallax
const eased = new THREE.Vector2(0, 0);
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const local = new THREE.Vector3();
const autoDir = new THREE.Vector3();

function strike(clientX, clientY) {
  ndc.set((clientX / window.innerWidth) * 2 - 1, -(clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const hit = raycaster.intersectObject(shield, false)[0];
  if (!hit) return;
  local.copy(hit.point);
  shield.worldToLocal(local).normalize();
  impacts[impactSlot].set(local.x, local.y, local.z, shieldUniforms.uTime.value);
  impactSlot = (impactSlot + 1) % RIPPLES;
  lastImpact = shieldUniforms.uTime.value;
}

window.addEventListener('pointermove', (event) => {
  charging = true;
  pointer.set(event.clientX / window.innerWidth - 0.5, event.clientY / window.innerHeight - 0.5);
  strike(event.clientX, event.clientY);
});
document.documentElement.addEventListener('mouseleave', () => {
  charging = false;
});

// --- Frame loop --------------------------------------------------------------------------------
const nextAuto = { at: WARMUP + 0.4, index: 0 };
let lastMs = performance.now();

renderer.setAnimationLoop((nowMs) => {
  const t = nowMs / 1000 + WARMUP;
  const dt = Math.min(0.05, Math.max(0, (nowMs - lastMs) / 1000));
  lastMs = nowMs;
  shieldUniforms.uTime.value = t;

  charge = THREE.MathUtils.clamp(charge + (charging ? CHARGE_RISE : -CHARGE_DECAY) * dt, 0, 1);
  shieldUniforms.uCharge.value = Math.max(charge, IDLE_CHARGE + IDLE_CHARGE * 0.5 * Math.sin(t * 1.1));

  // Ambient emitter so the field never sits still.
  while (t >= nextAuto.at) {
    const a = nextAuto.index * 2.39;
    autoDir.set(Math.cos(a) * 0.85, Math.sin(a * 1.7) * 0.55, Math.sin(a) * 0.85).normalize();
    impacts[impactSlot].set(autoDir.x, autoDir.y, autoDir.z, t);
    impactSlot = (impactSlot + 1) % RIPPLES;
    lastImpact = t;
    nextAuto.at += AUTO_IMPACT_EVERY;
    nextAuto.index += 1;
  }

  eased.lerp(pointer, 1 - Math.exp(-dt * 4));
  camera.position.x = eased.x * 0.9;
  camera.position.y = 0.15 - eased.y * 0.6;
  camera.lookAt(0, 0, 0);

  dust.rotation.y = t * 0.05;
  reactor.scale.setScalar(1 + Math.sin(t * 3.2) * 0.12 + charge * 0.3);

  // HUD: integrity dips while impact ripples are young.
  let stress = 0;
  for (const im of impacts) {
    const age = t - im.w;
    if (age >= 0 && age < 2.4) stress += Math.exp(-age * 1.5);
  }
  const integrity = 100 - Math.min(9, stress * 7);
  integrityEl.textContent = `${integrity.toFixed(1)}%`;
  integrityBar.style.transform = `scaleX(${integrity / 100})`;
  chargeEl.textContent = String(Math.round(shieldUniforms.uCharge.value * 100)).padStart(3, '0');
  const since = t - lastImpact;
  impactEl.textContent = since < 9 ? `${since.toFixed(1)}s ago` : '—';

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
