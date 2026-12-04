/**
 * Gerstner-wave ocean. Five Gerstner waves (direction, amplitude, wavelength, steepness)
 * displace a subdivided plane in the vertex shader: crests sharpen and troughs widen
 * because the wave moves points horizontally toward the crest. Normals come from forward
 * differences of the same sum. The fragment shader mixes deep water into a fresnel
 * reflection of a procedural dawn sky, adds a sun glint and whitens crests with animated
 * foam. The sky itself is a big back-faced sphere sampling the same gradient, so the
 * horizon always matches.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SIZE = 90; // ocean plane size, world units
const SEGMENTS = 128; // subdivisions per side
const WAVES = [
  { dir: [1.0, 0.3], amp: 0.3, len: 14, steep: 0.28 },
  { dir: [0.8, -0.6], amp: 0.2, len: 8.5, steep: 0.3 },
  { dir: [-0.4, 0.9], amp: 0.13, len: 5.0, steep: 0.32 },
  { dir: [0.3, -1.0], amp: 0.08, len: 3.4, steep: 0.34 },
  { dir: [-1.0, -0.2], amp: 0.05, len: 2.6, steep: 0.36 },
];
const SUN_DIR = [-0.42, 0.16, -1.0]; // low dawn sun
const HORIZON = '#ffd2a8';
const ZENITH = '#8fb8dc';
const SUN_COLOR = '#ffc98a';
const DEEP = '#0d3b4a';
const SHALLOW = '#1e6f6b';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, 2.6, 14);

// Normalise wave directions and precompute wave numbers and phase speeds.
const waves = WAVES.map((w) => {
  const m = Math.hypot(w.dir[0], w.dir[1]);
  const k = (Math.PI * 2) / w.len;
  return { ...w, dir: [w.dir[0] / m, w.dir[1] / m], k, c: Math.sqrt(9.81 / k) };
});
const totalAmp = waves.reduce((sum, w) => sum + w.amp, 0);
const f = (x) => x.toFixed(5);

// Shared between the sky sphere and the water so reflections always match the backdrop.
const skyGradGLSL = /* glsl */ `
  uniform vec3 uHorizon;
  uniform vec3 uZenith;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  vec3 skyGrad(vec3 dir) {
    float h = clamp(dir.y, 0.0, 1.0);
    vec3 col = mix(uHorizon, uZenith, pow(h, 0.6));
    float sunD = max(dot(normalize(dir), uSunDir), 0.0);
    col += uSunColor * (pow(sunD, 90.0) * 0.9 + pow(sunD, 6.0) * 0.22);
    return col;
  }
`;

const skyUniforms = {
  uHorizon: { value: new THREE.Color(HORIZON) },
  uZenith: { value: new THREE.Color(ZENITH) },
  uSunColor: { value: new THREE.Color(SUN_COLOR) },
  uSunDir: { value: new THREE.Vector3(...SUN_DIR).normalize() },
};

const sky = new THREE.Mesh(
  new THREE.SphereGeometry(80, 32, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      ${skyGradGLSL}
      varying vec3 vDir;
      void main() {
        gl_FragColor = vec4(skyGrad(normalize(vDir)), 1.0);
      }
    `,
  })
);
scene.add(sky);

// The Gerstner sum: horizontal pinch toward the crest plus vertical lift, with the crest
// factor returned for foam. Built once from the JS wave table.
const gerstnerGLSL = /* glsl */ `
  vec3 gerstner(vec2 xz, float t, out float crest) {
    vec3 disp = vec3(0.0);
    crest = 0.0;
    ${waves
      .map(
        (w) => `{
      float waveF = ${f(w.k)} * (dot(vec2(${f(w.dir[0])}, ${f(w.dir[1])}), xz) - ${f(w.c)} * t);
      disp.x += ${f(w.steep * w.amp * w.dir[0])} * cos(waveF);
      disp.z += ${f(w.steep * w.amp * w.dir[1])} * cos(waveF);
      disp.y += ${f(w.amp)} * sin(waveF);
      crest += ${f(w.amp)} * sin(waveF);
    }`
      )
      .join('\n')}
    return disp;
  }
`;

const ocean = new THREE.Mesh(
  new THREE.PlaneGeometry(SIZE, SIZE, SEGMENTS, SEGMENTS).rotateX(-Math.PI / 2),
  new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      ...skyUniforms,
      uDeep: { value: new THREE.Color(DEEP) },
      uShallow: { value: new THREE.Color(SHALLOW) },
      uTotalAmp: { value: totalAmp },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uTotalAmp;
      ${gerstnerGLSL}
      varying vec3 vNormal;
      varying vec3 vWorld;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        vUv = uv;
        vec2 xz = position.xz;
        float crest0;
        vec3 d0 = gerstner(xz, uTime, crest0);
        float e = 0.6;
        float crest1;
        vec3 d1 = gerstner(xz + vec2(e, 0.0), uTime, crest1);
        float crest2;
        vec3 d2 = gerstner(xz + vec2(0.0, e), uTime, crest2);
        vec3 p0 = vec3(xz + d0.xz, d0.y);
        vec3 p1 = vec3(xz + vec2(e, 0.0) + d1.xz, d1.y);
        vec3 p2 = vec3(xz + vec2(0.0, e) + d2.xz, d2.y);
        vNormal = normalize(cross(p1 - p0, p2 - p0));
        vWave = crest0 / uTotalAmp * 0.5 + 0.5;
        vec4 world = modelMatrix * vec4(position.x + d0.x, d0.y, position.z + d0.z, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      ${skyGradGLSL}
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      varying vec3 vNormal;
      varying vec3 vWorld;
      varying vec2 vUv;
      varying float vWave;
      float wtHash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float wtNoise(vec2 p) {
        vec2 q = floor(p);
        vec2 g = fract(p);
        vec2 u = g * g * (3.0 - 2.0 * g);
        return mix(mix(wtHash(q), wtHash(q + vec2(1.0, 0.0)), u.x),
                   mix(wtHash(q + vec2(0.0, 1.0)), wtHash(q + vec2(1.0, 1.0)), u.x), u.y);
      }
      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(cameraPosition - vWorld);
        float fres = mix(0.04, 1.0, pow(1.0 - max(dot(N, V), 0.0), 5.0));
        vec3 reflected = skyGrad(reflect(-V, N));
        vec3 body = mix(uDeep, uShallow, smoothstep(-0.3, 0.55, vWave * 2.0 - 1.0));
        vec3 col = mix(body, reflected, fres);
        col += uSunColor * pow(max(dot(reflect(-V, N), uSunDir), 0.0), 180.0) * 2.2;
        float foamN = wtNoise(vUv * 42.0 + vec2(uTime * 0.35, -uTime * 0.25));
        float foam = smoothstep(0.62, 0.95, vWave * 0.55 + foamN * 0.6) * smoothstep(0.52, 0.68, vWave);
        col = mix(col, vec3(0.93, 0.95, 0.96), foam * 0.85);
        float dist = length(cameraPosition - vWorld);
        col = mix(col, skyGrad(vec3(0.0, 0.1, -1.0)), smoothstep(24.0, 52.0, dist) * 0.85);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
scene.add(ocean);

renderer.setAnimationLoop((ms) => {
  ocean.material.uniforms.uTime.value = ms / 1000;
  renderer.render(scene, camera);
});
// One synchronous frame so the first capture never lands on a half-built scene.
renderer.render(scene, camera);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
