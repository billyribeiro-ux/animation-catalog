/**
 * Droste spiral recursion.
 *
 * The fragment is mapped to log-polar coordinates (log r, angle). One recursion step is a
 * translation of log r by log(r2/r1) paired with a rotation, so folding with mod() nests
 * the frame annulus inside itself; because the twist is an integer number of periods per
 * full turn, the fold is seamless in the angle as well. The frame border straddles the
 * recursion seam, which is what hides the discontinuity: crossing it reads as the next
 * frame's outer edge. Advancing the log radius with time zooms inward forever.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RATIO = 0.62; // inner/outer radius of the fundamental annulus
const SPIRAL_TURNS = 2; // spiral arms per recursion step (integer keeps the fold seamless)
const ZOOM_SPEED = 0.22; // log units per second of endless inward zoom
const FRAME_W = 0.1; // frame border width, in log units
const HARMONICS = 14; // engraved spokes around each frame
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');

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

    #define TAU 6.28318530718

    const float RATIO = ${RATIO.toFixed(3)};
    const float SPIRAL_TURNS = ${SPIRAL_TURNS.toFixed(1)};
    const float ZOOM_SPEED = ${ZOOM_SPEED.toFixed(3)};
    const float FRAME_W = ${FRAME_W.toFixed(3)};
    const float HARMONICS = ${HARMONICS.toFixed(1)};

    float hash21(vec2 p) {
      p = fract(p * vec2(234.34, 435.345));
      p += dot(p, p + 34.23);
      return fract(p.x * p.y);
    }

    void main() {
      vec2 p = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y / 1.18;
      float r = max(length(p), 1e-5);
      float a = atan(p.y, p.x) + uTime * 0.05;

      float period = -log(RATIO);
      float twist = SPIRAL_TURNS * period / TAU;

      // Log-polar fold: one number labels which frame you are inside, mod() nests them.
      float phase = log(r) + uTime * ZOOM_SPEED;
      float lvl = mod(phase - twist * a, period);

      // Frame border straddling the recursion seam, with gilded inner and outer edges.
      float inBorder = 1.0 - min(
        smoothstep(FRAME_W * 0.72, FRAME_W, lvl),
        1.0 - smoothstep(period - FRAME_W, period - FRAME_W * 0.28, lvl)
      );
      float edgeIn = 1.0 - smoothstep(0.0, FRAME_W * 0.14, abs(lvl - FRAME_W));
      float edgeOut = 1.0 - smoothstep(0.0, FRAME_W * 0.14, abs(lvl - (period - FRAME_W)));

      vec3 wood = vec3(0.16, 0.1, 0.06);
      wood *= 0.9 + 0.18 * sin(lvl * 90.0 + a * 3.0 + sin(a * 7.0) * 0.5);
      wood += vec3(0.8, 0.45, 0.18) * max(edgeIn, edgeOut) * 0.55;

      // The picture: sepia sky deepening inward, engraved spokes, a copper band.
      float d = lvl / period;
      vec3 sky = mix(vec3(0.93, 0.82, 0.62), vec3(0.36, 0.2, 0.1), smoothstep(0.1, 0.95, d));
      float spokes = 0.5 + 0.5 * sin(a * HARMONICS + sin(d * 9.0) * 0.8);
      sky *= 0.86 + 0.14 * spokes;
      float waves = sin(d * 22.0 + sin(a * 5.0 + uTime * 0.2) * 1.5);
      sky *= 1.0 - 0.05 * waves;
      sky = mix(sky, vec3(0.78, 0.42, 0.18), 0.25 * smoothstep(0.4, 0.55, d) * (1.0 - smoothstep(0.55, 0.72, d)));

      vec3 col = mix(wood, sky, 1.0 - inBorder);

      // The recursion converges to a dark point at the centre.
      col = mix(vec3(0.1, 0.06, 0.03), col, smoothstep(0.02, 0.16, r));
      col *= 1.0 - 0.22 * smoothstep(0.9, 1.9, r);
      col += (hash21(gl_FragCoord.xy + fract(uTime) * 41.3) - 0.5) * 0.03;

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
  const t = (now - start) / 1000;
  uniforms.uTime.value = t;
  renderer.render(scene, camera);
  const depth = (t * ZOOM_SPEED).toFixed(1).padStart(5, '0');
  readout.textContent = `DEPTH ${depth} · SPIRAL ×${SPIRAL_TURNS}`;
  requestAnimationFrame(frame);
}
renderer.render(scene, camera); // one synchronous frame so the first capture is never blank
requestAnimationFrame(frame);
