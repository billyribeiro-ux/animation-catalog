/**
 * Raymarched hourglass, scrubbed by scroll. The sand drains from the upper bulb
 * through a grainy stream into a growing cone pile; at 62% the whole instrument
 * flips 180 degrees, and the freshly-full bulb starts draining again. The glass
 * is a thin shell marched as a transparent layer (fresnel rim, reflections),
 * with the opaque sand and walnut frame shaded behind it. The stream sparkles on
 * the wall clock, so the page is never fully settled.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const RES = 0.5;          // internal render scale; CSS upscales the canvas
const FLIP_START = 0.62;  // scroll fraction where the flip begins
const FLIP_END = 0.8;     // scroll fraction where the flip completes
const POST_DRAIN = 0.45;  // how far the second turn has drained by 100%
// Shader consts: MAX_STEPS = 40 per segment, up to 3 segments (glass layers).
// ---------------------------------------------------------------------------------------------

const FRAG = /* glsl */ `
precision highp float;

uniform vec2 uResolution;
uniform float uTime;
uniform float uProgress;

const int MAX_STEPS = 40;
const float STEP_SCALE = 0.8;
const float MAX_DIST = 26.0;
const float SURF = 0.004;
const float PI = 3.14159265;

const float FLIP_START = 0.62;
const float FLIP_END = 0.80;
const float POST_DRAIN = 0.45;

const vec3 KEY = vec3(-0.52, 0.66, 0.54);
const vec3 KEYC = vec3(1.0, 0.82, 0.6);

float hash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

mat2 rot2(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}

float drainPhase(float p) {
  if (p < FLIP_START) return p / FLIP_START;
  if (p < FLIP_END) return 1.0;
  return (p - FLIP_END) / (1.0 - FLIP_END) * POST_DRAIN;
}

float flipAngle(float p) {
  if (p < FLIP_START) return 0.0;
  if (p < FLIP_END) return smoothstep(0.0, 1.0, (p - FLIP_START) / (FLIP_END - FLIP_START)) * PI;
  return PI;
}

float sdRoundCone(vec3 p, vec3 a, vec3 b, float r1, float r2) {
  vec3 ba = b - a;
  float l2 = dot(ba, ba);
  float rr = r1 - r2;
  float a2 = l2 - rr * rr;
  float il2 = 1.0 / l2;
  vec3 pa = p - a;
  float y = dot(pa, ba);
  float z = y - l2;
  vec3 xv = pa * l2 - ba * y;
  float x2 = dot(xv, xv);
  float y2 = y * y * l2;
  float z2 = z * z * l2;
  float k = sign(rr) * rr * rr * x2;
  if (sign(z) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - r2;
  if (sign(y) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - r1;
  return (sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}

float sdRoundBox(vec3 p, vec3 b, float r) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
}

float sdCapsule(vec3 p, vec3 a, vec3 b, float r) {
  vec3 pa = p - a;
  vec3 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

// Glass bulb profile as a solid cone (negative inside).
float bulbUp(vec3 q) {
  return sdRoundCone(q, vec3(0.0, 1.55, 0.0), vec3(0.0, 0.02, 0.0), 1.0, 0.09);
}
float bulbDown(vec3 q) {
  return sdRoundCone(q, vec3(0.0, -1.55, 0.0), vec3(0.0, -0.02, 0.0), 1.0, 0.09);
}

float sceneMap(vec3 p, out float id) {
  float alpha = flipAngle(uProgress);
  vec3 q = p;
  q.xy = rot2(alpha) * p.xy;
  if (uProgress >= FLIP_END) q.y = -q.y;

  float drain = drainPhase(uProgress);
  float d = 1e9;
  id = 0.0;

  // sand: level fill in the draining bulb (inset from the glass so the interior
  // march after the shell hit converges on the sand surface, not inside it)
  float sandUp = sdRoundCone(q, vec3(0.0, 1.52, 0.0), vec3(0.0, 0.02, 0.0), 0.9, 0.06);
  float levelY = mix(1.45, 0.30, drain);
  float fill = max(sandUp, q.y - levelY);

  // sand: cone pile in the receiving bulb
  float pile = 1e9;
  float apexY = mix(-1.58, -0.02, pow(drain, 0.75));
  if (apexY > -1.5) {
    float pileR = min((apexY + 1.62) * 1.5, 0.92);
    float sandDown = sdRoundCone(q, vec3(0.0, -1.52, 0.0), vec3(0.0, -0.02, 0.0), 0.9, 0.06);
    pile = max(sandDown, sdRoundCone(q, vec3(0.0, apexY, 0.0), vec3(0.0, -1.6, 0.0), 0.045, pileR));
  }

  // falling stream
  float stream = 1e9;
  if (drain > 0.02 && drain < 0.98 && apexY < -0.1) {
    stream = sdCapsule(q, vec3(0.0, -0.06, 0.0), vec3(0.0, apexY - 0.02, 0.0), 0.055);
  }

  float sand = min(fill, pile);
  sand = min(sand, stream);
  if (sand < d) { d = sand; id = 1.0; }

  // glass shell
  float glass = min(abs(bulbUp(q)), abs(bulbDown(q))) - 0.04;
  if (glass < d) { d = glass; id = 2.0; }

  // walnut frame: caps and three posts
  float capT = sdRoundBox(q - vec3(0.0, 2.62, 0.0), vec3(1.5, 0.14, 1.5), 0.04);
  float capB = sdRoundBox(q - vec3(0.0, -2.62, 0.0), vec3(1.5, 0.14, 1.5), 0.04);
  float frame = min(capT, capB);
  for (int i = 0; i < 3; i++) {
    float ang = 0.5236 + 2.0944 * float(i);
    vec3 pq = q;
    pq.xz = rot2(-ang) * q.xz;
    frame = min(frame, sdRoundBox(pq - vec3(1.45, 0.0, 0.0), vec3(0.07, 2.44, 0.07), 0.03));
  }
  if (frame < d) { d = frame; id = 3.0; }

  // table (unrotated world)
  float table = p.y + 3.35;
  if (table < d) { d = table; id = 4.0; }
  return d;
}

vec3 calcNormal(vec3 p) {
  const vec2 e = vec2(0.02, -0.02);
  float junk;
  return normalize(
    e.xyy * sceneMap(p + e.xyy, junk) +
    e.yyx * sceneMap(p + e.yyx, junk) +
    e.yxy * sceneMap(p + e.yxy, junk) +
    e.xxx * sceneMap(p + e.xxx, junk));
}

vec3 background(vec3 rd) {
  float h = rd.y;
  vec3 col = mix(vec3(0.17, 0.11, 0.1), vec3(0.05, 0.045, 0.075), smoothstep(-0.35, 0.55, h));
  col += vec3(1.0, 0.55, 0.22) * exp(-abs(h + 0.02) * 10.0) * 0.42 * smoothstep(-0.2, 0.9, rd.z);
  col += vec3(1.0, 0.7, 0.4) * pow(max(dot(rd, KEY), 0.0), 50.0) * 0.7;
  return col;
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uResolution) / uResolution.y;

  vec3 target = vec3(0.0, 0.12, 0.0);
  vec3 ro = vec3(0.6 + sin(uTime * 0.2) * 0.1, 0.55, 7.3);
  vec3 fwd = normalize(target - ro);
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), fwd));
  vec3 up = cross(fwd, right);
  vec3 rd = normalize(fwd * 1.5 + right * uv.x + up * uv.y);

  vec3 col = vec3(0.0);
  float thr = 1.0;
  float t = 0.0;

  for (int seg = 0; seg < 3; seg++) {
    float idSeg;
    bool hit = false;
    for (int i = 0; i < MAX_STEPS; i++) {
      float d = sceneMap(ro + rd * t, idSeg);
      if (d < SURF) { hit = true; break; }
      t += d * STEP_SCALE;
      if (t > MAX_DIST) break;
    }
    if (!hit || t > MAX_DIST) break;

    vec3 pos = ro + rd * t;

    if (idSeg > 1.5 && idSeg < 2.5) {
      vec3 n = calcNormal(pos);
      float fres = pow(1.0 - abs(dot(n, -rd)), 3.0) * 0.9 + 0.045;
      vec3 refl = reflect(rd, n);
      vec3 rim = background(refl) * 0.55;
      rim += vec3(1.0, 0.85, 0.6) * pow(max(dot(refl, KEY), 0.0), 110.0) * 2.2;
      col += thr * fres * rim;
      thr *= 0.88 * (1.0 - fres * 0.78);
      t += 0.07;
      continue;
    }

    vec3 n = calcNormal(pos);
    float dif = max(dot(n, KEY), 0.0);
    vec3 shaded;

    if (idSeg < 0.5) {
      // sand
      float grain = hash13(floor(pos * 26.0));
      vec3 alb = vec3(0.8, 0.55, 0.18) * (0.78 + 0.42 * grain);
      float occ = clamp(sceneMap(pos + n * 0.25, idSeg) / 0.25, 0.0, 1.0);
      shaded = alb * (KEYC * dif * 1.0 + vec3(0.4, 0.36, 0.42) * 0.62) * (0.45 + 0.55 * occ);
      // glinting grains, strongest in the stream
      vec3 q = pos;
      q.xy = rot2(flipAngle(uProgress)) * pos.xy;
      float nearStream = (1.0 - smoothstep(0.05, 0.16, length(q.xz))) * step(-1.6, q.y) * step(q.y, 0.1);
      float glint = step(0.986, hash13(floor(pos * 34.0) + vec3(floor(uTime * 16.0) * 0.618)));
      shaded += vec3(1.0, 0.85, 0.5) * glint * (0.25 + 1.6 * nearStream);
    } else if (idSeg < 3.5) {
      // walnut frame
      vec3 alb = vec3(0.34, 0.23, 0.14);
      alb *= 0.82 + 0.18 * sin(pos.y * 30.0);
      float occ = clamp(sceneMap(pos + n * 0.3, idSeg) / 0.3, 0.0, 1.0);
      vec3 hv = normalize(KEY - rd);
      float spe = pow(max(dot(n, hv), 0.0), 30.0) * 0.4;
      shaded = alb * (KEYC * dif * 0.85 + vec3(0.35, 0.32, 0.4) * 0.45) * (0.45 + 0.55 * occ) + KEYC * spe;
    } else {
      // table with a soft rotated blob shadow
      vec3 alb = vec3(0.19, 0.15, 0.125);
      shaded = alb * (KEYC * dif * 0.55 + vec3(0.4, 0.38, 0.45) * 0.4);
      float alpha = flipAngle(uProgress);
      vec2 sp = rot2(alpha) * (pos.xy - vec2(0.0, -0.3));
      float squash = mix(1.0, 0.45, abs(sin(alpha)));
      float sh = exp(-(sp.x * sp.x * 0.5 + sp.y * sp.y * (2.2 / squash)) * 1.0) * 0.5;
      shaded *= 1.0 - min(0.6, sh);
    }

    col += thr * shaded;
    break;
  }

  if (t > MAX_DIST) col = background(rd);
  col = col * thr + (1.0 - thr) * 0.0;
  col *= 1.0 - 0.28 * smoothstep(0.45, 1.25, length(uv * vec2(0.8, 1.0)));
  gl_FragColor = vec4(col, 1.0);
}
`;

const VERT = /* glsl */ `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const stage = document.querySelector('.stage');
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uResolution: { value: new THREE.Vector2(2, 2) },
  uTime: { value: 0 },
  uProgress: { value: 0 },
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

renderer.setAnimationLoop((ms) => {
  uniforms.uTime.value = ms / 1000;
  renderer.render(scene, camera);
});

function drainPhaseJS(p) {
  if (p < 0.62) return p / 0.62;
  if (p < 0.8) return 1;
  return ((p - 0.8) / 0.2) * 0.45;
}

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    const p = self.progress;
    uniforms.uProgress.value = p;
    const drained = Math.round(drainPhaseJS(p) * 100);
    const turn = p < 0.8 ? 1 : 2;
    readout.innerHTML = String(drained).padStart(3, '0') + '% &middot; TURN 0' + turn;
    fill.style.transform = 'scaleX(' + p.toFixed(3) + ')';
  },
});

const captions = [...document.querySelectorAll('[data-caption]')];
const captionTl = gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: true },
});
const stops = [0, 0.42, 1];
captions.forEach((caption, index) => {
  const stop = stops[index];
  const first = index === 0;
  const last = index === captions.length - 1;
  const hidden = last ? 1 : stop + 0.14;
  if (first) {
    gsap.set(caption, { autoAlpha: 1 });
    captionTl.to(caption, { autoAlpha: 1, duration: 1 }, 0);
    captionTl.to(caption, { autoAlpha: 0, yPercent: -10, duration: 0.06, ease: 'power2.in' }, hidden);
  } else {
    const shown = stop - 0.08;
    captionTl
      .fromTo(
        caption,
        { autoAlpha: 0, yPercent: 14 },
        { autoAlpha: 1, yPercent: 0, duration: 0.08, ease: 'power2.out' },
        stop - 0.14
      )
      .to(caption, { autoAlpha: 1, duration: Math.max(0.02, hidden - shown) }, shown);
    if (!last) captionTl.to(caption, { autoAlpha: 0, yPercent: -10, duration: 0.06, ease: 'power2.in' }, hidden);
  }
});

// Render one frame synchronously so the first capture is never blank.
renderer.render(scene, camera);
