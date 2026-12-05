/**
 * Bioluminescent surf at night.
 *
 * One shared wave function displaces a dense ocean plane, drives the crest mask in the
 * fragment shader (cyan sparkle bursts where waves peak), lifts the swash line that washes
 * up the sloped beach, and positions twinkling plankton points on the crests. The swash
 * leaves an exponentially fading cyan remnant on the wet sand, so the glow visibly travels
 * up the beach and dies out. Moonlight is a single cool specular lobe; distance fog blends
 * the sea into the night sky.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SWELL_SPEED = 1.4; // primary swell phase speed, radians per second
const SWASH_BASE = 2.3; // resting swash line, metres from the origin of the beach slope
const SWASH_RANGE = 2.4; // how far up the beach the swash travels
const SPARK_COUNT = 6000;
const SPARK_TWINKLE = 3.0; // mean twinkle frequency spread, radians per second
const BIO_GAIN = 1.5; // brightness of the crest bursts
// ---------------------------------------------------------------------------------------------

THREE.ColorManagement.enabled = false;

const WAVE_GLSL = `
  uniform float uTime;
  float fhash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(fhash(i), fhash(i + vec2(1.0, 0.0)), f.x), mix(fhash(i + vec2(0.0, 1.0)), fhash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float waveH(vec2 p, float t) {
    float amp = (0.5 + 0.85 * smoothstep(-14.0, 1.6, p.y)) * (1.0 - smoothstep(1.4, 3.4, p.y));
    float h = sin(p.y * 0.5 - t * ${SWELL_SPEED.toFixed(2)} + p.x * 0.25) * 0.34
            + sin(p.y * 0.9 - t * ${(SWELL_SPEED * 1.57).toFixed(2)} + p.x * 0.55) * 0.15
            + sin(dot(p, vec2(0.23, 0.31)) + t * 0.7) * 0.09
            + (vnoise(p * 0.55 + vec2(0.0, -t * 0.9)) - 0.5) * 0.30;
    return h * amp;
  }
  float crestMask(vec2 p, float h, float t) {
    float n = vnoise(p * 3.1 + vec2(t * 0.8, 0.0));
    return smoothstep(0.20, 0.52, h + (n - 0.5) * 0.28);
  }
`;

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(1);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#060d16');

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 140);
camera.position.set(7.5, 3.1, 13.5);

const SKY = new THREE.Color('#060d16');

// --- Ocean ------------------------------------------------------------------------------------
const oceanGeo = new THREE.PlaneGeometry(64, 38.5, 150, 130);
const oceanMat = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uZ0: { value: -12.75 },
    uSky: { value: SKY },
  },
  vertexShader: `
    ${WAVE_GLSL}
    uniform float uZ0;
    varying vec3 vWorld;
    varying float vH;
    void main() {
      vec2 wxz = vec2(position.x, uZ0 - position.y);
      float h = waveH(wxz, uTime);
      vec3 p = position;
      p.z += h;
      vec4 wp = modelMatrix * vec4(p, 1.0);
      vWorld = wp.xyz;
      vH = h;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    ${WAVE_GLSL}
    uniform float uZ0;
    uniform vec3 uSky;
    varying vec3 vWorld;
    varying float vH;
    void main() {
      vec2 p = vWorld.xz;
      float e = 0.22;
      float h0 = waveH(p, uTime);
      float hx = waveH(p + vec2(e, 0.0), uTime);
      float hy = waveH(p + vec2(0.0, e), uTime);
      vec3 N = normalize(vec3(-(hx - h0) / e, 1.0, -(hy - h0) / e));

      float shore = smoothstep(-16.0, 2.4, p.y);
      vec3 water = mix(vec3(0.023, 0.055, 0.085), vec3(0.045, 0.11, 0.14), shore);
      vec3 V = normalize(cameraPosition - vWorld);
      float fres = pow(1.0 - max(dot(N, V), 0.0), 2.6);
      vec3 col = water + vec3(0.10, 0.16, 0.22) * fres;
      vec3 Lm = normalize(vec3(-0.3, 0.5, -0.45));
      vec3 H = normalize(Lm + V);
      col += vec3(0.35, 0.42, 0.5) * pow(max(dot(N, H), 0.0), 90.0) * 0.4;

      float crest = crestMask(p, h0, uTime);
      float sp = pow(vnoise(p * 6.5 + vec2(uTime * 1.3, -uTime)), 3.0) * 1.5
               + pow(vnoise(p * 17.0 - vec2(uTime * 2.2, 0.0)), 4.0) * 2.0;
      float pulse = 0.55 + 0.45 * sin(uTime * 2.1 + p.y * 0.7);
      float bio = crest * sp * pulse;
      col = mix(col, vec3(0.72, 0.9, 0.95), crest * sp * 0.18);
      col += vec3(0.25, 0.95, 1.0) * bio * ${BIO_GAIN.toFixed(2)};

      float dist = length(cameraPosition - vWorld);
      float fogF = 1.0 - exp(-pow(dist * 0.030, 2.0));
      gl_FragColor = vec4(mix(col, uSky, clamp(fogF, 0.0, 1.0)), 1.0);
    }
  `,
});
const ocean = new THREE.Mesh(oceanGeo, oceanMat);
ocean.rotation.x = -Math.PI / 2;
ocean.position.z = -12.75;
scene.add(ocean);

// --- Beach ------------------------------------------------------------------------------------
const beachGeo = new THREE.PlaneGeometry(64, 22, 8, 44);
const beachMat = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uZ1: { value: 13.0 },
    uSwash: { value: SWASH_BASE },
    uSky: { value: SKY },
  },
  vertexShader: `
    uniform float uZ1;
    varying vec3 vWorld;
    void main() {
      float wz = uZ1 - position.y;
      vec3 p = position;
      p.z += max(0.0, wz - 2.0) * 0.05;
      vec4 wp = modelMatrix * vec4(p, 1.0);
      vWorld = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    ${WAVE_GLSL}
    uniform float uSwash;
    uniform vec3 uSky;
    varying vec3 vWorld;
    void main() {
      vec2 p = vWorld.xz;
      float g = vnoise(p * 6.0) * 0.5 + vnoise(p * 22.0) * 0.25;
      vec3 sand = vec3(0.145, 0.155, 0.16) * (0.85 + 0.3 * g);
      float wet = smoothstep(uSwash, uSwash - 3.4, p.y);
      sand *= mix(1.0, 0.42, wet);
      vec3 col = sand;
      vec3 Lm = normalize(vec3(-0.3, 0.5, -0.45));
      vec3 V = normalize(cameraPosition - vWorld);
      vec3 H = normalize(Lm + V);
      col += vec3(0.16, 0.2, 0.26) * pow(max(dot(vec3(0.0, 1.0, 0.0), H), 0.0), 70.0) * wet * 1.2;

      float edge = smoothstep(0.5, 0.0, abs(p.y - uSwash));
      float rem = wet * exp(-max(0.0, uSwash - p.y) * 0.5);
      float sp = pow(vnoise(p * 7.0 + vec2(uTime, 0.0)), 3.0);
      float pulse = 0.55 + 0.45 * sin(uTime * 2.1 + p.y * 0.7);
      col += vec3(0.85, 0.95, 0.98) * edge * (0.25 + sp * 0.8);
      col += vec3(0.25, 0.95, 1.0) * edge * pulse * 0.5;
      col += vec3(0.25, 0.95, 1.0) * rem * sp * pulse * 1.3;
      float dist = length(cameraPosition - vWorld);
      float fogF = 1.0 - exp(-pow(dist * 0.030, 2.0));
      gl_FragColor = vec4(mix(col, uSky, clamp(fogF, 0.0, 1.0)), 1.0);
    }
  `,
});
const beach = new THREE.Mesh(beachGeo, beachMat);
beach.rotation.x = -Math.PI / 2;
beach.position.z = 13.0;
scene.add(beach);

// --- Plankton sparks on the crests ------------------------------------------------------------
const sparkGeo = new THREE.BufferGeometry();
const sparkPos = new Float32Array(SPARK_COUNT * 3);
const sparkSeed = new Float32Array(SPARK_COUNT);
for (let i = 0; i < SPARK_COUNT; i++) {
  sparkPos[i * 3] = (Math.random() - 0.5) * 56;
  sparkPos[i * 3 + 1] = 0;
  sparkPos[i * 3 + 2] = -26 + Math.random() * 28.2;
  sparkSeed[i] = Math.random();
}
sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
sparkGeo.setAttribute('aSeed', new THREE.BufferAttribute(sparkSeed, 1));
const sparkMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 } },
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: `
    ${WAVE_GLSL}
    attribute float aSeed;
    varying float vB;
    void main() {
      vec2 p = position.xz;
      float shore = 1.0 - smoothstep(1.2, 2.6, p.y);
      float h = waveH(p, uTime);
      float crest = crestMask(p, h, uTime);
      float tw = pow(0.5 + 0.5 * sin(uTime * (${SPARK_TWINKLE.toFixed(2)} * (0.4 + aSeed) * 2.0) + aSeed * 40.0), 3.0);
      vB = crest * tw * shore;
      vec4 mv = modelViewMatrix * vec4(position.x, h + 0.06, position.z, 1.0);
      gl_PointSize = (1.0 + aSeed * 2.0) * (90.0 / max(1.0, -mv.z));
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: `
    varying float vB;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float a = smoothstep(0.5, 0.08, d) * vB;
      if (a < 0.01) discard;
      gl_FragColor = vec4(vec3(0.3, 0.98, 1.0) * a * 1.4, a);
    }
  `,
});
scene.add(new THREE.Points(sparkGeo, sparkMat));

// --- Stars ------------------------------------------------------------------------------------
const starCount = 320;
const starPos = new Float32Array(starCount * 3);
for (let i = 0; i < starCount; i++) {
  const a = Math.random() * Math.PI * 2;
  const r = 60 + Math.random() * 20;
  starPos[i * 3] = Math.cos(a) * r;
  starPos[i * 3 + 1] = 6 + Math.random() * 34;
  starPos[i * 3 + 2] = Math.sin(a) * r;
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
scene.add(
  new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, color: 0x9fb4c8, transparent: true, opacity: 0.65, depthWrite: false })
  )
);

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const t = clock.getElapsedTime();
  oceanMat.uniforms.uTime.value = t;
  beachMat.uniforms.uTime.value = t;
  sparkMat.uniforms.uTime.value = t;
  const swash = SWASH_BASE + (Math.sin(t * SWELL_SPEED) * 0.5 + 0.5) * SWASH_RANGE;
  beachMat.uniforms.uSwash.value = swash;
  readout.textContent = `${swash.toFixed(1)} m`;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

renderer.render(scene, camera);
