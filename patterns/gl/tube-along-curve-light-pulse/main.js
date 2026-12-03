/**
 * Tube Along Curve Light Pulse.
 *
 * Three intertwined Catmull-Rom tubes carry glowing light pulses computed in a custom
 * ShaderMaterial using the longitudinal UV coordinate (`vUv.x`). Each pulse has a hot leading
 * head, an exponential trailing gradient behind it, an outer additive glow sheath, and a live
 * PointLight riding the hero curve.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const PULSE_SPEED = 0.28; // full curve traversals per second
const TRAIL_DECAY = 5.2; // exponential falloff behind the pulse head (higher = shorter tail)
const HEAD_WIDTH = 0.045; // longitudinal softness of the leading pulse head
const TUBE_SEGMENTS = 220; // tubular subdivisions along each Catmull-Rom curve
const HERO_COLOR_HEAD = '#ffffff'; // incandescent core at the pulse head
const HERO_COLOR_TRAIL = '#38e8ff'; // primary electric cyan trailing hue
const ALT_COLOR_TRAIL = '#ff6b3d'; // warm amber-coral pulse on companion conduit
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const phaseEl = document.querySelector('[data-phase]');
const barEl = document.querySelector('[data-bar]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#06080f');
scene.fog = new THREE.FogExp2('#06080f', 0.032);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 1.8, 12.6);
camera.lookAt(0, 0.1, 0);

// Subtle ambient + cool rim lighting for the dark floor grid & unlit glass conduit base
scene.add(new THREE.AmbientLight(0x283654, 0.9));
const dirLight = new THREE.DirectionalLight(0x88b4ff, 0.85);
dirLight.position.set(5, 9, 6);
scene.add(dirLight);

// Subtle architectural horizon grid far below
const grid = new THREE.GridHelper(48, 36, 0x1b2742, 0x101728);
grid.position.y = -3.4;
scene.add(grid);

function buildPulseMaterial(headHex, trailHex, baseHex, { speed, offset, decay, glowPass = false }) {
  return new THREE.ShaderMaterial({
    transparent: glowPass,
    depthWrite: !glowPass,
    blending: glowPass ? THREE.AdditiveBlending : THREE.NormalBlending,
    side: glowPass ? THREE.BackSide : THREE.FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uSpeed: { value: speed },
      uOffset: { value: offset },
      uDecay: { value: decay },
      uHeadWidth: { value: HEAD_WIDTH },
      uHeadColor: { value: new THREE.Color(headHex) },
      uTrailColor: { value: new THREE.Color(trailHex) },
      uBaseColor: { value: new THREE.Color(baseHex) },
      uGlowPass: { value: glowPass ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSpeed;
      uniform float uOffset;
      uniform float uDecay;
      uniform float uHeadWidth;
      uniform vec3 uHeadColor;
      uniform vec3 uTrailColor;
      uniform vec3 uBaseColor;
      uniform float uGlowPass;

      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      float pulseAt(float u, float head) {
        // Cyclic distance behind the moving head in [0, 1)
        float behind = fract(head - u);
        // Leading ramp just ahead of head so the front edge is crisp yet smooth
        float ahead = fract(u - head);
        float lead = exp(-(ahead * ahead) / (uHeadWidth * uHeadWidth * 0.25));
        float tail = exp(-behind * uDecay) * smoothstep(0.0, 0.015, 1.0 - behind);
        return max(lead, tail);
      }

      void main() {
        float head = fract(uTime * uSpeed + uOffset);
        float p1 = pulseAt(vUv.x, head);
        float p2 = pulseAt(vUv.x, fract(head + 0.5)) * 0.45;
        float energy = clamp(p1 + p2, 0.0, 1.35);

        vec3 n = normalize(vNormalView);
        vec3 v = normalize(vViewPos);
        float fresnel = pow(1.0 - abs(dot(n, v)), 2.4);

        // Hot white-core head fading into rich saturated trailing hue
        float hot = smoothstep(0.72, 1.15, energy);
        vec3 pulseCol = mix(uTrailColor, uHeadColor, hot);

        if (uGlowPass > 0.5) {
          float halo = energy * (0.45 + 0.55 * (1.0 - fresnel));
          gl_FragColor = vec4(pulseCol * 1.4, halo * 0.58);
          return;
        }

        // Base unlit dark glass conduit with subtle Fresnel sheen and fine longitudinal ribs
        float rib = 0.92 + 0.08 * sin(vUv.y * 50.265);
        vec3 base = uBaseColor * rib + uTrailColor * fresnel * 0.14;
        vec3 finalCol = base + pulseCol * energy * (1.55 + fresnel * 0.8);
        gl_FragColor = vec4(finalCol, 1.0);
      }
    `,
  });
}

const conduitsGroup = new THREE.Group();
scene.add(conduitsGroup);

// Three sculpted 3D Catmull-Rom splines sweeping cleanly across the 16:9 viewport
const curveDefs = [
  {
    points: [
      [-8.5, -1.6, -2.0],
      [-5.2, 1.8, 0.8],
      [-1.8, -1.4, 2.2],
      [1.8, 2.0, 0.4],
      [5.4, -0.8, 1.4],
      [8.8, 1.7, -1.5],
    ],
    radius: 0.24,
    trailColor: HERO_COLOR_TRAIL,
    baseColor: '#111a2c',
    speed: PULSE_SPEED,
    offset: 0.18,
    decay: TRAIL_DECAY,
  },
  {
    points: [
      [-8.8, 1.6, -1.2],
      [-4.6, -1.8, 1.6],
      [-0.6, 1.6, -0.5],
      [3.2, -1.7, 1.8],
      [6.4, 1.3, 0.2],
      [9.0, -1.1, -2.0],
    ],
    radius: 0.16,
    trailColor: ALT_COLOR_TRAIL,
    baseColor: '#1a131c',
    speed: PULSE_SPEED * 0.82,
    offset: 0.62,
    decay: TRAIL_DECAY * 1.15,
  },
  {
    points: [
      [-8.2, 0.1, -3.2],
      [-3.8, 2.4, -1.6],
      [0.4, -0.2, -1.8],
      [4.5, 2.2, -1.2],
      [8.6, 0.2, -2.8],
    ],
    radius: 0.12,
    trailColor: '#7b8cff',
    baseColor: '#101526',
    speed: PULSE_SPEED * 1.12,
    offset: 0.4,
    decay: TRAIL_DECAY * 1.3,
  },
];

const animatedMats = [];
let heroCurve = null;

curveDefs.forEach((def, idx) => {
  const curve = new THREE.CatmullRomCurve3(
    def.points.map((p) => new THREE.Vector3(...p)),
    false,
    'centripetal',
  );
  if (idx === 0) heroCurve = curve;

  const coreGeo = new THREE.TubeGeometry(curve, TUBE_SEGMENTS, def.radius, 20, false);
  const coreMat = buildPulseMaterial(HERO_COLOR_HEAD, def.trailColor, def.baseColor, {
    speed: def.speed,
    offset: def.offset,
    decay: def.decay,
    glowPass: false,
  });
  conduitsGroup.add(new THREE.Mesh(coreGeo, coreMat));
  animatedMats.push(coreMat);

  // Additive outer glow sheath
  const glowGeo = new THREE.TubeGeometry(curve, TUBE_SEGMENTS, def.radius * 2.1, 16, false);
  const glowMat = buildPulseMaterial(HERO_COLOR_HEAD, def.trailColor, def.baseColor, {
    speed: def.speed,
    offset: def.offset,
    decay: def.decay * 0.9,
    glowPass: true,
  });
  conduitsGroup.add(new THREE.Mesh(glowGeo, glowMat));
  animatedMats.push(glowMat);
});

// Glowing orb + point light riding the leading pulse on the hero conduit
const pulseBeacon = new THREE.Mesh(
  new THREE.SphereGeometry(0.32, 16, 16),
  new THREE.MeshBasicMaterial({
    color: 0xbff8ff,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }),
);
conduitsGroup.add(pulseBeacon);

const pulseLight = new THREE.PointLight(0x38e8ff, 18, 12, 1.8);
conduitsGroup.add(pulseLight);

// Sparse ambient bokeh nodes along the spatial volume for depth cues
const dustCount = 260;
const dustPos = new Float32Array(dustCount * 3);
let seed = 19;
const nextRand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let i = 0; i < dustCount; i++) {
  dustPos[i * 3] = (nextRand() - 0.5) * 20;
  dustPos[i * 3 + 1] = (nextRand() - 0.5) * 9;
  dustPos[i * 3 + 2] = (nextRand() - 0.5) * 10 - 1;
}
const dustGeo = new THREE.BufferGeometry();
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
const dust = new THREE.Points(
  dustGeo,
  new THREE.PointsMaterial({
    color: 0x7cb8ff,
    size: 0.055,
    transparent: true,
    opacity: 0.45,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }),
);
scene.add(dust);

const beaconPos = new THREE.Vector3();
const startTime = performance.now();

function update(elapsed) {
  for (const mat of animatedMats) {
    mat.uniforms.uTime.value = elapsed;
  }

  const u = (elapsed * PULSE_SPEED + curveDefs[0].offset) % 1;
  heroCurve.getPointAt(u, beaconPos);
  pulseBeacon.position.copy(beaconPos);
  pulseLight.position.copy(beaconPos);

  conduitsGroup.rotation.y = Math.sin(elapsed * 0.35) * 0.22;
  conduitsGroup.rotation.x = Math.cos(elapsed * 0.28) * 0.08;

  phaseEl.textContent = `U ${u.toFixed(2)}`;
  barEl.style.transform = `scaleX(${u.toFixed(4)})`;

  renderer.render(scene, camera);
}

// Synchronous first render so the initial capture is immediately populated
update(0);

function frame(now) {
  update((now - startTime) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
