/**
 * Eclipse penumbra study, drawn analytically on one full-screen quad.
 *
 * A glowing disc is the key light; a matte sphere slides across it on a loop. The overlap
 * of the two discs gives a global occlusion value that (a) dims the key and (b) narrows the
 * light's effective angular radius, which every shadow uses: each occluder sphere projects
 * an angular blocking cone, and the visible fraction is a smoothstep whose width is the
 * light's angular size — wide haze when the disc is away, blade edge at mid-eclipse. No
 * shadow maps and no raymarching: plane and sphere intersections are closed-form.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const R_ORB = 1.15; // radius of the glowing key light
const R_MOON = 1.38; // radius of the eclipsing disc
const LOOP = 8; // seconds for one crossing
const AL_SOFT = 0.155; // angular radius of the key when clear (wide penumbra)
const AL_SHARP = 0.012; // effective angular radius at full occlusion
const CAM_POS = [0.0, 2.0, 6.2];
const CAM_TGT = [0.0, 1.1, 0.0];
const LIGHT_POS = [1.7, 3.9, -2.6];
const MOON_Y = 3.9;
const MOON_Z = -2.6;
const MOON_SPAN = 4.4; // the disc sweeps this many metres, centred on the key light
// ---------------------------------------------------------------------------------------------

THREE.ColorManagement.enabled = false;

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(1);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const material = new THREE.ShaderMaterial({
  uniforms: {
    uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
    uMoon: { value: new THREE.Vector3(-5.4, MOON_Y, MOON_Z) },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: `
    uniform vec2 uRes;
    uniform vec3 uMoon;
    varying vec2 vUv;

    const vec3 RO = vec3(${CAM_POS.map((v) => v.toFixed(2)).join(', ')});
    const vec3 TA = vec3(${CAM_TGT.map((v) => v.toFixed(2)).join(', ')});
    const vec3 LO = vec3(${LIGHT_POS.map((v) => v.toFixed(2)).join(', ')});
    const float R_ORB = ${R_ORB.toFixed(2)};
    const float R_MOON = ${R_MOON.toFixed(2)};
    const float AL_SOFT = ${AL_SOFT.toFixed(3)};
    const float AL_SHARP = ${AL_SHARP.toFixed(3)};

    const vec4 S1 = vec4(-1.35, 0.8, 0.6, 0.8);
    const vec4 S2 = vec4(0.55, 0.55, -0.5, 0.55);
    const vec4 S3 = vec4(1.95, 1.05, 1.0, 1.05);
    const vec3 C1 = vec3(0.55, 0.53, 0.50);
    const vec3 C2 = vec3(0.66, 0.36, 0.22);
    const vec3 C3 = vec3(0.42, 0.48, 0.55);

    float fhash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vnoise2(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(fhash2(i), fhash2(i + vec2(1.0, 0.0)), f.x), mix(fhash2(i + vec2(0.0, 1.0)), fhash2(i + vec2(1.0, 1.0)), f.x), f.y);
    }

    float iPlane(vec3 ro, vec3 rd) {
      return rd.y < -0.0001 ? -ro.y / rd.y : -1.0;
    }
    float iSphere(vec3 ro, vec3 rd, vec4 s) {
      vec3 oc = ro - s.xyz;
      float b = dot(oc, rd);
      float c = dot(oc, oc) - s.w * s.w;
      float h = b * b - c;
      if (h < 0.0) return -1.0;
      float t = -b - sqrt(h);
      return t > 0.0 ? t : -1.0;
    }

    // Visible fraction of the key light from point P, with occluder sphere (C, r).
    float shadowDisc(vec3 P, vec3 C, float r, vec3 Lc, float al) {
      vec3 toL = Lc - P;
      float dL = length(toL);
      vec3 dirL = toL / dL;
      vec3 PC = C - P;
      float t = dot(PC, dirL);
      if (t < 0.05 || t > dL) return 1.0;
      float h = length(PC - dirL * t);
      float ao = atan(r / max(t, 0.001));
      return smoothstep(ao - al, ao + al, h);
    }

    void main() {
      vec2 sc = vUv * 2.0 - 1.0;
      sc.x *= uRes.x / uRes.y;
      vec3 fw = normalize(TA - RO);
      vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
      vec3 up = cross(rt, fw);
      vec3 rd = normalize(fw * 1.45 + rt * sc.x + up * sc.y);

      float dMD = length(uMoon - LO);
      float cover = 1.0 - smoothstep(max(R_MOON - R_ORB, 0.0), R_MOON + R_ORB, dMD);
      float inten = mix(1.0, 0.10, cover);
      float al = mix(AL_SOFT, AL_SHARP, cover);
      vec3 lightCol = vec3(1.0, 0.86, 0.66);

      // --- Sky: gradient, glowing key, eclipsing disc -------------------------------
      vec3 skyCol = mix(vec3(0.86, 0.83, 0.78), vec3(0.52, 0.60, 0.69), pow(max(rd.y, 0.0), 0.55));
      vec3 ocL = RO - LO;
      float bL = dot(ocL, rd);
      float dL = sqrt(max(dot(ocL, ocL) - bL * bL, 0.0));
      vec3 col = skyCol + lightCol * (0.5 * exp(-pow(dL / 2.6, 2.0)) + 2.6 * exp(-pow(dL / 0.75, 2.0)));
      col += lightCol * 3.4 * (1.0 - smoothstep(R_ORB - 0.08, R_ORB, dL)) * mix(0.55, 0.25, cover);

      vec3 ocM = RO - uMoon;
      float bM = dot(ocM, rd);
      float dM = sqrt(max(dot(ocM, ocM) - bM * bM, 0.0));
      float tM = iSphere(RO, rd, vec4(uMoon, R_MOON));
      if (tM > 0.0) {
        vec3 hp = RO + rd * tM;
        vec3 n = normalize(hp - uMoon);
        float rim = pow(max(dot(n, normalize(LO - hp)), 0.0), 7.0);
        col = vec3(0.052, 0.055, 0.062) + lightCol * rim * 1.7;
      } else {
        col += lightCol * 0.4 * exp(-pow(dM / (R_MOON * 1.4), 2.0));
      }

      // --- Scene --------------------------------------------------------------------
      float tG = iPlane(RO, rd);
      float t1 = iSphere(RO, rd, S1);
      float t2 = iSphere(RO, rd, S2);
      float t3 = iSphere(RO, rd, S3);
      float tBest = 1e5;
      vec4 hitS = vec4(0.0);
      float hitKind = 0.0;
      if (tG > 0.0 && tG < tBest) { tBest = tG; hitKind = 1.0; }
      if (t1 > 0.0 && t1 < tBest) { tBest = t1; hitS = S1; hitKind = 2.0; }
      if (t2 > 0.0 && t2 < tBest) { tBest = t2; hitS = S2; hitKind = 3.0; }
      if (t3 > 0.0 && t3 < tBest) { tBest = t3; hitS = S3; hitKind = 4.0; }

      if (hitKind > 0.5) {
        vec3 P = RO + rd * tBest;
        vec3 N;
        vec3 albedo;
        if (hitKind < 1.5) {
          N = vec3(0.0, 1.0, 0.0);
          albedo = vec3(0.62, 0.59, 0.54) * (0.92 + 0.16 * vnoise2(P.xz * 0.35));
        } else {
          N = normalize(P - hitS.xyz);
          albedo = hitKind < 2.5 ? C1 : (hitKind < 3.5 ? C2 : C3);
        }
        vec3 toL = LO - P;
        float dLt = length(toL);
        vec3 Ld = toL / dLt;
        float ndl = max(dot(N, Ld), 0.0);
        float vis = shadowDisc(P, S1.xyz, S1.w, LO, al)
                  * shadowDisc(P, S2.xyz, S2.w, LO, al)
                  * shadowDisc(P, S3.xyz, S3.w, LO, al);
        vec3 amb = mix(vec3(0.24, 0.25, 0.27), vec3(0.44, 0.46, 0.49), N.y * 0.5 + 0.5) * 0.85;
        vec3 V = normalize(RO - P);
        vec3 H = normalize(Ld + V);
        float spec = pow(max(dot(N, H), 0.0), 34.0) * 0.12 * inten;
        vec3 lit = albedo * (amb + inten * lightCol * ndl * vis * 1.35) + lightCol * spec * vis;
        float fogF = smoothstep(16.0, 70.0, tBest);
        col = mix(lit, vec3(0.86, 0.83, 0.78), fogF);
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const t = clock.getElapsedTime();
  const s = (t % LOOP) / LOOP;
  const moonX = LIGHT_POS[0] - MOON_SPAN / 2 + MOON_SPAN * s;
  material.uniforms.uMoon.value.set(moonX, MOON_Y, MOON_Z);
  const cover = 1 - smoothstepJs(Math.max(R_MOON - R_ORB, 0), R_MOON + R_ORB, Math.abs(moonX - LIGHT_POS[0]));
  const edgeCm = 31 + (2.4 - 31) * cover;
  readout.textContent = `${Math.round(cover * 100)} % · ${edgeCm.toFixed(0)} cm`;
  renderer.render(scene, camera);
});

function smoothstepJs(e0, e1, x) {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

window.addEventListener('resize', () => {
  material.uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
  renderer.setSize(window.innerWidth, window.innerHeight);
});

renderer.render(scene, camera);
