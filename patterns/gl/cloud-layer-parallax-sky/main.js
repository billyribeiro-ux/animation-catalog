/**
 * Cloud layer parallax sky.
 *
 * One fragment shader composites three FBM cloud decks sampled where each pixel's view
 * ray intersects a plane at the deck's height above the camera. The camera translation
 * from scroll and the time drift enter that intersection, so the low deck races past and
 * the high cirrus deck crawls: height against travel is the parallax.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const LAYER_HEIGHTS = [2600.0, 1400.0, 640.0]; // cirrus, mid deck, low deck, world units up
const LAYER_SCALES = [0.0011, 0.0019, 0.0034]; // noise frequency per deck
const WIND = [0.006, 0.011, 0.02]; // drift speed per deck
const FLY_DISTANCE = 340.0; // world units travelled over the full scroll
const RES_SCALE = 0.62; // internal render scale, CSS upscales the canvas
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const altOut = document.querySelector('[data-alt]');
const shearOut = document.querySelector('[data-shear]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const material = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uProgress: { value: 0 },
    uRes: { value: new THREE.Vector2(1, 1) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform float uProgress;
    uniform vec2 uRes;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    float vnoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      float a = hash12(i);
      float b = hash12(i + vec2(1.0, 0.0));
      float c = hash12(i + vec2(0.0, 1.0));
      float d = hash12(i + vec2(1.0, 1.0));
      return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
    }

    float fbm(vec2 p) {
      float v = 0.0;
      float amp = 0.5;
      for (int i = 0; i < 4; i++) {
        v += amp * vnoise(p);
        p = p * 2.13 + vec2(17.3, 9.1);
        amp *= 0.5;
      }
      return v * 1.18;
    }

    // One deck: returns the cloud colour and coverage where the ray meets the plane.
    vec4 deck(vec2 cam, vec3 rd, float h, float scale, float drift, float horizon, vec3 lit, vec3 shade, vec3 sunTint, float sunAmt, vec2 wind, float stretch) {
      if (rd.y < 0.015) return vec4(0.0);
      vec2 world = cam + rd.xz * (h / rd.y);
      vec2 warped = vec2(world.x * stretch + world.y, world.y);
      float n = fbm(warped * scale + wind * uTime * drift * 60.0);
      float dens = smoothstep(0.58, 0.95, n);
      float alpha = smoothstep(0.56, 0.70, n) * smoothstep(0.015, horizon, rd.y);
      vec3 col = mix(lit, shade, dens);
      col += sunTint * pow(sunAmt, 8.0) * (1.0 - dens) * 0.7;
      return vec4(col, alpha);
    }

    void main() {
      vec2 uv = vUv * 2.0 - 1.0;
      uv.x *= uRes.x / uRes.y;
      float lift = 0.30 + 0.14 * uProgress;
      vec3 rd = normalize(vec3(uv.x, uv.y * 0.72 + lift, 1.0));

      // Camera travel: scroll flies forward and sideslips, time adds a slow drift.
      vec2 cam = vec2(
        sin(uProgress * 3.14159265) * 26.0 + uTime * 0.5,
        uProgress * ${FLY_DISTANCE.toFixed(1)} + uTime * 1.1
      );

      vec3 sunDir = normalize(vec3(-0.30, 0.42 + 0.04 * (1.0 - uProgress), 0.85));
      float sunAmt = max(dot(normalize(vec3(rd.x, rd.y, rd.z)), sunDir), 0.0);
      float dusk = smoothstep(0.15, 1.0, uProgress);

      vec3 skyTop = mix(vec3(0.135, 0.235, 0.416), vec3(0.075, 0.100, 0.240), dusk);
      vec3 skyLow = mix(vec3(0.702, 0.796, 0.872), vec3(0.824, 0.474, 0.312), dusk);
      vec3 sky = mix(skyLow, skyTop, smoothstep(0.02, 0.75, rd.y));
      sky += vec3(1.0, 0.72, 0.42) * pow(sunAmt, 150.0) * 0.85;
      sky += vec3(1.0, 0.88, 0.66) * smoothstep(0.988, 0.9945, sunAmt);

      vec3 lit = mix(vec3(1.0, 0.965, 0.900), vec3(1.0, 0.760, 0.520), dusk);
      vec3 shade = mix(vec3(0.560, 0.620, 0.700), vec3(0.360, 0.320, 0.440), dusk);
      vec3 sunTint = mix(vec3(1.0, 0.700, 0.380), vec3(1.0, 0.520, 0.300), dusk);
      float sunAmt2 = sunAmt;

      vec3 col = sky;
      vec4 d0 = deck(cam, rd, ${LAYER_HEIGHTS[0].toFixed(1)}, ${LAYER_SCALES[0].toFixed(4)}, ${WIND[0].toFixed(3)}, 0.10, lit, shade, sunTint, sunAmt2, vec2(1.0, 0.35), 2.6);
      vec4 d1 = deck(cam, rd, ${LAYER_HEIGHTS[1].toFixed(1)}, ${LAYER_SCALES[1].toFixed(4)}, ${WIND[1].toFixed(3)}, 0.13, lit, shade, sunTint, sunAmt2, vec2(0.8, 0.6), 1.5);
      vec4 d2 = deck(cam, rd, ${LAYER_HEIGHTS[2].toFixed(1)}, ${LAYER_SCALES[2].toFixed(4)}, ${WIND[2].toFixed(3)}, 0.17, lit * 0.98, shade * 0.94, sunTint, sunAmt2, vec2(0.55, 0.9), 1.0);
      col = mix(col, d0.rgb, d0.a * 0.85);
      col = mix(col, d1.rgb, d1.a * 0.92);
      col = mix(col, d2.rgb, d2.a);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(mesh);

function layout() {
  const w = Math.max(2, window.innerWidth);
  const h = Math.max(2, window.innerHeight);
  renderer.setSize(Math.round(w * RES_SCALE), Math.round(h * RES_SCALE), false);
  material.uniforms.uRes.value.set(w, h);
}
window.addEventListener('resize', layout);
layout();

function withCommas(value) {
  const digits = Math.round(Math.max(0, value)).toString();
  let out = '';
  for (let i = 0; i < digits.length; i++) {
    if (i > 0 && (digits.length - i) % 3 === 0) out += ',';
    out += digits[i];
  }
  return out;
}

const progress = () => {
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  return Math.min(1, Math.max(0, window.scrollY / max));
};

renderer.setAnimationLoop((timeMs) => {
  const p = progress();
  material.uniforms.uTime.value = timeMs / 1000;
  material.uniforms.uProgress.value = p;
  readout.textContent = String(Math.round(p * 100)).padStart(3, '0');
  fill.style.transform = 'scaleX(' + p.toFixed(4) + ')';
  altOut.textContent = withCommas(34000 + p * 7600) + ' ft';
  shearOut.textContent = (p * 240).toFixed(0) + ' kt';
  renderer.render(scene, camera);
});

// One synchronous frame at rest so the first capture never catches a compiling shader.
material.uniforms.uTime.value = 0.4;
renderer.render(scene, camera);
