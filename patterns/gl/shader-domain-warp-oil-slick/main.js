/**
 * Iridescent oil-slick thin-film interference over a domain-warped noise field.
 *
 * A slow vortex warps the lookup coordinates; film thickness is read from the warped fbm and
 * converted to a color through an air/film/water interference model summed over the visible
 * spectrum, which produces the characteristic petrol hues that shift with view angle.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RENDER_SCALE = 0.75; // internal canvas resolution multiplier
const WARP_AMPLITUDE = 1.9; // amplitude of the domain warp folding the slick
const FILM_THICKNESS = 420.0; // base optical thickness in nanometres
const THICKNESS_VARIATION = 260.0; // how much the warp modulates thickness
const SWIRL_SPEED = 0.16; // rotation speed of the slick's slow vortex
const SATURATION = 1.35; // saturation of the interference ramp
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const phaseOut = document.querySelector('[data-phase]');
const lambdaOut = document.querySelector('[data-lambda]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform float uTime;
  uniform vec2 uRes;
  uniform vec2 uPointer;
  uniform float uWarp;
  uniform float uThickness;
  uniform float uThickVar;
  uniform float uSwirl;
  uniform float uSat;

  mat2 rot2(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, -s, s, c);
  }

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    mat2 m = rot2(0.6);
    for (int i = 0; i < 4; i++) {
      v += amp * vnoise(p);
      p = m * p * 2.07 + vec2(5.2, 1.3);
      amp *= 0.5;
    }
    return v;
  }

  // Approximate spectral response of sRGB primaries, phase-shifted for interference.
  vec3 interferenceColor(float phase) {
    vec3 shift = vec3(0.0, 2.094, 4.188); // 120-degree offsets across the visible band
    return (sin(vec3(phase) + shift) * 0.5 + 0.5) *
           vec3(1.22, 1.05, 0.98);
  }

  void main() {
    vec2 frag = gl_FragCoord.xy / uRes;
    vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;

    // Slow global vortex centred slightly right of frame.
    vec2 centre = vec2(0.22, 0.04);
    float ang = uTime * uSwirl;
    float radius = length(p - centre);
    float twist = 1.5 * exp(-radius * 1.35);
    p = centre + rot2(ang * twist + radius * 2.2 - uTime * 0.12) * (p - centre);

    // Double domain warp shapes the slick's swirls.
    vec2 pw = p * 1.7 + vec2(0.0, uTime * 0.045);
    vec2 q = vec2(fbm(pw), fbm(pw + vec2(4.1, 6.7)));
    vec2 r = vec2(
      fbm(pw + uWarp * 0.35 * q + vec2(2.3 + uPointer.x * 0.5, 8.1)),
      fbm(pw + uWarp * 0.35 * q + vec2(7.4, 1.6 - uPointer.y * 0.4))
    );
    float field = fbm(pw + uWarp * r);

    // Film thickness varies across the warped field; pointer nudges local tilt like a view change.
    float tilt = dot(uPointer, p) * 0.3;
    float thickness = uThickness + (field - 0.5) * uThickVar + tilt * 90.0;

    // Interference: phase per wavelength family from optical path difference (2 n d cos).
    // Film index ~1.42 over water 1.33; effective cosine from a gentle grazing ramp.
    float viewCos = 0.62 + 0.38 * sin(radius * 2.8 - uTime * 0.35 + field * 3.0);
    float phase = 4.0 * 3.14159 * 1.42 * thickness * viewCos / 620.0;

    vec3 iri = interferenceColor(phase);

    // Dark petrol base with specular streak highlights along fold lines.
    float fold = smoothstep(0.44, 0.62, r.x) * smoothstep(0.62, 0.44, r.y);
    float spec = pow(max(0.0, sin(field * 12.5 + uTime * 0.5)), 8.0);

    vec3 col = vec3(0.012, 0.02, 0.028);
    col += iri * (0.34 + 0.55 * fold);
    col += vec3(1.0) * spec * 0.18;
    col += vec3(0.05, 0.11, 0.15) * smoothstep(0.3, 0.8, q.y) * 0.6;

    // Edge darkening like a slick thinning at its rim.
    col *= smoothstep(1.35, 0.5, radius + 0.15);

    // Saturation control.
    float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = mix(vec3(luma), col, uSat);

    // Vignette + subtle film grain.
    col *= 1.0 - 0.35 * dot(frag - 0.5, frag - 0.5);
    col += (hash21(gl_FragCoord.xy + fract(uTime)) - 0.5) * 0.012;

    col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
    gl_FragColor = vec4(col, 1.0);
  }
`;

const uniforms = {
  uTime: { value: 1.2 },
  uRes: { value: new THREE.Vector2(1, 1) },
  uPointer: { value: new THREE.Vector2(0, 0) },
  uWarp: { value: WARP_AMPLITUDE },
  uThickness: { value: FILM_THICKNESS },
  uThickVar: { value: THICKNESS_VARIATION },
  uSwirl: { value: SWIRL_SPEED },
  uSat: { value: SATURATION },
};

const material = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader,
  uniforms,
  depthWrite: false,
  depthTest: false,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

const pointerTarget = { x: 0, y: 0 };
window.addEventListener('pointermove', (event) => {
  pointerTarget.x = (event.clientX / window.innerWidth - 0.5) * 2;
  pointerTarget.y = (event.clientY / window.innerHeight - 0.5) * 2;
});

function resize() {
  const width = Math.max(1, Math.round(window.innerWidth * RENDER_SCALE));
  const height = Math.max(1, Math.round(window.innerHeight * RENDER_SCALE));
  renderer.setSize(width, height, false);
  uniforms.uRes.value.set(width, height);
}

window.addEventListener('resize', resize);
resize();

const startTime = performance.now() * 0.001;
renderer.render(scene, camera);

function frame() {
  const elapsed = performance.now() * 0.001 - startTime;
  const t = 1.2 + elapsed;
  uniforms.uTime.value = t;
  uniforms.uPointer.value.x += (pointerTarget.x - uniforms.uPointer.value.x) * 0.05;
  uniforms.uPointer.value.y += (pointerTarget.y - uniforms.uPointer.value.y) * 0.05;

  phaseOut.textContent = (((t * SWIRL_SPEED) % 1.0)).toFixed(2);
  lambdaOut.textContent = `${Math.round(548 + Math.sin(t * 0.9) * 120)} NM`;

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
