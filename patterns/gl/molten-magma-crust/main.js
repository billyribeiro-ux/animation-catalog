/**
 * Molten Magma Crust.
 *
 * A dark volcanic basalt sphere is displaced and shaded with procedural 3D Voronoi cellular
 * fractures in GLSL. Recessed magma fissures glow with convective pulsing orange-gold heat
 * while cooled basalt plates rise above them, surrounded by a thermal corona and rising embers.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const CRACK_SCALE = 3.15; // spatial frequency of 3D Voronoi tectonic plates
const CRACK_WIDTH = 0.16; // width of incandescent magma fissures between basalt plates
const PULSE_SPEED = 1.85; // speed of convective heat waves pulsing through the veins
const ROTATION_SPEED = 0.48; // angular speed of the cooling volcanic sphere (rad/s)
const MAGMA_INTENSITY = 1.65; // incandescent emission gain for the molten fissures
const EMBER_COUNT = 720; // ascending incandescent ember sparks drifting around the orb
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const tempEl = document.querySelector('[data-temp]');
const fluxEl = document.querySelector('[data-flux]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor('#080404', 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 0.15, 8.2);

const orbGroup = new THREE.Group();
scene.add(orbGroup);

// --- Shared 3D Hash & Voronoi Crack GLSL ------------------------------------------------------
const voronoiGLSL = /* glsl */ `
  vec3 hash33(vec3 p) {
    p = vec3(
      dot(p, vec3(127.1, 311.7, 74.7)),
      dot(p, vec3(269.5, 183.3, 246.1)),
      dot(p, vec3(113.5, 271.9, 124.6))
    );
    return fract(sin(p) * 43758.5453123);
  }

  // Smooth value noise for organic rock warp & lava flow.
  float vnoise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);

    float n000 = fract(sin(dot(i + vec3(0,0,0), vec3(127.1, 311.7, 74.7))) * 43758.5453);
    float n100 = fract(sin(dot(i + vec3(1,0,0), vec3(127.1, 311.7, 74.7))) * 43758.5453);
    float n010 = fract(sin(dot(i + vec3(0,1,0), vec3(127.1, 311.7, 74.7))) * 43758.5453);
    float n110 = fract(sin(dot(i + vec3(1,1,0), vec3(127.1, 311.7, 74.7))) * 43758.5453);
    float n001 = fract(sin(dot(i + vec3(0,0,1), vec3(127.1, 311.7, 74.7))) * 43758.5453);
    float n101 = fract(sin(dot(i + vec3(1,0,1), vec3(127.1, 311.7, 74.7))) * 43758.5453);
    float n011 = fract(sin(dot(i + vec3(0,1,1), vec3(127.1, 311.7, 74.7))) * 43758.5453);
    float n111 = fract(sin(dot(i + vec3(1,1,1), vec3(127.1, 311.7, 74.7))) * 43758.5453);

    float nx00 = mix(n000, n100, f.x);
    float nx10 = mix(n010, n110, f.x);
    float nx01 = mix(n001, n101, f.x);
    float nx11 = mix(n011, n111, f.x);
    return mix(mix(nx00, nx10, f.y), mix(nx01, nx11, f.y), f.z);
  }

  float rockFbm(vec3 p) {
    float val = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 3; i++) {
      val += vnoise3(p) * amp;
      p = p * 2.08 + vec3(3.1, 1.7, 2.4);
      amp *= 0.5;
    }
    return val;
  }

  // Returns (F2 - F1) edge distance for crisp polygonal magma fissures in 3D.
  vec2 voronoiCrack(vec3 x) {
    vec3 n = floor(x);
    vec3 f = fract(x);

    float d1 = 8.0;
    float d2 = 8.0;
    float cellId = 0.0;

    for (int k = -1; k <= 1; k++) {
      for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
          vec3 g = vec3(float(i), float(j), float(k));
          vec3 o = hash33(n + g);
          vec3 r = g + (0.15 + 0.7 * o) - f;
          float d = dot(r, r);
          if (d < d1) {
            d2 = d1;
            d1 = d;
            cellId = o.x;
          } else if (d < d2) {
            d2 = d;
          }
        }
      }
    }
    float edgeDist = sqrt(d2) - sqrt(d1);
    return vec2(edgeDist, cellId);
  }
`;

// --- 1. Basalt & Molten Magma Sphere Shader ---------------------------------------------------
const magmaMat = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uCrackScale: { value: CRACK_SCALE },
    uCrackWidth: { value: CRACK_WIDTH },
    uPulseSpeed: { value: PULSE_SPEED },
    uIntensity: { value: MAGMA_INTENSITY },
  },
  vertexShader: /* glsl */ `
    uniform float uCrackScale;
    uniform float uCrackWidth;

    varying vec3 vObjDir;
    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    varying float vCrustHeight;

    ${voronoiGLSL}

    void main() {
      vec3 dir = normalize(position);
      vObjDir = dir;

      // Warp domain slightly so basalt cracks look organically jagged.
      vec3 warp = vec3(
        vnoise3(dir * 3.4 + vec3(1.2, 0.0, 0.0)),
        vnoise3(dir * 3.4 + vec3(0.0, 4.7, 0.0)),
        vnoise3(dir * 3.4 + vec3(0.0, 0.0, 8.1))
      ) - 0.5;
      vec2 crack = voronoiCrack(dir * uCrackScale + warp * 0.42);
      float plateLift = smoothstep(0.02, uCrackWidth * 1.4, crack.x);
      float rough = rockFbm(dir * 7.5);
      vCrustHeight = plateLift;

      // Basalt crust plates sit proud above recessed glowing lava channels.
      float disp = plateLift * 0.14 + rough * 0.055 * plateLift;
      vec3 displaced = position + normal * disp;

      vec4 wp = modelMatrix * vec4(displaced, 1.0);
      vWorldPos = wp.xyz;
      vWorldNormal = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform float uCrackScale;
    uniform float uCrackWidth;
    uniform float uPulseSpeed;
    uniform float uIntensity;

    varying vec3 vObjDir;
    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    varying float vCrustHeight;

    ${voronoiGLSL}

    void main() {
      vec3 dir = normalize(vObjDir);
      vec3 N = normalize(vWorldNormal);
      vec3 V = normalize(cameraPosition - vWorldPos);

      // Domain-warped primary and secondary tectonic cracks.
      vec3 warp = vec3(
        vnoise3(dir * 3.4 + vec3(1.2, 0.0, 0.0)),
        vnoise3(dir * 3.4 + vec3(0.0, 4.7, 0.0)),
        vnoise3(dir * 3.4 + vec3(0.0, 0.0, 8.1))
      ) - 0.5;
      vec2 primary = voronoiCrack(dir * uCrackScale + warp * 0.42);
      vec2 micro = voronoiCrack(dir * (uCrackScale * 2.15) + warp * 0.55);

      float rockDetail = rockFbm(dir * 11.0);
      float flowNoise = rockFbm(dir * 5.2 + vec3(0.0, -uTime * 0.35, uTime * 0.22));

      // Convective magma surge wave pulsing along fissures.
      float surgeWave = 0.5 + 0.5 * sin(uTime * uPulseSpeed + flowNoise * 7.2 + primary.y * 6.283);
      float dynamicWidth = uCrackWidth * (0.82 + 0.36 * surgeWave);

      float mainVein = 1.0 - smoothstep(0.015, dynamicWidth, primary.x);
      float subVein = (1.0 - smoothstep(0.008, dynamicWidth * 0.58, micro.x)) * 0.62;
      float heatMask = clamp(max(mainVein, subVein), 0.0, 1.0);
      float shoulderHeat = 1.0 - smoothstep(dynamicWidth * 0.5, dynamicWidth * 2.6, primary.x);

      // Cooled basalt crust shading with dim studio rim light and rocky grain.
      vec3 Lkey = normalize(vec3(0.65, 0.72, 0.55));
      vec3 Lrim = normalize(vec3(-0.8, -0.25, 0.4));
      float diff = max(dot(N, Lkey), 0.0);
      float spec = pow(max(dot(N, normalize(Lkey + V)), 0.0), 22.0);
      float rim = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.8);

      vec3 basalt = vec3(0.045, 0.038, 0.042) * (0.65 + 0.65 * rockDetail);
      basalt += vec3(0.14, 0.1, 0.09) * diff * (0.5 + 0.5 * rockDetail);
      basalt += vec3(0.24, 0.16, 0.12) * spec * rockDetail * 0.5;
      basalt += vec3(0.45, 0.16, 0.06) * rim * 0.75;

      // Glowing magma blackbody temperature ramp: crimson -> molten orange -> incandescent yellow-white.
      float temp = clamp(heatMask * (0.72 + 0.55 * surgeWave + 0.28 * flowNoise), 0.0, 1.35);
      vec3 deepRed = vec3(0.48, 0.04, 0.0);
      vec3 moltenOrange = vec3(1.0, 0.32, 0.02);
      vec3 brightGold = vec3(1.0, 0.76, 0.2);
      vec3 whiteHot = vec3(1.0, 0.97, 0.84);

      vec3 magmaCol = mix(deepRed, moltenOrange, smoothstep(0.05, 0.52, temp));
      magmaCol = mix(magmaCol, brightGold, smoothstep(0.48, 0.92, temp));
      magmaCol = mix(magmaCol, whiteHot, smoothstep(0.88, 1.28, temp));

      // Warm heat bleed onto basalt crack edges.
      vec3 crustWithBleed = basalt + vec3(0.65, 0.14, 0.02) * shoulderHeat * (0.35 + 0.45 * surgeWave);
      vec3 finalCol = mix(crustWithBleed, magmaCol * uIntensity, smoothstep(0.04, 0.55, heatMask));

      // Atmospheric incandescent rim glow.
      finalCol += vec3(1.0, 0.34, 0.06) * pow(rim, 1.8) * (0.32 + 0.25 * surgeWave);

      gl_FragColor = vec4(finalCol, 1.0);
    }
  `,
});

const sphereGeom = new THREE.IcosahedronGeometry(2.32, 24);
const basaltSphere = new THREE.Mesh(sphereGeom, magmaMat);
orbGroup.add(basaltSphere);

// --- 2. Thermal Corona Glow Billboard ---------------------------------------------------------
const coronaMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: { uTime: { value: 0 } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    varying vec2 vUv;
    void main() {
      vec2 p = vUv * 2.0 - 1.0;
      float r = length(p);
      float a = atan(p.y, p.x);
      float flicker = 0.88 + 0.12 * sin(a * 5.0 + uTime * 2.4) * cos(uTime * 1.6 - r * 5.0);
      float halo = exp(-pow((r - 0.54) * 3.8, 2.0)) * 0.52 + exp(-r * r * 3.0) * 0.35;
      float edge = 1.0 - smoothstep(0.75, 1.0, r);
      vec3 col = mix(vec3(1.0, 0.42, 0.08), vec3(0.65, 0.08, 0.01), smoothstep(0.4, 0.9, r));
      gl_FragColor = vec4(col * halo * flicker * edge, halo * edge * 0.72);
    }
  `,
});
const corona = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 8.2), coronaMat);
corona.position.z = -1.2;
orbGroup.add(corona);

// --- 3. Ascending Incandescent Ember Sparks ---------------------------------------------------
const emberGeom = new THREE.BufferGeometry();
const emberPos = new Float32Array(EMBER_COUNT * 3);
const emberSeed = new Float32Array(EMBER_COUNT * 3);
let rng = 84211;
const nextR = () => {
  rng = (rng * 16807) % 2147483647;
  return (rng - 1) / 2147483646;
};
for (let i = 0; i < EMBER_COUNT; i++) {
  const angle = nextR() * Math.PI * 2;
  const dist = 2.4 + nextR() * 2.4;
  emberPos[i * 3] = Math.cos(angle) * dist;
  emberPos[i * 3 + 1] = (nextR() - 0.5) * 6.5;
  emberPos[i * 3 + 2] = Math.sin(angle) * dist * 0.7;
  emberSeed[i * 3] = nextR();
  emberSeed[i * 3 + 1] = nextR();
  emberSeed[i * 3 + 2] = nextR();
}
emberGeom.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
emberGeom.setAttribute('aSeed', new THREE.BufferAttribute(emberSeed, 3));

const emberMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: {
    uTime: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.5) },
  },
  vertexShader: /* glsl */ `
    attribute vec3 aSeed;
    uniform float uTime;
    uniform float uPixelRatio;
    varying float vHeat;
    varying float vAlpha;
    void main() {
      vec3 p = position;
      float life = fract(aSeed.x + uTime * (0.16 + aSeed.y * 0.22));
      p.y = mix(-3.1, 3.6, life);
      p.x += sin(uTime * 1.6 + aSeed.z * 18.0 + life * 4.0) * 0.32;
      p.z += cos(uTime * 1.3 + aSeed.y * 14.0) * 0.25;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      vHeat = 1.0 - life;
      vAlpha = smoothstep(0.0, 0.12, life) * (1.0 - smoothstep(0.68, 1.0, life));
      gl_PointSize = (6.0 + 10.0 * aSeed.z * vHeat) * uPixelRatio / max(-mv.z, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vHeat;
    varying float vAlpha;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      if (d > 0.5) discard;
      float soft = pow(1.0 - d * 2.0, 2.0);
      vec3 col = mix(vec3(1.0, 0.22, 0.02), vec3(1.0, 0.88, 0.42), vHeat);
      gl_FragColor = vec4(col * soft * 1.4, soft * vAlpha * 0.9);
    }
  `,
});
orbGroup.add(new THREE.Points(emberGeom, emberMat));

// --- Pointer Parallax & Layout ----------------------------------------------------------------
const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
window.addEventListener('pointermove', (event) => {
  pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
});

function onResize() {
  const aspect = window.innerWidth / window.innerHeight;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  orbGroup.position.x = aspect > 1.2 ? 1.25 : 0;
  orbGroup.position.y = aspect > 1.2 ? 0.1 : 0.0;
}
onResize();

const startSec = performance.now() / 1000;

function renderFrame(t) {
  pointer.sx += (pointer.x - pointer.sx) * 0.06;
  pointer.sy += (pointer.y - pointer.sy) * 0.06;

  basaltSphere.rotation.y = t * ROTATION_SPEED + pointer.sx * 0.35;
  basaltSphere.rotation.x = 0.22 + Math.sin(t * 0.45) * 0.18 + pointer.sy * 0.22;

  magmaMat.uniforms.uTime.value = t;
  coronaMat.uniforms.uTime.value = t;
  emberMat.uniforms.uTime.value = t;

  const coreTemp = Math.round(1184 + Math.sin(t * PULSE_SPEED) * 24);
  tempEl.textContent = `CORE ${coreTemp} °C`;
  const flux = (8.3 + Math.sin(t * PULSE_SPEED * 0.85) * 0.55).toFixed(2);
  fluxEl.textContent = `${flux} KW`;

  renderer.render(scene, camera);
}

renderFrame(0.5);

function tick() {
  renderFrame(performance.now() / 1000 - startSec + 0.5);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

window.addEventListener('resize', onResize);
