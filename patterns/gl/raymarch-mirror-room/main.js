/**
 * Mirror room. A raymarched gallery whose walls and ceiling are perfect mirrors: when a ray
 * meets a wall its direction is reflected and the march continues, so the neon bars recur
 * into the distance. The polished floor shades matte and then adds one dimmer mirror tier.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RENDER_SCALE = 0.5; // fraction of the viewport rendered; CSS scales the canvas up
const TIME_OFFSET = 21.0; // seconds the scene has already run when the page opens
const EXPOSURE = 1.2; // film exposure applied before gamma
// GLSL-side tunables live in the fragment shader below: ROOM, MAX_BOUNCES, STEP_BUDGET,
// WALL_TINT, FLOOR_MIRROR and the bar palette.
// ---------------------------------------------------------------------------------------------

const VERT = /* glsl */ `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const FRAG = /* glsl */ `
uniform float uTime;
uniform vec2 uRes;
uniform float uExposure;

const vec3 ROOM = vec3(3.4, 2.05, 6.4);
const int MAX_BOUNCES = 6;
const int STEP_BUDGET = 72;
const vec3 WALL_TINT = vec3(0.74, 0.79, 0.86);
const vec3 FLOOR_MIRROR = vec3(0.16, 0.19, 0.24);
const vec3 CYAN = vec3(0.15, 0.85, 1.0);
const vec3 MAGENTA = vec3(1.0, 0.22, 0.60);
const vec3 AMBER = vec3(1.0, 0.60, 0.22);

float sdBox(vec3 p, vec3 b) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}

// Objects floating in the hall: an obsidian sphere and three emissive bars.
float sceneObj(vec3 p, out float id) {
  float d = length(p - vec3(0.0, -0.62, -0.5)) - 0.7;
  id = 1.0;
  float b1 = sdBox(p - vec3(-1.6, 0.0, -3.4), vec3(0.045, 1.35, 0.045));
  if (b1 < d) { d = b1; id = 2.0; }
  float b2 = sdBox(p - vec3(1.8, 0.65, 2.8), vec3(1.5, 0.045, 0.045));
  if (b2 < d) { d = b2; id = 3.0; }
  float b3 = sdBox(p - vec3(0.2, 1.6, 1.2), vec3(0.045, 0.045, 2.4));
  if (b3 < d) { d = b3; id = 4.0; }
  return d;
}

// Distance to the nearest wall from inside the room (exact for the box interior).
float roomDist(vec3 p) {
  vec3 gap = ROOM - abs(p);
  return min(gap.x, min(gap.y, gap.z));
}

vec3 barColor(float id) {
  if (id < 2.5) return CYAN;
  if (id < 3.5) return MAGENTA;
  return AMBER;
}

vec3 shadeSphere(vec3 p, vec3 rd) {
  vec3 n = normalize(p - vec3(0.0, -0.62, -0.5));
  vec3 r = reflect(rd, n);
  vec3 col = vec3(0.008, 0.010, 0.013);
  col += CYAN * 2.2 * pow(max(dot(r, normalize(vec3(-1.6, 0.0, -3.4) - p)), 0.0), 90.0);
  col += MAGENTA * 2.0 * pow(max(dot(r, normalize(vec3(1.8, 0.65, 2.8) - p)), 0.0), 90.0);
  col += AMBER * 1.7 * pow(max(dot(r, normalize(vec3(0.2, 1.6, 1.2) - p)), 0.0), 70.0);
  col += (CYAN * 0.22 + MAGENTA * 0.16) * pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
  return col;
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
  float t = uTime;
  vec3 ro = vec3(2.2 * sin(t * 0.11), 0.55 + 0.18 * sin(t * 0.07), 3.4 * cos(t * 0.09));
  vec3 ta = vec3(0.5 * sin(t * 0.05), -0.15 + 0.1 * sin(t * 0.04), 0.9 * cos(t * 0.06));
  vec3 ww = normalize(ta - ro);
  vec3 uu = normalize(cross(ww, vec3(0.0, 1.0, 0.0)));
  vec3 vv = cross(uu, ww);
  vec3 rd = normalize(uv.x * uu + uv.y * vv + 1.25 * ww);

  vec3 acc = vec3(0.0);
  vec3 w = vec3(1.0);
  int total = 0;
  for (int bounce = 0; bounce < MAX_BOUNCES; bounce++) {
    float dist = 0.02;
    float id = -1.0;
    bool hitWall = false;
    for (int i = 0; i < 48; i++) {
      if (total >= STEP_BUDGET) break;
      total++;
      vec3 p = ro + rd * dist;
      float oid;
      float dObj = sceneObj(p, oid);
      float dRoom = roomDist(p);
      if (dRoom < dObj && dRoom < 0.0015) { hitWall = true; break; }
      if (dObj <= dRoom && dObj < 0.002) { id = oid; break; }
      dist += min(dObj, dRoom) * 0.85;
      if (dist > 40.0) break;
    }

    if (id > 0.5) {
      vec3 p = ro + rd * dist;
      if (id < 1.5) { acc += w * shadeSphere(p, rd); break; }
      float pulse = 0.72 + 0.28 * sin(uTime * 1.7 + id * 2.3);
      acc += w * barColor(id) * 2.2 * pulse;
      break;
    }

    if (!hitWall) { acc += w * vec3(0.012, 0.016, 0.024); break; }

    vec3 p = ro + rd * dist;
    vec3 gap = ROOM - abs(p);
    bool floorHit = gap.y <= gap.x && gap.y <= gap.z && p.y < 0.0;
    if (floorHit) {
      acc += w * vec3(0.016, 0.020, 0.026);
      w *= FLOOR_MIRROR;
    } else {
      w *= WALL_TINT;
    }
    if (gap.x <= gap.y && gap.x <= gap.z) { rd.x = -rd.x; }
    else if (gap.y <= gap.z) { rd.y = -rd.y; }
    else { rd.z = -rd.z; }
    ro = p + rd * 0.02;
  }

  vec3 col = vec3(1.0) - exp(-acc * uExposure);
  col = pow(clamp(col, 0.0, 1.0), vec3(0.4545));
  col *= 1.0 - 0.30 * dot(uv * 0.55, uv * 0.55);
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
  uExposure: { value: EXPOSURE },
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
  const mm = String(Math.floor(seconds / 60) % 60).padStart(2, '0');
  const ss = (seconds % 60).toFixed(1).padStart(4, '0');
  if (readout) readout.textContent = `${mm}:${ss}`;
  renderer.render(scene, camera);
});
