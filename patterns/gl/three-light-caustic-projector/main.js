/**
 * Animated caustic gobo projector over a pool floor.
 *
 * A Worley-noise "water lace" function is evaluated in the floor shader, animated by time
 * and faded by distance from the projector — the floor is where the gobo pattern lands, so
 * that is where the pattern is computed. Around it: two additive fresnel cones for the
 * volumetric beam, a spinning gobo disc in the fixture, drifting dust motes inside the
 * light, and a halo sprite at the lens.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const LIGHT_Y = 7.2; // projector height above the floor
const CONE_TOP_R = 0.42;
const CONE_BOT_R = 6.9;
const FREQ = 0.5; // scale of the caustic cells on the floor
const GOBO_RPM = 8;
const MOTE_COUNT = 4200;
const LIGHT_COLOR = '#bfe6ff';
const WORLEY_CHUNK = /* glsl */ `
  vec2 hash22(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
  }
  float worley(vec2 p) {
    vec2 cell = floor(p);
    vec2 f = fract(p);
    float best = 8.0;
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 g = vec2(float(i), float(j));
        vec2 r = g + hash22(cell + g) - f;
        best = min(best, dot(r, r));
      }
    }
    return sqrt(best);
  }
`;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#02111b');
scene.fog = new THREE.FogExp2('#02111b', 0.03);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 120);

// Pool floor: tiles plus the animated caustic gobo pattern.
const floorMaterial = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uLightPos: { value: new THREE.Vector3(0, LIGHT_Y, 0) },
    uLightColor: { value: new THREE.Color(LIGHT_COLOR) },
    uFreq: { value: FREQ },
  },
  vertexShader: /* glsl */ `
    varying vec3 vWorld;
    void main() {
      vec4 world = modelMatrix * vec4(position, 1.0);
      vWorld = world.xyz;
      gl_Position = projectionMatrix * viewMatrix * world;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform vec3 uLightPos;
    uniform vec3 uLightColor;
    uniform float uFreq;
    varying vec3 vWorld;
    ${WORLEY_CHUNK}
    void main() {
      vec2 p = vWorld.xz;
      float w1 = worley(p * uFreq + vec2(uTime * 0.10, uTime * 0.06));
      float w2 = worley(p * uFreq * 2.1 + vec2(-uTime * 0.05, uTime * 0.11));
      float lace = pow(clamp(1.0 - 0.6 * w1 - 0.45 * w2, 0.0, 1.0), 3.0) * 2.4;
      float fall = 1.0 / (1.0 + 0.02 * distance(vWorld, uLightPos) * distance(vWorld, uLightPos));
      vec2 g = abs(fract(p * 0.5) - 0.5);
      float grout = smoothstep(0.44, 0.5, max(g.x, g.y));
      float check = mod(floor(p.x * 0.5) + floor(p.y * 0.5), 2.0);
      vec3 base = mix(vec3(0.078, 0.263, 0.361), vec3(0.059, 0.208, 0.286), check);
      base = mix(base, vec3(0.031, 0.133, 0.184), grout);
      vec3 col = base * (0.12 + 0.55 * fall) + uLightColor * lace * fall * 0.9;
      col *= 1.0 - 0.55 * smoothstep(6.0, 15.0, length(p));
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
});
const floor = new THREE.Mesh(new THREE.PlaneGeometry(34, 34).rotateX(-Math.PI / 2), floorMaterial);
scene.add(floor);

const rim = new THREE.Mesh(
  new THREE.TorusGeometry(7.5, 0.16, 8, 64).rotateX(Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: '#0a2434', roughness: 0.6, metalness: 0.3 })
);
rim.position.y = 0.05;
scene.add(rim);

// The beam: two additive fresnel cones, the inner one denser.
const coneVertex = /* glsl */ `
  varying vec3 vWorld;
  varying vec3 vNormalW;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;
const coneFragment = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColor;
  uniform float uGain;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  void main() {
    vec3 viewDir = normalize(cameraPosition - vWorld);
    float edge = 1.0 - abs(dot(normalize(vNormalW), viewDir));
    float axial = mix(0.18, 1.0, clamp(vWorld.y / ${LIGHT_Y.toFixed(1)}, 0.0, 1.0));
    float flicker = 0.82 + 0.18 * sin(uTime * 6.3 + vWorld.y * 2.2);
    float a = pow(edge, 2.1) * axial * flicker * uGain;
    gl_FragColor = vec4(uColor * a, 1.0);
  }
`;
const coneGeometry = new THREE.CylinderGeometry(CONE_TOP_R, CONE_BOT_R, LIGHT_Y, 48, 1, true);
const coneMaterial = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(LIGHT_COLOR) }, uGain: { value: 0.24 } },
  vertexShader: coneVertex,
  fragmentShader: coneFragment,
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  side: THREE.FrontSide,
});
const beam = new THREE.Mesh(coneGeometry, coneMaterial);
beam.position.y = LIGHT_Y / 2;
scene.add(beam);
const innerBeam = new THREE.Mesh(coneGeometry, coneMaterial.clone());
innerBeam.material.uniforms.uGain.value = 0.32;
innerBeam.scale.set(0.55, 1, 0.55);
innerBeam.position.y = LIGHT_Y / 2;
scene.add(innerBeam);

// The fixture: rod, housing, glowing lens, spinning gobo disc, halo sprite.
const metal = new THREE.MeshStandardMaterial({ color: '#1a1d22', roughness: 0.35, metalness: 0.7 });
const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 5.0, 12), metal);
rod.position.y = LIGHT_Y + 3.3;
scene.add(rod);
const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.62, 0.7, 24), metal);
housing.position.y = LIGHT_Y + 0.55;
scene.add(housing);
const lens = new THREE.Mesh(
  new THREE.CircleGeometry(0.42, 24).rotateX(Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: '#0d1c26', emissive: '#cfeaff', emissiveIntensity: 2.5 })
);
lens.position.y = LIGHT_Y + 0.14;
scene.add(lens);

const goboMaterial = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(LIGHT_COLOR) } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform vec3 uColor;
    varying vec2 vUv;
    ${WORLEY_CHUNK}
    void main() {
      float w = worley(vUv * 7.0 + vec2(uTime * 0.05, uTime * 0.03));
      vec3 col = uColor * (0.12 + pow(1.0 - w, 2.6) * 2.0);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
  side: THREE.DoubleSide,
});
const gobo = new THREE.Mesh(new THREE.CircleGeometry(0.4, 24).rotateX(Math.PI / 2), goboMaterial);
gobo.position.y = LIGHT_Y + 0.06;
scene.add(gobo);

const haloCanvas = document.createElement('canvas');
haloCanvas.width = 128;
haloCanvas.height = 128;
const haloCtx = haloCanvas.getContext('2d');
const haloGradient = haloCtx.createRadialGradient(64, 64, 0, 64, 64, 64);
haloGradient.addColorStop(0, 'rgba(207, 234, 255, 0.9)');
haloGradient.addColorStop(0.35, 'rgba(143, 216, 255, 0.28)');
haloGradient.addColorStop(1, 'rgba(143, 216, 255, 0)');
haloCtx.fillStyle = haloGradient;
haloCtx.fillRect(0, 0, 128, 128);
const halo = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(haloCanvas),
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    opacity: 0.55,
  })
);
halo.position.y = LIGHT_Y;
halo.scale.setScalar(1.9);
scene.add(halo);

// Dust motes rising through the beam.
const motePositions = new Float32Array(MOTE_COUNT * 3);
const moteSeeds = new Float32Array(MOTE_COUNT);
let seed = 31;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let i = 0; i < MOTE_COUNT; i++) {
  const y = random() * 6.6;
  const spread = 0.45 + (1 - y / 6.6) * (CONE_BOT_R - 0.6);
  const radius = spread * Math.sqrt(random());
  const angle = random() * Math.PI * 2;
  motePositions[i * 3] = Math.cos(angle) * radius;
  motePositions[i * 3 + 1] = y;
  motePositions[i * 3 + 2] = Math.sin(angle) * radius;
  moteSeeds[i] = random();
}
const moteGeometry = new THREE.BufferGeometry();
moteGeometry.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
moteGeometry.setAttribute('aSeed', new THREE.BufferAttribute(moteSeeds, 1));
const moteMaterial = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(LIGHT_COLOR) } },
  vertexShader: /* glsl */ `
    attribute float aSeed;
    uniform float uTime;
    varying float vFade;
    void main() {
      vec3 p = position;
      p.y = mod(p.y + uTime * (0.18 + aSeed * 0.14), 6.6) + 0.35;
      p.x += sin(uTime * 0.5 + aSeed * 40.0) * 0.25;
      p.z += cos(uTime * 0.4 + aSeed * 40.0) * 0.25;
      vFade = 0.3 + 0.7 * (p.y / 7.0);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_PointSize = (0.9 + aSeed * 1.1) * (55.0 / -mv.z);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uColor;
    varying float vFade;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float a = smoothstep(0.5, 0.08, d) * 0.32 * vFade;
      gl_FragColor = vec4(uColor * a, 1.0);
    }
  `,
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
scene.add(new THREE.Points(moteGeometry, moteMaterial));

scene.add(new THREE.HemisphereLight('#1c3a4e', '#020a12', 0.6));
const fixtureLight = new THREE.PointLight(LIGHT_COLOR, 40, 16, 2);
fixtureLight.position.set(0, LIGHT_Y - 0.3, 0);
scene.add(fixtureLight);

const orbitRadius = 16.7;
const orbitCenter = Math.atan2(10.8, 12.8);

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  floorMaterial.uniforms.uTime.value = t;
  coneMaterial.uniforms.uTime.value = t;
  innerBeam.material.uniforms.uTime.value = t;
  goboMaterial.uniforms.uTime.value = t;
  moteMaterial.uniforms.uTime.value = t;
  gobo.rotation.y = (t * GOBO_RPM * Math.PI * 2) / 60;
  halo.material.opacity = 0.35 + 0.1 * Math.sin(t * 2.1);
  const azimuth = orbitCenter + Math.sin(t * 0.05) * 0.05;
  camera.position.set(Math.sin(azimuth) * orbitRadius, 5.0 + Math.sin(t * 0.09) * 0.15, Math.cos(azimuth) * orbitRadius);
  camera.lookAt(0, 2.4, 0);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
