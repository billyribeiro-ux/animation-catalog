/**
 * Post depth fade.
 *
 * The scene renders into an offscreen target that carries a depth texture. A fullscreen
 * composite pass linearises that z-buffer and dissolves every pixel past the fade window
 * into the backdrop colour, so the colonnade melts into paper with distance while the
 * scroll walks the camera down the hall. No scene fog is involved: the fade is a post pass.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const FADE_START = 6; // metres from the camera where the dissolve begins
const FADE_END = 34; // metres where every pixel has become backdrop
const FOV = 40; // camera field of view
const WALK = 62; // metres the camera travels from scroll 0 to 1
const SWAY = 1.1; // metres the path sways sideways over the walk
const CAMERA_HEIGHT = 2.3;
// ---------------------------------------------------------------------------------------------

const BACKDROP = '#ece7dd';

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(BACKDROP);

const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 160);

// The hall: two rows of columns, a long floor, hanging amber lamps.
const stone = new THREE.MeshStandardMaterial({ color: 0xf7f2e8, roughness: 0.88 });
const floorMat = new THREE.MeshStandardMaterial({ color: 0xe6ddc8, roughness: 0.96 });
const lampMat = new THREE.MeshStandardMaterial({
  color: 0x120c06,
  emissive: 0xffb35c,
  emissiveIntensity: 2.6,
  roughness: 0.4,
});

const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 320), floorMat);
floor.rotation.x = -Math.PI / 2;
floor.position.z = -70;
scene.add(floor);

const rows = [];
for (let z = 4; z > -128; z -= 4) {
  rows.push([3.4, z]);
  rows.push([-3.4, z]);
}
const columns = new THREE.InstancedMesh(new THREE.BoxGeometry(1.15, 7, 1.15), stone, rows.length);
const dummy = new THREE.Object3D();
rows.forEach(([x, z], index) => {
  dummy.position.set(x, 3.5, z);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(1, 1, 1);
  dummy.updateMatrix();
  columns.setMatrixAt(index, dummy.matrix);
});
columns.frustumCulled = false;
scene.add(columns);

const lampGeo = new THREE.SphereGeometry(0.21, 16, 12);
for (const z of [-6, -26, -46, -66, -86, -106]) {
  const lamp = new THREE.Mesh(lampGeo, lampMat);
  lamp.position.set(0, 2.7, z);
  scene.add(lamp);
}

scene.add(new THREE.HemisphereLight(0xfff8ec, 0xcfc2a8, 0.75));
const sun = new THREE.DirectionalLight(0xfff2df, 1.9);
sun.position.set(9, 16, 12);
scene.add(sun);

// Post pass: scene colour + depth -> dissolve past the fade window.
let rt = null;
const postScene = new THREE.Scene();
const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const post = new THREE.ShaderMaterial({
  depthTest: false,
  depthWrite: false,
  uniforms: {
    tDiffuse: { value: null },
    tDepth: { value: null },
    uNear: { value: camera.near },
    uFar: { value: camera.far },
    uFadeColor: { value: new THREE.Color(BACKDROP) },
    uFadeStart: { value: FADE_START },
    uFadeEnd: { value: FADE_END },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: `
    #include <packing>
    uniform sampler2D tDiffuse;
    uniform sampler2D tDepth;
    uniform float uNear;
    uniform float uFar;
    uniform vec3 uFadeColor;
    uniform float uFadeStart;
    uniform float uFadeEnd;
    varying vec2 vUv;

    float metricDepth(vec2 uv) {
      float z = texture2D(tDepth, uv).x;
      float viewZ = perspectiveDepthToViewZ(z, uNear, uFar);
      return viewZToOrthographicDepth(viewZ, uNear, uFar) * (uFar - uNear);
    }

    void main() {
      vec3 sceneColor = texture2D(tDiffuse, vUv).rgb;
      float depth = metricDepth(vUv);
      float fade = smoothstep(uFadeStart, uFadeEnd, depth);
      gl_FragColor = vec4(mix(sceneColor, uFadeColor, fade), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
});
postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post));

function buildTargets() {
  if (rt) {
    rt.depthTexture.dispose();
    rt.dispose();
  }
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const depthTexture = new THREE.DepthTexture(size.x, size.y);
  rt = new THREE.WebGLRenderTarget(size.x, size.y, { depthTexture });
  post.uniforms.tDiffuse.value = rt.texture;
  post.uniforms.tDepth.value = depthTexture;
}
buildTargets();

// Scroll walks the camera; the mapping is direct, so frames settle the instant the jump lands.
let progress = 0;
function readScroll() {
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  progress = Math.min(1, Math.max(0, window.scrollY / max));
  const walked = Math.round(progress * WALK);
  readout.textContent = `${String(walked).padStart(3, '0')} m`;
  fill.style.transform = `scaleX(${progress})`;
}
window.addEventListener('scroll', readScroll, { passive: true });
readScroll();

renderer.setAnimationLoop(() => {
  const z = 9 - progress * WALK;
  const x = Math.sin(progress * Math.PI * 1.2) * SWAY;
  camera.position.set(x, CAMERA_HEIGHT, z);
  camera.lookAt(x * 0.4, 1.5, z - 15);
  renderer.setRenderTarget(rt);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.render(postScene, postCamera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  buildTargets();
});
