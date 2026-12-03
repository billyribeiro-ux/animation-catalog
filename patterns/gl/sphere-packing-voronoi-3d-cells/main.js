/**
 * Raymarched 3D Voronoi cells as packed glass spheres with glowing seams. A fullscreen quad
 * carries the whole technique: the distance field is the nearest-site Voronoi distance minus
 * a sphere radius, so each jittered cell packs a sphere. The march uses a cheap eight-cell
 * rounded-neighbourhood distance with a capped step so it stays fast under software WebGL,
 * and only pixels that hit pay for the exact 27-cell walk whose second-nearest distance
 * marks the seams — driving an amber emissive glow that pulses per cell. Glass comes from a
 * fresnel rim, a fake sky reflection and a specular. Rendered at reduced resolution, CSS-upscaled.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const STEPS = 44; // maximum raymarch steps per pixel
const BOUND = 2.6; // bounding sphere radius of the cell cluster
const SPHERE_R = 0.42; // radius of the sphere packed into each cell
const JITTER = 0.8; // site jitter inside each cell (0 is a perfect grid)
const RENDER_SCALE = 0.3; // internal canvas scale, CSS-upscaled
const ORBIT_SPEED = 0.14; // radians per second of the camera orbit
const FIELD_SPIN = 0.12; // radians per second the cell field turns
const SEAM_SPEED = 1.5; // pulse rate of the glowing seams
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const stepsEl = document.querySelector('[data-steps]');
const scaleEl = document.querySelector('[data-scale]');

stepsEl.textContent = String(STEPS);
scaleEl.textContent = `${RENDER_SCALE.toFixed(2)}×`;

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
stage.appendChild(renderer.domElement);
const setSize = () => {
  const w = Math.max(2, Math.round(window.innerWidth * RENDER_SCALE));
  const h = Math.max(2, Math.round(window.innerHeight * RENDER_SCALE));
  renderer.setSize(w, h, false);
  material.uniforms.uRes.value.set(w, h);
};

const scene = new THREE.Scene();
const camera = new THREE.Camera();

const material = new THREE.ShaderMaterial({
  uniforms: {
    uRes: { value: new THREE.Vector2(2, 2) },
    uTime: { value: 0 },
    uCamPos: { value: new THREE.Vector3() },
    uCamRight: { value: new THREE.Vector3() },
    uCamUp: { value: new THREE.Vector3() },
    uCamFwd: { value: new THREE.Vector3() },
    uRotY: { value: 0 },
    uBound: { value: BOUND },
    uSphereR: { value: SPHERE_R },
    uJitter: { value: JITTER },
    uSeamSpeed: { value: SEAM_SPEED },
  },
  vertexShader: /* glsl */ `
    void main() {
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec2 uRes;
    uniform float uTime;
    uniform vec3 uCamPos;
    uniform vec3 uCamRight;
    uniform vec3 uCamUp;
    uniform vec3 uCamFwd;
    uniform float uRotY;
    uniform float uBound;
    uniform float uSphereR;
    uniform float uJitter;
    uniform float uSeamSpeed;

    float hash13(vec3 p3) {
      p3 = fract(p3 * 0.1031);
      p3 += dot(p3, p3.zyx + 31.32);
      return fract((p3.x + p3.y) * p3.z);
    }
    vec3 hash33(vec3 p3) {
      p3 = fract(p3 * vec3(0.1031, 0.1030, 0.0973));
      p3 += dot(p3, p3.yxz + 33.33);
      return fract((p3.xxy + p3.yxx) * p3.zyx);
    }
    vec2 rot2(vec2 v, float a) {
      float c = cos(a);
      float s = sin(a);
      return vec2(c * v.x - s * v.y, s * v.x + c * v.y);
    }

    // Cheap eight-cell walk around the rounded cell. Never underestimates the own-cell
    // sphere, and the capped step absorbs the rare far-side overestimate.
    float fieldFast(vec3 x) {
      vec3 nCell = round(x);
      float f1 = 8.0;
      for (int k = 0; k <= 1; k++)
      for (int j = 0; j <= 1; j++)
      for (int i = 0; i <= 1; i++) {
        vec3 g = vec3(float(i), float(j), float(k));
        vec3 o = mix(vec3(0.5), hash33(nCell - g), uJitter);
        vec3 r = (nCell - g + o) - x;
        float d = dot(r, r);
        if (d < f1) f1 = d;
      }
      return sqrt(f1);
    }

    // Exact 3x3x3 walk, run only at hit points: nearest, second-nearest and a site id.
    vec3 cellFull(vec3 x) {
      vec3 nCell = floor(x);
      vec3 f = fract(x);
      float f1 = 8.0;
      float f2 = 8.0;
      float sid = 0.0;
      for (int k = -1; k <= 1; k++)
      for (int j = -1; j <= 1; j++)
      for (int i = -1; i <= 1; i++) {
        vec3 g = vec3(float(i), float(j), float(k));
        vec3 o = mix(vec3(0.5), hash33(nCell + g), uJitter);
        vec3 r = (nCell + g + o) - x;
        float d = dot(r, r);
        if (d < f1) {
          f2 = f1;
          f1 = d;
          sid = hash13(nCell + g + 4.7);
        } else if (d < f2) {
          f2 = d;
        }
      }
      return vec3(sqrt(f1), sqrt(f2), sid);
    }

    float mapDist(vec3 p) {
      vec3 q = p;
      q.xz = rot2(q.xz, uRotY);
      return fieldFast(q) - uSphereR;
    }

    vec3 skyColor(vec3 rd) {
      return mix(vec3(0.018, 0.03, 0.05), vec3(0.06, 0.12, 0.15), smoothstep(-0.6, 0.8, rd.y));
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
      vec3 rd = normalize(uCamFwd + (uv.x * uCamRight + uv.y * uCamUp) * 1.35);
      vec3 ro = uCamPos;

      float b = dot(ro, rd);
      float cc = dot(ro, ro) - uBound * uBound;
      float hh = b * b - cc;
      float t = -1.0;
      if (hh > 0.0) {
        float t1 = -b + sqrt(hh);
        t = max(0.0, -b - sqrt(hh));
        for (int i = 0; i < 44; i++) {
          float d = min(fieldFast(ro + rd * t) - uSphereR, 0.3);
          if (d < 0.004) break;
          t += d * 0.75;
          if (t > t1) { t = -1.0; break; }
        }
      }

      vec3 col;
      if (t < 0.0) {
        col = skyColor(rd);
      } else {
        vec3 p = ro + rd * t;
        vec2 e = vec2(0.02, 0.0);
        vec3 nrm = normalize(vec3(
          mapDist(p + e.xyy) - mapDist(p - e.xyy),
          mapDist(p + e.yxy) - mapDist(p - e.yxy),
          mapDist(p + e.yyx) - mapDist(p - e.yyx)
        ));
        vec3 q = p;
        q.xz = rot2(q.xz, uRotY);
        vec3 cf = cellFull(q);
        float seam = 1.0 - smoothstep(0.0, 0.18, cf.y - cf.x);
        float fres = pow(1.0 - clamp(dot(nrm, -rd), 0.0, 1.0), 3.0);
        vec3 refl = reflect(rd, nrm);
        vec3 env = mix(vec3(0.04, 0.08, 0.11), vec3(0.38, 0.65, 0.75), smoothstep(-0.5, 0.9, refl.y));
        vec3 base = mix(vec3(0.05, 0.10, 0.12), vec3(0.10, 0.22, 0.26), cf.z);
        float spec = pow(max(dot(refl, normalize(vec3(0.5, 0.8, 0.3))), 0.0), 42.0);
        float pulse = 0.6 + 0.4 * sin(uTime * uSeamSpeed + cf.z * 25.13);
        col = base + env * (0.3 + 0.7 * fres) + vec3(1.0, 0.92, 0.8) * spec * 1.4;
        col += vec3(1.0, 0.45, 0.18) * seam * pulse * (0.5 + 0.8 * fres);
        col += vec3(0.15, 0.5, 0.5) * (1.0 - fres) * 0.25;
        col = mix(col, skyColor(rd), smoothstep(3.5, 6.5, t));
      }

      vec2 vgn = gl_FragCoord.xy / uRes - 0.5;
      col *= 1.0 - 0.3 * dot(vgn, vgn);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
  depthWrite: false,
  depthTest: false,
});

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
quad.frustumCulled = false;
scene.add(quad);
setSize();

const target = new THREE.Vector3(0, 0.5, 0);
const ro = new THREE.Vector3();
const fwd = new THREE.Vector3();
const right = new THREE.Vector3();
const upVec = new THREE.Vector3();
const WORLD_UP = new THREE.Vector3(0, 1, 0);

function renderFrame(ms) {
  const t = ms / 1000;
  const a = t * ORBIT_SPEED;
  ro.set(Math.cos(a) * 4.7, 1.4 + Math.sin(t * 0.2) * 0.7, Math.sin(a) * 4.7);
  fwd.copy(target).sub(ro).normalize();
  right.crossVectors(fwd, WORLD_UP).normalize();
  upVec.crossVectors(right, fwd);

  material.uniforms.uTime.value = t;
  material.uniforms.uRotY.value = t * FIELD_SPIN;
  material.uniforms.uCamPos.value.copy(ro);
  material.uniforms.uCamFwd.value.copy(fwd);
  material.uniforms.uCamRight.value.copy(right);
  material.uniforms.uCamUp.value.copy(upVec);

  renderer.render(scene, camera);
}

renderer.setAnimationLoop(renderFrame);
renderFrame(0); // one synchronous frame so the first capture never meets a blank canvas

window.addEventListener('resize', setSize);
