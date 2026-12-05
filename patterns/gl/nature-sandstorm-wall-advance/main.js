/**
 * Sandstorm wall advance. Scroll scrubbed by one ScrollTrigger timeline drives a single
 * progress value; the render loop derives everything from it: the position of three FBM dust
 * walls rolling toward the camera, a swarm of wind-blown dust particles concentrated at the
 * face, exponential fog that thickens and turns ochre, and the sun collapsing to brownout.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the scene lags behind the scroll
const WALL_FAR = -96; // wall z at progress 0
const WALL_NEAR = -4; // wall z at progress 1
const FOG_CLEAR = 0.006; // fog density before the storm arrives
const FOG_BROWNOUT = 0.105; // fog density when the wall reaches the camera
const DUST_COUNT = 9000;
const WIND_RUN = 7.0; // how fast dust streaks across the frame
// ----------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const pctEl = document.querySelector('[data-pct]');
const visEl = document.querySelector('[data-vis]');
const fillEl = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xe8d5ae, FOG_CLEAR);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 400);
camera.position.set(0, 5.5, 34);
camera.lookAt(0, 7, -30);

// Progress lives on a plain object so the scrubbed timeline can own it.
const state = { p: 0 };
const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
timeline.to(state, { p: 1 }, 0);

// Sky: hot hazy gradient that the dust tints and darkens.
const skyUniforms = { uDust: { value: 0 } };
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(320, 32, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      uniform float uDust;
      float hashr(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hashr(i), hashr(i + vec2(1.0, 0.0)), u.x), mix(hashr(i + vec2(0.0, 1.0)), hashr(i + vec2(1.0, 1.0)), u.x), u.y);
      }
      void main() {
        float up = clamp(vDir.y, 0.0, 1.0);
        vec3 c = mix(vec3(0.93, 0.85, 0.68), vec3(0.62, 0.71, 0.77), smoothstep(0.0, 0.6, up));
        vec2 q = vDir.xz / max(vDir.y + 0.15, 0.15) * 2.0;
        float band = vnoise(vec2(q.x * 2.0 + uDust * 6.0, q.y * 0.6));
        vec3 dustCol = mix(vec3(0.55, 0.38, 0.18), vec3(0.42, 0.28, 0.12), up);
        c = mix(c, dustCol, uDust * (0.35 + 0.45 * band));
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  })
);
scene.add(sky);

scene.add(new THREE.HemisphereLight(0xf2e3bd, 0x8a6b43, 0.55));
const sun = new THREE.DirectionalLight(0xffe7bd, 1.5);
sun.position.set(-30, 40, -20);
scene.add(sun);

// Ground: soft dunes.
const groundGeo = new THREE.PlaneGeometry(360, 380, 90, 80).rotateX(-Math.PI / 2);
{
  const pos = groundGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, Math.sin(x * 0.045) * 1.4 + Math.sin(z * 0.06 + 1.7) * 1.1 + Math.sin((x + z) * 0.02) * 2.0);
  }
  groundGeo.computeVertexNormals();
}
const ground = new THREE.Mesh(
  groundGeo,
  new THREE.MeshStandardMaterial({ color: 0xc9a26b, roughness: 1 })
);
scene.add(ground);

// Standing stones the storm will swallow.
const stoneMat = new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 0.9 });
[
  [-7, -22, 3, 16, 0.3], [6, -30, 2.4, 12, -0.5], [-14, -44, 4, 22, 0.9],
  [12, -52, 3, 18, -0.2], [-4, -66, 2.6, 14, 0.6], [16, -76, 5, 26, -0.8],
].forEach(([x, z, w, h, ry]) => {
  const stone = new THREE.Mesh(new THREE.BoxGeometry(w, h, w * 0.8), stoneMat);
  stone.position.set(x, h / 2 - 0.5, z);
  stone.rotation.y = ry;
  scene.add(stone);
});

// The storm wall: three FBM layers rolling toward the camera.
const wallLayers = [];
for (let layer = 0; layer < 3; layer++) {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uLayer: { value: layer },
    },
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
      uniform float uLayer;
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
      void main() {
        vec2 q = vec2(vUv.x * 6.0, vUv.y * 3.0);
        float swirl = fbm(q + vec2(uTime * (0.22 + uLayer * 0.1), -vUv.y * 2.2 + uTime * 0.35));
        float mask = smoothstep(0.32, 0.72, swirl + (1.0 - vUv.y) * 0.32);
        float top = 1.0 - smoothstep(0.5, 0.95, vUv.y);
        float bottom = smoothstep(0.0, 0.08, vUv.y);
        float a = mask * top * bottom * mix(0.92, 0.6, uLayer * 0.4);
        vec3 col = mix(vec3(0.78, 0.60, 0.36), vec3(0.45, 0.31, 0.16), (1.0 - vUv.y) * 0.65 + uLayer * 0.12);
        gl_FragColor = vec4(col, a);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(260, 92), mat);
  mesh.renderOrder = 2 + layer;
  scene.add(mesh);
  wallLayers.push(mesh);
}
const layerOffsets = [0, -7, -15];

// Wind dust: streaks concentrated at the storm face, streaming across the frame.
const dustGeo = new THREE.BufferGeometry();
dustGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DUST_COUNT * 3), 3));
{
  const seed = new Float32Array(DUST_COUNT);
  const rnd = new Float32Array(DUST_COUNT * 3);
  for (let i = 0; i < DUST_COUNT; i++) {
    seed[i] = Math.random();
    rnd[i * 3] = Math.random();
    rnd[i * 3 + 1] = Math.random();
    rnd[i * 3 + 2] = Math.random();
  }
  dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  dustGeo.setAttribute('aRnd', new THREE.BufferAttribute(rnd, 3));
}
const dustUniforms = {
  uTime: { value: 0 },
  uWallZ: { value: WALL_FAR },
  uStrength: { value: 0.15 },
  uPixelRatio: { value: renderer.getPixelRatio() },
};
const dust = new THREE.Points(
  dustGeo,
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: dustUniforms,
    vertexShader: /* glsl */ `
      attribute float aSeed;
      attribute vec3 aRnd;
      uniform float uTime;
      uniform float uWallZ;
      uniform float uStrength;
      uniform float uPixelRatio;
      varying float vA;
      void main() {
        vec3 pos;
        pos.x = (aRnd.x - 0.5) * 120.0;
        pos.x += sin(uTime * (0.5 + aSeed) + aRnd.y * 30.0) * 3.0;
        pos.y = 1.0 + aRnd.y * 30.0 + sin(uTime * (0.3 + aSeed * 0.5) + aRnd.z * 20.0) * 2.0;
        pos.z = uWallZ - 46.0 + fract(aSeed + uTime * (0.04 + aRnd.z * 0.05)) * 58.0;
        pos.x += uTime * WIND_DUMMY;
        float near = 1.0 - smoothstep(0.0, 26.0, abs(pos.z - uWallZ));
        vA = uStrength * (0.25 + 0.75 * near) * (0.4 + 0.6 * aRnd.x);
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_PointSize = (2.0 + aRnd.y * 4.0) * uPixelRatio * (160.0 / max(1.0, -mv.z));
        gl_Position = projectionMatrix * mv;
        if (vA <= 0.003) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
      }
    `.replace('WIND_DUMMY', '0.0'),
    fragmentShader: /* glsl */ `
      varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        gl_FragColor = vec4(vec3(0.72, 0.55, 0.32), smoothstep(0.5, 0.15, d) * vA * 0.5);
      }
    `,
  })
);
dust.frustumCulled = false;
dust.renderOrder = 6;
scene.add(dust);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

renderer.render(scene, camera);

const fogClear = new THREE.Color(0xe8d5ae);
const fogStorm = new THREE.Color(0x8a5f2e);

/* Ink that flips to storm ivory as the front swallows the page, so the copy keeps
   its contrast through the brownout instead of vanishing into it. */
const INK = {
  h1: [[63, 39, 14], [248, 236, 208]],
  em: [[163, 77, 20], [255, 171, 94]],
  lede: [[90, 61, 24], [238, 219, 178]],
  dim: [[109, 74, 30], [217, 189, 144]],
};
const INK_SHADOW = [[250, 240, 214, 0.35], [46, 24, 6, 0.55]];
const INK_TRACK = [[63, 39, 14, 0.25], [238, 219, 178, 0.4]];
let inkK = -1;
function applyInk(k) {
  const mix = ([from, to]) =>
    `rgba(${from.map((v, i) => Math.round(v + (to[i] - v) * k)).join(' ')})`;
  const rootStyle = document.documentElement.style;
  for (const [name, pair] of Object.entries(INK)) {
    rootStyle.setProperty(`--ink-${name}`, mix(pair));
  }
  rootStyle.setProperty('--copy-shadow', mix(INK_SHADOW));
  rootStyle.setProperty('--ink-track', mix(INK_TRACK));
}

function frame(now) {
  const t = now / 1000;
  const p = state.p;

  // The wall rolls toward the camera; layers trail behind the face.
  const wallZ = WALL_FAR + (WALL_NEAR - WALL_FAR) * p;
  wallLayers.forEach((mesh, layer) => {
    mesh.position.set(0, 38, wallZ + layerOffsets[layer]);
    mesh.material.uniforms.uTime.value = t;
  });
  dustUniforms.uTime.value = t;
  dustUniforms.uWallZ.value = wallZ;
  dustUniforms.uStrength.value = 0.15 + 0.85 * p;

  // Light collapse: fog thickens and warms, sun and sky fall to brownout.
  scene.fog.density = FOG_CLEAR + (FOG_BROWNOUT - FOG_CLEAR) * p * p;
  scene.fog.color.copy(fogClear).lerp(fogStorm, p);
  sun.intensity = 1.5 - 1.25 * p;
  skyUniforms.uDust.value = p;

  // The copy keeps its contrast: ink warms to ivory once the front is actually on the
  // camera — late and fast, so mid-scroll keeps the dark ink instead of a muddy in-between.
  const k = Math.min(1, Math.max(0, (p - 0.62) / 0.3));
  if (Math.abs(k - inkK) > 0.004) {
    inkK = k;
    applyInk(k);
  }

  camera.lookAt(0, 7, -30);
  renderer.render(scene, camera);

  const vis = Math.round(9500 * Math.pow(1 - p, 2.2) + 60);
  if (visEl) visEl.textContent = vis > 999 ? `${(vis / 1000).toFixed(1)} km` : `${vis} m`;
  if (pctEl) pctEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}`;
  if (fillEl) fillEl.style.transform = `scaleX(${p})`;

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
