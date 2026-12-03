/**
 * WebGL Lens Refraction.
 * A full-bleed cover-fitted image is rendered through a fragment shader simulating a convex
 * crown-glass hemisphere: rays bend inward according to the spherical surface normal for
 * magnification, split along RGB channels near the perimeter, and catch a crisp Fresnel rim.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-08.jpg';
const LENS_RADIUS = 0.24; // lens radius as a fraction of viewport height
const MAGNIFICATION = 0.56; // inward UV pull inside the dome (0 = flat, 0.6 = strong loupe)
const CHROMATIC = 0.026; // RGB dispersion strength along the curved rim
const RIM_GLOW = 0.55; // Fresnel glass edge specular brightness
const FOLLOW_SPEED = 11.0; // exponential follow rate (higher tracks pointer tighter)
const REST_POS = [0.66, 0.62]; // resting UV focus before pointer enters (x, y with y up)
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const outX = document.querySelector('[data-x]');
const outY = document.querySelector('[data-y]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uMap: { value: null },
  uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uImageRes: { value: new THREE.Vector2(1600, 1000) },
  uLensPos: { value: new THREE.Vector2(REST_POS[0], REST_POS[1]) },
  uRadius: { value: LENS_RADIUS },
  uMagnify: { value: MAGNIFICATION },
  uChromatic: { value: CHROMATIC },
  uRimGlow: { value: RIM_GLOW },
  uReady: { value: 0 },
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

  uniform sampler2D uMap;
  uniform vec2 uResolution;
  uniform vec2 uImageRes;
  uniform vec2 uLensPos;
  uniform float uRadius;
  uniform float uMagnify;
  uniform float uChromatic;
  uniform float uRimGlow;
  uniform float uReady;

  varying vec2 vUv;

  vec2 coverUv(vec2 uv, vec2 screenRes, vec2 texRes) {
    float screenAspect = screenRes.x / max(screenRes.y, 1.0);
    float texAspect = texRes.x / max(texRes.y, 1.0);
    vec2 scale = screenAspect > texAspect
      ? vec2(1.0, texAspect / screenAspect)
      : vec2(screenAspect / texAspect, 1.0);
    return (uv - 0.5) * scale + 0.5;
  }

  void main() {
    if (uReady < 0.5) {
      gl_FragColor = vec4(0.035, 0.043, 0.059, 1.0);
      return;
    }

    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 delta = (vUv - uLensPos) * vec2(aspect, 1.0);
    float dist = length(delta);
    vec2 baseUv = coverUv(vUv, uResolution, uImageRes);
    vec3 color = texture2D(uMap, baseUv).rgb;

    // Soft cast shadow just outside the floating glass rim.
    float shadowMask = smoothstep(uRadius + 0.06, uRadius, dist) * smoothstep(uRadius - 0.005, uRadius + 0.01, dist);
    color *= 1.0 - shadowMask * 0.42;

    if (dist < uRadius) {
      float normR = dist / uRadius;
      float domeZ = sqrt(max(0.001, 1.0 - normR * normR));
      vec2 radialDir = dist > 0.0001 ? delta / dist : vec2(0.0);

      // Barrel magnification strongest at center, curving steeply near the rim.
      float bend = uMagnify * (0.45 + 0.55 * domeZ) + 0.22 * pow(normR, 2.2);
      vec2 refractedScreen = uLensPos + (vUv - uLensPos) * (1.0 - bend);

      // Radial chromatic dispersion scaled by surface slope.
      vec2 dispOffset = radialDir * vec2(1.0 / aspect, 1.0) * (uChromatic * pow(normR, 1.8));
      vec2 uvR = clamp(coverUv(refractedScreen + dispOffset, uResolution, uImageRes), 0.002, 0.998);
      vec2 uvG = clamp(coverUv(refractedScreen, uResolution, uImageRes), 0.002, 0.998);
      vec2 uvB = clamp(coverUv(refractedScreen - dispOffset, uResolution, uImageRes), 0.002, 0.998);

      vec3 glassCol = vec3(
        texture2D(uMap, uvR).r,
        texture2D(uMap, uvG).g,
        texture2D(uMap, uvB).b
      );

      // Subtle cool optical clarity lift inside the glass dome.
      glassCol = mix(glassCol, glassCol * 1.12 + vec3(0.015, 0.025, 0.035), 0.65);

      // Specular dome highlight in upper-left quadrant + Fresnel rim.
      vec3 normal = normalize(vec3(delta / uRadius, domeZ));
      vec3 lightDir = normalize(vec3(-0.48, 0.62, 0.62));
      float spec = pow(max(dot(normal, lightDir), 0.0), 28.0) * 0.42;
      float fresnel = pow(1.0 - domeZ, 3.0) * uRimGlow;
      float edgeRing = smoothstep(0.92, 0.995, normR) * 0.55;

      glassCol += vec3(0.84, 0.94, 1.0) * (fresnel + spec + edgeRing);

      // Anti-aliased glass boundary.
      float aa = smoothstep(uRadius, uRadius - 0.004, dist);
      color = mix(color, glassCol, aa);
    }

    gl_FragColor = vec4(color, 1.0);
  }
`;

const mesh = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms })
);
scene.add(mesh);

const target = new THREE.Vector2(REST_POS[0], REST_POS[1]);
const current = new THREE.Vector2(REST_POS[0], REST_POS[1]);

const loader = new THREE.TextureLoader();
loader.load(IMAGE_SRC, (texture) => {
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  uniforms.uMap.value = texture;
  uniforms.uImageRes.value.set(texture.image.naturalWidth || 1600, texture.image.naturalHeight || 1000);
  uniforms.uReady.value = 1;
  renderer.render(scene, camera);
});

function setPointer(clientX, clientY) {
  const rect = stage.getBoundingClientRect();
  const nx = Math.max(0.05, Math.min(0.95, (clientX - rect.left) / Math.max(1, rect.width)));
  const ny = Math.max(0.05, Math.min(0.95, 1 - (clientY - rect.top) / Math.max(1, rect.height)));
  target.set(nx, ny);
}

stage.addEventListener('pointermove', (event) => setPointer(event.clientX, event.clientY));
stage.addEventListener('pointerdown', (event) => setPointer(event.clientX, event.clientY));

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
});

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const alpha = 1 - Math.exp(-FOLLOW_SPEED * dt);
  current.lerp(target, alpha);
  uniforms.uLensPos.value.copy(current);

  outX.textContent = current.x.toFixed(2);
  outY.textContent = (1 - current.y).toFixed(2);

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

renderer.render(scene, camera);
requestAnimationFrame(frame);
