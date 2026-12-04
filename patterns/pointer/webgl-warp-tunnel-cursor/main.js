/**
 * Endless warp tunnel in a single fragment shader. The tunnel is built in polar space:
 * depth = scale/r with the rings and spokes scrolling along it over time. The vanishing
 * point is pulled toward the smoothed pointer, so the whole bore bends toward the cursor,
 * and the scroll velocity rises with the pointer's distance from centre.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const CENTER_PULL = 0.34;   // how far the vanishing point chases the pointer
const BASE_VEL = 1.6;       // stream speed with the pointer at centre
const VELOCITY_GAIN = 2.6;  // extra speed per unit of pointer offset
const DEPTH_SCALE = 0.32;   // ring density: depth = scale / radius
const TWIST = 0.35;         // spiral twist of the spokes along the bore
const SPIKES = 14.0;        // longitudinal lines around the tube
const RINGS = 9.0;          // rings per depth unit
const FOLLOW = 10.0;        // exponential rate the tunnel leans toward the pointer (1/s)
// ---------------------------------------------------------------------------------------------

const VERT = 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }';

const FRAG = `
  uniform float uTime;
  uniform vec2 uRes;
  uniform vec2 uMouse;

  void main() {
    vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
    vec2 off = (uMouse - 0.5) * vec2(uRes.x / uRes.y, 1.0);
    vec2 q = p - off * CENTER_PULL;
    float r = length(q) + 1e-4;
    float a = atan(q.y, q.x);
    float vel = BASE_VEL + VELOCITY_GAIN * length(off);
    float depth = DEPTH_SCALE / r;
    float z = depth + uTime * vel;
    float u = a / 6.28318 + z * TWIST;
    float gu = fract(u * SPIKES);
    float gv = fract(z * RINGS);
    float lu = smoothstep(0.07, 0.0, min(gu, 1.0 - gu));
    float lv = smoothstep(0.10, 0.0, min(gv, 1.0 - gv));
    float grid = max(lu, lv);
    float core = exp(-r * 7.0);
    float fade = smoothstep(0.015, 0.22, r);
    vec3 tint = mix(vec3(1.0, 0.2, 0.55), vec3(0.15, 0.8, 1.0), clamp(depth * 0.16, 0.0, 1.0));
    vec3 col = tint * grid * fade * (0.85 + 0.35 * core);
    col += vec3(0.5, 0.9, 1.0) * core * 0.5;
    // shimmer travelling with the stream so the surface never sits still
    col *= 0.8 + 0.25 * sin(z * 9.0 - uTime * vel * 6.28318);
    col *= 1.0 - 0.32 * dot(p * 0.7, p * 0.7);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const stage = document.querySelector('[data-stage]');
const outV = document.querySelector('[data-v]');
const outOff = document.querySelector('[data-off]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const uniforms = {
  uTime: { value: 0 },
  uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uMouse: { value: new THREE.Vector2(0.5, 0.5) },
};
scene.add(new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({
    uniforms,
    defines: {
      CENTER_PULL: CENTER_PULL.toFixed(3),
      BASE_VEL: BASE_VEL.toFixed(3),
      VELOCITY_GAIN: VELOCITY_GAIN.toFixed(3),
      DEPTH_SCALE: DEPTH_SCALE.toFixed(4),
      TWIST: TWIST.toFixed(3),
      SPIKES: SPIKES.toFixed(1),
      RINGS: RINGS.toFixed(1),
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
  }),
));

const target = new THREE.Vector2(0.5, 0.5);
window.addEventListener('pointermove', (e) => {
  target.set(e.clientX / window.innerWidth, 1 - e.clientY / window.innerHeight);
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  uniforms.uMouse.value.lerp(target, 1 - Math.exp(-FOLLOW * dt));
  uniforms.uTime.value = now / 1000;
  const m = uniforms.uMouse.value;
  const aspect = window.innerWidth / window.innerHeight;
  const drift = Math.hypot((m.x - 0.5) * aspect, m.y - 0.5);
  outV.textContent = (BASE_VEL + VELOCITY_GAIN * drift).toFixed(2);
  outOff.textContent = drift.toFixed(3);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

renderer.render(scene, camera);
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
});
