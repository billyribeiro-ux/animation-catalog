/**
 * Gravitationally lensed black hole with a swirling accretion disk.
 *
 * Rays are integrated as approximate Schwarzschild null geodesics: each step bends the
 * ray by an acceleration of -1.5 * h² * p / r⁵, where h is the conserved angular
 * momentum of the ray, which produces the photon ring and the classic picture of the
 * disk wrapping over and under the hole. Every time a bent ray crosses the disk plane
 * inside [DIN, DOUT] the crossing is shaded and accumulated front-to-back: FBM turbulence
 * on a domain that rotates at the Keplerian rate (faster inward), radially drifting
 * brightness rings, a white-hot-to-ember temperature ramp, and a Doppler beaming term
 * that brightens the limb swinging toward the camera. Rays that fall inside the horizon
 * terminate on pure black; escaping rays pick up the star field from their final
 * direction, so the lensing warps the sky too.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RENDER_SCALE = 0.5; // fraction of the viewport rendered; CSS upscales the canvas
const SPIN = 1.4; // disk rotation rate at the inner edge
const DOPPLER = 0.65; // beaming strength; higher brightens the approaching limb more
const CAM_DIST = 7.8; // camera orbit radius
const CAM_HEIGHT = 2.1; // camera height above the disk plane
// STEPS, HORIZON, DIN, DOUT and FOCAL are constants inside the fragment shader.
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const dragEl = document.querySelector('[data-drag]');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);

const uniforms = {
  uTime: { value: 0 },
  uRes: { value: new THREE.Vector2(2, 2) },
  uSpin: { value: SPIN },
  uDop: { value: DOPPLER },
  uCamDist: { value: CAM_DIST },
  uCamH: { value: CAM_HEIGHT },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  depthTest: false,
  depthWrite: false,
  vertexShader: /* glsl */ `
    void main() {
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform vec2 uRes;
    uniform float uSpin;
    uniform float uDop;
    uniform float uCamDist;
    uniform float uCamH;

    const int STEPS = 72;
    const float HORIZON = 1.0;
    const float DIN = 1.55;
    const float DOUT = 5.2;
    const float FOCAL = 1.25;

    float hash12(vec2 p) {
      vec3 q = fract(vec3(p.xyx) * 0.1031);
      q += dot(q, q.yzx + 33.33);
      return fract((q.x + q.y) * q.z);
    }
    float vnoise2(vec2 x) {
      vec2 i = floor(x);
      vec2 f = fract(x);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash12(i);
      float b = hash12(i + vec2(1.0, 0.0));
      float c = hash12(i + vec2(0.0, 1.0));
      float d = hash12(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }
    float fbm2s(vec2 p) {
      float s = 0.0;
      float a = 0.5;
      for (int i = 0; i < 3; i++) {
        s += a * vnoise2(p);
        p = p * 2.23 + vec2(7.3, 11.1);
        a *= 0.5;
      }
      return s;
    }

    vec3 starfield(vec3 rd) {
      vec2 sph = vec2(atan(rd.z, rd.x), asin(clamp(rd.y, -1.0, 1.0)));
      vec3 c = vec3(0.0);
      for (int i = 0; i < 2; i++) {
        float fi = float(i);
        float sc = mix(30.0, 58.0, fi * 0.5);
        vec2 g = sph * vec2(sc, sc * 0.55);
        vec2 id = floor(g);
        vec2 f = fract(g) - 0.5;
        float h = hash12(id + fi * 17.17);
        vec2 off = vec2(hash12(id + 3.1 + fi), hash12(id + 7.7 + fi)) - 0.5;
        float star = smoothstep(0.13, 0.02, length(f + off * 0.75));
        float tw = 0.75 + 0.25 * sin(uTime * (1.2 + h * 1.8) + h * 40.0);
        c += vec3(0.82, 0.90, 1.0) * star * pow(h, 80.0) * mix(1.0, 0.55, fi * 0.5) * tw;
      }
      return c;
    }

    vec3 acesTone(vec3 x) {
      return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
      float orb = uTime * 0.055;
      vec3 ro = vec3(cos(orb) * uCamDist, uCamH + sin(uTime * 0.05) * 0.5, sin(orb) * uCamDist);
      vec3 fw = normalize(-ro);
      vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
      vec3 up = cross(rt, fw);
      vec3 rd = normalize(uv.x * rt + uv.y * up + FOCAL * fw);

      // Geodesic integration: p is the position, v the direction, h2 the squared
      // angular momentum conserved from the initial state.
      vec3 p = ro;
      vec3 v = rd;
      vec3 hv = cross(p, v);
      float h2 = dot(hv, hv);

      vec3 col = vec3(0.0);
      float trans = 1.0;
      float captured = 0.0;
      float minR = 1e4;

      for (int i = 0; i < STEPS; i++) {
        float r = length(p);
        minR = min(minR, r);
        if (r < HORIZON) {
          captured = 1.0;
          break;
        }
        float dt = 0.10 + 0.045 * r;
        vec3 acc = p * (-1.5 * h2 / (r * r * r * r * r));
        v = normalize(v + acc * dt);
        vec3 np = p + v * dt;
        if (p.y * np.y < 0.0) {
          float f = p.y / (p.y - np.y);
          vec3 hit = mix(p, np, f);
          float rr = length(hit.xz);
          if (rr > DIN && rr < DOUT) {
            // Keplerian differential rotation applied to the noise domain.
            float spd = uTime * uSpin * pow(rr, -1.5) * 2.4;
            float cs = cos(spd);
            float sn = sin(spd);
            vec2 q = mat2(cs, sn, -sn, cs) * hit.xz;
            float n = fbm2s(q * 1.9);
            float rings = 0.62 + 0.38 * sin(rr * 7.0 - uTime * 1.9 + n * 3.5);
            float edge = smoothstep(DIN, DIN * 1.3, rr) * (1.0 - smoothstep(DOUT * 0.62, DOUT, rr));
            vec3 tang = normalize(vec3(-hit.z, 0.0, hit.x));
            float beam = clamp(1.0 + uDop * dot(tang, normalize(ro - hit)), 0.25, 2.4);
            vec3 hot = mix(vec3(1.35, 1.0, 0.62), vec3(1.25, 0.42, 0.10), smoothstep(DIN, DOUT * 0.85, rr));
            float a = edge * (0.42 + 0.58 * n) * rings;
            col += trans * hot * (a * beam * beam * 1.7);
            trans *= 1.0 - clamp(a * 0.75, 0.0, 0.9);
            if (trans < 0.04) break;
          }
        }
        p = np;
      }

      if (captured < 0.5) {
        col += trans * starfield(normalize(v));
        // Soft halo for rays that grazed the photon sphere.
        col += vec3(1.0, 0.55, 0.22) * exp(-abs(minR - 1.5) * 3.2) * trans * 0.5;
      }
      col = acesTone(col);
      col = pow(col, vec3(1.0 / 2.2));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
quad.frustumCulled = false;
scene.add(quad);

function layout() {
  const w = Math.max(2, hero.clientWidth);
  const h = Math.max(2, hero.clientHeight);
  renderer.setSize(Math.max(2, Math.round(w * RENDER_SCALE)), Math.max(2, Math.round(h * RENDER_SCALE)), false);
  uniforms.uRes.value.set(renderer.domElement.width, renderer.domElement.height);
}
layout();

const start = performance.now();
function draw(nowMs) {
  uniforms.uTime.value = (nowMs - start) / 1000;
  renderer.render(scene, camera);
}
draw(start); // one synchronous frame so the page is never blank while shaders compile

function frame(nowMs) {
  draw(nowMs);
  const t = (nowMs - start) / 1000;
  const v = (0.47 + Math.sin(t * 0.3) * 0.03).toFixed(2);
  dragEl.textContent = v + ' c';
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', layout);
