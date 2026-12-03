/**
 * Procedural 3D solid-block wood grain and growth-ring shader revealed across a rotating
 * lathe-turned hardwood vessel. An off-center curved tree pith naturally creates dramatic
 * cathedral-arch ellipses along the belly and concentric end-grain rings on the lip and foot.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const LATHE_SEGMENTS = 88; // radial smoothness of the turned vessel
const ROTATION_SPEED = 0.88; // radians per second on the lathe turntable
const RING_FREQUENCY = 9.2; // growth rings per radial unit
const RING_WARP = 0.42; // organic wave distortion of the annual rings
const PORE_STRENGTH = 0.28; // intensity of fine longitudinal wood grain pores
const PITH_OFFSET_X = 0.56; // off-center pith offset creating sweeping cathedral arches
const EARLYWOOD_HEX = '#d5a06a'; // warm golden-tan spring growth wood
const LATEWOOD_HEX = '#4a2612'; // dense dark walnut winter growth ring
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const rotEl = document.querySelector('[data-rot]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#f2ebe0');

const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 1.65, 9.6);

// Curated architectural lathe profile: foot, stepped fillet, full turned belly, beaded collar,
// flared open neck, and recessed inner bowl rim so end-grain rings appear on top as well.
const profileCoords = [
  [0.001, -2.28],
  [0.82, -2.28],
  [0.92, -2.22],
  [0.94, -2.10],
  [0.84, -2.00],
  [0.86, -1.88],
  [1.14, -1.56],
  [1.48, -1.08],
  [1.72, -0.52],
  [1.78, 0.04],
  [1.68, 0.54],
  [1.42, 0.96],
  [1.06, 1.24],
  [0.94, 1.38],
  [1.02, 1.46], // turned decorative bead ring
  [0.92, 1.54],
  [0.96, 1.72],
  [1.18, 2.02],
  [1.30, 2.18],
  [1.26, 2.24], // rounded outer lip
  [1.10, 2.22],
  [0.92, 1.94],
  [0.72, 1.46],
  [0.52, 0.90],
  [0.001, 0.72],
];

const spline = new THREE.SplineCurve(profileCoords.map(([x, y]) => new THREE.Vector2(x, y)));
const lathePoints = spline.getPoints(68);
const vesselGeo = new THREE.LatheGeometry(lathePoints, LATHE_SEGMENTS);
vesselGeo.computeVertexNormals();

const woodMat = new THREE.ShaderMaterial({
  uniforms: {
    uRingFreq: { value: RING_FREQUENCY },
    uRingWarp: { value: RING_WARP },
    uPoreStrength: { value: PORE_STRENGTH },
    uPithOffset: { value: new THREE.Vector2(PITH_OFFSET_X, -0.26) },
    uEarlywood: { value: new THREE.Color(EARLYWOOD_HEX) },
    uLatewood: { value: new THREE.Color(LATEWOOD_HEX) },
  },
  vertexShader: /* glsl */ `
    varying vec3 vObjPos;
    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    varying vec3 vAxisX;
    varying vec3 vAxisY;
    varying vec3 vAxisZ;

    void main() {
      vObjPos = position;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      mat3 mRot = mat3(modelMatrix);
      vAxisX = mRot[0];
      vAxisY = mRot[1];
      vAxisZ = mRot[2];
      vWorldNormal = normalize(mRot * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uRingFreq;
    uniform float uRingWarp;
    uniform float uPoreStrength;
    uniform vec2 uPithOffset;
    uniform vec3 uEarlywood;
    uniform vec3 uLatewood;

    varying vec3 vObjPos;
    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    varying vec3 vAxisX;
    varying vec3 vAxisY;
    varying vec3 vAxisZ;

    float hash31(vec3 p) {
      p = fract(p * 0.1031);
      p += dot(p, p.yzx + 33.33);
      return fract((p.x + p.y) * p.z);
    }

    float vnoise3(vec3 p) {
      vec3 i = floor(p);
      vec3 f = fract(p);
      vec3 u = f * f * (3.0 - 2.0 * f);

      float n000 = hash31(i);
      float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
      float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
      float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
      float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
      float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
      float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
      float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

      return mix(
        mix(mix(n000, n100, u.x), mix(n010, n110, u.x), u.y),
        mix(mix(n001, n101, u.x), mix(n011, n111, u.x), u.y),
        u.z
      );
    }

    float fbm3(vec3 p) {
      float sum = 0.0;
      float amp = 0.5;
      for (int i = 0; i < 4; i++) {
        sum += amp * vnoise3(p);
        p = p * 2.03 + vec3(9.4, 21.3, 5.7);
        amp *= 0.5;
      }
      return sum;
    }

    // Evaluates solid-block annual growth rings + vertical pores in object space.
    vec2 evalWood(vec3 p) {
      // Gently curved tree trunk pith slightly offset from the lathe center
      vec2 pith = uPithOffset + vec2(sin(p.y * 0.45) * 0.24, cos(p.y * 0.38) * 0.16);
      vec2 d = p.xz - pith;
      // Slightly elliptical trunk cross-section
      float r = length(vec2(d.x * 1.06, d.y * 0.92));

      // Low-frequency organic growth warp + localized subtle knot deflection
      float warp = (fbm3(p * vec3(1.15, 0.45, 1.15)) - 0.5) * uRingWarp;
      float knotDist = length(p - vec3(-0.75, -0.35, 1.1));
      float knotPull = exp(-knotDist * knotDist * 2.6) * 0.32;

      float ringCoord = (r + warp + knotPull) * uRingFreq;
      float frac = fract(ringCoord);

      // Authentic asymmetric annual ring: wide pale earlywood -> sharp dark dense latewood
      float lateBand = smoothstep(0.56, 0.84, frac) * (1.0 - smoothstep(0.86, 0.98, frac));
      float midTone = smoothstep(0.18, 0.82, frac) * 0.32;
      float ringMix = clamp(lateBand * 0.88 + midTone, 0.0, 1.0);

      // Fine longitudinal grain fibers and open timber vessels stretched along Y
      float fiber = vnoise3(p * vec3(24.0, 2.2, 24.0));
      float microPore = smoothstep(0.68, 0.95, vnoise3(p * vec3(48.0, 5.5, 48.0)));
      float grain = (fiber - 0.5) * 0.5 + microPore * uPoreStrength;

      return vec2(ringMix, grain);
    }

    void main() {
      vec3 p = vObjPos;
      vec2 w = evalWood(p);

      // Subtle tangent-space normal perturbation from dense latewood ridges & micro pores
      float eps = 0.012;
      float h0 = w.x * 0.55 - w.y * 0.45;
      float hx = evalWood(p + vec3(eps, 0.0, 0.0)).x * 0.55;
      float hy = evalWood(p + vec3(0.0, eps, 0.0)).x * 0.55;
      float hz = evalWood(p + vec3(0.0, 0.0, eps)).x * 0.55;
      vec3 bumpObj = vec3(h0 - hx, h0 - hy, h0 - hz) * 3.0;
      vec3 bumpWorld = vAxisX * bumpObj.x + vAxisY * bumpObj.y + vAxisZ * bumpObj.z;

      vec3 N = normalize(vWorldNormal + bumpWorld * 0.14);
      vec3 V = normalize(cameraPosition - vWorldPos);

      // Rich heartwood-to-sapwood tonal gradient blended with annual growth rings
      float heartwood = smoothstep(-1.4, 1.6, p.x * 0.55 + p.y * 0.25);
      vec3 lightWood = mix(uEarlywood * 0.92, uEarlywood * 1.1, heartwood);
      vec3 albedo = mix(lightWood, uLatewood, w.x);
      // Darken open wood pores and add subtle warm ray shimmer
      albedo *= 1.0 - clamp(w.y, 0.0, 1.0) * 0.38;

      // Subtle ambient occlusion inside the carved inner bowl and neck crease
      float innerBowl = smoothstep(1.3, 0.55, length(p.xz)) * smoothstep(0.65, 1.85, p.y) * smoothstep(0.2, -0.4, vWorldNormal.y * -1.0);
      float ao = mix(1.0, 0.52, clamp(innerBowl, 0.0, 1.0)) * (0.78 + 0.22 * smoothstep(-2.3, -1.6, p.y));

      // Warm daylight workshop lighting
      vec3 keyDir = normalize(vec3(0.62, 0.72, 0.58));
      vec3 fillDir = normalize(vec3(-0.78, 0.35, 0.46));
      vec3 rimDir = normalize(vec3(-0.35, 0.52, -0.82));

      float diffKey = max(dot(N, keyDir), 0.0);
      float diffFill = max(dot(N, fillDir), 0.0);
      float hemi = N.y * 0.5 + 0.5;

      vec3 ambient = mix(vec3(0.36, 0.28, 0.22), vec3(0.84, 0.79, 0.73), hemi) * 0.52;
      vec3 lit = albedo * (ambient + vec3(1.0, 0.94, 0.86) * diffKey * 0.84 + vec3(0.72, 0.78, 0.88) * diffFill * 0.26) * ao;

      // Hand-rubbed satin oil sheen: denser latewood rings polish glossier than porous earlywood
      vec3 H = normalize(keyDir + V);
      float glossExp = mix(22.0, 68.0, w.x);
      float spec = pow(max(dot(N, H), 0.0), glossExp) * mix(0.18, 0.42, w.x);
      float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.6);

      // Subtle rim glow framing the turned silhouette against the warm parchment backdrop
      float rim = pow(1.0 - max(dot(N, V), 0.0), 2.8) * max(dot(N, rimDir) * 0.5 + 0.5, 0.0);
      vec3 col = lit + vec3(1.0, 0.93, 0.82) * spec + vec3(0.95, 0.88, 0.78) * (fresnel * 0.16 + rim * 0.14);

      col = col / (1.0 + col * 0.18);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const vessel = new THREE.Mesh(vesselGeo, woodMat);
scene.add(vessel);

// Soft studio contact shadow underneath the turned vessel base.
const shadowGeo = new THREE.PlaneGeometry(5.2, 5.2);
shadowGeo.rotateX(-Math.PI / 2);
const shadowMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      float d = length(vUv - 0.5) * 2.0;
      float tight = exp(-d * d * 8.5) * 0.34;
      float soft = exp(-d * d * 2.2) * 0.14;
      gl_FragColor = vec4(0.18, 0.12, 0.08, tight + soft);
    }
  `,
});
const shadow = new THREE.Mesh(shadowGeo, shadowMat);
shadow.position.y = -2.3;
scene.add(shadow);

const layoutVessel = () => {
  const wide = window.innerWidth >= 900;
  const offsetX = wide ? 1.4 : 0;
  vessel.position.set(offsetX, 0.02, 0);
  shadow.position.x = offsetX;
  camera.lookAt(wide ? 0.25 : 0, -0.05, 0);
};
layoutVessel();

const updateScene = (sec) => {
  const rotY = 0.4 + sec * ROTATION_SPEED;
  vessel.rotation.y = rotY;
  vessel.rotation.z = Math.sin(sec * 0.55) * 0.04;

  const deg = Math.round((((rotY * 180) / Math.PI) % 360 + 360) % 360);
  rotEl.textContent = `${String(deg).padStart(3, '0')}°`;

  renderer.render(scene, camera);
};

updateScene(0);
renderer.setAnimationLoop((time) => {
  updateScene(time * 0.001);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  layoutVessel();
});
