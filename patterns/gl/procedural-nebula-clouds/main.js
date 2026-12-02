/**
 * Layered FBM domain-warped nebula clouds drifting in GLSL with twinkling depth-sorted
 * starfield points.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const DRIFT_SPEED = 0.28; // nebula cloud drift speed
const STAR_COUNT = 1600; // twinkling starfield point count
const WARP_STRENGTH = 1.45; // domain-warp amplitude
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const bgScene = new THREE.Scene();
const bgCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const nebulaUniforms = {
  uTime: { value: 0 },
  uResolution: { value: new THREE.Vector2(renderer.domElement.width, renderer.domElement.height) },
  uWarp: { value: WARP_STRENGTH },
};

const nebulaQuad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({
    uniforms: nebulaUniforms,
    depthWrite: false,
    vertexShader: /* glsl */ `
      void main() {
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime;
      uniform vec2 uResolution;
      uniform float uWarp;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.52;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 5; i++) {
          v += a * vnoise(p);
          p = rot * p * 2.04 + vec2(11.3, 7.7);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution) / min(uResolution.x, uResolution.y);
        float t = uTime;
        vec2 p = uv * 2.1 + vec2(t * 0.25, -t * 0.12);

        // Two-stage domain warping for billowing cosmic gas filaments
        vec2 q = vec2(fbm(p + vec2(0.0, t * 0.18)), fbm(p + vec2(5.2, 1.3 - t * 0.14)));
        vec2 r = vec2(fbm(p + uWarp * q + vec2(1.7, 9.2 + t * 0.2)), fbm(p + uWarp * q + vec2(8.3, 2.8 - t * 0.15)));
        float f = fbm(p + uWarp * r);

        vec3 voidCol = vec3(0.012, 0.015, 0.036);
        vec3 indigoCloud = vec3(0.11, 0.12, 0.34);
        vec3 roseCloud = vec3(0.76, 0.22, 0.48);
        vec3 cyanCloud = vec3(0.12, 0.62, 0.78);
        vec3 goldCore = vec3(1.0, 0.82, 0.55);

        vec3 col = mix(voidCol, indigoCloud, smoothstep(0.18, 0.62, f));
        col = mix(col, roseCloud, smoothstep(0.38, 0.78, q.x) * smoothstep(0.25, 0.75, f));
        col = mix(col, cyanCloud, smoothstep(0.45, 0.85, r.y) * 0.65);
        col += goldCore * pow(clamp(f * r.x * 1.4, 0.0, 1.0), 3.6) * 0.95;

        // Soft dark dust vignette
        float vig = 1.0 - 0.38 * dot(uv, uv);
        col *= clamp(vig, 0.38, 1.05);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
bgScene.add(nebulaQuad);

// Foreground depth-sorted twinkling starfield
const starScene = new THREE.Scene();
const starCamera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 80);
starCamera.position.set(0, 0, 16);

const positions = new Float32Array(STAR_COUNT * 3);
const sizes = new Float32Array(STAR_COUNT);
const phases = new Float32Array(STAR_COUNT);
const colors = new Float32Array(STAR_COUNT * 3);

let seed = 42;
const nextRand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const palette = [
  [0.98, 0.97, 1.0],
  [0.75, 0.88, 1.0],
  [1.0, 0.86, 0.74],
  [1.0, 0.76, 0.88],
];

for (let i = 0; i < STAR_COUNT; i++) {
  positions[i * 3] = (nextRand() - 0.5) * 44;
  positions[i * 3 + 1] = (nextRand() - 0.5) * 28;
  positions[i * 3 + 2] = -nextRand() * 34;
  sizes[i] = 1.2 + Math.pow(nextRand(), 2.6) * 4.2;
  phases[i] = nextRand() * Math.PI * 2;
  const c = palette[Math.floor(nextRand() * palette.length)];
  colors[i * 3] = c[0];
  colors[i * 3 + 1] = c[1];
  colors[i * 3 + 2] = c[2];
}

const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
starGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
starGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
starGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

const starUniforms = { uTime: { value: 0 } };
const stars = new THREE.Points(
  starGeo,
  new THREE.ShaderMaterial({
    uniforms: starUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute float aSize;
      attribute float aPhase;
      attribute vec3 aColor;
      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        vec3 p = position;
        p.x = mod(p.x + uTime * 0.45 + 22.0, 44.0) - 22.0;
        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        float depthScale = 18.0 / max(-mvPos.z, 1.0);
        gl_PointSize = clamp(aSize * depthScale, 1.0, 10.0);
        vColor = aColor;
        vTwinkle = 0.45 + 0.55 * sin(uTime * 3.4 + aPhase);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        if (d > 0.5) discard;
        float glow = exp(-d * d * 18.0);
        gl_FragColor = vec4(vColor * glow * vTwinkle, glow * vTwinkle);
      }
    `,
  })
);
starScene.add(stars);

renderer.autoClear = false;

function renderFrame(seconds) {
  nebulaUniforms.uTime.value = seconds * DRIFT_SPEED;
  starUniforms.uTime.value = seconds;
  renderer.clear();
  renderer.render(bgScene, bgCamera);
  renderer.render(starScene, starCamera);
}

renderFrame(2.0);

const startTime = performance.now();
function loop(now) {
  renderFrame((now - startTime) / 1000 + 2.0);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

window.addEventListener('resize', () => {
  starCamera.aspect = window.innerWidth / window.innerHeight;
  starCamera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  nebulaUniforms.uResolution.value.set(renderer.domElement.width, renderer.domElement.height);
});
