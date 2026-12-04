/**
 * Cloth flag wave. A subdivided plane is displaced along its normal axis by three
 * travelling sine harmonics plus a slow whole-cloth surge; amplitude is faded in from the
 * hoist so the pinned edge stays still. Normals are rebuilt per frame from forward
 * differences of the same displacement, which is what shades the soft folds. A gust
 * uniform modulates the whole field.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const WIDTH = 10; // cloth width, world units
const HEIGHT = 6.2; // cloth height
const SEG_X = 110; // subdivisions across
const SEG_Y = 68; // subdivisions down
const WAVE_AMP = 0.38; // harmonic amplitude before the gust
const H1 = { freq: 1.15, speed: 6.2, yPhase: 0.55, gain: 1.0 }; // fundamental flap
const H2 = { freq: 2.3, speed: 7.9, yPhase: 1.3, gain: 0.45 }; // quick ripple
const H3 = { freq: 0.55, speed: 3.4, yPhase: -0.9, gain: 0.7 }; // slow billow
const SURGE = { speed: 1.3, gain: 0.55 }; // whole-cloth surge along the hoist
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const windBar = document.querySelector('[data-wind]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#dfe9f2');
scene.fog = new THREE.FogExp2('#dfe9f2', 0.016);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 160);
camera.position.set(0, 2.4, 13.5);
camera.lookAt(-2.6, 1.2, 0); // swing the composition right so the flag clears the copy column

const flagGroup = new THREE.Group();
flagGroup.position.x = 3.4;
flagGroup.rotation.y = -0.08;
scene.add(flagGroup);

// GLSL has no int/float coercion: format every injected constant with a decimal point.
const gn = (x) => x.toFixed(4);

const clothVert = /* glsl */ `
  uniform float uTime;
  uniform float uGust;
  uniform float uWidth;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorld;
  float clothZ(vec2 p, float freedom, float t) {
    float z = sin(p.x * ${gn(H1.freq)} - t * ${gn(H1.speed)} + p.y * ${gn(H1.yPhase)}) * ${gn(H1.gain)};
    z += sin(p.x * ${gn(H2.freq)} - t * ${gn(H2.speed)} + p.y * ${gn(H2.yPhase)}) * ${gn(H2.gain)};
    z += sin(p.x * ${gn(H3.freq)} - t * ${gn(H3.speed)} + p.y * ${gn(H3.yPhase)}) * ${gn(H3.gain)};
    z += sin(t * ${gn(SURGE.speed)} + p.x * 0.35) * ${gn(SURGE.gain)};
    return z * ${gn(WAVE_AMP)} * freedom * uGust;
  }
  void main() {
    vUv = uv;
    float freedom = smoothstep(0.015, 0.30, position.x / uWidth + 0.5);
    float t = uTime;
    vec3 p = position;
    p.z = clothZ(position.xy, freedom, t);
    float e = 0.22;
    float zx = clothZ(position.xy + vec2(e, 0.0), freedom, t);
    float zy = clothZ(position.xy + vec2(0.0, e), freedom, t);
    vNormal = normalize(vec3(-(zx - p.z) / e, -(zy - p.z) / e, 1.0));
    vec4 world = modelMatrix * vec4(p, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const clothFrag = /* glsl */ `
  uniform vec3 uSunDir;
  uniform vec3 uField;
  uniform vec3 uBand;
  uniform vec3 uHem;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorld;
  void main() {
    vec3 N = normalize(vNormal);
    if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(cameraPosition - vWorld);
    float diff = 0.42 + 0.62 * max(dot(N, uSunDir), 0.0);
    vec3 base = mix(uField, uBand, step(0.74, vUv.y));
    base = mix(base, uHem, step(0.965, vUv.y));
    float weave = 0.95 + 0.05 * sin(vUv.x * 240.0) * sin(vUv.y * 170.0);
    vec3 col = base * diff * weave;
    col += vec3(1.0, 0.98, 0.94) * pow(max(dot(reflect(-uSunDir, N), V), 0.0), 26.0) * 0.18;
    col *= 0.9 + 0.1 * clamp(N.z, 0.0, 1.0);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const cloth = new THREE.Mesh(
  new THREE.PlaneGeometry(WIDTH, HEIGHT, SEG_X, SEG_Y),
  new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uGust: { value: 1 },
      uWidth: { value: WIDTH },
      uSunDir: { value: new THREE.Vector3(0.5, 0.7, 0.55).normalize() },
      uField: { value: new THREE.Color('#c8323e') },
      uBand: { value: new THREE.Color('#f2e8d8') },
      uHem: { value: new THREE.Color('#7e1f28') },
    },
    vertexShader: clothVert,
    fragmentShader: clothFrag,
  })
);
flagGroup.add(cloth);

// Pole, finial and a pale ground that fades into the sky haze.
const pole = new THREE.Mesh(
  new THREE.CylinderGeometry(0.09, 0.13, 12.5, 20),
  new THREE.MeshStandardMaterial({ color: '#2b2e33', metalness: 0.45, roughness: 0.5 })
);
pole.position.set(-WIDTH / 2 - 0.14, 5.2, 0);
flagGroup.add(pole);
const finial = new THREE.Mesh(
  new THREE.SphereGeometry(0.22, 20, 16),
  new THREE.MeshStandardMaterial({ color: '#c9a86a', metalness: 0.9, roughness: 0.28 })
);
finial.position.set(-WIDTH / 2 - 0.14, 11.6, 0);
flagGroup.add(finial);
const ground = new THREE.Mesh(
  new THREE.CircleGeometry(90, 40).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: '#ccd9e4', roughness: 1 })
);
ground.position.y = -4.4;
scene.add(ground);

scene.add(new THREE.AmbientLight('#cfe0ee', 1.3));
const sun = new THREE.DirectionalLight('#fff2dc', 2.1);
sun.position.set(6, 10, 6);
scene.add(sun);

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  const gust = 1.0 + 0.22 * Math.sin(t * 0.53) + 0.12 * Math.sin(t * 1.31);
  cloth.material.uniforms.uTime.value = t;
  cloth.material.uniforms.uGust.value = gust;
  windBar.textContent = (12.4 + gust * 1.8).toFixed(1);
  renderer.render(scene, camera);
});
// One synchronous frame so the first capture never lands on a half-built scene.
renderer.render(scene, camera);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
