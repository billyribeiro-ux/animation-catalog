/**
 * Mammatus cloud pouches. A full-screen shader looks up at the underside of a storm: a
 * cellular field of hanging domes swells out of a flat anvil base, merges into lobes, then
 * drains away as a sunset burns in behind it. Scroll drives the swell and the drain; a very
 * slow drift keeps the cloud alive. The scene is rendered at reduced resolution and CSS-
 * scaled, which suits the soft volumes and keeps software WebGL comfortable.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 560; // scroll track height, in viewport heights
const CELL = 1.35; // world size of one pouch cell
const RENDER_SCALE = 0.72; // internal render scale; the canvas is CSS-scaled up
const DRIFT = 0.02; // world units per second the field slides sideways
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const track = document.querySelector('[data-track]');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fillBar = document.querySelector('[data-fill]');

track.style.height = TRACK_VH + 'vh';

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(1);
renderer.setSize(Math.round(window.innerWidth * RENDER_SCALE), Math.round(window.innerHeight * RENDER_SCALE), false);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const material = new THREE.ShaderMaterial({
  depthTest: false,
  depthWrite: false,
  uniforms: {
    uP: { value: 0 },
    uTime: { value: 0 },
    uAspect: { value: window.innerWidth / window.innerHeight },
    uCell: { value: CELL },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: `
    varying vec2 vUv;
    uniform float uP;
    uniform float uTime;
    uniform float uAspect;
    uniform float uCell;

    float hash21(vec2 p) {
      p = fract(p * vec2(234.34, 435.345));
      p += dot(p, p + 34.23);
      return fract(p.x * p.y);
    }
    vec2 hash22(vec2 p) {
      float n = hash21(p);
      return vec2(n, hash21(p + n + 17.17));
    }
    float vnoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
        mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }
    float fbmLow(vec2 p) {
      return vnoise(p) * 0.6667 + vnoise(p * 2.13 + 7.7) * 0.3333;
    }
    float baseField(vec2 w) {
      return fbmLow(w * 0.045) * 1.15 + fbmLow(w * 0.013 + 21.0) * 0.6;
    }
    float pouchField(vec2 w, float grow, float amp) {
      float s = uCell;
      vec2 base = floor(w / s);
      float h = 0.0;
      for (int i = -1; i <= 1; i++) {
        for (int j = -1; j <= 1; j++) {
          vec2 cell = base + vec2(float(i), float(j));
          vec2 rnd2 = hash22(cell);
          float rise = smoothstep(rnd2.y * 0.28 - 0.14, rnd2.y * 0.28 + 0.2, uP);
          float fall = 1.0 - smoothstep(0.56 + rnd2.y * 0.22, 0.9 + rnd2.y * 0.2, uP);
          float a2 = amp * rise * fall;
          if (a2 < 0.004) continue;
          vec2 center = (cell + 0.18 + 0.64 * rnd2) * s;
          float rr = s * (0.4 + 0.3 * rnd2.x) * grow;
          vec2 rel = (w - center) / vec2(rr, rr * 0.78);
          float d = dot(rel, rel);
          if (d < 1.0) {
            float dome = sqrt(1.0 - d);
            h += a2 * rr * 0.9 * dome * dome;
          }
        }
      }
      return h;
    }
    float cloudHeight(vec2 w, float grow, float amp) {
      return pouchField(w, grow, amp) + baseField(w);
    }
    void main() {
      float pitch = 0.16;
      vec3 ray = normalize(vec3(
        (vUv.x - 0.5) * 1.24 * uAspect,
        pitch + (vUv.y - 0.5) * 1.05,
        1.0
      ));
      vec3 sunDir = normalize(vec3(-0.45, 0.10, -0.89));
      float dusk = smoothstep(0.55, 1.0, uP);
      float sunI = (0.3 + 1.2 * smoothstep(0.5, 0.85, uP)) * (1.0 - 0.75 * dusk);
      float horizon = smoothstep(0.03, mix(0.4, 0.14, dusk), ray.y);
      vec3 bandCol = mix(vec3(1.0, 0.5, 0.22), vec3(0.5, 0.16, 0.07), dusk);
      vec3 night = mix(vec3(0.10, 0.13, 0.19), vec3(0.015, 0.025, 0.05), dusk);
      vec3 sky = mix(bandCol * (0.55 + 0.45 * smoothstep(0.35, 0.9, uP)), night, horizon);
      sky += vec3(1.0, 0.55, 0.25) * pow(max(dot(ray, sunDir), 0.0), 5.0) * 0.9 * sunI;
      float starMask = dusk * smoothstep(0.15, 0.32, ray.y);
      vec2 sUV = vec2(atan(ray.x, ray.z) * 60.0, ray.y * 60.0);
      vec2 sCell = floor(sUV);
      vec2 sPos = vec2(hash21(sCell + 1.3), hash21(sCell + 7.7)) * 0.6 + 0.2;
      float starD = length(fract(sUV) - sPos);
      float star = step(0.985, hash21(sCell)) * (1.0 - smoothstep(0.02, 0.16, starD));
      sky += vec3(0.9, 0.95, 1.0) * star * starMask * 1.4;
      if (ray.y < 0.05) {
        gl_FragColor = vec4(sky, 1.0);
        return;
      }

      float grow = smoothstep(0.0, 0.45, uP) * (1.0 - 0.3 * smoothstep(0.62, 1.0, uP));
      float amp = (0.22 + 0.78 * smoothstep(0.02, 0.4, uP)) * (1.0 - smoothstep(0.62, 0.97, uP));

      float t = 1.0 / ray.y;
      vec2 w = ray.xz * t + vec2(uTime * ${DRIFT.toFixed(2)}, 0.0);
      vec2 warp = (vec2(fbmLow(w * 0.09 + 3.1), fbmLow(w * 0.09 + 7.7)) - 0.5) * 2.4;
      vec2 w2 = w + warp;

      float e = 0.1;
      float h0 = cloudHeight(w2, grow, amp);
      float hx = cloudHeight(w2 + vec2(e, 0.0), grow, amp);
      float hz2 = cloudHeight(w2 + vec2(0.0, e), grow, amp);
      vec3 n = normalize(vec3(-(hx - h0) / e, -1.0, -(hz2 - h0) / e));

      float diff = clamp(dot(n, sunDir) * 1.4 + 0.18, 0.0, 1.0);
      float rim = pow(clamp(dot(n, normalize(vec3(sunDir.x, 0.4, sunDir.z))), 0.0, 1.0), 3.0);
      float occ = exp(-h0 * 0.4);
      vec3 cloudCold = mix(
        mix(vec3(0.16, 0.19, 0.25), vec3(0.05, 0.06, 0.1), dusk),
        vec3(0.30, 0.26, 0.31), 0.6 * smoothstep(0.35, 0.8, uP) * (1.0 - dusk)
      );
      vec3 cloud = mix(cloudCold, vec3(0.38, 0.44, 0.55), diff * (1.0 - 0.6 * dusk)) * mix(0.4, 1.0, occ);
      cloud += vec3(1.0, 0.6, 0.28) * rim * 1.4 * sunI;
      cloud += vec3(1.0, 0.72, 0.4) * diff * diff * 0.8 * sunI;

      float distFade = smoothstep(mix(9.0, 1.6, dusk), mix(28.0, 7.0, dusk), t);
      vec3 col = mix(cloud, sky, distFade);
      col = vec3(col.r * 1.04, col.g, col.b * 0.96);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
quad.frustumCulled = false;
scene.add(quad);

// --- Scroll -----------------------------------------------------------------------------------
let progress = 0;
function readScroll() {
  const total = track.offsetHeight - window.innerHeight;
  progress = total > 0 ? THREE.MathUtils.clamp(-track.getBoundingClientRect().top / total, 0, 1) : 0;
}
window.addEventListener('scroll', readScroll, { passive: true });
readScroll();

const CAPTION_CENTERS = [0.05, 0.5, 0.95];

function update(p, t) {
  material.uniforms.uP.value = p;
  material.uniforms.uTime.value = t;

  captions.forEach((el, i) => {
    const a = 1 - THREE.MathUtils.smoothstep(Math.abs(p - CAPTION_CENTERS[i]), 0.1, 0.19);
    el.style.opacity = a.toFixed(3);
    el.style.transform = `translateY(${((1 - a) * 16).toFixed(1)}px)`;
  });
  const cover = Math.round(THREE.MathUtils.smoothstep(p, 0.05, 0.6) * 100);
  const duskPct = Math.round(THREE.MathUtils.smoothstep(p, 0.62, 0.98) * 100);
  readout.textContent = p < 0.62
    ? `cover ${String(cover).padStart(3, '0')}%`
    : `dusk ${String(duskPct).padStart(3, '0')}%`;
  fillBar.style.transform = `scaleX(${p.toFixed(4)})`;
}

update(progress, 0);

function frame(nowMs) {
  update(progress, nowMs / 1000);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  material.uniforms.uAspect.value = window.innerWidth / window.innerHeight;
  renderer.setSize(Math.round(window.innerWidth * RENDER_SCALE), Math.round(window.innerHeight * RENDER_SCALE), false);
});
