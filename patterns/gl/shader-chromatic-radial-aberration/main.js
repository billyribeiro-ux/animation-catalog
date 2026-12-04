/**
 * Radial lens chromatic aberration post-pass driven by scroll.
 *
 * Pass 1 renders a high-contrast optical light chamber with concentric rings and crisp
 * corner geometry so spectral dispersion reads immediately.
 * Pass 2 samples R, G, and B at increasing radial UV offsets proportional to distance
 * from the optical axis, keeping the center crisp while splitting wavelengths at the corners.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const MAX_DISPERSION = 0.058; // peak radial RGB offset near viewport corners
const RADIAL_POWER = 1.65; // radial falloff exponent from center to corner
const BARREL_STRENGTH = 0.08; // subtle lens curvature coupled to dispersion
const SCRUB = 0.8; // seconds the lens lags behind scroll
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const dispReadout = document.querySelector('[data-disp]');
const fillBar = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

// --- Pass 1: High-Contrast Optical Studio Scene -----------------------------------------------
const scene = new THREE.Scene();
scene.background = new THREE.Color('#07080c');

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 90);
camera.position.set(0, 0, 12.5);

const whiteEmissive = new THREE.MeshBasicMaterial({ color: 0xf6f8ff });
const warmEmissive = new THREE.MeshBasicMaterial({ color: 0xffe4c4 });
const darkChrome = new THREE.MeshStandardMaterial({ color: 0xcfd6e4, metalness: 0.88, roughness: 0.18 });
const slateMat = new THREE.MeshStandardMaterial({ color: 0x181c26, metalness: 0.4, roughness: 0.5 });

const chamber = new THREE.Group();
scene.add(chamber);

// Central faceted prism and concentric bright calibration rings spanning to the corners.
const prism = new THREE.Mesh(new THREE.OctahedronGeometry(1.55, 0), darkChrome);
chamber.add(prism);

const ringRadii = [2.4, 3.8, 5.4, 7.2, 9.2];
const rings = ringRadii.map((radius, idx) => {
  const mat = idx % 2 === 0 ? whiteEmissive : warmEmissive;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.055 + idx * 0.012, 12, 80), mat);
  ring.position.z = -idx * 1.45;
  chamber.add(ring);
  return ring;
});

// Bright radial struts and corner fiducial bars that accentuate corner RGB separation.
for (let i = 0; i < 16; i++) {
  const angle = (i / 16) * Math.PI * 2;
  const dist = 6.2;
  const strut = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.9, 0.11), i % 3 === 0 ? whiteEmissive : slateMat);
  strut.position.set(Math.cos(angle) * dist, Math.sin(angle) * dist * 0.62, -2.5 - (i % 4) * 1.5);
  strut.rotation.z = angle;
  chamber.add(strut);
}

// High-contrast floating calibration ticks near the outer perimeter.
for (let i = 0; i < 24; i++) {
  const a = (i / 24) * Math.PI * 2;
  const r = 4.5 + (i % 3) * 2.1;
  const dot = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.16), whiteEmissive);
  dot.position.set(Math.cos(a) * r * 1.25, Math.sin(a) * r * 0.78, -1.2 - (i % 5) * 1.2);
  dot.rotation.z = a;
  chamber.add(dot);
}

const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
keyLight.position.set(5, 7, 10);
scene.add(keyLight);
const coolLight = new THREE.DirectionalLight(0x88bbff, 1.4);
coolLight.position.set(-6, -4, 6);
scene.add(coolLight);
scene.add(new THREE.AmbientLight(0x404658, 0.9));

// --- Pass 2: Radial Chromatic Aberration Post-Pass --------------------------------------------
const rt = new THREE.WebGLRenderTarget(
  Math.max(2, Math.round(window.innerWidth * renderer.getPixelRatio())),
  Math.max(2, Math.round(window.innerHeight * renderer.getPixelRatio())),
  { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }
);

const postScene = new THREE.Scene();
const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const aberrationMat = new THREE.ShaderMaterial({
  uniforms: {
    tScene: { value: rt.texture },
    uDispersion: { value: 0.009 },
    uPower: { value: RADIAL_POWER },
    uBarrel: { value: BARREL_STRENGTH },
    uCenter: { value: new THREE.Vector2(0.5, 0.5) },
    uAspect: { value: window.innerWidth / window.innerHeight },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tScene;
    uniform float uDispersion;
    uniform float uPower;
    uniform float uBarrel;
    uniform vec2 uCenter;
    uniform float uAspect;
    varying vec2 vUv;

    vec2 barrelUv(vec2 uv, float k) {
      vec2 d = uv - uCenter;
      float r2 = dot(d * vec2(uAspect, 1.0), d * vec2(uAspect, 1.0));
      return uCenter + d * (1.0 + k * r2);
    }

    void main() {
      vec2 d = vUv - uCenter;
      vec2 aspectD = d * vec2(uAspect, 1.0);
      float dist = length(aspectD);
      vec2 dir = dist > 0.0001 ? d / dist : vec2(0.0);

      float split = pow(dist, uPower) * uDispersion;
      float k = uBarrel * (uDispersion / 0.058);

      // 5-band spectral tap weighted into R, G, B for rich optical fringing without harsh banding.
      vec2 uvR  = barrelUv(vUv + dir * split * 1.35, k);
      vec2 uvYR = barrelUv(vUv + dir * split * 0.65, k);
      vec2 uvG  = barrelUv(vUv, k);
      vec2 uvCB = barrelUv(vUv - dir * split * 0.65, k);
      vec2 uvB  = barrelUv(vUv - dir * split * 1.35, k);

      vec3 cR  = texture2D(tScene, clamp(uvR,  0.001, 0.999)).rgb;
      vec3 cYR = texture2D(tScene, clamp(uvYR, 0.001, 0.999)).rgb;
      vec3 cG  = texture2D(tScene, clamp(uvG,  0.001, 0.999)).rgb;
      vec3 cCB = texture2D(tScene, clamp(uvCB, 0.001, 0.999)).rgb;
      vec3 cB  = texture2D(tScene, clamp(uvB,  0.001, 0.999)).rgb;

      float r = cR.r * 0.72 + cYR.r * 0.28;
      float g = cYR.g * 0.2 + cG.g * 0.6 + cCB.g * 0.2;
      float b = cCB.b * 0.28 + cB.b * 0.72;

      vec3 col = vec3(r, g, b);

      // Optical lens corner vignette.
      float vig = smoothstep(1.25, 0.35, dist);
      col *= mix(0.68, 1.0, vig);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), aberrationMat);
postScene.add(postQuad);

const state = { progress: 0 };

function renderState() {
  const p = state.progress;
  // Scroll drives both optical dispersion (low -> mid -> extreme) and camera push-in.
  const disp = 0.008 + p * (MAX_DISPERSION - 0.008);
  aberrationMat.uniforms.uDispersion.value = disp;

  camera.position.z = 12.6 - p * 4.4;
  camera.position.x = Math.sin(p * Math.PI) * 0.8;
  camera.position.y = Math.cos(p * Math.PI * 0.8) * 0.35 - 0.2;
  camera.lookAt(0, 0, -2.5);

  prism.rotation.y = 0.4 + p * 2.6;
  prism.rotation.x = 0.35 + p * 1.3;
  rings.forEach((ring, i) => {
    ring.rotation.z = p * (i % 2 === 0 ? 1.1 : -0.9) + i * 0.25;
    ring.rotation.x = Math.sin(p * Math.PI + i * 0.4) * 0.28;
  });

  const indexVal = (0.32 + p * 2.48).toFixed(2);
  dispReadout.textContent = `${indexVal}×`;
  gsap.set(fillBar, { scaleX: 0.14 + p * 0.86 });

  renderer.setRenderTarget(rt);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.render(postScene, postCamera);
}

gsap.to(state, {
  progress: 1,
  ease: 'none',
  onUpdate: renderState,
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

window.addEventListener('pointermove', (event) => {
  const cx = 0.5 + (event.clientX / window.innerWidth - 0.5) * 0.14;
  const cy = 0.5 - (event.clientY / window.innerHeight - 0.5) * 0.14;
  aberrationMat.uniforms.uCenter.value.set(cx, cy);
  renderState();
});

renderState();

window.addEventListener('resize', () => {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  const dpr = renderer.getPixelRatio();
  rt.setSize(Math.max(2, Math.round(w * dpr)), Math.max(2, Math.round(h * dpr)));
  aberrationMat.uniforms.uAspect.value = w / h;
  renderState();
});
