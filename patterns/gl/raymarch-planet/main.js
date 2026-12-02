/**
 * Planet with an atmosphere rim. The globe is a sphere displaced by four octaves of value
 * noise sampled in a spinning, tilted frame; a second faster-spinning noise layer is clouds.
 * Lighting is a single wrapped sun, and the atmosphere is analytic: a fresnel rim on the
 * disc plus an exponential halo on every ray's closest approach to the planet.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RENDER_SCALE = 0.5; // fraction of the viewport rendered; CSS scales the canvas up
const TIME_OFFSET = 40.0; // seconds the planet has already spun when the page opens
const SPIN_SPEED = 0.12; // radians per second the surface rotates about its tilted axis
// GLSL-side tunables live in the fragment shader below: R, TILT, CLOUD_DRIFT, TERRAIN_AMP,
// and the sun direction.
// ---------------------------------------------------------------------------------------------

const VERT = /* glsl */ `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const FRAG = /* glsl */ `
uniform float uTime;
uniform vec2 uRes;
uniform float uSpin;

const float R = 1.0;
const float TILT = 0.42;
const float CLOUD_DRIFT = 1.6;
const float TERRAIN_AMP = 0.055;
const float FAR = 12.0;

mat2 rot(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}

float hash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

float vnoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash13(i);
  float b = hash13(i + vec3(1.0, 0.0, 0.0));
  float c = hash13(i + vec3(0.0, 1.0, 0.0));
  float d = hash13(i + vec3(1.0, 1.0, 0.0));
  float e = hash13(i + vec3(0.0, 0.0, 1.0));
  float g = hash13(i + vec3(1.0, 0.0, 1.0));
  float h = hash13(i + vec3(0.0, 1.0, 1.0));
  float k = hash13(i + vec3(1.0, 1.0, 1.0));
  return mix(mix(mix(a, b, f.x), mix(c, d, f.x), f.y),
             mix(mix(e, g, f.x), mix(h, k, f.x), f.y), f.z);
}

float fbm(vec3 p) {
  float s = 0.0;
  float a = 0.52;
  for (int i = 0; i < 4; i++) {
    s += a * vnoise(p);
    p = p * 2.05 + vec3(13.7, 7.1, 3.9);
    a *= 0.5;
  }
  return s;
}

vec3 spinP(vec3 p) {
  vec3 q = p;
  q.xz = rot(uTime * uSpin) * q.xz;
  q.yz = rot(TILT) * q.yz;
  return q;
}

vec3 spinC(vec3 p) {
  vec3 q = p;
  q.xz = rot(uTime * uSpin * CLOUD_DRIFT) * q.xz;
  q.yz = rot(TILT) * q.yz;
  return q;
}

float planet(vec3 p) {
  float h = fbm(spinP(p) * 2.3 + 4.7) - 0.52;
  return length(p) - (R + h * TERRAIN_AMP);
}

vec3 pNormal(vec3 p) {
  vec2 e = vec2(0.004, -0.004);
  return normalize(
    e.xyy * planet(p + e.xyy) + e.yyx * planet(p + e.yyx) +
    e.yxy * planet(p + e.yxy) + e.xxx * planet(p + e.xxx));
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
  uv.x -= 0.30;
  float t = uTime;
  vec3 ro = vec3(0.35 * sin(t * 0.05), 0.18 + 0.1 * sin(t * 0.07), 3.35);
  vec3 ta = vec3(0.0, 0.05, 0.0);
  vec3 ww = normalize(ta - ro);
  vec3 uu = normalize(cross(ww, vec3(0.0, 1.0, 0.0)));
  vec3 vv = cross(uu, ww);
  vec3 rd = normalize(uv.x * uu + uv.y * vv + 1.25 * ww);

  vec3 sun = normalize(vec3(0.5, 0.28, 0.62));

  // Deep space: gradient, a dim band of dust, hash-cell stars with a slow twinkle.
  vec3 col = vec3(0.006, 0.010, 0.019) * (1.0 + 0.5 * uv.y);
  col += vec3(0.10, 0.14, 0.22) * fbm(rd * 3.0) * exp(-abs(rd.y + 0.15) * 4.0) * 0.35;
  float sh = hash13(floor(rd * 140.0));
  float star = step(0.9975, sh) * pow(fract(sh * 913.7), 3.0) * (0.4 + 0.6 * abs(sin(t * 0.7 + sh * 40.0)));
  col += vec3(0.9, 0.95, 1.0) * star * 0.55;

  // Sphere trace the displaced globe.
  float pixW = 1.8 / uRes.y;
  float march = 0.6;
  bool hit = false;
  for (int i = 0; i < 56; i++) {
    vec3 p = ro + rd * march;
    float l = length(p);
    if (l > 1.4) {
      march += l - 1.05;
    } else {
      float d = planet(p) * 0.8;
      if (d < march * pixW + 0.0006) { hit = true; break; }
      march += d;
    }
    if (march > FAR) break;
  }

  if (hit) {
    vec3 p = ro + rd * march;
    vec3 n = pNormal(p);
    vec3 q = spinP(p);
    float land = fbm(q * 2.3 + 4.7) - 0.52;
    float detail = fbm(q * 6.5 + 1.3);
    vec3 ocean = mix(vec3(0.008, 0.075, 0.14), vec3(0.02, 0.22, 0.30), smoothstep(-0.5, 0.0, land));
    vec3 ground = mix(vec3(0.30, 0.24, 0.13), vec3(0.10, 0.20, 0.08), smoothstep(0.1, 0.6, detail));
    ground = mix(ground, vec3(0.42, 0.38, 0.34), smoothstep(0.18, 0.42, land));
    vec3 surf = land < 0.0 ? ocean : ground;
    float ice = smoothstep(0.62, 0.8, abs(n.y) + detail * 0.1);
    surf = mix(surf, vec3(0.80, 0.86, 0.9), ice);
    float cl = smoothstep(0.48, 0.72, fbm(spinC(p) * 3.1 + 21.0));
    surf = mix(surf, vec3(0.88, 0.91, 0.94), cl * 0.85);

    float nds = dot(n, sun);
    float dif = clamp(nds, 0.0, 1.0);
    float day = smoothstep(-0.12, 0.28, nds);
    vec3 lit = surf * (0.03 + 1.25 * dif);
    vec3 r = reflect(rd, n);
    lit += vec3(1.0, 0.85, 0.6) * pow(max(dot(r, sun), 0.0), 90.0) * (1.0 - ice) * (land < 0.0 ? 0.9 : 0.08) * day;
    float fres = pow(1.0 - max(dot(n, -rd), 0.0), 2.8);
    vec3 rimCol = mix(vec3(0.30, 0.58, 1.0), vec3(1.0, 0.45, 0.20), pow(1.0 - abs(nds), 3.0) * 0.85);
    lit += rimCol * fres * (0.35 + 0.85 * day);
    col = lit;
  }

  // Atmosphere halo: exponential falloff of the ray's closest approach to the globe.
  float tc = clamp(dot(-ro, rd), 0.0, FAR);
  vec3 cpa = ro + rd * tc;
  float b = length(cpa);
  float halo = exp(-max(b - 1.02, 0.0) * 7.0);
  vec3 cdir = normalize(cpa);
  float dayH = clamp(dot(cdir, sun) * 0.65 + 0.35, 0.0, 1.0);
  vec3 haloCol = mix(vec3(0.07, 0.14, 0.30), vec3(0.32, 0.60, 1.0), dayH);
  haloCol += vec3(1.0, 0.5, 0.22) * pow(1.0 - abs(dot(cdir, sun)), 4.0) * 0.55;
  col += halo * haloCol * 0.55 * (0.35 + 0.65 * dayH);

  col = pow(clamp(col, 0.0, 1.0), vec3(0.4545));
  col *= 1.0 - 0.25 * dot(uv * 0.55, uv * 0.55);
  gl_FragColor = vec4(col, 1.0);
}
`;

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
stage.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const uniforms = {
  uTime: { value: 0 },
  uRes: { value: new THREE.Vector2(2, 2) },
  uSpin: { value: SPIN_SPEED },
};
const quad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, depthTest: false, depthWrite: false })
);
quad.frustumCulled = false;
scene.add(quad);

function layout() {
  const w = Math.max(2, Math.round(window.innerWidth * RENDER_SCALE));
  const h = Math.max(2, Math.round(window.innerHeight * RENDER_SCALE));
  renderer.setSize(w, h, false);
  uniforms.uRes.value.set(w, h);
}
layout();
window.addEventListener('resize', layout);

renderer.setAnimationLoop(() => {
  const seconds = performance.now() / 1000 + TIME_OFFSET;
  uniforms.uTime.value = seconds;
  if (readout) {
    const deg = Math.round((seconds * SPIN_SPEED * 180 / Math.PI) % 360);
    readout.textContent = `${String(deg).padStart(3, '0')}°`;
  }
  renderer.render(scene, camera);
});
