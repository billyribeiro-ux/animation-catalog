/**
 * GPU-instanced falling leaves. Every leaf is an instance of one bent quad; its fall, sway,
 * tumble and tint are derived in the vertex shader from instanced attributes (phase, speed,
 * scale, spin, colour) and a single time uniform, so the CPU never touches a matrix after
 * setup. A slow gust clock drives the shared wind that carries the canopy sideways.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const LEAF_COUNT = 2400; // instances; each is one quad
const VOLUME = { x: 24, y: 10.5, z: 16 }; // wrap volume of the leaf field, world units
const FALL_TIME = 8.0; // seconds to cross the volume at average fall speed
const SWAY = 0.55; // side-to-side flutter amplitude
const WIND_STRENGTH = 1.7; // peak horizontal drift, modulated by the gust clock
const SPIN = 2.1; // multiplier on each leaf's tumble rate
const PALETTE = ['#b34213', '#d96a24', '#eda43b', '#8f5a1d', '#a9b23e', '#c7552a'];
const TOP = 7.2; // spawn height; leaves wrap between TOP and TOP - VOLUME.y
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const windEl = document.querySelector('[data-wind]');
const driftEl = document.querySelector('[data-drift]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#150e14');

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(0, 1.6, 10.8);
camera.lookAt(0, 0.4, 0);

const lightDir = new THREE.Vector3(-0.5, 0.8, 0.35).normalize();

// Moonlight rig: a cool directional key, a warm dim hemisphere fill, and a moon halo.
scene.add(new THREE.HemisphereLight(0x6b5a7a, 0x1a0d12, 0.85));
const moonLight = new THREE.DirectionalLight(0xcdd6ff, 0.6);
moonLight.position.copy(lightDir).multiplyScalar(20);
scene.add(moonLight);

function glowTexture(inner, outer) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  gr.addColorStop(0, inner);
  gr.addColorStop(1, outer);
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
const moon = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: glowTexture('rgba(214, 226, 255, 0.9)', 'rgba(150, 170, 220, 0)'),
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  })
);
moon.position.set(-9, 10, -22);
moon.scale.setScalar(14);
scene.add(moon);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(36, 40),
  new THREE.MeshStandardMaterial({ color: 0x201219, roughness: 1 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -3.4;
scene.add(ground);

// --- The leaf field ---------------------------------------------------------------------------
const base = new THREE.PlaneGeometry(1, 1);
const geo = new THREE.InstancedBufferGeometry();
geo.index = base.index;
geo.setAttribute('position', base.attributes.position);
geo.setAttribute('uv', base.attributes.uv);
geo.instanceCount = LEAF_COUNT;

let seed = 41;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const seeds = new Float32Array(LEAF_COUNT * 4);
const tints = new Float32Array(LEAF_COUNT * 3);
const homes = new Float32Array(LEAF_COUNT * 3);
const tint = new THREE.Color();
for (let i = 0; i < LEAF_COUNT; i++) {
  seeds[i * 4 + 0] = random(); // phase 0..1
  seeds[i * 4 + 1] = 0.75 + random() * 0.6; // fall speed factor
  seeds[i * 4 + 2] = 0.7 + random() * 0.8; // leaf scale
  seeds[i * 4 + 3] = 0.6 + random(); // spin factor
  tint.set(PALETTE[i % PALETTE.length]);
  tints[i * 3 + 0] = tint.r;
  tints[i * 3 + 1] = tint.g;
  tints[i * 3 + 2] = tint.b;
  homes[i * 3 + 0] = (random() - 0.5) * VOLUME.x;
  homes[i * 3 + 1] = 0;
  homes[i * 3 + 2] = (random() - 0.5) * VOLUME.z;
}
geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(tints, 3));
geo.setAttribute('aHome', new THREE.InstancedBufferAttribute(homes, 3));

const uniforms = {
  uTime: { value: 0 },
  uWind: { value: 0 },
  uFog: { value: new THREE.Color('#150e14') },
  uLightDir: { value: lightDir },
};
const f = (n) => n.toFixed(4);
const material = new THREE.ShaderMaterial({
  uniforms,
  side: THREE.DoubleSide,
  vertexShader: `
    attribute vec4 aSeed;
    attribute vec3 aTint;
    attribute vec3 aHome;
    uniform float uTime;
    uniform float uWind;
    uniform vec3 uLightDir;
    varying vec2 vUv;
    varying vec3 vTint;
    varying float vLit;
    varying float vHaze;
    const float VOL_X = ${f(VOLUME.x)};
    const float TOP_Y = ${f(TOP)};
    const float SPAN = ${f(VOLUME.y)};
    mat3 rotAxis(vec3 ax, float ang) {
      float s = sin(ang);
      float c = cos(ang);
      float o = 1.0 - c;
      return mat3(
        vec3(c + ax.x * ax.x * o, ax.x * ax.y * o + ax.z * s, ax.x * ax.z * o - ax.y * s),
        vec3(ax.x * ax.y * o - ax.z * s, c + ax.y * ax.y * o, ax.y * ax.z * o + ax.x * s),
        vec3(ax.x * ax.z * o + ax.y * s, ax.y * ax.z * o - ax.x * s, c + ax.z * ax.z * o)
      );
    }
    void main() {
      float ph = aSeed.x * 6.28318;
      float speed = aSeed.y * ${f(VOLUME.y / FALL_TIME)};
      float y = TOP_Y - mod(aSeed.x * SPAN + uTime * speed, SPAN);
      float wind = uWind * (0.55 + 0.45 * sin(ph * 3.0));
      float sx = sin(uTime * 1.35 + ph * 5.0) * ${f(SWAY)} + sin(uTime * 0.41 + ph) * ${f(SWAY)} * 0.7;
      float sz = cos(uTime * 1.05 + ph * 3.0) * ${f(SWAY)} * 0.8;
      vec3 center = vec3(aHome.x + sx + wind * 0.5 * uTime, y, aHome.z + sz);
      center.x = mod(center.x + VOL_X * 0.5, VOL_X) - VOL_X * 0.5;
      float ang = ph * 4.0 + uTime * aSeed.w * ${f(SPIN)};
      vec3 axis = normalize(vec3(sin(ph * 5.1), 0.55, cos(ph * 7.3)));
      mat3 R = rotAxis(axis, ang);
      vec3 pos = center + R * (position * aSeed.z * 0.34);
      vec3 nrm = R * vec3(0.0, 0.0, 1.0);
      vLit = 0.5 + 0.5 * max(dot(nrm, uLightDir), 0.0)
           + 0.22 * pow(max(dot(-nrm, uLightDir), 0.0), 2.0);
      vec4 mv = modelViewMatrix * vec4(pos, 1.0);
      vHaze = smoothstep(14.0, 30.0, -mv.z);
      vUv = uv;
      vTint = aTint;
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: `
    uniform vec3 uFog;
    varying vec2 vUv;
    varying vec3 vTint;
    varying float vLit;
    varying float vHaze;
    void main() {
      vec2 p = vUv * 2.0 - 1.0;
      float t = p.y * 0.5 + 0.5;
      float r = pow(max(sin(t * 3.14159), 0.001), 0.6 - 0.28 * t) * 0.82;
      float edge = smoothstep(r, r - 0.2, abs(p.x));
      if (edge < 0.5) discard;
      vec3 col = vTint * vLit;
      col *= 1.0 - 0.26 * exp(-abs(p.x) * 9.0);
      col = mix(col, uFog, vHaze);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const leaves = new THREE.Mesh(geo, material);
leaves.frustumCulled = false;
scene.add(leaves);

// The gust clock: the readout and the wind uniform share one function.
const windAt = (t) => WIND_STRENGTH * (0.4 + 0.6 * Math.sin(t * 0.21) * Math.sin(t * 0.083 + 1.7));

function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', resize);

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  uniforms.uTime.value = t;
  uniforms.uWind.value = windAt(t);
  windEl.textContent = `${(windAt(t) * 2.2).toFixed(1)} m/s`;
  driftEl.textContent = `${String(Math.floor((t * 13) % 360)).padStart(3, '0')}°`;
  renderer.render(scene, camera);
});
renderer.render(scene, camera); // one synchronous frame so the first capture is never blank
