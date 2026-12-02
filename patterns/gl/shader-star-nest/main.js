/**
 * The fractal star nest.
 *
 * A volumetric flight through kaliset space: the ray is stepped through a tiled volume,
 * every slice is folded by the iterated map p = abs(p) / dot(p, p) - c, and the accumulated
 * folding measure brightens the slice. Slices fade with distance (distfading) so depth
 * layers stack into nebulae, and a dark-matter term swallows light where the fold measure
 * runs hot. The camera drifts through the volume while the view direction slowly rotates.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RES_SCALE = 0.5; // internal render size vs stage size (software WebGL budget)
const SPEED = 0.05; // how fast the camera drifts through fractal space
const VOLSTEPS = 15; // depth slices accumulated per pixel
const ITERATIONS = 11; // kaliset folds per slice; more is finer detail
const FORMUPARAM = 0.56; // the fold constant; small changes reshape the whole nest
const BRIGHTNESS = 0.0016; // gain on the fold measure
const DARKMATTER = 0.34; // how much hot fold regions swallow light
const DISTFADING = 0.76; // per-slice fade: lower stacks fewer visible layers
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const clockEl = document.querySelector('[data-clock]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTime: { value: 0 },
  uResolution: { value: new THREE.Vector2(2, 2) },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  depthTest: false,
  depthWrite: false,
  vertexShader: `
    void main() {
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: `
    uniform float uTime;
    uniform vec2 uResolution;

    const float SPEED = ${SPEED.toFixed(3)};
    const int VOLSTEPS = ${VOLSTEPS};
    const int ITERATIONS = ${ITERATIONS};
    const float FORMUPARAM = ${FORMUPARAM.toFixed(3)};
    const float BRIGHTNESS = ${BRIGHTNESS.toFixed(4)};
    const float DARKMATTER = ${DARKMATTER.toFixed(3)};
    const float DISTFADING = ${DISTFADING.toFixed(3)};

    mat2 rot(float a) {
      float c = cos(a);
      float s = sin(a);
      return mat2(c, -s, s, c);
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy * 2.0 - uResolution) / uResolution.y;
      float t = uTime * SPEED + 0.25;

      vec3 dir = vec3(uv * 0.9, 1.0);
      dir.xy = rot(t * 1.1 + 0.62) * dir.xy;
      dir.xz = rot(sin(t * 0.7) * 0.4) * dir.xz;

      vec3 from = vec3(1.0, 0.5, 0.5);
      from += vec3(t * 2.0, t, -2.0);

      float s = 0.1;
      float fade = 0.2;
      vec3 v = vec3(0.0);
      for (int r = 0; r < VOLSTEPS; r++) {
        vec3 p = from + s * dir * 0.5;
        p = abs(vec3(0.85) - mod(p, vec3(1.7)));
        float pa = 0.0;
        float a = 0.0;
        for (int i = 0; i < ITERATIONS; i++) {
          p = abs(p) / max(dot(p, p), 1e-4) - FORMUPARAM;
          float lp = length(p);
          a += abs(lp - pa);
          pa = lp;
        }
        float dm = max(0.0, DARKMATTER - a * a * 0.001);
        a *= a * a;
        if (r > 6) fade *= 1.0 - dm;
        v += fade;
        v += vec3(s, s * s, s * s * s * s) * a * BRIGHTNESS * fade;
        fade *= DISTFADING;
        s += 0.1;
      }

      // Palette: indigo depths through teal clouds to warm stellar cores.
      float lum = dot(v, vec3(0.2126, 0.7152, 0.0722));
      vec3 col = mix(vec3(0.03, 0.06, 0.17), vec3(0.2, 0.5, 0.72), smoothstep(0.0, 1.0, lum));
      col = mix(col, vec3(1.12, 1.02, 0.9), smoothstep(0.7, 1.9, lum));

      col = 1.0 - exp(-col * 1.25);
      float vig = 1.0 - 0.28 * smoothstep(0.6, 1.6, length(uv));
      gl_FragColor = vec4(col * vig, 1.0);
    }
  `,
});

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
quad.frustumCulled = false;
scene.add(quad);

function resize() {
  const w = Math.max(2, Math.round(stage.clientWidth * RES_SCALE));
  const h = Math.max(2, Math.round(stage.clientHeight * RES_SCALE));
  renderer.setSize(w, h, false);
  uniforms.uResolution.value.set(w, h);
}
new ResizeObserver(resize).observe(stage);
resize();

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  uniforms.uTime.value = t;
  if (clockEl) clockEl.textContent = 'T+' + t.toFixed(1).padStart(6, '0') + ' S';
  renderer.render(scene, camera);
});
