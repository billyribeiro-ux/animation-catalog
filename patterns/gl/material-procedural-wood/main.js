/**
 * Procedural wood grain. A lathe-turned bowl is shaded entirely from noise: growth rings are
 * sine bands around the lathe axis, wobbled by two fbm octaves so rings wander, darkened on
 * the latewood side of each band, streaked with fine vertical grain and finished with a warm
 * satin sheen. Heartwood blends in near the axis, as in a real trunk.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RING_FREQ = 12.0; // growth rings per world unit of radius
const RING_CONTRAST = 3.0; // exponent that darkens the latewood side of each ring
const WARP_STRENGTH = 1.0; // how far the rings wobble from the fbm distortion
const HEART_RADIUS = 0.42; // radius inside which sapwood blends into heartwood
const SPIN = 0.3; // turntable speed, radians per second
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
scene.background = new THREE.Color('#f0e4cf');
scene.fog = new THREE.Fog(0xf0e4cf, 8, 24); // same pair as the background: no horizon seam

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 1.15, 3.7);

scene.add(new THREE.HemisphereLight(0xfff4e2, 0x6b543c, 0.85));
const key = new THREE.DirectionalLight(0xffe8c8, 1.5);
key.position.set(3.5, 5, 3);
scene.add(key);

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(90, 90),
  new THREE.MeshStandardMaterial({ color: 0xeadbbf, roughness: 0.95 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

const woodUniforms = {
  uRingFreq: { value: RING_FREQ },
  uContrast: { value: RING_CONTRAST },
  uWarp: { value: WARP_STRENGTH },
  uHeart: { value: HEART_RADIUS },
};

const woodMaterial = new THREE.ShaderMaterial({
  uniforms: woodUniforms,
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
    uniform float uRingFreq;
    uniform float uContrast;
    uniform float uWarp;
    uniform float uHeart;
    varying vec3 vPos;
    varying vec3 vWorld;
    varying vec3 vNormal;
    ${NOISE_GLSL}
    void main(){
      vec3 p = vPos;
      float r = length(p.xz);
      float warp = (fbm(vec3(p.x * 2.4, p.y * 0.7, p.z * 2.4) + 3.1) * 1.5
        + fbm(vec3(p.x * 5.0, p.y * 1.6, p.z * 5.0) + 7.7) * 0.55) * uWarp;
      float rings = r * uRingFreq + warp + p.y * 0.5;
      float band = pow(0.5 + 0.5 * sin(rings * 6.28318), uContrast);
      float heart = smoothstep(uHeart + 0.3, uHeart - 0.3, r + warp * 0.35);
      vec3 col = mix(vec3(0.72, 0.55, 0.36), vec3(0.36, 0.22, 0.11), heart);
      col *= mix(1.0, 0.45, band * 0.8);
      col *= 0.9 + 0.2 * fbm(vec3(p.x * 22.0, p.y * 1.6, p.z * 22.0));
      vec3 N = normalize(vNormal);
      vec3 V = normalize(cameraPosition - vWorld);
      vec3 L = normalize(vec3(0.5, 0.8, 0.55));
      float dif = clamp(dot(N, L), 0.0, 1.0);
      float fill = clamp(dot(N, normalize(vec3(-0.6, 0.2, -0.5))), 0.0, 1.0) * 0.2;
      float spec = pow(clamp(dot(reflect(-L, N), V), 0.0, 1.0), 60.0) * 0.28;
      float rim = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0) * 0.06;
      col = col * (0.46 + dif * 0.62 + fill)
        + vec3(1.0, 0.92, 0.8) * spec + vec3(1.0, 0.95, 0.85) * rim;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

// Turned profile: outside from foot to lip, then back down inside the bowl.
const profile = [
  [0.3, 0.02], [0.5, 0.02], [0.62, 0.05], [0.78, 0.16], [0.95, 0.4],
  [1.04, 0.68], [1.03, 0.85], [0.96, 0.97], [0.9, 1.0], [0.86, 0.97],
  [0.8, 0.8], [0.64, 0.62], [0.46, 0.56], [0.24, 0.54], [0.05, 0.53],
].map(([x, y]) => new THREE.Vector2(x, y));

const bowl = new THREE.Mesh(new THREE.LatheGeometry(profile, 110), woodMaterial);
scene.add(bowl);

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  bowl.rotation.y = t * SPIN;
  camera.position.x = Math.sin(t * 0.09) * 0.16;
  camera.lookAt(0, 0.45, 0);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
