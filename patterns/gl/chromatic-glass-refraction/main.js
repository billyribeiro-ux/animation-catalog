/**
 * Refractive glass icosahedron bending a striped background grid with wavelength-dependent
 * chromatic dispersion.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SPIN_SPEED = 0.65; // icosahedron rotation speed
const DISPERSION = 0.045; // RGB chromatic offset spread
const REFRACTION_STRENGTH = 0.24; // background UV bending strength
const STRIPE_FREQ = 16.0; // striped grid frequency
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 50);
camera.position.set(0, 0, 6.2);

const sharedUniforms = {
  uTime: { value: 0 },
  uResolution: { value: new THREE.Vector2(renderer.domElement.width, renderer.domElement.height) },
  uStripeFreq: { value: STRIPE_FREQ },
  uDispersion: { value: DISPERSION },
  uRefract: { value: REFRACTION_STRENGTH },
};

// Shared procedural striped grid function used by both backdrop and refracted glass
const gridChunk = /* glsl */ `
  vec3 sampleGrid(vec2 screenUv, float freq, float t) {
    vec2 p = screenUv;
    float drift = t * 0.08;
    float stripes = step(0.5, fract((p.x + p.y * 0.28 + drift) * freq));
    float crossLines = smoothstep(0.035, 0.0, abs(fract(p.y * (freq * 0.5)) - 0.5));
    vec3 paper = vec3(0.95, 0.94, 0.92);
    vec3 ink = vec3(0.08, 0.085, 0.11);
    vec3 col = mix(paper, ink, stripes * 0.88);
    col = mix(col, vec3(0.18, 0.20, 0.26), crossLines * 0.35);
    return col;
  }
`;

// Fullscreen striped background plane
const bgScene = new THREE.Scene();
const bgCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const bgQuad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    depthWrite: false,
    vertexShader: /* glsl */ `
      void main() {
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime;
      uniform vec2 uResolution;
      uniform float uStripeFreq;
      ${gridChunk}
      void main() {
        vec2 uv = gl_FragCoord.xy / min(uResolution.x, uResolution.y);
        gl_FragColor = vec4(sampleGrid(uv, uStripeFreq, uTime), 1.0);
      }
    `,
  })
);
bgScene.add(bgQuad);

// Faceted glass icosahedron with RGB chromatic dispersion
const glassGeo = new THREE.IcosahedronGeometry(1.75, 0);
const glassMat = new THREE.ShaderMaterial({
  uniforms: sharedUniforms,
  vertexShader: /* glsl */ `
    varying vec3 vViewNormal;
    varying vec3 vViewDir;

    void main() {
      vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
      vViewNormal = normalize(normalMatrix * normal);
      vViewDir = normalize(-mvPos.xyz);
      gl_Position = projectionMatrix * mvPos;
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    uniform float uTime;
    uniform vec2 uResolution;
    uniform float uStripeFreq;
    uniform float uDispersion;
    uniform float uRefract;

    varying vec3 vViewNormal;
    varying vec3 vViewDir;

    ${gridChunk}

    void main() {
      // Flat facet normal via screen-space derivatives for razor-sharp crystal facets
      vec3 n = normalize(vViewNormal);
      vec3 v = normalize(vViewDir);

      vec2 uv = gl_FragCoord.xy / min(uResolution.x, uResolution.y);
      vec2 refractDir = n.xy;

      // Wavelength-dependent chromatic dispersion (R, G, B bend at different strengths)
      vec2 uvR = uv - refractDir * (uRefract - uDispersion);
      vec2 uvG = uv - refractDir * uRefract;
      vec2 uvB = uv - refractDir * (uRefract + uDispersion);

      float r = sampleGrid(uvR, uStripeFreq, uTime).r;
      float g = sampleGrid(uvG, uStripeFreq, uTime).g;
      float b = sampleGrid(uvB, uStripeFreq, uTime).b;
      vec3 col = vec3(r, g, b);

      // Subtle cool crystal tint + Fresnel edge reflection + specular highlight
      float fresnel = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.5);
      vec3 keyLight = normalize(vec3(0.6, 0.85, 0.7));
      float spec = pow(max(dot(n, normalize(keyLight + v)), 0.0), 96.0);

      col = mix(col, vec3(0.88, 0.96, 1.0), fresnel * 0.55);
      col += vec3(1.0, 0.99, 0.97) * spec * 1.1;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const prism = new THREE.Mesh(glassGeo, glassMat);
prism.position.set(0.85, 0.08, 0);
scene.add(prism);

renderer.autoClear = false;

function renderFrame(seconds) {
  sharedUniforms.uTime.value = seconds;
  prism.rotation.y = seconds * SPIN_SPEED;
  prism.rotation.x = seconds * SPIN_SPEED * 0.62 + 0.3;
  prism.rotation.z = Math.sin(seconds * 0.4) * 0.25;

  renderer.clear();
  renderer.render(bgScene, bgCamera);
  renderer.clearDepth();
  renderer.render(scene, camera);
}

renderFrame(0.8);

const startTime = performance.now();
function loop(now) {
  renderFrame((now - startTime) / 1000 + 0.8);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  sharedUniforms.uResolution.value.set(renderer.domElement.width, renderer.domElement.height);
});
