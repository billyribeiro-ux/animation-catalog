/**
 * Swirl spin lens. The lens follows the smoothed pointer; inside its radius the image is
 * rotated by an angle that falls off from the centre, and the twist amount is an impulse
 * wound up by pointer travel. Stop moving and the impulse decays exponentially, so the
 * vortex visibly unwinds instead of snapping back.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const LENS_R = 0.21;    // lens radius, in viewport-height units
const SPIN_GAIN = 3.1;  // radians of twist at full impulse, at the lens centre
const WIND = 9.0;       // impulse gained per viewport-height of pointer travel
const DECAY = 1.35;     // exponential unwind rate (1/s)
const FOLLOW = 12.0;    // exponential rate the lens chases the pointer (1/s)
const ZOOM = 1.1;       // magnification inside the lens
// ---------------------------------------------------------------------------------------------

const VERT = 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }';

const FRAG = `
  uniform sampler2D uTex;
  uniform vec2 uRes;
  uniform vec2 uCover;
  uniform vec2 uLens;
  uniform float uSpin;

  mat2 rot(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, -s, s, c);
  }

  vec2 toUV(vec2 s) {
    vec2 frag = s * uRes.y + 0.5 * uRes;
    vec2 uv = frag / uRes;
    return (uv - 0.5) * uCover + 0.5;
  }

  void main() {
    vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
    vec2 d = p - uLens;
    float r = length(d);
    float fall = pow(clamp(1.0 - r / LENS_R, 0.0, 1.0), 1.6);
    float ang = uSpin * SPIN_GAIN * fall;
    vec3 inside = texture2D(uTex, toUV(uLens + rot(ang) * d / ZOOM)).rgb;
    // faint dispersion: red and blue sampled a touch in and out from green
    vec3 ir = texture2D(uTex, toUV(uLens + rot(ang) * d * 0.985 / ZOOM)).rgb;
    vec3 ib = texture2D(uTex, toUV(uLens + rot(ang) * d * 1.015 / ZOOM)).rgb;
    inside = vec3(ir.r, inside.g, ib.b);
    vec3 outside = texture2D(uTex, toUV(p)).rgb * 0.86;
    float insideM = smoothstep(LENS_R, LENS_R - 0.004, r);
    vec3 col = mix(outside, inside, insideM);
    col += vec3(0.92, 0.95, 1.0) * exp(-pow((r - LENS_R) / 0.005, 2.0)) * 0.5;
    col *= 1.0 - smoothstep(LENS_R * 0.55, LENS_R, r) * 0.28 * insideM;
    col -= vec3(0.03) * exp(-pow((r - LENS_R - 0.02) / 0.05, 2.0));
    gl_FragColor = vec4(col, 1.0);
  }
`;

const hero = document.querySelector('[data-hero]');
const stage = document.querySelector('[data-stage]');
const ring = document.querySelector('[data-ring]');
const outOmega = document.querySelector('[data-omega]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const uniforms = {
  uTime: { value: 0 },
  uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uCover: { value: new THREE.Vector2(1, 1) },
  uLens: { value: new THREE.Vector2(0, 0) },
  uTex: { value: new THREE.Texture() },
  uSpin: { value: 0 },
};
uniforms.uTex.value.minFilter = THREE.LinearFilter;
uniforms.uTex.value.generateMipmaps = false;
scene.add(new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({
    uniforms,
    defines: {
      LENS_R: LENS_R.toFixed(4),
      SPIN_GAIN: SPIN_GAIN.toFixed(3),
      ZOOM: ZOOM.toFixed(3),
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
  }),
));

const photo = new Image();
photo.onload = () => {
  const tex = uniforms.uTex.value;
  tex.image = photo;
  tex.needsUpdate = true;
  fitCover();
};
photo.src = '/assets/abstract-07.jpg';

function fitCover() {
  const ia = photo.width / photo.height;
  const va = window.innerWidth / window.innerHeight;
  if (ia > va) uniforms.uCover.value.set(va / ia, 1);
  else uniforms.uCover.value.set(1, ia / va);
}

// Lens position in aspect-corrected space; spin impulse wound up by pointer travel.
const target = new THREE.Vector2(0, 0);
let lastX = null;
let lastY = null;
let impulse = 0;
const toField = (e) => [
  (e.clientX - window.innerWidth * 0.5) / window.innerHeight,
  (window.innerHeight * 0.5 - e.clientY) / window.innerHeight,
];
window.addEventListener('pointermove', (e) => {
  const [x, y] = toField(e);
  target.set(x, y);
  if (lastX !== null) {
    const travel = Math.hypot(x - lastX, y - lastY);
    impulse = Math.min(1.25, impulse + travel * WIND);
  }
  lastX = x;
  lastY = y;
});

function fitRing() {
  const px = LENS_R * window.innerHeight;
  ring.style.width = `${px * 2}px`;
  ring.style.height = `${px * 2}px`;
}
fitRing();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const f = 1 - Math.exp(-FOLLOW * dt);
  uniforms.uLens.value.lerp(target, f);
  impulse *= Math.exp(-DECAY * dt);
  uniforms.uSpin.value += (impulse - uniforms.uSpin.value) * (1 - Math.exp(-8 * dt));
  uniforms.uTime.value = now / 1000;
  const lens = uniforms.uLens.value;
  const px = (lens.x * window.innerHeight + window.innerWidth * 0.5) - ring.offsetWidth * 0.5;
  const py = (window.innerHeight * 0.5 - lens.y * window.innerHeight) - ring.offsetHeight * 0.5;
  ring.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
  const omega = Math.round(uniforms.uSpin.value * SPIN_GAIN * DECAY * 57.3);
  outOmega.textContent = String(Math.min(999, omega)).padStart(3, '0');
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

renderer.render(scene, camera);
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
  fitCover();
  fitRing();
});
