/**
 * Frost dendrite growth on a raymarched window pane. The pane is a rounded box
 * whose front face is displaced by a procedural heightfield: hexagonal plate
 * facets plus six-fold arms with alternating side branchlets, grown outward from
 * four seeds behind an expanding circular front. Where the field is near zero
 * the surface shades as glass (refracting a night backdrop); where it is tall it
 * shades as ice. A slowly orbiting key light makes the facets glint.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RES = 0.5;          // internal render scale; CSS upscales the canvas
const GROW_SPEED = 0.2;   // units of front radius per second
const HEX_SCALE = 3.0;    // hex grid cells per world unit
// Shader consts: MAX_STEPS = 76, STEP_SCALE = 0.45 (the heightfield is forgiving).
// ---------------------------------------------------------------------------------------------

const FRAG = /* glsl */ `
precision highp float;

uniform vec2 uResolution;
uniform float uTime;

const int MAX_STEPS = 76;
const float STEP_SCALE = 0.45;
const float MAX_DIST = 18.0;
const float SURF = 0.005;

const float GROW_SPEED = 0.2;
const float HEX_SCALE = 3.0;

vec2 seedPos(int i) {
  if (i == 0) return vec2(-1.45, -0.75);
  if (i == 1) return vec2(0.85, -1.05);
  if (i == 2) return vec2(1.55, 0.65);
  return vec2(-0.45, 0.95);
}

float hexDist(vec2 p) {
  p = abs(p);
  return max(dot(p, normalize(vec2(1.0, 1.7320508))), p.x);
}

vec4 hexCoords(vec2 uv) {
  vec2 r = vec2(1.0, 1.7320508);
  vec2 h = r * 0.5;
  vec2 a = mod(uv, r) - h;
  vec2 b = mod(uv - h, r) - h;
  vec2 gv = dot(a, a) < dot(b, b) ? a : b;
  return vec4(gv, uv - gv);
}

float frostHeight(vec2 xy) {
  float front = uTime * GROW_SPEED;
  vec4 hc = hexCoords(xy * HEX_SCALE);
  float e = hexDist(hc.xy);
  float rim = smoothstep(0.34, 0.24, e);
  float core = smoothstep(0.12, 0.0, e);
  float covAll = 0.0;
  float h = 0.0;

  for (int i = 0; i < 4; i++) {
    vec2 rel = xy - seedPos(i);
    float sd = length(rel);
    float fi = front * (0.7 + 0.3 * fract(sin(float(i) * 7.31) * 91.7));
    if (sd > fi + 0.35) continue;
    float cover = smoothstep(fi, fi - 0.4, sd);
    covAll = max(covAll, cover);
    float ang0 = 1.1 * float(i) + 0.4;
    float arms = 0.0;
    for (int k = 0; k < 3; k++) {
      float ang = ang0 + 1.0471976 * float(k);
      vec2 dir = vec2(cos(ang), sin(ang));
      float along = dot(rel, dir);
      float across = abs(dot(rel, vec2(-dir.y, dir.x)));
      float armLen = fi * (0.82 + 0.2 * sin(ang * 4.7 + float(i) * 2.3));
      float arm = (1.0 - smoothstep(0.0, 0.055, across)) * smoothstep(armLen, armLen - 0.28, along) * step(0.0, along);
      if (armLen > 0.55 && along > 0.25) {
        float seg = along / 0.45;
        float cell = floor(seg);
        float ju = (cell + 0.5) * 0.45;
        float side = mod(cell, 2.0) * 2.0 - 1.0;
        vec2 bdir = vec2(dir.x * 0.5 - dir.y * side * 0.8660254, dir.y * 0.5 + dir.x * side * 0.8660254);
        vec2 rp = rel - dir * ju;
        float bu = dot(rp, bdir);
        float bv = abs(dot(rp, vec2(-bdir.y, bdir.x)));
        float blen = max(0.05, (armLen - ju) * 0.55);
        float branch = (1.0 - smoothstep(0.0, 0.034, bv)) * smoothstep(blen + 0.1, blen - 0.08, bu) * step(0.0, bu) * step(ju - 0.1, along);
        arm = max(arm, branch * 0.85);
      }
      arms = max(arms, arm);
    }
    h += cover * (0.10 + arms * 0.15 + rim * 0.05 + core * 0.05);
  }

  h += covAll * 0.012 * sin(xy.x * 41.0) * sin(xy.y * 37.0);
  return h;
}

float sdRoundBox(vec3 p, vec3 b, float r) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
}

float sceneMap(vec3 p, out float id) {
  float h = frostHeight(p.xy);
  float pane = sdRoundBox(p, vec3(2.6, 1.7, 0.09), 0.03) - h;
  id = 0.0;

  float sill = sdRoundBox(p - vec3(0.0, -1.9, 0.12), vec3(3.0, 0.16, 0.55), 0.03);
  if (sill < pane) id = 2.0;
  return min(pane, sill);
}

vec3 calcNormal(vec3 p) {
  const vec2 e = vec2(0.012, -0.012);
  float junk;
  return normalize(
    e.xyy * sceneMap(p + e.xyy, junk) +
    e.yyx * sceneMap(p + e.yyx, junk) +
    e.yxy * sceneMap(p + e.yxy, junk) +
    e.xxx * sceneMap(p + e.xxx, junk));
}

vec3 background(vec3 rd) {
  float up = clamp(rd.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 col = mix(vec3(0.06, 0.08, 0.115), vec3(0.012, 0.022, 0.042), up);
  vec3 lampD = normalize(vec3(-0.55, 0.14, -1.0));
  float lamp = max(dot(rd, lampD), 0.0);
  col += vec3(1.0, 0.6, 0.26) * pow(lamp, 90.0) * 1.7;
  col += vec3(1.0, 0.6, 0.26) * pow(lamp, 7.0) * 0.12;
  vec2 coolD = normalize(vec2(0.66, 0.31));
  float cool = max(dot(normalize(rd.xz), coolD), 0.0) * step(0.0, rd.z * -1.0);
  col += vec3(0.5, 0.65, 0.95) * pow(max(dot(rd, normalize(vec3(0.66, 0.31, -0.95))), 0.0), 220.0) * 1.1;
  return col;
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uResolution) / uResolution.y;

  vec3 target = vec3(-0.12, -0.06, 0.0);
  vec3 ro = vec3(1.55 + sin(uTime * 0.11) * 0.09, 0.9 + sin(uTime * 0.14) * 0.06, 3.35);
  vec3 fwd = normalize(target - ro);
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), fwd));
  vec3 up = cross(fwd, right);
  vec3 rd = normalize(fwd * 1.35 + right * uv.x + up * uv.y);

  vec3 KL = normalize(vec3(cos(uTime * 0.18) * 0.6, 0.78, sin(uTime * 0.18) * 0.45 + 0.5));

  float t = 0.0;
  float id = 0.0;
  for (int i = 0; i < MAX_STEPS; i++) {
    float d = sceneMap(ro + rd * t, id);
    if (d < SURF || t > MAX_DIST) break;
    t += d * STEP_SCALE;
  }

  vec3 col;
  if (t > MAX_DIST) {
    col = background(rd);
  } else {
    vec3 pos = ro + rd * t;
    vec3 n = calcNormal(pos);

    if (id > 1.5) {
      // wooden sill
      float dif = max(dot(n, KL), 0.0);
      vec3 alb = vec3(0.2, 0.15, 0.11);
      alb *= 0.85 + 0.15 * sin(pos.x * 22.0);
      vec3 hv = normalize(KL - rd);
      float spe = pow(max(dot(n, hv), 0.0), 26.0) * 0.5;
      col = alb * (vec3(0.75, 0.82, 0.95) * dif * 0.9 + vec3(0.2, 0.28, 0.42) * 0.5) + vec3(0.9, 0.95, 1.0) * spe;
    } else {
      float h = frostHeight(pos.xy);
      float frostMask = smoothstep(0.012, 0.035, h);

      // ice
      vec3 alb = mix(vec3(0.5, 0.66, 0.8), vec3(0.96, 0.985, 1.0), clamp(h * 3.2, 0.0, 1.0));
      float dif = max(dot(n, KL), 0.0);
      vec3 hv = normalize(KL - rd);
      float spe = pow(max(dot(n, hv), 0.0), 60.0) * 1.4;
      float sparkle = pow(max(dot(n, hv), 0.0), 380.0) * 4.0;
      vec3 ice = alb * (vec3(0.55, 0.68, 0.9) * dif * 0.9 + vec3(0.22, 0.3, 0.45) * (0.5 + 0.4 * n.y));
      ice += vec3(0.85, 0.95, 1.0) * (spe + sparkle);

      // glass: refract the night, add a lamp reflection
      vec3 refr = refract(rd, n, 0.72);
      vec3 glass = background(refr) * 0.9;
      vec3 refl = reflect(rd, n);
      float fres = pow(1.0 - abs(dot(n, -rd)), 3.0);
      glass += background(refl) * fres * 0.6;
      glass += vec3(1.0, 0.65, 0.3) * pow(max(dot(refl, normalize(vec3(-0.55, 0.14, -1.0))), 0.0), 30.0) * fres * 1.2;

      col = mix(glass, ice, frostMask);
    }
  }

  col *= 1.0 - 0.3 * smoothstep(0.45, 1.25, length(uv * vec2(0.8, 1.0)));
  gl_FragColor = vec4(col, 1.0);
}
`;

const VERT = /* glsl */ `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const clockEl = document.querySelector('[data-clock]');
const tempEl = document.querySelector('[data-temp]');
const windEl = document.querySelector('[data-wind]');

const stage = document.querySelector('.stage');
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uResolution: { value: new THREE.Vector2(2, 2) },
  uTime: { value: 0 },
};

const quad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms })
);
scene.add(quad);

function resize() {
  const w = Math.max(2, Math.round(window.innerWidth * RES));
  const h = Math.max(2, Math.round(window.innerHeight * RES));
  renderer.setSize(w, h, false);
  uniforms.uResolution.value.set(w, h);
}
window.addEventListener('resize', resize);
resize();

const two = (v) => String(v).padStart(2, '0');

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  uniforms.uTime.value = t;
  const now = new Date();
  clockEl.textContent = two(now.getHours()) + ':' + two(now.getMinutes()) + ':' + two(now.getSeconds());
  const front = Math.min(1, (t * 0.2) / 2.2);
  tempEl.textContent = (-1.4 - 2.8 * front).toFixed(1) + '\u00B0C';
  windEl.textContent = Math.round(14 + 5 * Math.sin(t * 0.21)) + ' km/h';
  renderer.render(scene, camera);
});

// Render one frame synchronously so an early capture is never blank.
renderer.render(scene, camera);
