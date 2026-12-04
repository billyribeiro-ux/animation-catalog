/**
 * Infinite polar-coordinate texture tunnel.
 *
 * Screen radius maps to tunnel depth (1/r) and screen angle to the around-the-wall
 * coordinate, so a flat animated grid becomes an endless tunnel. The along-tunnel offset
 * is the closed-form integral of a sinusoidal speed, which gives acceleration surges that
 * stay a pure function of time; twist is applied per unit depth so the tunnel corkscrews.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 12; // panels around the tunnel
const RING_FREQ = 0.55; // rings per unit depth
const FLOW_BASE = 1.1; // mean forward speed, in rings per second
const FLOW_AMPL = 0.85; // amplitude of the acceleration surge
const ACCEL_FREQ = 0.5; // radians per second of the speed sine
const TWIST = 1.6; // radians of corkscrew per unit depth
const ROLL = 0.06; // camera roll, radians per second
const FOG = 0.1; // depth fog density; hides the far-end moire
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');

const flowSpeed = (t) => FLOW_BASE + FLOW_AMPL * Math.sin(t * ACCEL_FREQ);
const flowDistance = (t) => FLOW_BASE * t - (FLOW_AMPL / ACCEL_FREQ) * (Math.cos(t * ACCEL_FREQ) - 1);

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

    const float COLS = ${COLS.toFixed(1)};
    const float RING_FREQ = ${RING_FREQ.toFixed(3)};
    const float FLOW_BASE = ${FLOW_BASE.toFixed(3)};
    const float FLOW_AMPL = ${FLOW_AMPL.toFixed(3)};
    const float ACCEL_FREQ = ${ACCEL_FREQ.toFixed(3)};
    const float TWIST = ${TWIST.toFixed(3)};
    const float ROLL = ${ROLL.toFixed(3)};
    const float FOG = ${FOG.toFixed(3)};

    // Closed-form integral of the sinusoidal speed: pure function of time, no state.
    float flowDistance(float t) {
      return FLOW_BASE * t - (FLOW_AMPL / ACCEL_FREQ) * (cos(t * ACCEL_FREQ) - 1.0);
    }

    void main() {
      vec2 p = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
      float c = cos(ROLL * uTime);
      float s = sin(ROLL * uTime);
      p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);

      float r = max(length(p), 1e-4);
      float depth = 1.0 / r;
      float ang = atan(p.y, p.x);

      float twistPulse = TWIST * (0.75 + 0.25 * sin(uTime * 0.37));
      float u = (ang + twistPulse * depth) / TAU;          // around the wall, one per turn
      float v = depth * RING_FREQ + flowDistance(uTime);   // along the tunnel

      float checker = mod(floor(u * COLS) + floor(v), 2.0);
      float fu = abs(fract(u * COLS) - 0.5);
      float fv = abs(fract(v) - 0.5);
      float grout = smoothstep(0.46, 0.5, max(fu, fv));

      vec3 col = mix(vec3(0.023, 0.058, 0.082), vec3(0.031, 0.078, 0.106), checker);
      col += vec3(0.25, 0.85, 0.95) * grout * 0.9;
      float streak = pow(0.5 + 0.5 * sin(v * 3.0 * TAU), 8.0);
      col += vec3(0.55, 0.9, 1.0) * streak * 0.4;

      // Depth fog toward the vanishing point, plus a light at the end of the tunnel.
      col *= exp(-depth * FOG);
      col += vec3(0.75, 0.95, 1.0) * smoothstep(0.22, 0.0, r) * 0.8;
      col *= 1.0 - 0.35 * smoothstep(1.1, 1.9, r);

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
  const vel = String(Math.round(flowSpeed(t) * 90)).padStart(3, '0');
  readout.textContent = `VEL ${vel} M/S · DIST ${flowDistance(t).toFixed(1)}`;
  requestAnimationFrame(frame);
}
renderer.render(scene, camera); // one synchronous frame so the first capture is never blank
requestAnimationFrame(frame);
