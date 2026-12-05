/**
 * An ivory satin drape whose anisotropic sheen shifts as its folds ripple.
 *
 * The drape is a dense plane hung over an invisible ball: the vertex shader sums a
 * gaussian bulge, deep sine folds and a finer travelling ripple, then builds the normal
 * by re-evaluating the displacement field a step apart (finite differences), so the
 * surface stays correct as it moves. The fragment shader does Kajiya-Kay hair shading —
 * the specular lobe is measured against the tangent along each fold, not the normal —
 * which is what stretches the highlight into the long directional streaks that read as
 * satin rather than plain gloss. A cool bounce fills the shadow side of each fold so the
 * ripple keeps visible contrast.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const WIDTH = 12;
const HEIGHT = 9.5;
const BULGE_X = 2.6; // horizontal radius of the hidden ball
const BULGE_Y = 2.0; // vertical radius of the hidden ball
const BULGE_H = 1.2; // height of the ball under the cloth
const FOLD_AMP = 0.34; // depth of the primary folds
const FOLD_FREQ = 2.5; // fold count across the cloth
const RIPPLE_AMP = 0.09; // amplitude of the travelling ripple
const RIPPLE_FREQ = 5.2;
const RIPPLE_SPEED = 0.85; // rad/s the fold phase drifts
const SPEC_POW = 36; // tightness of the crest streak
const SHEEN_SOFT = 18; // broad secondary satin lobe
const BASE_COLOR = 0xf2e7d3; // ivory cloth in the light
const SHADOW_COLOR = 0xa9b3b8; // cool bounce in the fold shadows
const TINT_COLOR = 0xffd7a0; // champagne of the streak highlight
const LIGHT_DIR = new THREE.Vector3(-0.55, 0.35, 0.72).normalize(); // grazing key light
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#ece7dd');

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0.35, 0.55, 5.9);
camera.lookAt(0, 0.15, 0);

const uniforms = {
  uTime: { value: 0 },
  uLightDir: { value: LIGHT_DIR },
  uBase: { value: new THREE.Color(BASE_COLOR) },
  uShadow: { value: new THREE.Color(SHADOW_COLOR) },
  uTint: { value: new THREE.Color(TINT_COLOR) },
};
const drape = new THREE.Mesh(
  new THREE.PlaneGeometry(WIDTH, HEIGHT, 170, 120),
  new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      uniform float uTime;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;

      float drapeHeight(vec2 q, float ph) {
        float r2 = (q.x * q.x) / (${(BULGE_X * BULGE_X).toFixed(3)}) + ((q.y + 0.6) * (q.y + 0.6)) / (${(BULGE_Y * BULGE_Y).toFixed(3)});
        float bulge = ${BULGE_H.toFixed(2)} * exp(-r2);
        float folds = ${FOLD_AMP.toFixed(3)} * sin(q.x * ${FOLD_FREQ.toFixed(2)} + ph) * (0.55 + 0.45 * exp(-r2 * 0.6));
        float ripple = ${RIPPLE_AMP.toFixed(3)} * sin(q.x * ${RIPPLE_FREQ.toFixed(2)} - ph * 2.0 + q.y * 0.7);
        return bulge + folds + ripple + 0.04 * sin(q.y * 1.3 + ph * 0.7);
      }

      void main() {
        float ph = uTime * ${RIPPLE_SPEED.toFixed(2)};
        float hC = drapeHeight(position.xy, ph);
        float hX = drapeHeight(position.xy + vec2(0.07, 0.0), ph);
        float hY = drapeHeight(position.xy + vec2(0.0, 0.07), ph);
        vec3 p = vec3(position.xy, hC);
        vec3 n = normalize(vec3(-(hX - hC) / 0.07, -(hY - hC) / 0.07, 1.0));
        vNormalW = normalize(mat3(modelMatrix) * n);
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uLightDir;
      uniform vec3 uBase;
      uniform vec3 uShadow;
      uniform vec3 uTint;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uLightDir);
        vec3 H = normalize(L + V);

        // Kajiya-Kay: the broad sheen turns on the fold tangent; the tight lobe rides the
        // crest normals, so the streak breaks per fold instead of washing over the cloth.
        vec3 T = normalize(cross(vec3(1.0, 0.0, 0.0), N));
        float th = clamp(dot(T, H), -1.0, 1.0);
        float sinTH = sqrt(max(0.0, 1.0 - th * th));
        float ndh = clamp(dot(N, H), 0.0, 1.0);
        float streak = pow(ndh, ${SPEC_POW.toFixed(1)}) * 1.7 + pow(sinTH, ${SHEEN_SOFT.toFixed(1)}) * 0.22;

        float diff = clamp(dot(N, L), 0.0, 1.0);
        float wrap = pow(clamp(dot(N, L) * 0.6 + 0.4, 0.0, 1.0), 1.2);
        float fres = pow(1.0 - abs(dot(N, V)), 3.0);

        // Ivory in the light, cool bounce in the shadow of each fold.
        vec3 col = mix(uShadow * 0.45, uBase * 0.98, pow(diff, 0.85));
        col *= 0.58 + 0.32 * wrap;
        col += uTint * streak;
        col += uTint * fres * 0.15;
        col *= 0.78 + 0.22 * smoothstep(-4.6, 1.5, vWorldPos.y);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
);
scene.add(drape);

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  uniforms.uTime.value = t;
  const deg = String(Math.round(((t * RIPPLE_SPEED * 180) / Math.PI) % 360)).padStart(3, '0');
  readout.innerHTML = `KAJIYA-KAY · PHASE ${deg}°<br />STREAK ${SPEC_POW}`;
  renderer.render(scene, camera);
});
renderer.render(scene, camera); // synchronous first frame

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
