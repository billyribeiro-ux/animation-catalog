/**
 * Depth-relief light sweep.
 *
 * The colour photograph and its depth map are sampled together on one full-screen quad.
 * Central differences of the depth map build a per-pixel normal; a point light whose
 * bearing rotates once per loop shades the height field with diffuse, specular and rim
 * terms, so ridges glow and valleys fall into shade as the light sweeps past. The light
 * angle is a pure function of the clock, so the sweep loops without state.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP_SECONDS = 14; // seconds for the light to circle the plate once
const RELIEF = 85; // depth-gradient strength: higher digs deeper valleys
const SPEC_POW = 22; // tightness of the specular sheen on ridges
const SPEC_GAIN = 1.2; // brightness of the specular sheen
const LIGHT_Z = 0.4; // elevation of the sweeping light (0 horizon, 1 overhead)
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const bearingEl = document.querySelector('[data-bearing]');

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
renderer.setSize(stage.clientWidth, stage.clientHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const blank = new THREE.DataTexture(new Uint8Array([12, 16, 22, 255]), 1, 1);
blank.needsUpdate = true;

const uniforms = {
  uColor: { value: blank },
  uDepth: { value: blank },
  uCover: { value: new THREE.Vector2(1, 1) },
  uTexel: { value: new THREE.Vector2(1 / 1600, 1 / 1000) },
  uAspect: { value: stage.clientWidth / stage.clientHeight },
  uAngle: { value: 0 },
  uRelief: { value: RELIEF },
  uSpecPow: { value: SPEC_POW },
  uSpecGain: { value: SPEC_GAIN },
  uLightZ: { value: LIGHT_Z },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D uColor;
    uniform sampler2D uDepth;
    uniform vec2 uCover;
    uniform vec2 uTexel;
    uniform float uAspect;
    uniform float uAngle;
    uniform float uRelief;
    uniform float uSpecPow;
    uniform float uSpecGain;
    uniform float uLightZ;

    float depthAt(vec2 uv) {
      return texture2D(uDepth, clamp(uv, vec2(0.002), vec2(0.998))).r;
    }

    void main() {
      vec2 cuv = clamp((vUv - 0.5) * uCover + 0.5, 0.0, 1.0);

      // Central differences of the depth map give the surface normal.
      // A wide footprint turns the band edges into readable lit slopes.
      vec2 e = uTexel * 5.0;
      float hx = depthAt(cuv + vec2(e.x, 0.0)) - depthAt(cuv - vec2(e.x, 0.0));
      float hy = depthAt(cuv + vec2(0.0, e.y)) - depthAt(cuv - vec2(0.0, e.y));
      vec3 n = normalize(vec3(-hx * uRelief, -hy * uRelief, 1.0));

      vec3 L = normalize(vec3(cos(uAngle), sin(uAngle), uLightZ));
      float diff = clamp(dot(n, L), 0.0, 1.0);
      vec3 h = normalize(L + vec3(0.0, 0.0, 1.0));
      float spec = pow(clamp(dot(n, h), 0.0, 1.0), uSpecPow) * uSpecGain;

      vec3 img = texture2D(uColor, cuv).rgb;
      vec3 col = img * (0.32 + 1.35 * diff) + vec3(1.0, 0.93, 0.8) * spec;

      // Cool fill on slopes facing away from the light keeps the valleys readable.
      float rim = pow(1.0 - n.z, 1.6);
      col += vec3(0.22, 0.34, 0.45) * rim * 0.5;

      float vig = smoothstep(1.4, 0.42, length((vUv - 0.5) * vec2(uAspect, 1.0)));
      col *= mix(0.5, 1.0, vig);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
quad.frustumCulled = false;
scene.add(quad);

function computeCover(colorTex, depthTex) {
  const ia = colorTex.image.width / colorTex.image.height;
  const va = stage.clientWidth / stage.clientHeight;
  uniforms.uCover.value.set(va > ia ? 1 : va / ia, va > ia ? ia / va : 1);
  uniforms.uTexel.value.set(1 / depthTex.image.width, 1 / depthTex.image.height);
}

const loader = new THREE.TextureLoader();
const colorTex = await loader.loadAsync('/assets/depth-color.jpg');
colorTex.colorSpace = THREE.SRGBColorSpace;
colorTex.minFilter = THREE.LinearFilter;
colorTex.generateMipmaps = false;
const depthTex = await loader.loadAsync('/assets/depth-map.jpg');
depthTex.minFilter = THREE.LinearFilter;
depthTex.generateMipmaps = false;
uniforms.uColor.value = colorTex;
uniforms.uDepth.value = depthTex;
computeCover(colorTex, depthTex);
renderer.render(scene, camera); // one synchronous frame so the first capture is never blank

window.addEventListener('resize', () => {
  renderer.setSize(stage.clientWidth, stage.clientHeight);
  uniforms.uAspect.value = stage.clientWidth / stage.clientHeight;
  computeCover(colorTex, depthTex);
});

const TAU = Math.PI * 2;
const clock = new THREE.Clock();

function frame() {
  const t = clock.getElapsedTime();
  uniforms.uAngle.value = (t / SWEEP_SECONDS) * TAU;
  const deg = Math.round(((t / SWEEP_SECONDS) % 1) * 360);
  bearingEl.textContent = String(deg).padStart(3, '0') + '°';
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
