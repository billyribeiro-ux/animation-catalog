/**
 * Gong strike. Click anywhere on the bronze and a mallet swings to that point: a flexural
 * ring wave runs out from the impact across the disc, breaks into a standing modal shimmer
 * while the room light lifts, then rings down. The whole response is vertex-shader
 * displacement (a travelling gaussian ring plus decaying mode shapes) driven by three
 * uniforms — impact point, time since strike, strike energy — so re-strikes anywhere on the
 * skin are just new uniform values.
 */
import * as THREE from 'three';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GONG_R = 1.95;       // gong radius, world units
const GONG_Y = 1.62;       // centre height
const WAVE_SPEED = 1.7;    // units per second the flexural ring travels
const WAVE_SPATIAL = 16;   // ripple frequency along the radius
const STAND_OMEGA = 17.0;  // rad/s of the standing shimmer
const REST = new THREE.Vector3(1.7, 2.35, 0.85); // mallet rest position
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const zone = document.querySelector('[data-strike]');
const freqEl = document.querySelector('[data-freq]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0b0908');
scene.fog = new THREE.Fog('#0b0908', 12, 26);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 1.75, 6.4);
camera.lookAt(0, 1.7, 0);

scene.add(new THREE.AmbientLight(0x4a3d2e, 0.55));
const keyLightPos = new THREE.Vector3(2.8, 3.6, 3.4);
const keyLight = new THREE.PointLight(0xffd9a8, 18, 0, 2);
keyLight.position.copy(keyLightPos);
scene.add(keyLight);
const liftLight = new THREE.PointLight(0xffb46a, 5, 0, 2);
liftLight.position.set(0, 2.3, 1.7);
scene.add(liftLight);

// Room: floor and back wall catch the strike light as it lifts.
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(10, 40),
  new THREE.MeshStandardMaterial({ color: 0x161210, roughness: 0.9 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);
const wall = new THREE.Mesh(
  new THREE.PlaneGeometry(24, 14),
  new THREE.MeshStandardMaterial({ color: 0x120f0c, roughness: 0.95 })
);
wall.position.set(0, 4, -3.4);
scene.add(wall);

// The gong: a displaced disc with a rim torus, hanging in a timber frame.
const gongGeo = new THREE.PlaneGeometry(4.4, 4.4, 72, 72);
const uniforms = {
  uImpact: { value: new THREE.Vector2(0, 0) },
  uStrike: { value: 10 },
  uAmp: { value: 0 },
  uGlow: { value: 0 },
  uLightPos: { value: keyLightPos },
};
const gongMat = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: `
    uniform float uStrike;
    uniform float uAmp;
    uniform vec2 uImpact;
    varying vec2 vC;
    varying vec3 vNrm;
    varying vec3 vWorld;
    float disp(vec2 c) {
      float t = uStrike;
      if (t > 6.0 || uAmp <= 0.0) return 0.0;
      vec2 d = c - uImpact;
      float r = length(d);
      float front = t * ${WAVE_SPEED.toFixed(1)};
      float dr = (r - front) / 0.3;
      float ring = exp(-(dr * dr));
      float wave = ring * cos(r * ${WAVE_SPATIAL.toFixed(1)} - t * 24.0) * exp(-t * 1.05);
      float az = atan(d.y, d.x);
      float rn = r / ${GONG_R.toFixed(2)};
      float standing = (cos(rn * 9.2) * 0.5 + cos(az * 3.0 + rn * 7.0) * 0.28 + cos(az * 2.0 - rn * 12.5) * 0.22)
        * sin(t * ${STAND_OMEGA.toFixed(1)}) * exp(-t * 0.78) * smoothstep(0.12, 0.55, t);
      return (wave * 0.18 + standing * 0.07) * uAmp;
    }
    void main() {
      vec2 c = (uv - 0.5) * 4.4;
      vC = c;
      vec3 p = position;
      float h = disp(c);
      float e = 0.05;
      float hx = disp(c + vec2(e, 0.0));
      float hy = disp(c + vec2(0.0, e));
      p.z += h;
      vec3 n = normalize(vec3(-(hx - h) / e, -(hy - h) / e, 1.0));
      vNrm = normalize(mat3(modelMatrix) * n);
      vec4 wp = modelMatrix * vec4(p, 1.0);
      vWorld = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform vec3 uLightPos;
    uniform float uGlow;
    varying vec2 vC;
    varying vec3 vNrm;
    varying vec3 vWorld;
    void main() {
      float r = length(vC) / ${GONG_R.toFixed(2)};
      if (r > 1.0) discard;
      vec3 n = normalize(vNrm);
      float ham = sin(vC.x * 46.0 + sin(vC.y * 38.0) * 1.7) * sin(vC.y * 41.0 + sin(vC.x * 29.0));
      n = normalize(n + vec3(ham * 0.16, ham * 0.13, 0.0));
      float rings = sin(r * 62.0) * 0.5 + 0.5;
      vec3 deep = vec3(0.34, 0.16, 0.07);
      vec3 gold = vec3(0.85, 0.58, 0.26);
      vec3 base = mix(deep, gold, smoothstep(0.22, 1.0, r)) * (0.8 + 0.2 * rings) * (0.92 + ham * 0.1);
      vec3 L = normalize(uLightPos - vWorld);
      float diff = max(dot(n, L), 0.0);
      vec3 V = normalize(cameraPosition - vWorld);
      vec3 H = normalize(L + V);
      float spec = pow(max(dot(n, H), 0.0), 42.0) * 0.9;
      float fres = pow(1.0 - max(dot(n, V), 0.0), 2.5);
      vec3 col = base * (0.3 + diff * 1.15) + vec3(1.0, 0.85, 0.6) * spec + vec3(0.38, 0.32, 0.24) * fres;
      col += vec3(0.6, 0.36, 0.14) * uGlow * (0.35 + 0.65 * r);
      col *= 1.0 - smoothstep(0.94, 1.0, r) * 0.5;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const gong = new THREE.Mesh(gongGeo, gongMat);
gong.position.set(0, GONG_Y, 0);
gong.rotation.x = -0.04;
scene.add(gong);

const rim = new THREE.Mesh(
  new THREE.TorusGeometry(GONG_R + 0.02, 0.055, 10, 90),
  new THREE.MeshStandardMaterial({ color: 0x2a1c10, roughness: 0.5, metalness: 0.6 })
);
rim.position.copy(gong.position);
rim.rotation.copy(gong.rotation);
scene.add(rim);

// Timber stand and ropes.
const woodMat = new THREE.MeshStandardMaterial({ color: 0x241a10, roughness: 0.8, metalness: 0.05 });
for (const px of [-2.6, 2.6]) {
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.9, 0.16), woodMat);
  post.position.set(px, 1.95, -0.55);
  scene.add(post);
}
const crossbar = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.18, 0.16), woodMat);
crossbar.position.set(0, 3.75, -0.55);
scene.add(crossbar);
const ropeMat = new THREE.MeshStandardMaterial({ color: 0x6b5636, roughness: 0.9 });
for (const deg of [64, 90, 116]) {
  const a = (deg * Math.PI) / 180;
  const from = new THREE.Vector3(Math.cos(a) * (GONG_R - 0.05), GONG_Y + Math.sin(a) * (GONG_R - 0.05), 0);
  const to = new THREE.Vector3(from.x * 0.42, 3.72, -0.5);
  const dir = to.clone().sub(from);
  const len = dir.length();
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, len, 6), ropeMat);
  rope.position.copy(from).addScaledVector(dir, 0.5);
  rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  scene.add(rope);
}

// Warm halo behind the bronze, breathing with the strike.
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
const halo = new THREE.Sprite(new THREE.SpriteMaterial({
  map: glowTexture(),
  color: 0xff9d4e,
  transparent: true,
  opacity: 0.1,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
}));
halo.position.set(0, GONG_Y, -0.9);
halo.scale.setScalar(6);
scene.add(halo);

// Dust motes in the room light.
const DUST = 60;
const dustPos = new Float32Array(DUST * 3);
const dustBase = [];
for (let i = 0; i < DUST; i++) {
  dustBase.push([(Math.random() - 0.5) * 8, 0.3 + Math.random() * 3, Math.random() * 4]);
}
const dustGeo = new THREE.BufferGeometry();
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
  map: glowTexture(),
  color: 0xd8b98a,
  size: 0.035,
  transparent: true,
  opacity: 0.35,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  sizeAttenuation: true,
}));
dust.frustumCulled = false;
scene.add(dust);

// The mallet: felt head on a wooden handle, resting stage right.
const mallet = new THREE.Group();
const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.9, 10), woodMat);
handle.rotation.z = 1.1;
handle.position.x = 0.38;
mallet.add(handle);
const head = new THREE.Mesh(
  new THREE.SphereGeometry(0.13, 18, 18),
  new THREE.MeshStandardMaterial({ color: 0xd9d2c4, roughness: 0.95 })
);
mallet.add(head);
mallet.position.copy(REST);
scene.add(mallet);

// --- Striking ---------------------------------------------------------------------------------
const clock = new THREE.Clock();
const glowV = { v: 0 };
let strikeStart = -10;
let malletTl = null;
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
const hit = new THREE.Vector3();
const local = new THREE.Vector3();

function strike() {
  uniforms.uImpact.value.set(local.x, local.y);
  strikeStart = clock.getElapsedTime();
  uniforms.uAmp.value = 0.75 + Math.random() * 0.3;
  gsap.killTweensOf(liftLight);
  gsap.killTweensOf(glowV);
  gsap.to(liftLight, { intensity: 95, duration: 0.12, ease: 'power2.out' });
  gsap.to(liftLight, { intensity: 5, duration: 2.6, ease: 'power2.out', delay: 0.18 });
  gsap.to(glowV, { v: 1, duration: 0.12, ease: 'power2.out' });
  gsap.to(glowV, { v: 0, duration: 2.4, ease: 'power2.out', delay: 0.2 });
  const hz = Math.round(196 + Math.random() * 36);
  freqEl.textContent = `f0 ${hz} Hz · ringing`;
  gsap.delayedCall(2.8, () => {
    freqEl.textContent = 'idle · strike the bronze';
  });
}

zone.addEventListener('click', (e) => {
  ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const found = raycaster.intersectObject(gong, false);
  if (found.length > 0) {
    local.copy(gong.worldToLocal(found[0].point.clone()));
  } else if (raycaster.ray.intersectPlane(plane, hit)) {
    local.copy(gong.worldToLocal(hit.clone()));
  } else {
    return;
  }
  const rad = Math.hypot(local.x, local.y);
  if (rad > 1.55) {
    const sc = 1.55 / rad;
    local.x *= sc;
    local.y *= sc;
  }
  if (malletTl) malletTl.kill();
  malletTl = gsap.timeline();
  malletTl
    .to(mallet.position, {
      x: local.x + 0.26,
      y: GONG_Y + local.y + 0.22,
      z: 0.42,
      duration: 0.14,
      ease: 'power3.in',
      onComplete: strike,
    })
    .to(mallet.position, { ...REST, duration: 0.7, ease: 'power2.inOut' }, 0.24);
});

function render() {
  const t = clock.getElapsedTime();
  uniforms.uStrike.value = t - strikeStart;
  uniforms.uGlow.value = glowV.v;
  halo.material.opacity = 0.1 + glowV.v * 0.4;
  for (let i = 0; i < DUST; i++) {
    const b = dustBase[i];
    dustPos[i * 3] = b[0] + Math.sin(t * 0.14 + i * 1.9) * 0.5;
    dustPos[i * 3 + 1] = b[1] + Math.sin(t * 0.21 + i) * 0.25;
    dustPos[i * 3 + 2] = b[2];
  }
  dustGeo.attributes.position.needsUpdate = true;
  renderer.render(scene, camera);
}
render();
renderer.setAnimationLoop(render);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
