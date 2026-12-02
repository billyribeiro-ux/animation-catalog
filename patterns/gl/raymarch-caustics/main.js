/**
 * Water caustics on a pool floor. Downward rays hit the analytic water plane, get a ripple
 * normal from three summed sines and are refracted into a small sphere-traced march for two
 * submerged stones and the tiled floor. The light itself is the classic iterated caustic
 * field — five passes of sine interference, sharpened — sampled at whatever point the
 * refracted ray lands, with depth absorption tinting everything teal.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RENDER_SCALE = 0.55; // fraction of the viewport rendered; CSS scales the canvas up
const TIME_OFFSET = 5.0; // seconds the ripples have already run when the page opens
// GLSL-side tunables live in the fragment shader below: DEPTH, IOR_AIR, WAVE_SPEED,
// CAUSTIC_SCALE and TILE.
// ---------------------------------------------------------------------------------------------

const VERT = /* glsl */ `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const FRAG = /* glsl */ `
uniform float uTime;
uniform vec2 uRes;

const float DEPTH = 0.6;
const float IOR_AIR = 0.752;
const float WAVE_SPEED = 0.9;
const float CAUSTIC_SCALE = 0.5;
const float TILE = 1.25;

float caustic(vec2 uv, float t) {
  vec2 p = mod(uv * 6.2831853, 6.2831853) - 250.0;
  vec2 i = p;
  float c = 1.0;
  const float inten = 0.005;
  for (int n = 0; n < 5; n++) {
    float tt = t * (1.0 - (3.5 / float(n + 1)));
    i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
    c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / inten), p.y / (cos(i.y + tt) / inten)));
  }
  c /= 5.0;
  c = 1.17 - pow(c, 1.4);
  return pow(abs(c), 8.0);
}

float waveH(vec2 q, float t) {
  return sin(q.x * 3.2 + t * 1.3) * 0.028
       + sin((q.x + q.y) * 2.1 - t * 0.9) * 0.024
       + sin(q.y * 4.6 + t * 1.7) * 0.013;
}

float sdRoundBox(vec3 p, vec3 b, float r) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
}

// Underwater world: the tiled floor plane and two smooth stones.
float map(vec3 p) {
  float d = p.y + DEPTH;
  float s1 = sdRoundBox(p - vec3(-0.75, -DEPTH + 0.16, 0.35), vec3(0.34, 0.16, 0.24), 0.07);
  float s2 = sdRoundBox(p - vec3(0.9, -DEPTH + 0.13, -0.45), vec3(0.27, 0.13, 0.30), 0.07);
  return min(d, min(s1, s2));
}

vec3 calcNormal(vec3 p) {
  vec2 e = vec2(0.004, -0.004);
  return normalize(
    e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) +
    e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx));
}

vec3 skyColor(vec3 rd, vec3 sun) {
  vec3 c = mix(vec3(0.93, 0.87, 0.76), vec3(0.52, 0.70, 0.80), pow(clamp(rd.y, 0.0, 1.0), 0.7));
  c += vec3(1.0, 0.9, 0.72) * pow(max(dot(rd, sun), 0.0), 60.0) * 0.6;
  return c;
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
  float t = uTime * WAVE_SPEED;
  vec3 ro = vec3(0.06 * sin(t * 0.21), 1.05 + 0.04 * sin(t * 0.33), 2.05);
  vec3 ta = vec3(0.0, -0.55, -0.2);
  vec3 ww = normalize(ta - ro);
  vec3 uu = normalize(cross(ww, vec3(0.0, 1.0, 0.0)));
  vec3 vv = cross(uu, ww);
  vec3 rd = normalize(uv.x * uu + uv.y * vv + 1.05 * ww);

  vec3 sun = normalize(vec3(0.22, 0.9, 0.30));
  vec3 col;

  float wallT = -1e9;
  if (rd.z < -0.001) wallT = (-2.55 - ro.z) / rd.z;

  if (rd.y >= -0.001) {
    // Above the waterline: sky and the plaster wall at the far end.
    col = skyColor(rd, sun);
    if (wallT > 0.0) {
      vec3 wp = ro + rd * wallT;
      if (wp.y > 0.0) {
        float seam = smoothstep(0.46, 0.5, abs(fract(wp.y * 0.8) - 0.5));
        vec3 wc = vec3(0.88, 0.83, 0.74) * (0.86 + 0.14 * clamp(wp.y, 0.0, 1.2));
        wc *= 1.0 - seam * 0.10;
        wc = mix(wc, vec3(0.88, 0.83, 0.74) * 0.55, smoothstep(1.6, 0.0, wp.y) * 0.35);
        col = wc;
        col += vec3(1.0, 0.9, 0.72) * pow(max(dot(rd, sun), 0.0), 60.0) * 0.3;
      }
    }
  } else {
    // Underwater: refract at the rippling surface, then march stones and floor.
    float tw = -ro.y / rd.y;
    vec3 pw = ro + rd * tw;
    vec2 q = pw.xz;
    float e = 0.012;
    float hx = waveH(q + vec2(e, 0.0), t) - waveH(q - vec2(e, 0.0), t);
    float hz = waveH(q + vec2(0.0, e), t) - waveH(q - vec2(0.0, e), t);
    vec3 n = normalize(vec3(-hx, 2.0 * e, -hz));

    vec3 rdw = refract(rd, n, IOR_AIR);
    float march = 0.02;
    bool hitS = false;
    for (int i = 0; i < 40; i++) {
      vec3 p = pw + rdw * march;
      float d = map(p);
      if (d < 0.0022) { hitS = true; break; }
      march += d * 0.9;
      if (march > 8.0) break;
    }
    vec3 pp = pw + rdw * march;
    float ca = caustic(pp.xz * CAUSTIC_SCALE + vec2(t * 0.05, 0.0), t);

    vec3 base;
    if (hitS && pp.y > -DEPTH + 0.004) {
      vec3 sn = calcNormal(pp);
      base = vec3(0.58, 0.50, 0.40) * (0.55 + 0.45 * clamp(dot(sn, sun), 0.0, 1.0));
      base += vec3(1.0, 0.97, 0.88) * ca * 0.85;
      base *= 0.75 + 0.25 * clamp((pp.y + DEPTH) * 2.2, 0.0, 1.0);
    } else {
      vec2 g = pp.xz;
      vec2 cell = abs(fract(g * TILE) - 0.5);
      float grout = smoothstep(0.46, 0.5, max(cell.x, cell.y));
      base = mix(vec3(0.78, 0.82, 0.78), vec3(0.45, 0.52, 0.50), grout);
      base += vec3(1.0, 0.98, 0.9) * ca * 1.15;
    }

    vec3 trans = exp(-max(march, 0.0) * vec3(0.30, 0.10, 0.085));
    vec3 underwater = base * trans + vec3(0.04, 0.30, 0.32) * (1.0 - trans) * 0.4;

    float fres = 0.02 + 0.98 * pow(1.0 - clamp(dot(-rd, n), 0.0, 1.0), 5.0);
    vec3 refl = skyColor(reflect(rd, n), sun);
    col = mix(underwater, refl, clamp(fres, 0.0, 1.0));
    col += vec3(1.0, 0.95, 0.8) * pow(max(dot(reflect(rd, n), sun), 0.0), 240.0) * 2.2;
  }

  col = pow(clamp(col, 0.0, 1.0), vec3(0.4545));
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
    readout.textContent = `${(seconds % 60).toFixed(1).padStart(4, '0')}`;
  }
  renderer.render(scene, camera);
});
