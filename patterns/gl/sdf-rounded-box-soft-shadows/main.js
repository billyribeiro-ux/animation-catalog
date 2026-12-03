/**
 * SDF rounded boxes with true soft shadows and ambient occlusion.
 *
 * The whole still life lives in one fragment shader: a distance field of rounded boxes on a
 * floor is raymarched per pixel, shadows are computed with penumbra marching (the shadow ray
 * tracks its closest approach to the occluder, so the penumbra width is a real uniform, not a
 * blur) and contact darkening comes from a five-tap ambient-occlusion estimate. Scroll sweeps
 * the sun azimuth and widens the penumbra through a scrubbed timeline.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SUN_AZIMUTH = [214, 318]; // degrees the sun sweeps through across the scroll
const PENUMBRA = [0.05, 0.24]; // shadow softness: hard at the top of the page, wide at the end
const RAY_STEPS = 64; // primary raymarch steps
const SHADOW_STEPS = 26; // penumbra marching steps
const RES_SCALE = 0.62; // render resolution factor; the CSS canvas scales it back up
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const captions = [...document.querySelectorAll('[data-cap]')];
const sunLabel = document.querySelector('[data-sun]');
const softLabel = document.querySelector('[data-soft]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(RES_SCALE);
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uRes: { value: new THREE.Vector2(window.innerWidth * RES_SCALE, window.innerHeight * RES_SCALE) },
  uAzimuth: { value: (SUN_AZIMUTH[0] * Math.PI) / 180 },
  uPenumbra: { value: PENUMBRA[0] },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    void main() {
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    uniform vec2 uRes;
    uniform float uAzimuth;
    uniform float uPenumbra;

    const int MAX_STEPS = ${RAY_STEPS};
    const int SHADOW_STEPS = ${SHADOW_STEPS};
    const float TAU = 6.28318530718;

    mat2 rotY(float a) {
      float c = cos(a);
      float s = sin(a);
      return mat2(c, -s, s, c);
    }

    float sdRoundBox(vec3 p, vec3 b, float r) {
      vec3 q = abs(p) - b + r;
      return min(max(q.x, max(q.y, q.z)), 0.0) + length(max(q, 0.0)) - r;
    }

    vec2 opU(vec2 res, float d, float id) {
      return d < res.x ? vec2(d, id) : res;
    }

    vec2 mapScene(vec3 p) {
      vec2 res = vec2(p.y, 1.0); // floor plane at y = 0
      vec3 q = p - vec3(0.0, 0.9, 0.0);
      res = opU(res, sdRoundBox(q, vec3(0.72), 0.24), 2.0);
      q = p - vec3(1.75, 0.55, -1.15);
      q.xz = rotY(0.42) * q.xz;
      res = opU(res, sdRoundBox(q, vec3(0.5, 0.55, 0.5), 0.15), 3.0);
      q = p - vec3(-1.9, 0.34, -0.4);
      q.xz = rotY(-0.3) * q.xz;
      res = opU(res, sdRoundBox(q, vec3(1.15, 0.34, 0.42), 0.12), 4.0);
      q = p - vec3(0.85, 0.2, 1.35);
      q.xz = rotY(0.9) * q.xz;
      res = opU(res, sdRoundBox(q, vec3(0.2), 0.07), 5.0);
      return res;
    }

    vec2 trace(vec3 ro, vec3 rd) {
      float t = 0.02;
      float id = -1.0;
      for (int i = 0; i < MAX_STEPS; i++) {
        vec2 h = mapScene(ro + rd * t);
        if (h.x < 0.0012 * t + 0.0008) {
          id = h.y;
          break;
        }
        t += h.x;
        if (t > 30.0) {
          id = -1.0;
          break;
        }
      }
      return vec2(t, id);
    }

    vec3 calcNormal(vec3 p) {
      vec2 e = vec2(0.0016, -0.0016);
      return normalize(
        e.xyy * mapScene(p + e.xyy).x +
        e.yyx * mapScene(p + e.yyx).x +
        e.yxy * mapScene(p + e.yxy).x +
        e.xxx * mapScene(p + e.xxx).x
      );
    }

    // Penumbra marching: track the closest the shadow ray comes to any occluder.
    float calcSoftShadow(vec3 ro, vec3 rd) {
      float res = 1.0;
      float t = 0.04;
      for (int i = 0; i < SHADOW_STEPS; i++) {
        float h = mapScene(ro + rd * t).x;
        res = min(res, h / uPenumbra);
        t += clamp(h, 0.015, 0.3);
        if (res < -1.0 || t > 16.0) break;
      }
      res = max(res, -1.0);
      return 0.25 * (1.0 + res) * (1.0 + res) * (2.0 - res);
    }

    // Five-tap ambient occlusion along the normal.
    float calcAO(vec3 p, vec3 n) {
      float occ = 0.0;
      float sca = 1.0;
      for (int i = 0; i < 5; i++) {
        float hr = 0.01 + 0.13 * float(i) / 4.0;
        float dd = mapScene(p + n * hr).x;
        occ += (hr - dd) * sca;
        sca *= 0.78;
      }
      return clamp(1.0 - 1.9 * occ, 0.0, 1.0);
    }

    vec3 materialColor(float id, vec3 p) {
      if (id < 1.5) {
        float ck = mod(floor(p.x * 0.9) + floor(p.z * 0.9), 2.0);
        return mix(vec3(0.79, 0.74, 0.65), vec3(0.7, 0.65, 0.56), ck);
      }
      if (id < 2.5) return vec3(0.78, 0.36, 0.22); // terracotta hero cube
      if (id < 3.5) return vec3(0.17, 0.19, 0.22); // ink slab
      if (id < 4.5) return vec3(0.53, 0.6, 0.5);   // sage bar
      return vec3(0.92, 0.88, 0.8);                 // cream pebble
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
      vec3 ro = vec3(0.15, 2.35, 5.7);
      vec3 ta = vec3(0.0, 0.62, -0.2);
      vec3 fw = normalize(ta - ro);
      vec3 rt = normalize(cross(vec3(0.0, 1.0, 0.0), fw));
      vec3 up = cross(fw, rt);
      vec3 rd = normalize(uv.x * rt + uv.y * up + 1.95 * fw);

      vec3 sunDir = normalize(vec3(cos(uAzimuth), 0.6, sin(uAzimuth)));

      vec3 sky = mix(vec3(0.94, 0.9, 0.82), vec3(0.68, 0.73, 0.8), clamp(rd.y * 1.1 + 0.2, 0.0, 1.0));
      sky += vec3(1.0, 0.86, 0.62) * pow(max(dot(rd, sunDir), 0.0), 26.0) * 0.4;

      vec3 col = sky;
      vec2 hit = trace(ro, rd);
      if (hit.y > 0.0) {
        vec3 pos = ro + rd * hit.x;
        vec3 n = calcNormal(pos);
        vec3 alb = materialColor(hit.y, pos);
        float occ = calcAO(pos, n);
        float sha = calcSoftShadow(pos + n * 0.012, sunDir);
        float dif = clamp(dot(n, sunDir), 0.0, 1.0);

        vec3 lin = vec3(0.0);
        lin += vec3(1.32, 1.05, 0.78) * dif * sha;
        lin += vec3(0.44, 0.5, 0.6) * (0.55 + 0.45 * n.y) * occ;
        lin += vec3(0.24, 0.19, 0.15) * clamp(dot(n, normalize(vec3(-sunDir.x, 0.0, -sunDir.z))), 0.0, 1.0) * occ * 0.35;
        col = alb * lin;

        vec3 hal = normalize(sunDir - rd);
        col += vec3(1.2, 1.0, 0.78) * pow(clamp(dot(n, hal), 0.0, 1.0), 26.0) * dif * sha * 0.4;

        col = mix(col, sky, 1.0 - exp(-0.0015 * hit.x * hit.x));
      }

      col = pow(col, vec3(0.4545));
      float vig = 1.0 - 0.16 * dot(uv * 0.5, uv * 0.5);
      gl_FragColor = vec4(col * vig, 1.0);
    }
  `,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

// Scroll: one scrubbed timeline tweens the two uniforms plus the caption swap, so progress
// maps onto the same moment for everything.
const azimuthTo = (SUN_AZIMUTH[1] * Math.PI) / 180;
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: 0.8,
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
      const deg = Math.round(SUN_AZIMUTH[0] + (SUN_AZIMUTH[1] - SUN_AZIMUTH[0]) * self.progress);
      sunLabel.textContent = `SUN ${String(deg).padStart(3, '0')}°`;
    },
  },
});
timeline
  .to(uniforms.uAzimuth, { value: azimuthTo, duration: 1, ease: 'none' }, 0)
  .to(uniforms.uPenumbra, { value: PENUMBRA[1], duration: 1, ease: 'none' }, 0)
  .to(captions[0], { autoAlpha: 0, yPercent: -8, duration: 0.12, ease: 'power2.in' }, 0.44)
  .fromTo(
    captions[1],
    { autoAlpha: 0, yPercent: 10 },
    { autoAlpha: 1, yPercent: 0, duration: 0.14, ease: 'power2.out', immediateRender: false },
    0.62
  );

function render() {
  softLabel.textContent = `P ${uniforms.uPenumbra.value.toFixed(2)}`;
  renderer.render(scene, camera);
}

render(); // one synchronous frame so the very first capture is never blank

renderer.setAnimationLoop(render);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uRes.value.set(window.innerWidth * RES_SCALE, window.innerHeight * RES_SCALE);
});
