/**
 * Volumetric god rays.
 *
 * One full-screen shader marches a ray through a dark hall. At each step it asks whether the
 * point can see one of three clerestory slits on the back wall — projecting the point back
 * along the light direction, testing the slit rectangle and three pillars for shadow — and
 * accumulates a scattering term through exponential fog. Dust is a drifting value-noise
 * field that lives inside the beams. The choreography is a pure function of wall-clock time,
 * so the shafts sweep and the dust keeps moving even at a few frames per second.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const STEPS = 40; // march steps per pixel
const RES_SCALE = 0.45; // internal render scale; CSS upscales the canvas
const FOV = 62; // vertical field of view in degrees
const DENSITY = 0.06; // fog extinction per world unit
const SLIT_SWAY = 1.15; // metres the slit windows slide side to side
const DRIFT = 0.35; // dust drift speed
// ---------------------------------------------------------------------------------------------

const FRAGMENT = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform vec2 uResolution;
  uniform vec3 uCamPos;
  uniform vec3 uCamRight;
  uniform vec3 uCamUp;
  uniform vec3 uCamFwd;
  uniform float uTanHalf;
  uniform float uSlitShift;
  uniform float uSway;

  const float WALL_Z = 26.0;
  const vec3 ROOM_MIN = vec3(-6.5, 0.0, -14.0);
  const vec3 ROOM_MAX = vec3(6.5, 7.5, 26.0);
  const int STEPS = ${STEPS};
  const float DENSITY = ${DENSITY};
  const vec3 BEAM_COLOR = vec3(1.0, 0.70, 0.40);

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.13));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i), hash(i + vec3(1.0, 0.0, 0.0)), f.x),
          mix(hash(i + vec3(0.0, 1.0, 0.0)), hash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
      mix(mix(hash(i + vec3(0.0, 0.0, 1.0)), hash(i + vec3(1.0, 0.0, 1.0)), f.x),
          mix(hash(i + vec3(0.0, 1.0, 1.0)), hash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z);
  }

  bool inSlit(vec3 w) {
    if (w.y < 2.0 || w.y > 6.2) return false;
    float x = w.x - uSlitShift;
    return abs(x + 3.6) < 0.8 || abs(x) < 0.8 || abs(x - 3.6) < 0.8;
  }

  bool rayBox(vec3 ro, vec3 rd, vec3 bmin, vec3 bmax, out float tEnter, out float tExit) {
    vec3 inv = 1.0 / (rd + vec3(1e-6));
    vec3 t0 = (bmin - ro) * inv;
    vec3 t1 = (bmax - ro) * inv;
    vec3 tsm = min(t0, t1);
    vec3 tbg = max(t0, t1);
    tEnter = max(max(tsm.x, tsm.y), tsm.z);
    tExit = min(min(tbg.x, tbg.y), tbg.z);
    return tExit > max(tEnter, 0.0);
  }

  // Sunlight reaching p from the slits: project back along the light, test slit and pillars.
  float beam(vec3 p, vec3 L) {
    float s0 = (WALL_Z - p.z) / (-L.z);
    if (s0 <= 0.0) return 0.0;
    vec3 w = p - L * s0;
    if (!inSlit(w)) return 0.0;
    float lit = 1.0;
    float te;
    float tx;
    if (rayBox(w, L, vec3(-3.9, 0.0, 7.1), vec3(-2.3, 7.5, 9.1), te, tx) && tx > 0.0 && te < s0) lit *= 0.10;
    if (rayBox(w, L, vec3(0.7, 0.0, 12.6), vec3(2.3, 7.5, 14.6), te, tx) && tx > 0.0 && te < s0) lit *= 0.10;
    if (rayBox(w, L, vec3(-1.3, 0.0, 18.1), vec3(0.3, 7.5, 19.9), te, tx) && tx > 0.0 && te < s0) lit *= 0.10;
    return lit * exp(-s0 * 0.015);
  }

  void main() {
    vec2 ndc = (gl_FragCoord.xy * 2.0 - uResolution) / uResolution.y;
    vec3 ro = uCamPos;
    vec3 rd = normalize(uCamFwd + uCamRight * (ndc.x * uTanHalf) + uCamUp * (ndc.y * uTanHalf));
    vec3 L = normalize(vec3(-0.16 + uSway * 0.10, -0.34, -1.0));

    vec3 inv = 1.0 / (rd + vec3(1e-6));
    vec3 t0 = (ROOM_MIN - ro) * inv;
    vec3 t1 = (ROOM_MAX - ro) * inv;
    vec3 tsm = min(t0, t1);
    vec3 tbg = max(t0, t1);
    float tEnter = max(max(tsm.x, tsm.y), tsm.z);
    float tExit = min(min(tbg.x, tbg.y), tbg.z);
    tEnter = max(tEnter, 0.0);

    // March the volume and gather in-scattered sunlight through the fog.
    vec3 scatter = vec3(0.0);
    float transmittance = 1.0;
    float dl = (tExit - tEnter) / float(STEPS);
    for (int i = 0; i < STEPS; i++) {
      vec3 p = ro + rd * (tEnter + (float(i) + 0.5) * dl);
      float b = beam(p, L);
      if (b > 0.0) {
        float dust = 0.45 + 1.05 * noise(p * 1.5 + vec3(0.0, -uTime * ${DRIFT}, -uTime * ${(DRIFT * 0.62).toFixed(3)}));
        scatter += BEAM_COLOR * (b * dust * transmittance * dl * 2.3);
      }
      transmittance *= exp(-DENSITY * dl);
    }

    // Surfaces: floor, back wall, ceiling and the three pillars — nearest hit wins.
    float te;
    float tx;
    float tSurf = tExit;
    vec3 surf = vec3(0.024, 0.026, 0.036);
    if (rd.y < -0.0005) {
      float tf = -ro.y / rd.y;
      if (tf > 0.0 && tf < tSurf) {
        vec3 fp = ro + rd * tf;
        if (fp.x > ROOM_MIN.x && fp.x < ROOM_MAX.x && fp.z > ROOM_MIN.z && fp.z < WALL_Z) {
          tSurf = tf;
          surf = vec3(0.085, 0.08, 0.10) * (1.15 + beam(fp, L) * 14.0);
        }
      }
    }
    if (rd.z > 0.0005) {
      float tw = (WALL_Z - ro.z) / rd.z;
      if (tw > 0.0 && tw < tSurf) {
        vec3 wp = ro + rd * tw;
        if (wp.y > 0.0 && wp.y < 7.5 && abs(wp.x) < 6.5) {
          tSurf = tw;
          float glow = inSlit(wp) ? 1.0 : 0.0;
          surf = vec3(0.10, 0.10, 0.12) * (0.85 + beam(wp, L) * 10.0) + vec3(1.25, 0.95, 0.55) * glow * 1.5;
        }
      }
    }
    if (rd.y > 0.0005) {
      float tc = (7.5 - ro.y) / rd.y;
      if (tc > 0.0 && tc < tSurf) {
        vec3 cp = ro + rd * tc;
        if (cp.x > ROOM_MIN.x && cp.x < ROOM_MAX.x && cp.z > ROOM_MIN.z && cp.z < WALL_Z) {
          tSurf = tc;
          surf = vec3(0.05, 0.05, 0.06);
        }
      }
    }
    if (rayBox(ro, rd, vec3(-3.9, 0.0, 7.1), vec3(-2.3, 7.5, 9.1), te, tx) && te < tSurf) {
      tSurf = te;
      surf = vec3(0.075, 0.07, 0.09) * (0.85 + beam(ro + rd * te, L) * 9.0);
    }
    if (rayBox(ro, rd, vec3(0.7, 0.0, 12.6), vec3(2.3, 7.5, 14.6), te, tx) && te < tSurf) {
      tSurf = te;
      surf = vec3(0.075, 0.07, 0.09) * (0.85 + beam(ro + rd * te, L) * 9.0);
    }
    if (rayBox(ro, rd, vec3(-1.3, 0.0, 18.1), vec3(0.3, 7.5, 19.9), te, tx) && te < tSurf) {
      tSurf = te;
      surf = vec3(0.075, 0.07, 0.09) * (0.85 + beam(ro + rd * te, L) * 9.0);
    }

    float surfaceTransmittance = exp(-DENSITY * max(tSurf - tEnter, 0.0));
    vec3 col = scatter + surf * surfaceTransmittance;
    col = col / (col + vec3(0.55)) * 1.55; // soft shoulder so the slits bloom without clipping
    float vig = smoothstep(1.55, 0.35, length(ndc * vec2(0.85, 1.0)));
    col *= mix(0.35, 1.0, vig);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const VERTEX = /* glsl */ `
  void main() {
    gl_Position = vec4(position, 1.0);
  }
`;

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-read]');

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(1);
const setSize = () => {
  const width = Math.max(2, Math.round(window.innerWidth * RES_SCALE));
  const height = Math.max(2, Math.round(window.innerHeight * RES_SCALE));
  renderer.setSize(width, height, false);
};
setSize();
stage.appendChild(renderer.domElement);

const uniforms = {
  uTime: { value: 0 },
  uResolution: { value: new THREE.Vector2(2, 2) },
  uCamPos: { value: new THREE.Vector3(0, 2.5, -6.5) },
  uCamRight: { value: new THREE.Vector3(-1, 0, 0) },
  uCamUp: { value: new THREE.Vector3(0, 1, 0) },
  uCamFwd: { value: new THREE.Vector3(0, 0.05, 1) },
  uTanHalf: { value: Math.tan((FOV * Math.PI) / 360) },
  uSlitShift: { value: 0 },
  uSway: { value: 0 },
};

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms }),
);
quad.frustumCulled = false;
scene.add(quad);

const camPos = new THREE.Vector3();
const camTarget = new THREE.Vector3(0, 3.0, 24);
const fwd = new THREE.Vector3();
const right = new THREE.Vector3();
const up = new THREE.Vector3();
const worldUp = new THREE.Vector3(0, 1, 0);

function resize() {
  setSize();
  uniforms.uResolution.value.set(renderer.domElement.width, renderer.domElement.height);
}
window.addEventListener('resize', resize);
resize();

renderer.setAnimationLoop((time) => {
  const t = time / 1000; // ms -> s
  uniforms.uTime.value = t;
  uniforms.uSway.value = Math.sin(t * 0.35);
  uniforms.uSlitShift.value = Math.sin(t * 0.35) * SLIT_SWAY;
  camPos.set(Math.sin(t * 0.07) * 1.15, 2.5 + Math.sin(t * 0.113) * 0.22, -6.5 + Math.sin(t * 0.05) * 0.6);
  fwd.subVectors(camTarget, camPos).normalize();
  right.crossVectors(fwd, worldUp).normalize();
  up.crossVectors(right, fwd);
  uniforms.uCamPos.value.copy(camPos);
  uniforms.uCamFwd.value.copy(fwd);
  uniforms.uCamRight.value.copy(right);
  uniforms.uCamUp.value.copy(up);
  const azimuth = Math.sin(t * 0.35) * 6.5;
  readout.innerHTML = `SUN AZ <b>${azimuth >= 0 ? '+' : '−'}${Math.abs(azimuth).toFixed(1)}°</b><br>FOG ${DENSITY.toFixed(3)} · ${STEPS} STEPS`;
  renderer.render(scene, camera);
});
