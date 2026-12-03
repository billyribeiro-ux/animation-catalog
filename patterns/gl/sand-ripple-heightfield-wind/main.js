/**
 * Wind-sculpted sand. A 220×220 heightfield is displaced entirely in the vertex shader:
 * slow dune noise from value noise, plus ripple waves whose phase advances downwind at the
 * celerity, so crests visibly migrate across the dunes while the dunes themselves hold
 * still. Ripple fields are patchy (a mask noise decides where the wind is working) and
 * warped so the crests curve. Normals come from finite differences of the same function,
 * which is what makes the low sun rake the ripples.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const GRID = 220; // segments per side
const SIZE = 280; // world units per side
const WIND_DEG = 34; // wind heading, degrees from +x around +z
const CELERITY = 2.6; // m/s the ripples migrate downwind
const RIPPLE_K = 0.85; // ripple spatial frequency, rad/m
const RIPPLE_AMP = 1.35; // ripple crest height
const DUNE_BIG = 11.0; // large dune amplitude
const DUNE_MID = 3.6; // medium dune amplitude
const FOG_RATE = 0.0075; // haze falloff with distance
const CAMERA_SPEED = 2.4; // m/s forward glide
const CLEARANCE = 4.6; // metres the camera keeps above the sand
const FOG_COLOR = [0.949, 0.906, 0.827]; // #f2e7d3, matches the page background
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const windEl = document.querySelector('[data-wind]');
const headingEl = document.querySelector('[data-heading]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#f2e7d3');
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.5, 420);

const NOISE_GLSL = /* glsl */ `
  float shash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }
  float snoise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = shash(i);
    float b = shash(i + vec2(1.0, 0.0));
    float c = shash(i + vec2(0.0, 1.0));
    float d = shash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }
  float duneH(vec2 p) {
    float h = snoise2(p * 0.012 + 3.7) * ${DUNE_BIG.toFixed(1)};
    h += snoise2(p * 0.034 + 11.2) * ${DUNE_MID.toFixed(1)};
    h += snoise2(p * 0.1 + 5.5) * 0.9;
    return h;
  }
  float rippleH(vec2 p, vec2 wind, float celerity, float time) {
    float s = dot(p, wind);
    float warp = snoise2(p * 0.045 + time * 0.006) * 16.0;
    float mask = smoothstep(0.35, 0.8, snoise2(p * 0.02 + 9.0));
    float phase = s * ${RIPPLE_K.toFixed(3)} - time * celerity + warp;
    return sin(phase) * ${RIPPLE_AMP.toFixed(2)} * (0.2 + 0.8 * mask);
  }
  float sandH(vec2 p, vec2 wind, float celerity, float time) {
    return duneH(p) + rippleH(p, wind, celerity, time);
  }
`;

const uniforms = {
  uTime: { value: 0 },
  uWind: { value: new THREE.Vector2(Math.cos((WIND_DEG * Math.PI) / 180), Math.sin((WIND_DEG * Math.PI) / 180)) },
  uSunDir: { value: new THREE.Vector3(-0.3, 0.42, 0.5).normalize() },
  uFog: { value: new THREE.Vector3(...FOG_COLOR) },
};

const terrain = new THREE.Mesh(
  (() => {
    const geo = new THREE.PlaneGeometry(SIZE, SIZE, GRID, GRID);
    geo.rotateX(-Math.PI / 2);
    return geo;
  })(),
  new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms,
    vertexShader: /* glsl */ `
      ${NOISE_GLSL}
      uniform float uTime;
      uniform vec2 uWind;
      varying vec3 vN;
      varying vec3 vW;
      varying float vDist;
      void main() {
        vec3 base = (modelMatrix * vec4(position, 1.0)).xyz;
        float h = sandH(base.xz, uWind, ${CELERITY.toFixed(2)}, uTime);
        float e = 0.8;
        float hx = sandH(base.xz + vec2(e, 0.0), uWind, ${CELERITY.toFixed(2)}, uTime);
        float hz = sandH(base.xz + vec2(0.0, e), uWind, ${CELERITY.toFixed(2)}, uTime);
        vec3 wp = vec3(base.x, h, base.z);
        vN = normalize(vec3(h - hx, e, h - hz));
        vW = wp;
        vec4 mv = viewMatrix * vec4(wp, 1.0);
        vDist = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uFog;
      varying vec3 vN;
      varying vec3 vW;
      varying float vDist;
      void main() {
        vec3 n = normalize(vN);
        vec3 V = normalize(cameraPosition - vW);
        vec3 lit = vec3(0.95, 0.79, 0.56);
        vec3 shadeC = vec3(0.45, 0.31, 0.19);
        float diff = max(dot(n, uSunDir), 0.0);
        vec3 col = mix(shadeC, lit, pow(diff, 0.8));
        vec3 hv = normalize(uSunDir + V);
        col += vec3(1.0, 0.93, 0.8) * pow(max(dot(n, hv), 0.0), 36.0) * 0.42;
        float fogF = 1.0 - exp(-pow(vDist * ${FOG_RATE.toFixed(4)}, 1.6));
        col = mix(col, uFog, clamp(fogF, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
terrain.frustumCulled = false;
scene.add(terrain);

// JS mirror of the dune noise so the camera always clears the sand.
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const vnoiseJS = (x, y) => {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const h = (i, j) => {
    const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const a = h(ix, iy);
  const b = h(ix + 1, iy);
  const c = h(ix, iy + 1);
  const d = h(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
};
const duneJS = (x, z) => vnoiseJS(x * 0.012 + 3.7, z * 0.012 + 3.7) * DUNE_BIG + vnoiseJS(x * 0.034 + 11.2, z * 0.034 + 11.2) * DUNE_MID + vnoiseJS(x * 0.1 + 5.5, z * 0.1 + 5.5) * 0.9;

const CELL = SIZE / GRID; // the grid follows the camera on its own lattice
function frame(now) {
  const t = now / 1000;
  uniforms.uTime.value = t;
  const heading = WIND_DEG + 8 * Math.sin(t * 0.05);
  uniforms.uWind.value.set(Math.cos((heading * Math.PI) / 180), Math.sin((heading * Math.PI) / 180));
  const z = 40 - t * CAMERA_SPEED;
  const x = Math.sin(z * 0.008) * 12;
  const y = duneJS(x, z) + CLEARANCE;
  camera.position.set(x, y, z);
  const tz = z - 36;
  camera.lookAt(Math.sin(tz * 0.008) * 12, Math.max(duneJS(Math.sin(tz * 0.008) * 12, tz) + 2.5, 2), tz);
  terrain.position.set(Math.round(x / CELL) * CELL, 0, Math.round(z / CELL) * CELL);
  windEl.textContent = `${(9.4 + 1.2 * Math.sin(t * 0.17)).toFixed(1)} m/s`;
  headingEl.textContent = `${String(Math.round((heading + 360) % 360)).padStart(3, '0')}°`;
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

uniforms.uTime.value = 0.001;
renderer.render(scene, camera); // first frame synchronously
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
