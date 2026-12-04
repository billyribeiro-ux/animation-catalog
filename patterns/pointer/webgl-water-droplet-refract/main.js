/**
 * Water droplets on glass. A click (or the ambient condensation timer) pushes a droplet
 * into a uniform ring buffer; the shader grows it in with a small overshoot, refracts the
 * photo beneath through a dome profile, then dries it out with an irregular shrinking rim.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const DROP_MAX = 10;          // live droplets the shader iterates
const DROP_R = 0.058;         // full droplet radius, in viewport-height units
const HOLD = 1.15;            // seconds at full size before it starts drying
const LIFE = 3.4;             // full lifetime of one droplet
const BEND = 0.85;            // refraction strength at the dome
const DRIP_EVERY = [2.2, 4.4]; // ambient condensation interval range, seconds
// ---------------------------------------------------------------------------------------------

const VERT = 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }';

const FRAG = `
  uniform sampler2D uTex;
  uniform vec2 uRes;
  uniform vec2 uCover;
  uniform float uTime;
  uniform vec4 uDrops[10];

  float h21(vec2 q) {
    return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453);
  }

  vec2 toUV(vec2 s) {
    vec2 frag = s * uRes.y + 0.5 * uRes;
    vec2 uv = frag / uRes;
    return (uv - 0.5) * uCover + 0.5 + vec2(sin(uTime * 0.05) * 0.006, 0.0);
  }

  void main() {
    vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
    vec2 off = vec2(0.0);
    float shadeRim = 0.0;
    float shadeSpec = 0.0;
    float ripple = 0.0;
    for (int i = 0; i < 10; i++) {
      vec4 dr = uDrops[i];
      float age = uTime - dr.z;
      if (age < 0.0 || age > LIFE) continue;
      float grow = smoothstep(0.0, 0.16, age);
      float dry = smoothstep(HOLD, LIFE, age);
      float R = DROP_R * grow * (1.0 - 0.32 * dry * h21(vec2(dr.w, 3.7)));
      vec2 dd = p - dr.xy;
      float dist = length(dd);
      if (dist > R * 2.4) continue;
      // impact ripple during the first half second
      if (age < 0.55) {
        float rad = age * 0.34;
        ripple += exp(-pow((dist - rad) / 0.012, 2.0)) * (1.0 - age / 0.55);
      }
      float ang = atan(dd.y, dd.x);
      float rr = R * (1.0 + 0.03 * sin(ang * 5.0 + dr.w * 21.0));
      if (dist < rr) {
        vec2 dir = dd / max(dist, 1e-5);
        float prof = sin(clamp(dist / rr, 0.0, 1.0) * 3.14159);
        off += dir * prof * rr * BEND;
        shadeRim += smoothstep(0.62, 1.0, dist / rr) * 0.5;
        vec2 hl = dr.xy + vec2(-0.42, 0.5) * rr;
        shadeSpec += exp(-pow(length(p - hl) / (rr * 0.22), 2.0));
      }
    }
    vec3 col = texture2D(uTex, toUV(p - off)).rgb;
    col *= 1.0 - clamp(shadeRim, 0.0, 0.8);
    col += vec3(1.0, 0.98, 0.9) * clamp(shadeSpec, 0.0, 1.0) * 0.9;
    col += vec3(0.65, 0.8, 1.0) * clamp(ripple, 0.0, 1.0) * 0.5;
    // a slow sheen wipe and top haze keep the pane alive between drops
    float sheen = sin(dot(p, vec2(1.4, 2.1)) + uTime * 0.12);
    col += vec3(0.05, 0.075, 0.10) * smoothstep(0.55, 0.95, sheen) * 0.45;
    col += vec3(0.05, 0.07, 0.10) * smoothstep(0.05, 0.5, p.y) * 0.35;
    col *= 1.0 - 0.34 * dot(p * 0.72, p * 0.72);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const hero = document.querySelector('[data-hero]');
const stage = document.querySelector('[data-stage]');
const outCount = document.querySelector('[data-count]');
const outSize = document.querySelector('[data-size]');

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
  uTex: { value: new THREE.Texture() },
  uDrops: { value: Array.from({ length: DROP_MAX }, () => new THREE.Vector4(0, 0, -1e6, 0)) },
};
uniforms.uTex.value.minFilter = THREE.LinearFilter;
uniforms.uTex.value.generateMipmaps = false;
scene.add(new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({
    uniforms,
    defines: { DROP_R: DROP_R.toFixed(4), HOLD: HOLD.toFixed(3), LIFE: LIFE.toFixed(3), BEND: BEND.toFixed(3) },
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
photo.src = '/assets/depth-color.jpg';

function fitCover() {
  const ia = photo.width / photo.height;
  const va = window.innerWidth / window.innerHeight;
  if (ia > va) uniforms.uCover.value.set(va / ia, 1);
  else uniforms.uCover.value.set(1, ia / va);
}

// Droplet bookkeeping: a ring buffer plus a deterministic condensation timer.
let seed = 90211;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const drops = uniforms.uDrops.value;
let head = 0;
let nextDrip = 0.6;
let newest = -1e6;
function spawn(x, y, t) {
  drops[head].set(x, y, t, rnd() * 10);
  head = (head + 1) % DROP_MAX;
  newest = t;
}
const aspect = () => window.innerWidth / window.innerHeight;
hero.addEventListener('pointerdown', (e) => {
  spawn(
    (e.clientX / window.innerWidth - 0.5) * aspect(),
    0.5 - e.clientY / window.innerHeight,
    performance.now() / 1000,
  );
});

let shownCount = '';
let shownSize = '';
let last = performance.now();
function frame(now) {
  const t = now / 1000;
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  uniforms.uTime.value = t;
  if (t >= nextDrip) {
    spawn((rnd() * 1.2 - 0.6), rnd() * 0.8 - 0.4, t);
    nextDrip = t + DRIP_EVERY[0] + rnd() * (DRIP_EVERY[1] - DRIP_EVERY[0]);
  }
  let live = 0;
  for (const d of drops) if (t - d.z >= 0 && t - d.z <= LIFE) live++;
  const count = String(live).padStart(2, '0');
  const age = t - newest;
  const dry = Math.max(0, Math.min(1, (age - HOLD) / (LIFE - HOLD)));
  const size = Math.max(0.4, DROP_R * 160 * (1 - 0.32 * dry)).toFixed(1);
  if (count !== shownCount) { outCount.textContent = count; shownCount = count; }
  if (size !== shownSize) { outSize.textContent = size; shownSize = size; }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

renderer.render(scene, camera);
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
  fitCover();
});
