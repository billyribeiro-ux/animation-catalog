/**
 * Ordered 8x8 Bayer dithering into 1-bit ink.
 *
 * A lit scene (ringed planet, orbiting moon, rotating key light) renders into a render
 * target; a full-screen pass thresholds each pixel's luminance against the recursive Bayer
 * 8x8 matrix and outputs exactly two colours, so the planet's terminator and shadows are
 * drawn purely by dot pattern while the light swings around.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const GAIN = 1.15; // contrast applied to luma before the threshold
const INK = '#14141e'; // the one dark colour
const PAPER = '#f2ecdf'; // the one light colour
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

// --- The lit scene ---------------------------------------------------------------------------
const scene = new THREE.Scene();
scene.background = new THREE.Color().setRGB(0.88, 0.86, 0.81);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0.4, 7);
camera.lookAt(0, 0, 0);

const sphereMat = new THREE.MeshStandardMaterial({ color: 0xf0e9da, roughness: 0.55, metalness: 0.05 });
const planet = new THREE.Mesh(new THREE.SphereGeometry(1.3, 48, 32), sphereMat);
scene.add(planet);
const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.1, 10, 80), sphereMat);
ring.rotation.x = Math.PI / 2.4;
ring.rotation.y = 0.35;
scene.add(ring);
const moon = new THREE.Mesh(new THREE.SphereGeometry(0.4, 24, 16), sphereMat);
scene.add(moon);
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(60, 60),
  new THREE.MeshStandardMaterial({ color: 0xd9d2c2, roughness: 0.95 }),
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -1.7;
scene.add(floor);

const sun = new THREE.DirectionalLight(0xffffff, 2.4);
scene.add(sun);
scene.add(new THREE.AmbientLight(0xffffff, 0.4));

let rt = makeRT();
function makeRT() {
  return new THREE.WebGLRenderTarget(
    Math.round(window.innerWidth),
    Math.round(window.innerHeight),
    { generateMipmaps: false },
  );
}

// --- The 1-bit pass --------------------------------------------------------------------------
const uniforms = {
  uRes: { value: new THREE.Vector2(1, 1) },
  uScene: { value: rt.texture },
  uInk: { value: new THREE.Color(INK) },
  uPaper: { value: new THREE.Color(PAPER) },
};

const postMaterial = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    void main() {
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uScene;
    uniform vec2 uRes;
    uniform vec3 uInk;
    uniform vec3 uPaper;

    const float GAIN = ${GAIN.toFixed(2)};

    float bayer2(vec2 a) {
      a = floor(a);
      return fract(a.x / 2.0 + a.y * a.y * 0.75);
    }
    float bayer4(vec2 a) {
      return bayer2(0.5 * a) * 0.25 + bayer2(a);
    }
    float bayer8(vec2 a) {
      return bayer4(0.5 * a) * 0.25 + bayer2(a);
    }

    void main() {
      vec3 src = texture2D(uScene, gl_FragCoord.xy / uRes).rgb;
      float luma = dot(src, vec3(0.299, 0.587, 0.114));
      luma = clamp((luma - 0.5) * GAIN + 0.5, 0.0, 1.0);

      float threshold = bayer8(gl_FragCoord.xy);
      float isPaper = step(threshold, luma);
      vec3 col = mix(uInk, uPaper, isPaper);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const postScene = new THREE.Scene();
const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMaterial);
postQuad.frustumCulled = false;
postScene.add(postQuad);

function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight);
  rt.dispose();
  rt = makeRT();
  uniforms.uScene.value = rt.texture;
  uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

const start = performance.now();
function frame(now) {
  const t = (now - start) / 1000;
  sun.position.set(Math.cos(t * 0.4) * 5, 3, Math.sin(t * 0.4) * 5);
  planet.rotation.y = t * 0.12;
  ring.rotation.z = t * 0.06;
  moon.position.set(Math.cos(t * 0.5) * 3.2, 0.9 + Math.sin(t * 0.5) * 0.5, Math.sin(t * 0.5) * 3.2);

  renderer.setRenderTarget(rt);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.render(postScene, postCamera);

  const deg = String(Math.round((t * 0.4 * 180) / Math.PI) % 360).padStart(3, '0');
  readout.textContent = `BAYER 8×8 · 1-BIT · KEY ${deg}°`;
  requestAnimationFrame(frame);
}
renderer.setRenderTarget(rt);
renderer.render(scene, camera); // one synchronous frame so the first capture is never blank
renderer.setRenderTarget(null);
renderer.render(postScene, postCamera);
requestAnimationFrame(frame);
