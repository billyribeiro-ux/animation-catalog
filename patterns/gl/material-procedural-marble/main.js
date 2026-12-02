/**
 * Procedural marble. The sphere is shaded entirely from 3D noise: two fbm warps feed a sine
 * field whose zero crossings sharpen into thin dark veins, a second field adds a gold seam
 * and grey clouding, and hand-rolled diffuse, specular and rim terms give the lucida polish.
 * Veins sample object space, so they turn with the stone.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const VEIN_FREQ = 1.0; // overall scale of the vein field
const WARP_STRENGTH = 3.2; // how much the fbm warps the veins — higher means more branching
const VEIN_SHARP = 16.0; // exponent that thins the veins into hairlines
const GOLD_MIX = 0.55; // opacity of the secondary gold seam
const SPIN = 0.22; // turntable speed, radians per second
// ---------------------------------------------------------------------------------------------

const NOISE_GLSL = `
  float hash(vec3 p){
    p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise(vec3 x){
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0.0, 0.0, 0.0)), hash(i + vec3(1.0, 0.0, 0.0)), f.x),
          mix(hash(i + vec3(0.0, 1.0, 0.0)), hash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
      mix(mix(hash(i + vec3(0.0, 0.0, 1.0)), hash(i + vec3(1.0, 0.0, 1.0)), f.x),
          mix(hash(i + vec3(0.0, 1.0, 1.0)), hash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
      f.z);
  }
  float fbm(vec3 p){
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++){
      v += a * noise(p);
      p = p * 2.03 + vec3(13.7);
      a *= 0.5;
    }
    return v;
  }
`;

const stage = document.querySelector('[data-stage]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#eceae3');
scene.fog = new THREE.Fog(0xeceae3, 10, 26); // same pair as the background: no horizon seam

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 2.05, 5.6);

scene.add(new THREE.HemisphereLight(0xffffff, 0x9a938a, 1.0));
const key = new THREE.DirectionalLight(0xfff8ec, 1.6);
key.position.set(3.5, 6, 4);
scene.add(key);

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(90, 90),
  new THREE.MeshStandardMaterial({ color: 0xe4e1d8, roughness: 0.96 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

const plinth = new THREE.Mesh(
  new THREE.CylinderGeometry(0.86, 0.98, 1.2, 64),
  new THREE.MeshStandardMaterial({ color: 0x282622, roughness: 0.55, metalness: 0.08 })
);
plinth.position.y = 0.6;
scene.add(plinth);

const ring = new THREE.Mesh(
  new THREE.TorusGeometry(0.86, 0.018, 12, 72),
  new THREE.MeshStandardMaterial({ color: 0xb08d57, roughness: 0.28, metalness: 1 })
);
ring.rotation.x = Math.PI / 2;
ring.position.y = 1.2;
scene.add(ring);

const shadowCanvas = document.createElement('canvas');
shadowCanvas.width = shadowCanvas.height = 256;
const sg = shadowCanvas.getContext('2d');
const sgrad = sg.createRadialGradient(128, 128, 10, 128, 128, 128);
sgrad.addColorStop(0, 'rgba(20, 18, 15, 0.8)');
sgrad.addColorStop(0.55, 'rgba(20, 18, 15, 0.3)');
sgrad.addColorStop(1, 'rgba(20, 18, 15, 0)');
sg.fillStyle = sgrad;
sg.fillRect(0, 0, 256, 256);
const shadowTex = new THREE.CanvasTexture(shadowCanvas);
shadowTex.colorSpace = THREE.SRGBColorSpace;
const contact = new THREE.Mesh(
  new THREE.PlaneGeometry(1.5, 1.5),
  new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
);
contact.rotation.x = -Math.PI / 2;
contact.position.y = 1.202;
scene.add(contact);

const marbleUniforms = {
  uVeinFreq: { value: VEIN_FREQ },
  uWarp: { value: WARP_STRENGTH },
  uSharp: { value: VEIN_SHARP },
  uGold: { value: GOLD_MIX },
};

const marbleMaterial = new THREE.ShaderMaterial({
  uniforms: marbleUniforms,
  vertexShader: `
    varying vec3 vPos;
    varying vec3 vWorld;
    varying vec3 vNormal;
    void main(){
      vPos = position;
      vNormal = normalize(mat3(modelMatrix) * normal);
      vec4 w = modelMatrix * vec4(position, 1.0);
      vWorld = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }
  `,
  fragmentShader: `
    uniform float uVeinFreq;
    uniform float uWarp;
    uniform float uSharp;
    uniform float uGold;
    varying vec3 vPos;
    varying vec3 vWorld;
    varying vec3 vNormal;
    ${NOISE_GLSL}
    void main(){
      vec3 p = vPos * 1.9 * uVeinFreq;
      float w1 = fbm(p * 1.1 + 4.7);
      float w2 = fbm(p * 2.6 + 9.3);
      float bands = sin(p.x * 1.1 + p.y * 2.6 + p.z * 0.7 + w1 * uWarp + w2 * uWarp * 0.45);
      float vein = pow(clamp(1.0 - abs(bands), 0.0, 1.0), uSharp);
      float hair = pow(clamp(1.0 - abs(sin(p.y * 5.0 - p.z * 3.0 + w2 * 6.0)), 0.0, 1.0), 30.0);
      float gold = pow(clamp(1.0 - abs(sin(p.z * 2.2 - p.x * 1.3 + w1 * 4.0 + 1.7)), 0.0, 1.0), 26.0);
      vec3 col = vec3(0.94, 0.935, 0.92);
      col -= vec3(0.05) * smoothstep(0.45, 0.95, w2) * 0.55;
      col = mix(col, vec3(0.34, 0.385, 0.45), clamp(vein, 0.0, 1.0) * 0.85);
      col = mix(col, vec3(0.42, 0.46, 0.52), hair * 0.3);
      col = mix(col, vec3(0.82, 0.6, 0.27), gold * uGold);
      vec3 N = normalize(vNormal);
      vec3 V = normalize(cameraPosition - vWorld);
      vec3 L = normalize(vec3(0.55, 0.75, 0.5));
      float dif = clamp(dot(N, L), 0.0, 1.0);
      float fill = clamp(dot(N, normalize(vec3(-0.6, 0.15, -0.4))), 0.0, 1.0) * 0.2;
      float spec = pow(clamp(dot(reflect(-L, N), V), 0.0, 1.0), 140.0) * 1.15;
      float rim = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0) * 0.09;
      col = col * (0.44 + dif * 0.6 + fill) + vec3(1.0) * spec + vec3(0.86, 0.93, 1.0) * rim;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const marble = new THREE.Mesh(new THREE.SphereGeometry(1.12, 96, 64), marbleMaterial);
marble.position.y = 2.32; // rests exactly on the plinth top at y = 1.2
scene.add(marble);

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  marble.rotation.y = t * SPIN;
  camera.position.x = Math.sin(t * 0.07) * 0.18;
  camera.lookAt(0, 2.15, 0);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
