/**
 * Synthwave wireframe terrain. A subdivided plane is displaced in the vertex shader by
 * three octaves of value noise whose lookup scrolls with time, so the ridges stream toward
 * the viewer. A corridor mask keeps the centre flat for the road and raises mountains at
 * the sides. Lines are drawn additive and colour-ramped violet → magenta → cyan by height,
 * fading to nothing at the horizon, behind a banded retro sun, a horizon glow and a
 * twinkling star field.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SCROLL_SPEED = 9; // world units per second the terrain streams toward the camera
const AMP = 5.5; // mountain height scale
const CORRIDOR_HALF = 5; // half-width of the flat centre corridor
const GRID = { w: 140, d: 90, cols: 100, rows: 120 }; // plane size and subdivisions
const SUN_SIZE = 30; // sun disc size, world units
const SUN_POS = [0, 8.5, -78];
const STAR_COUNT = 520;
const INK = { violet: '#2a0f52', magenta: '#ff3d8e', cyan: '#64f0ff' };
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const stage = document.querySelector('.stage');
const sectorBar = document.querySelector('[data-sector]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, 4.2, 26);

let seed = 97;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Shared GLSL: value noise used by the terrain displacement.
const noiseGLSL = /* glsl */ `
  float swHash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }
  float swNoise(vec2 p) {
    vec2 q = floor(p);
    vec2 g = fract(p);
    vec2 u = g * g * (3.0 - 2.0 * g);
    return mix(mix(swHash(q), swHash(q + vec2(1.0, 0.0)), u.x),
               mix(swHash(q + vec2(0.0, 1.0)), swHash(q + vec2(1.0, 1.0)), u.x), u.y);
  }
`;

// Terrain: additive wireframe, height from scrolling noise, corridor kept flat.
const terrain = new THREE.Mesh(
  new THREE.PlaneGeometry(GRID.w, GRID.d, GRID.cols, GRID.rows).rotateX(-Math.PI / 2),
  new THREE.ShaderMaterial({
    wireframe: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uScroll: { value: 0 },
      uAmp: { value: AMP },
      uCorridor: { value: CORRIDOR_HALF },
      uViolet: { value: new THREE.Color(INK.violet) },
      uMagenta: { value: new THREE.Color(INK.magenta) },
      uCyan: { value: new THREE.Color(INK.cyan) },
    },
    vertexShader: /* glsl */ `
      ${noiseGLSL}
      uniform float uScroll;
      uniform float uAmp;
      uniform float uCorridor;
      varying float vH;
      varying float vDist;
      void main() {
        vec3 p = position;
        vec2 q = vec2(p.x, p.z - uScroll);
        float n1 = swNoise(q * 0.055);
        float n2 = swNoise(q * 0.115 + 4.7);
        float n3 = swNoise(q * 0.26 + 9.1);
        float corridor = 0.22 + 1.15 * smoothstep(uCorridor, uCorridor + 21.0, abs(p.x));
        float h = (n1 * 0.55 + n2 * 0.28 + n3 * 0.14) * corridor * uAmp;
        p.y = h;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vH = h;
        vDist = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uViolet;
      uniform vec3 uMagenta;
      uniform vec3 uCyan;
      varying float vH;
      varying float vDist;
      void main() {
        float hn = clamp(vH / (6.2 * ${AMP.toFixed(1)} / 5.5), 0.0, 1.0);
        vec3 col = mix(uViolet, uMagenta, smoothstep(0.05, 0.55, hn));
        col = mix(col, uCyan, smoothstep(0.62, 0.95, hn));
        col *= 0.5 + 0.5 * hn;
        float fade = 1.0 - smoothstep(32.0, 72.0, vDist);
        gl_FragColor = vec4(col * fade, fade);
      }
    `,
  })
);
terrain.frustumCulled = false;
scene.add(terrain);

// Retro sun: a gradient disc with drifting horizontal slits below centre.
const sun = new THREE.Mesh(
  new THREE.PlaneGeometry(SUN_SIZE, SUN_SIZE),
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float disc = 1.0 - smoothstep(0.955, 0.995, d);
        float y = (vUv.y - 0.5) * 2.0;
        float gapPos = fract(y * 4.5 - uTime * 0.22);
        float below = smoothstep(0.05, -0.5, y);
        float gap = step(gapPos, mix(0.9, 0.42, below));
        vec3 col = mix(vec3(1.0, 0.30, 0.62), vec3(1.0, 0.85, 0.38), clamp(vUv.y + 0.15, 0.0, 1.0));
        col *= 1.1 + 0.9 * exp(-d * 1.6);
        float a = disc * gap;
        if (a < 0.01) discard;
        gl_FragColor = vec4(col, a);
      }
    `,
  })
);
sun.position.set(...SUN_POS);
sun.renderOrder = -1;
scene.add(sun);

// Horizon glow behind the ridges.
const glow = new THREE.Mesh(
  new THREE.PlaneGeometry(170, 16),
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        float a = pow(1.0 - vUv.y, 2.1) * 0.28 * smoothstep(0.5, 0.1, abs(vUv.x - 0.5));
        gl_FragColor = vec4(vec3(0.72, 0.10, 0.45), a);
      }
    `,
  })
);
glow.position.set(0, 5, -77);
glow.renderOrder = -2;
scene.add(glow);

// Twinkling stars above the horizon.
const stars = (() => {
  const pos = new Float32Array(STAR_COUNT * 3);
  const seeds = new Float32Array(STAR_COUNT);
  for (let i = 0; i < STAR_COUNT; i++) {
    pos[i * 3] = (rnd() * 2 - 1) * 85;
    pos[i * 3 + 1] = 7 + rnd() * 42;
    pos[i * 3 + 2] = -60 - rnd() * 18;
    seeds[i] = rnd() * 100;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixel: { value: renderer.getPixelRatio() },
      uProj: { value: 1 },
    },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime;
      uniform float uPixel;
      uniform float uProj;
      varying float vTwinkle;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vTwinkle = 0.45 + 0.55 * (0.5 + 0.5 * sin(uTime * (0.8 + fract(aSeed * 3.7) * 1.6) + aSeed * 31.0));
        gl_PointSize = clamp((0.5 + fract(aSeed * 7.1) * 0.9) * uPixel * uProj / max(1.0, -mv.z), 1.0, 4.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vTwinkle;
      void main() {
        vec2 d = gl_PointCoord - 0.5;
        float a = exp(-dot(d, d) * 10.0) * vTwinkle;
        if (a < 0.03) discard;
        gl_FragColor = vec4(vec3(0.85, 0.9, 1.0), a);
      }
    `,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = -3;
  return points;
})();
scene.add(stars);

const projectScale = () =>
  (window.innerHeight * 0.5) / Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
const applyProj = () => {
  stars.material.uniforms.uProj.value = projectScale();
};
applyProj();

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  terrain.material.uniforms.uTime.value = t;
  terrain.material.uniforms.uScroll.value = t * SCROLL_SPEED;
  sun.material.uniforms.uTime.value = t;
  stars.material.uniforms.uTime.value = t;
  camera.position.x = Math.sin(t * 0.09) * 0.8;
  camera.position.y = 4.2 + Math.sin(t * 0.6) * 0.12;
  camera.lookAt(0, 3.0, -20);
  sectorBar.textContent = String(1 + (Math.floor(t * 0.25) % 12)).padStart(2, '0');
  renderer.render(scene, camera);
});
// One synchronous frame so the first capture never lands on a half-built scene.
renderer.render(scene, camera);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  applyProj();
  stars.material.uniforms.uPixel.value = renderer.getPixelRatio();
});
