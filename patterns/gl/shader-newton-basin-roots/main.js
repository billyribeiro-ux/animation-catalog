/**
 * Newton-Raphson polynomial root basins in a full-screen fragment shader.
 *
 * Uses the logarithmic derivative identity P'(z)/P(z) = sum_k 1/(z - r_k), so each Newton
 * step avoids high-degree polynomial overflow and responds smoothly as the five roots orbit.
 * A subtle complex relaxation angle gives the fractal basin boundaries a swirling vortex feel.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const ORBIT_SPEED = 0.72; // radians per second for the orbiting polynomial roots
const RELAX_IMAG = 0.16; // imaginary damping component that twists basin tendrils
const VIEW_SCALE = 2.05; // half-height of the complex plane visible on screen
const MAX_ITERS = 34; // maximum Newton-Raphson iterations per pixel
const START_TIME = 1.4; // initial phase offset so the roots open in an asymmetric arrangement
const DPR_CAP = 1.0; // pixel ratio cap for smooth software WebGL rendering
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const rootLabels = [...document.querySelectorAll('[data-root]')];
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR_CAP));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const roots = Array.from({ length: 5 }, () => new THREE.Vector2());
const resolution = new THREE.Vector2();
const pointer = new THREE.Vector2(0, 0);
const targetPointer = new THREE.Vector2(0, 0);

const vertexShader = /* glsl */ `
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;

  uniform vec2 uResolution;
  uniform float uTime;
  uniform vec2 uRoots[5];
  uniform vec2 uRelax;
  uniform float uViewScale;

  vec2 cinv(vec2 a) {
    float denom = max(dot(a, a), 1e-8);
    return vec2(a.x, -a.y) / denom;
  }

  vec2 cdiv(vec2 a, vec2 b) {
    float denom = max(dot(b, b), 1e-8);
    return vec2(a.x * b.x + a.y * b.y, a.y * b.x - a.x * b.y) / denom;
  }

  vec3 rootBaseColor(int idx) {
    if (idx == 0) return vec3(0.86, 0.28, 0.16); // burnt vermilion
    if (idx == 1) return vec3(0.90, 0.67, 0.30); // antique gold
    if (idx == 2) return vec3(0.14, 0.58, 0.56); // mineral teal
    if (idx == 3) return vec3(0.22, 0.34, 0.72); // deep cobalt
    return vec3(0.76, 0.71, 0.63);               // warm stone ivory
  }

  void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution) / min(uResolution.x, uResolution.y);
    // Offset slightly right on wide screens so the composition balances the left headline.
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 centerOffset = vec2(smoothstep(1.1, 1.8, aspect) * 0.22, 0.04);
    vec2 z = (uv - centerOffset) * uViewScale;

    float eps = 0.0025;
    float logEps = log(eps);
    float prevDist = 10.0;
    float smoothIter = float(${MAX_ITERS});
    int bestRoot = 0;

    for (int i = 0; i < ${MAX_ITERS}; i++) {
      vec2 sumInv = vec2(0.0);
      float minDist2 = 1e9;
      int nearest = 0;

      for (int k = 0; k < 5; k++) {
        vec2 diff = z - uRoots[k];
        float d2 = dot(diff, diff);
        if (d2 < minDist2) {
          minDist2 = d2;
          nearest = k;
        }
        sumInv += cinv(diff);
      }

      float dist = sqrt(minDist2);
      bestRoot = nearest;

      if (dist < eps) {
        float lp = log(max(prevDist, eps * 1.0001));
        float ld = log(max(dist, 1e-7));
        float frac = clamp((lp - logEps) / max(lp - ld, 1e-5), 0.0, 1.0);
        smoothIter = float(i) + frac;
        break;
      }

      prevDist = dist;
      z -= cdiv(uRelax, sumInv);
    }

    vec3 base = rootBaseColor(bestRoot);

    // Sculpted ceramic shading from smooth convergence speed.
    float normIter = smoothIter / float(${MAX_ITERS});
    float shade = exp(-smoothIter * 0.135);
    float wave = 0.5 + 0.5 * cos(smoothIter * 0.75 - uTime * 1.2);

    vec3 deepShadow = vec3(0.035, 0.04, 0.06);
    vec3 basinCol = mix(deepShadow, base, 0.22 + 0.78 * pow(shade, 0.82));

    // Silky iridescent rim along chaotic Julia-like fractal boundaries.
    float boundaryGlow = smoothstep(0.18, 0.62, normIter) * (1.0 - smoothstep(0.62, 0.98, normIter));
    vec3 filigree = mix(vec3(0.98, 0.80, 0.48), vec3(0.55, 0.88, 0.92), wave);
    basinCol += filigree * boundaryGlow * 0.62;

    // Fine contour striations that reveal convergence topography.
    float contour = pow(0.5 + 0.5 * cos(smoothIter * 3.14159265), 10.0);
    basinCol += base * contour * 0.14 * (1.0 - normIter);

    // Subtle dark crease right inside the deepest fractal seams.
    basinCol *= 1.0 - 0.55 * smoothstep(0.76, 1.0, normIter);

    // Luminous pinpoint beacons at the five orbiting roots.
    vec2 zWorld = (uv - centerOffset) * uViewScale;
    for (int k = 0; k < 5; k++) {
      float rd = length(zWorld - uRoots[k]);
      float halo = exp(-rd * 26.0) * 0.55;
      float core = smoothstep(0.032, 0.011, rd);
      float ring = smoothstep(0.012, 0.0, abs(rd - 0.065)) * 0.45;
      basinCol += mix(rootBaseColor(k), vec3(1.0, 0.96, 0.88), 0.7) * (halo + core * 0.85 + ring);
    }

    // Subtle studio vignette for crisp edge framing.
    float vig = 1.0 - 0.28 * dot(uv, uv);
    basinCol *= clamp(vig, 0.58, 1.0);

    // Gentle filmic shoulder compression.
    basinCol = basinCol / (1.0 + basinCol * 0.22);
    gl_FragColor = vec4(pow(max(basinCol, 0.0), vec3(0.95)), 1.0);
  }
`;

const uniforms = {
  uResolution: { value: resolution },
  uTime: { value: START_TIME },
  uRoots: { value: roots },
  uRelax: { value: new THREE.Vector2(1.0, 0.0) },
  uViewScale: { value: VIEW_SCALE },
};

const material = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader,
  uniforms,
  depthWrite: false,
  depthTest: false,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

const SUBSCRIPTS = ['₁', '₂', '₃', '₄', '₅'];
const fmt = (n) => `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(2)}`;

function updateRoots(t) {
  const s = t * ORBIT_SPEED;
  const px = pointer.x * 0.28;
  const py = pointer.y * 0.28;

  // Five distinct epicyclic orbits so the symmetry continuously breaks and reforms.
  const specs = [
    [0.82 * Math.cos(s * 1.0 + 0.2) + 0.16 * Math.cos(s * 2.3) + px, 0.78 * Math.sin(s * 1.0 + 0.2) + 0.14 * Math.sin(s * 1.9) + py],
    [0.86 * Math.cos(s * 0.85 + 1.48) - 0.12 * Math.sin(s * 1.7), 0.82 * Math.sin(s * 0.85 + 1.48) + 0.15 * Math.cos(s * 2.1)],
    [0.74 * Math.cos(s * 1.15 + 2.75) + 0.18 * Math.cos(s * 1.4), 0.88 * Math.sin(s * 1.15 + 2.75) - 0.12 * Math.sin(s * 2.4)],
    [0.92 * Math.cos(s * 0.72 + 4.02) - 0.14 * Math.cos(s * 2.0), 0.72 * Math.sin(s * 0.72 + 4.02) + 0.16 * Math.sin(s * 1.6)],
    [0.52 * Math.cos(-s * 1.32 + 5.15) - px * 0.6, 0.56 * Math.sin(-s * 1.32 + 5.15) - py * 0.6],
  ];

  for (let i = 0; i < 5; i++) {
    roots[i].set(specs[i][0], specs[i][1]);
    if (rootLabels[i]) {
      rootLabels[i].textContent = `r${SUBSCRIPTS[i]}  ${fmt(specs[i][0])} ${specs[i][1] >= 0 ? '+' : '−'} ${Math.abs(specs[i][1]).toFixed(2)}i`;
    }
  }

  uniforms.uRelax.value.set(1.0 + 0.06 * Math.cos(s * 0.9), RELAX_IMAG * Math.sin(s * 1.15 + 0.6));
}

function resize() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR_CAP));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.getDrawingBufferSize(resolution);
}

window.addEventListener('resize', resize);
window.addEventListener('pointermove', (event) => {
  targetPointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  targetPointer.y = -((event.clientY / window.innerHeight) * 2 - 1);
});

resize();

const startWall = performance.now();
function renderFrame(elapsedSeconds) {
  const scale = reduced ? 0.18 : 1.0;
  const t = START_TIME + elapsedSeconds * scale;
  pointer.lerp(targetPointer, 0.08);
  uniforms.uTime.value = t;
  updateRoots(t);
  renderer.render(scene, camera);
}

// Synchronous first draw so the canvas is painted before the first capture.
renderFrame(0);

function frame(now) {
  renderFrame((now - startWall) * 0.001);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
