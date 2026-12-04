/**
 * Rotated CMYK halftone screen.
 *
 * A full-screen shader builds a moving gradient scene, separates it into CMYK inks with the
 * GCR formula, and screens each ink into halftone dots at its own print angle (C 15°,
 * M 75°, Y 0°, K 45°). Dot radius is area-proportional to coverage, so overlapping rosettes
 * reproduce the colour, and the dots visibly crawl as the scene moves underneath.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const CELLS_H = 110; // halftone cells across the screen height
const DOT_SOFT = 0.09; // softness of the dot edge, in cell units
const ANG_C = 15; // cyan screen angle, degrees
const ANG_M = 75; // magenta screen angle
const ANG_Y = 0; // yellow screen angle
const ANG_K = 45; // black screen angle
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const uniforms = {
  uTime: { value: 0 },
  uRes: { value: new THREE.Vector2(1, 1) },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    void main() {
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform vec2 uRes;

    const float CELLS_H = ${CELLS_H.toFixed(1)};
    const float DOT_SOFT = ${DOT_SOFT.toFixed(2)};

    float hash21(vec2 p) {
      p = fract(p * vec2(234.34, 435.345));
      p += dot(p, p + 34.23);
      return fract(p.x * p.y);
    }

    float blob(vec2 p, vec2 c, float r) {
      return smoothstep(r, 0.0, length(p - c));
    }

    // The moving gradient scene that the press will reproduce.
    vec3 sceneColor(vec2 p, float t) {
      vec3 col = vec3(1.0);
      col = mix(col, vec3(0.85, 0.16, 0.10),
        blob(p, vec2(-0.55 + sin(t * 0.31) * 0.25, 0.22 + cos(t * 0.23) * 0.14), 0.62) * 0.85);
      col = mix(col, vec3(0.10, 0.35, 0.85),
        blob(p, vec2(0.52 + cos(t * 0.27) * 0.3, -0.1 + sin(t * 0.19) * 0.2), 0.66) * 0.82);
      col = mix(col, vec3(0.95, 0.72, 0.08),
        blob(p, vec2(0.05 + sin(t * 0.17 + 2.0) * 0.35, -0.52 + cos(t * 0.29) * 0.15), 0.55) * 0.72);
      float sweep = 1.0 - smoothstep(-0.55, 0.35, p.y + sin(t * 0.2) * 0.18);
      col = mix(col, vec3(0.16, 0.14, 0.2), sweep * 0.6);
      return col;
    }

    // One halftone screen: rotated grid, dot radius proportional to ink coverage.
    float dotScreen(vec2 p, float angleDeg, float freq, float ink) {
      float a = angleDeg * 0.0174532925;
      float c = cos(a);
      float s = sin(a);
      vec2 q = vec2(c * p.x - s * p.y, s * p.x + c * p.y) * freq;
      vec2 f = fract(q) - 0.5;
      float radius = sqrt(clamp(ink, 0.0, 1.0)) * 0.68;
      return smoothstep(radius, radius - DOT_SOFT, length(f));
    }

    void main() {
      vec2 p = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
      vec3 src = sceneColor(p, uTime);

      // GCR separation: black from the common part, CMY from what is left.
      float k = 1.0 - max(src.r, max(src.g, src.b));
      float denom = max(1.0 - k, 1e-4);
      float c = (denom - src.r) / denom;
      float m = (denom - src.g) / denom;
      float y = (denom - src.b) / denom;

      float freq = CELLS_H * 0.5;
      float inkC = dotScreen(p, 15.0, freq, c);
      float inkM = dotScreen(p, 75.0, freq, m);
      float inkY = dotScreen(p, 0.0, freq, y);
      float inkK = dotScreen(p, 45.0, freq, k);

      // Subtractive compositing on paper.
      vec3 col = vec3(1.0);
      col *= 1.0 - inkC * vec3(1.0, 0.25, 0.1);
      col *= 1.0 - inkM * vec3(0.15, 0.95, 0.25);
      col *= 1.0 - inkY * vec3(0.05, 0.12, 0.95);
      col *= 1.0 - inkK;
      col *= 0.965 + 0.035 * hash21(gl_FragCoord.xy);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
quad.frustumCulled = false;
scene.add(quad);

function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight);
  const dpr = renderer.getPixelRatio();
  uniforms.uRes.value.set(
    Math.round(window.innerWidth * dpr),
    Math.round(window.innerHeight * dpr),
  );
}
window.addEventListener('resize', resize);
resize();

const start = performance.now();
function frame(now) {
  uniforms.uTime.value = (now - start) / 1000;
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
renderer.render(scene, camera); // one synchronous frame so the first capture is never blank
requestAnimationFrame(frame);
