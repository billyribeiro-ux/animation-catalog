/**
 * Parallax occlusion brick relief.
 *
 * One full-frame quad runs a parallax-occlusion-mapped fragment shader over a procedural
 * brick height field: running bond terracotta, recessed lime joints, a spalled chip whose
 * floor sits 45 mm down, and a chalk depth gauge beside it. The pointer swings a virtual
 * camera along the fixed raking sun, so joint shadows, brick arrises and the warm highlight
 * travel with true parallax while the gauge stays pinned to the face plane.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const WALL_W = 2.4;          // meters of wall the frame spans
const WALL_H = 1.35;
const RELIEF = 0.11;         // meters of modeled relief; 110 mm full scale
const CAM_Z = 2.2;           // virtual camera distance off the face
const CAM_X_SWING = 1.75;    // camera swing either side of the wall centre (38.5 degrees)
const CAM_Y_SWING = 0.3;     // camera rise either side of mid height
const FOLLOW_TAU = 0.28;     // seconds the camera takes to settle on the pointer
const FACE_MM = 45;          // standard brick face sits this far below the relief plane
const PROUD_MM = 17;         // a few bricks stand this far proud of the standard face
const MORTAR_MM = 50;        // joint floor below the brick faces (40 to 60 with noise)
const CHIP_MM = 45;          // spall floor depth below the brick faces, on the gauge
// ----------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(1);
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const REL_MM = RELIEF * 1000;
const uniforms = {
  uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uCam: { value: new THREE.Vector3(WALL_W / 2 - CAM_X_SWING, 0.725, CAM_Z) },
  uWall: { value: new THREE.Vector2(WALL_W, WALL_H) },
  uRelief: { value: RELIEF },
  uRelMM: { value: REL_MM },
  uFaceH: { value: 1 - FACE_MM / REL_MM },
  uProudH: { value: 1 - (FACE_MM - PROUD_MM) / REL_MM },
  uMortarHi: { value: 1 - (FACE_MM + MORTAR_MM) / REL_MM },
  uMortarVar: { value: 10 / REL_MM },
  uChipH: { value: 1 - (FACE_MM + CHIP_MM) / REL_MM },
  uFaceT: { value: FACE_MM / REL_MM },
};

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
  uniform vec2 uRes;
  uniform vec3 uCam;
  uniform vec2 uWall;
  uniform float uRelief;
  uniform float uRelMM;
  uniform float uFaceH;
  uniform float uProudH;
  uniform float uMortarHi;
  uniform float uMortarVar;
  uniform float uChipH;
  uniform float uFaceT;

  const float CH = 0.112;   // course pitch, meters
  const float BP = 0.235;   // brick pitch incl head joint

  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  float vnoise1(float x) { return vnoise(vec2(x, 3.17)); }

  // distance inside the brick face; negative is mortar joint
  float brickEdge(vec2 pm) {
    float row = floor(pm.y / CH);
    float xo = pm.x + mod(row, 2.0) * BP * 0.5;
    float cx = mod(xo, BP) - BP * 0.5;
    float cy = mod(pm.y, CH) - CH * 0.5;
    return min(0.1075 - abs(cx), 0.051 - abs(cy));
  }

  // the lime-washed repair patch the copy sits on, flush with the face
  float patchSDF(vec2 pm) {
    vec2 q = abs(pm - vec2(0.585, 0.95)) - vec2(0.53, 0.38);
    float d = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - 0.06;
    d += (vnoise(pm * 5.0) - 0.5) * 0.028;
    return d;
  }

  float heightField(vec2 uv) {
    vec2 pm = uv * uWall;
    float ed = brickEdge(pm);
    // a few bricks stand proud of the standard face
    float row = floor(pm.y / CH);
    float xo = pm.x + mod(row, 2.0) * BP * 0.5;
    float bid = floor(xo / BP) + row * 43.7;
    float proud = step(0.78, hash21(vec2(bid, 3.7)));
    float faceH = mix(uFaceH, uProudH, proud);
    float arris = smoothstep(0.0, 0.004, ed);
    float hBrick = faceH - (1.0 - arris) * (9.0 / uRelMM);
    float hm = uMortarHi + (vnoise(pm * 34.0) - 0.5) * 2.0 * uMortarVar;
    float h = mix(hm, hBrick, step(0.0, ed));
    // the spalled chip: a deep pit with a battered rim
    vec2 d2 = pm - vec2(1.344, 0.459);
    if (dot(d2, d2) < 0.03) {
      float ang = atan(d2.y, d2.x);
      float rad = 0.082 * (0.78 + 0.30 * vnoise1(ang * 2.4 + 17.0));
      float dc = length(d2 * vec2(1.0, 1.12)) - rad;
      float slope = smoothstep(-0.024, 0.0, dc);
      float hPit = uChipH - 0.030 * vnoise(pm * 55.0);
      h = mix(hPit, h, slope);
    }
    // the patch, blended over brick and joint, flush with the face
    float dp = patchSDF(pm);
    if (dp < 0.02) {
      float inP = smoothstep(0.014, -0.002, dp);
      float hPatch = mix(uFaceH - 0.006, uFaceH, smoothstep(0.0, 0.012, -dp));
      h = mix(h, hPatch, inP);
    }
    return h;
  }

  vec3 albedo(vec2 pm, out float gloss) {
    float ed = brickEdge(pm);
    float inBrick = step(0.0, ed);
    float row = floor(pm.y / CH);
    float xo = pm.x + mod(row, 2.0) * BP * 0.5;
    float bid = floor(xo / BP) + row * 43.7;
    float rb = hash21(vec2(bid, 7.1));
    vec3 brick = mix(vec3(0.585, 0.275, 0.160), vec3(0.700, 0.360, 0.205), smoothstep(0.25, 0.75, rb));
    brick = mix(brick, vec3(0.470, 0.205, 0.130), step(0.86, rb));
    brick *= 0.92 + 0.16 * vnoise(pm * 26.0);
    brick *= 0.94 + 0.10 * vnoise(pm * vec2(3.0, 42.0));
    brick *= mix(0.80, 1.0, smoothstep(0.0, 0.010, ed));
    vec3 mortar = vec3(0.840, 0.800, 0.710) * (0.90 + 0.20 * vnoise(pm * 60.0));
    vec3 col = mix(mortar, brick, inBrick);
    gloss = mix(0.10, 0.42, inBrick);
    // fresh broken face inside the chip
    vec2 d2 = pm - vec2(1.344, 0.459);
    if (dot(d2, d2) < 0.03) {
      float ang = atan(d2.y, d2.x);
      float rad = 0.082 * (0.78 + 0.30 * vnoise1(ang * 2.4 + 17.0));
      float dc = length(d2 * vec2(1.0, 1.12)) - rad;
      float inC = smoothstep(0.004, -0.004, dc);
      vec3 brk = vec3(0.640, 0.315, 0.190) * (0.88 + 0.24 * vnoise(pm * 55.0));
      col = mix(col, brk, inC);
      gloss = mix(gloss, 0.30, inC);
    }
    // lime wash
    float dp = patchSDF(pm);
    if (dp < 0.02) {
      float inP = smoothstep(0.014, -0.002, dp);
      vec3 wash = vec3(0.870, 0.835, 0.745) * (0.93 + 0.10 * vnoise(pm * vec2(4.0, 9.0)));
      wash -= vec3(0.025) * vnoise(pm * 40.0);
      col = mix(col, wash, inP);
      gloss = mix(gloss, 0.16, inP);
    }
    return col;
  }

  float segDist(vec2 p, vec2 a, vec2 b) {
    vec2 pa = p - a;
    vec2 ba = b - a;
    float tt = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    return length(pa - ba * tt);
  }

  // one solid chalk stroke in a digit box one cell tall
  float strokeSeg(vec2 p, vec2 a, vec2 b, float w) {
    return smoothstep(w, w * 0.55, segDist(p, a, b));
  }

  // plain stroked digit (solid lines, not a dotted bitmap) in a 0.72-wide, 1.0-tall box
  float chalkDigit(vec2 pm, vec2 org, float cell, float which) {
    vec2 p = (pm - org) / cell;
    if (p.x < -0.06 || p.x > 0.78 || p.y < -0.06 || p.y > 1.06) return 0.0;
    float w = 0.16;
    float m = 0.0;
    if (which < 4.5) {
      // 4
      m += strokeSeg(p, vec2(0.68, 1.0), vec2(0.02, 0.38), w);
      m += strokeSeg(p, vec2(0.02, 0.38), vec2(0.72, 0.38), w);
      m += strokeSeg(p, vec2(0.56, 1.0), vec2(0.56, 0.0), w);
    } else {
      // 5
      m += strokeSeg(p, vec2(0.02, 1.0), vec2(0.66, 1.0), w);
      m += strokeSeg(p, vec2(0.02, 1.0), vec2(0.02, 0.55), w);
      m += strokeSeg(p, vec2(0.02, 0.55), vec2(0.50, 0.55), w);
      m += strokeSeg(p, vec2(0.50, 0.55), vec2(0.70, 0.34), w);
      m += strokeSeg(p, vec2(0.70, 0.34), vec2(0.54, 0.10), w);
      m += strokeSeg(p, vec2(0.54, 0.10), vec2(0.10, 0.04), w);
    }
    return clamp(m, 0.0, 1.0);
  }

  // chalk section gauge beside the chip: face line, the drop, ticks, the numeral
  float chalkMask(vec2 pm) {
    float m = 0.0;
    m += smoothstep(0.006, 0.002, segDist(pm, vec2(1.47, 0.459), vec2(1.95, 0.459)));
    m += smoothstep(0.006, 0.002, segDist(pm, vec2(1.95, 0.459), vec2(1.95, 0.359)));
    m += smoothstep(0.006, 0.002, segDist(pm, vec2(1.95, 0.359), vec2(2.03, 0.359)));
    m += smoothstep(0.005, 0.0015, segDist(pm, vec2(1.95, 0.459), vec2(2.02, 0.459)));
    m += smoothstep(0.005, 0.0015, segDist(pm, vec2(1.95, 0.409), vec2(2.02, 0.409)));
    m += smoothstep(0.005, 0.0015, segDist(pm, vec2(1.95, 0.359), vec2(2.02, 0.359)));
    m += chalkDigit(pm, vec2(2.055, 0.345), 0.075, 4.0);
    m += chalkDigit(pm, vec2(2.118, 0.345), 0.075, 5.0);
    return clamp(m, 0.0, 1.0);
  }

  void main() {
    vec2 uv0 = vUv;
    vec2 pm0 = uv0 * uWall;
    // parallax offset per unit of depth: deeper samples slide away from the camera
    vec2 par = (pm0.xy - uCam.xy) / uCam.z * uRelief / uWall;

    // classic parallax-occlusion march: the ray descends from the relief plane while the
    // sample slides away from the camera; the surface is crossed where the terrain at the
    // slid sample rises above the ray. Linear search, then bisect the crossing.
    const int STEPS = 40;
    float dt = 1.0 / float(STEPS);
    float t = 0.0;
    float hit = 0.0;
    for (int i = 1; i <= STEPS; i++) {
      float ti = float(i) * dt;
      if (heightField(uv0 + par * ti) > 1.0 - ti) { t = ti; hit = 1.0; break; }
    }
    if (hit > 0.5) {
      float a = t - dt;
      float b = t;
      for (int j = 0; j < 5; j++) {
        float mid = (a + b) * 0.5;
        if (heightField(uv0 + par * mid) > 1.0 - mid) b = mid; else a = mid;
      }
      t = (a + b) * 0.5;
    }
    vec2 uvP = uv0 + par * t;
    float h0 = heightField(uvP);
    float depth0 = (1.0 - h0) * uRelief;
    vec2 pmP = uvP * uWall;

    // normal from the height field at the perturbed point
    vec2 duv = vec2(uWall.x / uRes.x, uWall.y / uRes.y) * 1.5;
    float hx1 = heightField(uvP - vec2(duv.x, 0.0));
    float hx2 = heightField(uvP + vec2(duv.x, 0.0));
    float hy1 = heightField(uvP - vec2(0.0, duv.y));
    float hy2 = heightField(uvP + vec2(0.0, duv.y));
    vec3 N = normalize(vec3(
      (hx1 - hx2) * uRelief / (2.0 * duv.x * uWall.x),
      (hy1 - hy2) * uRelief / (2.0 * duv.y * uWall.y),
      1.0
    ));

    // fixed raking sun from the upper left, with a soft horizon march for cast shadow
    vec3 L = vec3(-0.7022, 0.5149, 0.4916);
    float k = L.z / length(L.xy);
    vec2 lstep = (L.xy / length(L.xy)) * 0.022;
    float occ = 0.0;
    for (int i = 1; i <= 7; i++) {
      vec2 off = lstep * float(i);
      float di = (1.0 - heightField(uvP + off / uWall)) * uRelief;
      float rise = float(i) * 0.022 * k;
      // occluded when the terrain toward the light stands above the ray
      occ = max(occ, clamp(((depth0 - rise) - di) / 0.018, 0.0, 1.0));
    }
    float shadow = 1.0 - 0.85 * occ;

    float gloss;
    vec3 base = albedo(pmP, gloss);
    vec3 V = normalize(vec3(uCam.x - pmP.x, uCam.y - pmP.y, uCam.z + depth0));
    vec3 sun = vec3(1.06, 0.88, 0.64);
    vec3 sky = vec3(0.55, 0.64, 0.79);
    float diff = clamp(dot(N, L), 0.0, 1.0);
    float amb = mix(0.34, 0.62, clamp(N.y * 0.5 + 0.5, 0.0, 1.0));
    vec3 col = base * (sun * diff * shadow * 1.50 + sky * amb);
    vec3 Hv = normalize(L + V);
    col += sun * gloss * pow(clamp(dot(N, Hv), 0.0, 1.0), 42.0) * shadow * 0.6;

    // chalk gauge is paint on the brick face plane: sample it at the face depth so it
    // slides with the faces, staying registered with the chip rim it points at
    vec2 pmChalk = (uv0 + par * uFaceT) * uWall;
    float ck = chalkMask(pmChalk);
    col = mix(col, vec3(0.94, 0.92, 0.86), ck * 0.92);

    vec2 vc = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
    col *= 1.0 - 0.13 * smoothstep(0.55, 0.98, length(vc));
    gl_FragColor = vec4(col, 1.0);
  }
`;

const quad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms })
);
scene.add(quad);

// --- pointer-driven virtual camera ------------------------------------------------------------
const camTarget = uniforms.uCam.value.clone();

let pointer = null;
window.addEventListener(
  'pointermove',
  (e) => {
    pointer = true;
    const ox = (e.clientX / window.innerWidth - 0.5) * 2;
    const oyB = 1 - e.clientY / window.innerHeight;
    // across the centre the swing reaches its full range; pointer height tilts the camera
    const swing = Math.max(-1, Math.min(1, Math.tanh(ox * 3) / Math.tanh(0.6)));
    camTarget.set(
      WALL_W / 2 - CAM_X_SWING * swing,
      WALL_H / 2 + (oyB - 0.5) * 2 * CAM_Y_SWING,
      CAM_Z
    );
  },
  { passive: true }
);

renderer.render(scene, camera);

let prev = 0;
let lastRead = '';

renderer.setAnimationLoop((nowMs) => {
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - prev) / 1000));
  prev = nowMs;
  const k = 1 - Math.exp(-dt / FOLLOW_TAU);
  uniforms.uCam.value.lerp(camTarget, k);

  const deg = Math.round(
    (Math.atan2(uniforms.uCam.value.x - WALL_W / 2, CAM_Z) * 180) / Math.PI
  );
  const azW = deg <= -6 ? `${-deg}\u00b0 LEFT` : deg >= 6 ? `${deg}\u00b0 RIGHT` : 'FRONT';
  const text = `CAM ${azW} \u00b7 SPALL ${CHIP_MM} MM DEEP`;
  if (text !== lastRead) {
    readout.textContent = text;
    lastRead = text;
  }
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
  renderer.setSize(window.innerWidth, window.innerHeight);
});
