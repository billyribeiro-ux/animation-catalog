/**
 * Pointer-driven gravitational lens. A fullscreen shader bends a procedural starfield
 * around the smoothed pointer: every sample is deflected toward the mass with a 1/r²
 * falloff, which mirrors stars across the critical curve, and an additive glow marks the
 * Einstein ring. Pure fragment work — no geometry, no post.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RING_RADIUS = 0.17; // Einstein ring radius, in viewport-height units
const DEFLECTION = 1.0;   // overall strength of the pull toward the mass
const FOLLOW = 10.0;      // exponential rate the lens chases the pointer (1/s)
const TWINKLE = 1.7;      // star twinkle speed
// ---------------------------------------------------------------------------------------------

const VERT = 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }';

const FRAG = `
  uniform float uTime;
  uniform vec2 uRes;
  uniform vec2 uMouse;
  uniform float uTwinkle;

  float h21(vec2 q) {
    return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453);
  }

  float vnoise(vec2 q) {
    vec2 i = floor(q);
    vec2 f = fract(q);
    f = f * f * (3.0 - 2.0 * f);
    float a = h21(i);
    float b = h21(i + vec2(1.0, 0.0));
    float c = h21(i + vec2(0.0, 1.0));
    float d = h21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  vec3 starLayer(vec2 q, float scale, float density, float gain) {
    vec2 g = q * scale;
    vec2 id = floor(g);
    vec2 f = fract(g) - 0.5;
    float hh = h21(id);
    vec2 off = vec2(h21(id + 4.7), h21(id + 9.3)) - 0.5;
    float dist = length(f - off * 0.72);
    float star = smoothstep(0.17, 0.0, dist) * step(hh, density);
    float tw = 0.55 + 0.45 * sin(uTime * (uTwinkle + hh * 2.2) + hh * 41.0);
    float bright = 0.35 + 0.65 * h21(id + 2.2);
    return star * tw * bright * gain * vec3(0.88, 0.94, 1.0);
  }

  vec3 field(vec2 q) {
    vec3 col = vec3(0.0);
    float neb = vnoise(q * 2.3 + uTime * 0.02) * 0.6 + vnoise(q * 4.7 - uTime * 0.014) * 0.4;
    col += neb * vec3(0.10, 0.13, 0.24) * 0.55;
    col += starLayer(q, 11.0, 0.20, 1.0);
    col += starLayer(q, 26.0, 0.13, 0.62);
    col += starLayer(q, 52.0, 0.09, 0.35);
    return col;
  }

  void main() {
    vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
    vec2 m = (uMouse * uRes - 0.5 * uRes) / uRes.y;
    vec2 d = p - m;
    float r = max(length(d), 0.002);
    // deflection toward the mass: sources appear displaced toward the lens, so we sample
    // the field closer to it; inside the critical curve the sample flips to the far side,
    // which is what draws the mirrored arcs.
    float k = RING_RADIUS * RING_RADIUS * DEFLECTION / (r * r);
    vec3 col = field(p - d * k);
    // magnification stretch just outside the ring
    col *= 1.0 + 0.8 * exp(-pow((r - RING_RADIUS) / 0.07, 2.0));
    // the Einstein ring itself
    col += exp(-pow((r - RING_RADIUS) / 0.011, 2.0)) * vec3(1.0, 0.82, 0.58) * 1.7;
    // hot shimmer where the mass sits
    col += exp(-pow(r / (RING_RADIUS * 0.42), 2.0)) * vec3(1.0, 0.72, 0.45)
      * (0.20 + 0.06 * sin(uTime * 2.3));
    col += vec3(0.010, 0.014, 0.028);
    col *= 1.0 - 0.4 * dot(p * 0.72, p * 0.72);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const stage = document.querySelector('[data-stage]');
const outX = document.querySelector('[data-x]');
const outY = document.querySelector('[data-y]');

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
  uTwinkle: { value: TWINKLE },
};
const material = new THREE.ShaderMaterial({
  uniforms,
  defines: { RING_RADIUS: RING_RADIUS.toFixed(4), DEFLECTION: DEFLECTION.toFixed(3) },
  vertexShader: VERT,
  fragmentShader: FRAG,
});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

const target = new THREE.Vector2(0.5, 0.5);
window.addEventListener('pointermove', (e) => {
  target.set(e.clientX / window.innerWidth, 1 - e.clientY / window.innerHeight);
});

const signed = (v) => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(3)}`;

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  // frame-rate independent follow so the lens keeps up even at low fps
  uniforms.uMouse.value.lerp(target, 1 - Math.exp(-FOLLOW * dt));
  uniforms.uTime.value = now / 1000;
  outX.textContent = signed((uniforms.uMouse.value.x - 0.5) * 2);
  outY.textContent = signed((uniforms.uMouse.value.y - 0.5) * 2);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

renderer.render(scene, camera);
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
});
