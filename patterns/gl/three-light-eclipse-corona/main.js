/**
 * Eclipse corona. The corona is a single shader plane: polar-coordinate noise sampled over a
 * circle embedding gives seamless radial filaments that flow outward, a blazing limb ring and
 * a warm colour ramp fading to deep red. A pure black moon disc sits exactly on the apparent
 * centre, sized so a sliver of the chromosphere ring escapes its edge, and a few additive
 * prominence arcs breathe on the rim. Stars drift behind everything.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SUN_RIM = 2.2; // corona limb radius in plane units
const PLANE = { w: 64, h: 36, z: -8 }; // corona plane size and depth
const MOON_R = 1.18; // moon disc radius, tuned to sit just inside the blazing limb
const CAMERA_DIST = 10; // camera distance from the moon
const FLOW_SPEED = 1.2; // how fast filaments stream outward
const PROMINENCES = [
  { angle: -0.9, span: 0.34, height: 1.05 },
  { angle: 0.55, span: 0.26, height: 0.7 },
  { angle: 1.65, span: 0.2, height: 0.5 },
  { angle: -2.3, span: 0.3, height: 0.85 },
  { angle: 2.8, span: 0.22, height: 0.6 },
];
const STAR_COUNT = 900;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const clockEl = document.querySelector('[data-clock]');
const phaseEl = document.querySelector('[data-phase]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#04030a');

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 120);

// The corona plane. Noise is sampled over vec2(cos, sin) so there is no atan seam anywhere.
const coronaMat = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uFlow: { value: FLOW_SPEED },
    uRim: { value: SUN_RIM },
    uSpan: { value: new THREE.Vector2(PLANE.w, PLANE.h) },
  },
  depthWrite: false,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform float uFlow;
    uniform float uRim;
    uniform vec2 uSpan;
    varying vec2 vUv;

    float h21(vec2 p) {
      p = fract(p * vec2(234.34, 435.345));
      p += dot(p, p + 34.23);
      return fract(p.x * p.y);
    }
    float vnoise2(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(h21(i), h21(i + vec2(1.0, 0.0)), u.x),
        mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }
    float fbmC(vec2 p) {
      float s = 0.0;
      float a = 0.5;
      for (int i = 0; i < 5; i++) {
        s += vnoise2(p) * a;
        p = p * 2.03 + vec2(11.7, 5.3);
        a *= 0.5;
      }
      return s;
    }

    void main() {
      vec2 p = (vUv - 0.5) * uSpan;
      float r = length(p);
      float ang = atan(p.y, p.x);
      vec2 cir = vec2(cos(ang), sin(ang));
      // radial filaments: slide the sample along r while the angle feeds a circle embedding
      float streamers = fbmC(cir * 2.6 + vec2(r * 1.15 - uTime * uFlow * 0.8, 0.0));
      float fine = fbmC(cir * 5.4 + vec2(r * 2.6 - uTime * uFlow * 1.4, 7.7));
      float fil = 0.45 + 0.75 * streamers + 0.4 * fine;
      float fall = exp(-max(r - uRim, 0.0) * 1.5);
      float core = smoothstep(uRim + 0.015, uRim - 0.015, r) * (1.35 + 0.5 * fil);
      float ring = exp(-abs(r - uRim) * 24.0) * 1.5;
      float glow = fil * fall + core + ring;
      // equatorial streamers lean out further than the poles
      float lat = sin(ang) / 0.55;
      glow *= 0.75 + 0.45 * exp(-lat * lat);
      vec3 hot = vec3(1.4, 1.14, 0.86);
      vec3 mid = vec3(1.3, 0.56, 0.17);
      vec3 cool = vec3(0.44, 0.10, 0.07);
      vec3 col = mix(hot, mid, smoothstep(uRim, uRim + 1.5, r));
      col = mix(col, cool, smoothstep(uRim + 0.7, uRim + 3.8, r));
      gl_FragColor = vec4(col * glow, 1.0);
    }
  `,
});
const corona = new THREE.Mesh(new THREE.PlaneGeometry(PLANE.w, PLANE.h), coronaMat);
corona.position.z = PLANE.z;
scene.add(corona);

// Prominence arcs: additive tubes breathing on the limb, just in front of the corona plane.
const promMat = new THREE.MeshBasicMaterial({
  color: new THREE.Color(1.25, 0.42, 0.12),
  transparent: true,
  opacity: 0.85,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  toneMapped: false,
});
const arcs = [];
const arcZ = PLANE.z + 0.4;
PROMINENCES.forEach((cfg, i) => {
  const a0 = cfg.angle;
  const a1 = cfg.angle + cfg.span;
  const am = (a0 + a1) / 2;
  const pts = [
    new THREE.Vector3(Math.cos(a0), Math.sin(a0), 0).multiplyScalar(SUN_RIM * 0.985),
    new THREE.Vector3(Math.cos(am), Math.sin(am), 0).multiplyScalar(SUN_RIM + cfg.height),
    new THREE.Vector3(Math.cos(a1), Math.sin(a1), 0).multiplyScalar(SUN_RIM * 0.985),
  ];
  const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.8);
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.055, 6, false), promMat.clone());
  mesh.position.z = arcZ;
  scene.add(mesh);
  arcs.push({ mesh, i, base: cfg.height });
});

// The occulting moon: a pure black disc, sized so the limb ring just escapes its edge.
const moon = new THREE.Mesh(new THREE.CircleGeometry(MOON_R, 96), new THREE.MeshBasicMaterial({ color: 0x000000 }));
moon.position.z = 0;
scene.add(moon);

// Stars far behind the corona.
const starPos = new Float32Array(STAR_COUNT * 3);
for (let i = 0; i < STAR_COUNT; i++) {
  starPos[i * 3] = (Math.random() - 0.5) * 90;
  starPos[i * 3 + 1] = (Math.random() - 0.5) * 50;
  starPos[i * 3 + 2] = PLANE.z - 12 - Math.random() * 14;
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
const starMat = new THREE.PointsMaterial({
  color: 0xcfd4ff,
  size: 1.6,
  sizeAttenuation: false,
  transparent: true,
  opacity: 0.8,
  toneMapped: false,
});
const stars = new THREE.Points(starGeo, starMat);
scene.add(stars);

const lookAt = new THREE.Vector3(0, 0, 0);

function frame(ms) {
  const time = ms / 1000;
  coronaMat.uniforms.uTime.value = time;
  // The camera drifts a slow handheld arc; the alignment of moon and limb holds because both
  // stay on the view axis.
  camera.position.set(Math.sin(time * 0.09) * 0.5, Math.sin(time * 0.13) * 0.35, CAMERA_DIST);
  camera.lookAt(lookAt);
  arcs.forEach((arc, i) => {
    const pulse = 0.55 + 0.45 * Math.sin(time * (1.6 + arc.i * 0.5) + arc.i * 2.2);
    arc.mesh.material.opacity = 0.2 + 0.65 * pulse;
    const grow = 1 + 0.3 * pulse;
    arc.mesh.scale.set(1, grow, 1);
  });
  stars.rotation.z = time * 0.005;
  starMat.opacity = 0.7 + 0.15 * Math.sin(time * 2.1);
  const total = Math.floor(time);
  const mm = String(Math.floor(total / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  const tenth = Math.floor((time * 10) % 10);
  clockEl.textContent = `${mm}:${ss}.${tenth}`;
  phaseEl.textContent = time % 12 < 6 ? 'totality' : 'totality · shifting';
  renderer.render(scene, camera);
}

renderer.setAnimationLoop(frame);
// Render one frame synchronously so the first capture is never blank.
coronaMat.uniforms.uTime.value = 0.01;
renderer.render(scene, camera);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
