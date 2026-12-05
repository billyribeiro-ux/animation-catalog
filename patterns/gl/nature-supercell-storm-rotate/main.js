/**
 * Supercell mesocyclone. A sky dome shader swirls domain-warped FBM with a radius-dependent
 * spin, so the inner cloud visibly outruns the outer deck; a wall cloud and a main deck of
 * noise-alpha spheres rotate as meshes beneath it, rain shafts lean out, and an embedded
 * lightning scheduler fires jagged bolt lines with a flicker envelope that lights the scene.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const MESO_SPIN = 0.55; // radians per second of the innermost (wall cloud) rotation
const FLASH_MIN_GAP = 1.0; // shortest gap between lightning strikes, seconds
const FLASH_MAX_GAP = 2.6; // longest gap between strikes
const FLASH_LENGTH = 0.9; // seconds a strike's flicker envelope lasts
// ----------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const spinEl = document.querySelector('[data-spin]');
const strikesEl = document.querySelector('[data-strikes]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x18211d, 0.016);

const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(0, 4.5, 40);

const NOISE_GLSL = /* glsl */ `
  float hashr(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hashr(i), hashr(i + vec2(1.0, 0.0)), u.x), mix(hashr(i + vec2(0.0, 1.0)), hashr(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int k = 0; k < 4; k++) {
      v += a * vnoise(p);
      p = p * 2.1 + vec2(3.7, 1.3);
      a *= 0.5;
    }
    return v;
  }
`;

// Sky dome: rotating, domain-warped FBM with faster spin near the storm core.
const domeUniforms = { uTime: { value: 0 }, uFlash: { value: 0 } };
const dome = new THREE.Mesh(
  new THREE.SphereGeometry(400, 32, 18),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: domeUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      uniform float uTime;
      uniform float uFlash;
      ${NOISE_GLSL}
      void main() {
        vec3 d = normalize(vDir);
        float up = clamp(d.y, 0.0, 1.0);
        vec2 q = d.xz / max(d.y + 0.12, 0.12) * 1.5;
        float r = length(d.xz);
        float spin = uTime * (0.11 + 0.40 * exp(-r * 1.5));
        float c0 = cos(spin);
        float s0 = sin(spin);
        q = mat2(c0, -s0, s0, c0) * q;
        float n = fbm(q * 1.5 + vec2(0.0, uTime * 0.03));
        n = 0.62 * n + 0.38 * fbm(q * 3.6 + vec2(n * 1.6, 0.0));
        float stri = mix(n, fbm(vec2(q.x * 5.0, q.y * 0.9)), smoothstep(0.5, 0.05, up));
        vec3 col = mix(vec3(0.075, 0.095, 0.095), vec3(0.34, 0.40, 0.38), stri);
        col = mix(col, vec3(0.20, 0.27, 0.235), smoothstep(0.15, 0.65, up) * 0.5);
        col *= 0.45 + 0.55 * smoothstep(0.0, 0.3, up);
        col += vec3(0.72, 0.78, 0.92) * uFlash * (0.35 + 0.65 * stri);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
scene.add(dome);

scene.add(new THREE.HemisphereLight(0x93a39b, 0x22291f, 0.5));
const key = new THREE.DirectionalLight(0x8fa3ad, 0.4);
key.position.set(30, 40, 20);
scene.add(key);
const flashLight = new THREE.DirectionalLight(0xd6e4ff, 0);
scene.add(flashLight);
scene.add(flashLight.target);

// Cloud masses: noise-alpha spheres that rotate as meshes, the wall cloud fastest.
const cloudMaterial = (tint, alphaScale) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uTint: { value: new THREE.Color(tint) },
      uAlpha: { value: alphaScale },
      uFlash: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vPos;
      varying vec3 vN;
      varying vec3 vView;
      void main() {
        vPos = position;
        vN = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vPos;
      varying vec3 vN;
      varying vec3 vView;
      uniform float uTime;
      uniform vec3 uTint;
      uniform float uAlpha;
      uniform float uFlash;
      ${NOISE_GLSL}
      void main() {
        float n = vnoise(vPos.xz * 0.08 + vec2(uTime * 0.12, 0.0)) * 0.6
                + vnoise(vPos.xz * 0.21 - vec2(uTime * 0.07, 0.0)) * 0.4;
        float rim = abs(dot(normalize(vN), normalize(vView)));
        float a = smoothstep(0.32, 0.68, n + rim * 0.35) * uAlpha * smoothstep(0.0, 0.3, rim);
        vec3 col = mix(uTint * 0.55, uTint, n);
        col += vec3(0.75, 0.80, 0.95) * uFlash * (0.3 + n);
        gl_FragColor = vec4(col, a);
      }
    `,
  });
const wallCloud = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), cloudMaterial(0x39443e, 0.85));
wallCloud.scale.set(26, 5.5, 26);
wallCloud.position.set(0, 12.5, -55);
wallCloud.renderOrder = 2;
scene.add(wallCloud);
const deck = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), cloudMaterial(0x46514a, 0.8));
deck.scale.set(64, 11, 64);
deck.position.set(0, 30, -95);
deck.renderOrder = 1;
scene.add(deck);

// Rain shafts leaning out from under the deck.
const rainMat = (lean) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uLean: { value: lean }, uFlash: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uLean;
      uniform float uFlash;
      ${NOISE_GLSL}
      void main() {
        vec2 uv = vUv;
        uv.x += (1.0 - uv.y) * uLean;
        float streak = vnoise(vec2(uv.x * 26.0, uv.y * 2.6 - uTime * 2.2));
        float grad = smoothstep(0.0, 0.3, uv.y) * (1.0 - smoothstep(0.55, 0.95, uv.y));
        float a = (0.05 + 0.10 * smoothstep(0.42, 0.8, streak)) * grad;
        gl_FragColor = vec4(vec3(0.52, 0.59, 0.62) + vec3(0.40, 0.45, 0.60) * uFlash, a);
      }
    `,
  });
const shafts = [
  { mesh: new THREE.Mesh(new THREE.PlaneGeometry(46, 26), rainMat(0.35)), pos: [-26, 13, -78], rz: 0.1 },
  { mesh: new THREE.Mesh(new THREE.PlaneGeometry(52, 28), rainMat(-0.3)), pos: [26, 12, -96], rz: -0.08 },
];
shafts.forEach((s, i) => {
  s.mesh.position.set(...s.pos);
  s.mesh.rotation.z = s.rz;
  s.mesh.lookAt(camera.position);
  s.mesh.renderOrder = 3;
  scene.add(s.mesh);
});

// Dark prairie under the storm.
const groundGeo = new THREE.PlaneGeometry(420, 420, 60, 60).rotateX(-Math.PI / 2);
{
  const pos = groundGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, Math.sin(x * 0.03) * 1.2 + Math.sin(z * 0.05) * 0.8);
  }
  groundGeo.computeVertexNormals();
}
scene.add(
  new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ color: 0x17201b, roughness: 1 }))
);

// Lightning: a scheduler fires jagged bolts with a three-spike flicker envelope.
const boltGeo = new THREE.BufferGeometry();
const boltMat = new THREE.LineBasicMaterial({
  color: 0xdfe8ff,
  transparent: true,
  opacity: 0,
  blending: THREE.AdditiveBlending,
});
const bolt = new THREE.Line(boltGeo, boltMat);
bolt.visible = false;
scene.add(bolt);

let flashStart = -10;
let nextFlash = 0.7;
let strikes = 0;
let boltTop = new THREE.Vector3();
let lastNow = performance.now() / 1000;
let sceneTime = 0;

function makeBolt() {
  const th = Math.random() * Math.PI * 2;
  boltTop.set(Math.sin(th) * 26 + (Math.random() - 0.5) * 18, 13, -56 + Math.cos(th) * 16);
  const bottom = new THREE.Vector3(
    boltTop.x + (Math.random() - 0.5) * 10,
    0.2,
    boltTop.z + (Math.random() - 0.5) * 8
  );
  const pts = [];
  const N = 9;
  for (let i = 0; i <= N; i++) {
    const k = i / N;
    const p = boltTop.clone().lerp(bottom, k);
    if (i > 0 && i < N) {
      p.x += (Math.random() - 0.5) * 3.4;
      p.z += (Math.random() - 0.5) * 2.2;
    }
    pts.push(p);
  }
  boltGeo.setFromPoints(pts);
  flashLight.position.copy(boltTop).normalize().multiplyScalar(60);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

renderer.render(scene, camera);

function frame(now) {
  const nowS = now / 1000;
  // The shared gate renders at a few fps: advance one scene clock by wall-clock dt so every
  // rotation below is correct at any frame rate.
  const dt = Math.min(0.1, Math.max(0.001, nowS - lastNow));
  lastNow = nowS;
  sceneTime += dt;
  const t = nowS;

  if (t >= nextFlash) {
    flashStart = t;
    nextFlash = t + FLASH_MIN_GAP + Math.random() * (FLASH_MAX_GAP - FLASH_MIN_GAP);
    strikes += 1;
    makeBolt();
  }
  const fx = t - flashStart;
  let env = 0;
  if (fx >= 0 && fx < FLASH_LENGTH) {
    env =
      Math.exp(-fx * 9) +
      (fx > 0.18 ? 0.8 * Math.exp(-(fx - 0.18) * 7) : 0) +
      (fx > 0.42 ? 0.5 * Math.exp(-(fx - 0.42) * 6) : 0);
  }
  domeUniforms.uTime.value = sceneTime;
  domeUniforms.uFlash.value = env * 0.85;
  bolt.visible = fx >= 0 && fx < 0.5 && env > 0.05;
  boltMat.opacity = Math.min(1, env * 1.4);
  flashLight.intensity = env * 4.5;

  wallCloud.rotation.y += dt * MESO_SPIN * 1.6;
  deck.rotation.y -= dt * MESO_SPIN * 0.45;
  wallCloud.material.uniforms.uTime.value = sceneTime;
  wallCloud.material.uniforms.uFlash.value = env * 0.8;
  deck.material.uniforms.uTime.value = sceneTime;
  deck.material.uniforms.uFlash.value = env * 0.7;
  shafts.forEach((s) => {
    s.mesh.material.uniforms.uTime.value = sceneTime;
    s.mesh.material.uniforms.uFlash.value = env * 0.6;
  });

  // A slow drift keeps parallax moving across the whole frame between captures.
  camera.position.x = Math.sin(sceneTime * 0.18) * 2.2;
  camera.position.y = 4.5 + Math.sin(sceneTime * 0.23) * 0.7;
  camera.lookAt(0, 14, -30);
  renderer.render(scene, camera);

  if (spinEl) spinEl.textContent = `${(MESO_SPIN * 60).toFixed(1)} rad/min`;
  if (strikesEl) strikesEl.textContent = String(strikes % 100).padStart(2, '0');

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
