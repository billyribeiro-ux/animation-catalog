/**
 * Polar aurora oval shimmering across a starry sky dome with volumetric folded curtains of
 * emerald green and ionized violet light reflected in an arctic fjord below.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const CURTAIN_LAYERS = 6; // concentric folded curtain ribbons forming the aurora oval
const OVAL_RADIUS_X = 24; // east-west radius of the polar oval overhead
const OVAL_RADIUS_Z = 16; // north-south radius of the polar oval overhead
const SHIMMER_SPEED = 0.85; // wave & ray shimmer speed
const RAY_DENSITY = 28.0; // vertical magnetic striation density
const FOLD_AMPLITUDE = 3.4; // lateral billow of each aurora curtain
const EMERALD_HEX = '#2eff9b'; // lower oxygen emission band
const VIOLET_HEX = '#a94cff'; // upper nitrogen-violet crown band
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const kpEl = document.querySelector('[data-kp]');
const fluxEl = document.querySelector('[data-flux]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#03060f');

const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 220);
camera.position.set(0, 1.8, 17.5);
camera.lookAt(0, 10.5, -14);

const uTime = { value: 0 };

// 1. Star-studded polar dome sky shader with atmospheric aurora oval radiance.
const domeGeo = new THREE.SphereGeometry(95, 48, 32);
const domeMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    uTime,
    uEmerald: { value: new THREE.Color(EMERALD_HEX) },
    uViolet: { value: new THREE.Color(VIOLET_HEX) },
  },
  vertexShader: /* glsl */ `
    varying vec3 vDir;
    void main() {
      vDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform vec3 uEmerald;
    uniform vec3 uViolet;
    varying vec3 vDir;

    float hash21(vec2 p) {
      p = fract(p * vec2(234.34, 435.345));
      p += dot(p, p + 34.23);
      return fract(p.x * p.y);
    }

    float n2(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
        mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }

    void main() {
      vec3 d = normalize(vDir);
      float elev = clamp(d.y, 0.0, 1.0);

      // Deep polar sky gradient
      vec3 horizonCol = vec3(0.045, 0.095, 0.165);
      vec3 zenithCol = vec3(0.011, 0.022, 0.058);
      vec3 sky = mix(horizonCol, zenithCol, pow(elev, 0.6));

      // Project dome direction onto a tilted geomagnetic polar oval
      vec2 ovalCoord = vec2(d.x * 1.05, (d.z + 0.32) * 1.48);
      float ovalDist = abs(length(ovalCoord) - 0.62);
      float ang = atan(ovalCoord.y, ovalCoord.x);

      // Soft atmospheric aurora oval glow painted directly onto the dome
      float wave = sin(ang * 4.0 + uTime * 0.9) * 0.06 + cos(ang * 7.0 - uTime * 1.2) * 0.035;
      float band = exp(-pow((ovalDist + wave) / 0.14, 2.0)) * smoothstep(0.06, 0.36, elev);
      float rayMod = 0.55 + 0.45 * n2(vec2(ang * 6.5 + uTime * 0.4, elev * 4.0 - uTime * 0.3));
      vec3 ovalGlow = mix(uEmerald, uViolet, smoothstep(0.18, 0.62, elev)) * band * rayMod * 0.28;

      // Crisp twinkling arctic starfield
      vec2 starGrid = vec2(atan(d.z, d.x) * 32.0, asin(clamp(d.y, -1.0, 1.0)) * 32.0);
      vec2 cell = floor(starGrid);
      vec2 local = fract(starGrid) - 0.5;
      float rnd = hash21(cell);
      float star = 0.0;
      if (rnd > 0.86 && elev > 0.04) {
        vec2 off = vec2(hash21(cell + 13.7), hash21(cell + 29.1)) - 0.5;
        float dist = length(local - off * 0.65);
        float twinkle = 0.65 + 0.35 * sin(uTime * (2.5 + rnd * 4.0) + rnd * 40.0);
        star = smoothstep(0.09, 0.0, dist) * twinkle * smoothstep(0.04, 0.22, elev);
      }

      vec3 col = sky + ovalGlow + vec3(0.84, 0.92, 1.0) * star * 0.95;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
scene.add(new THREE.Mesh(domeGeo, domeMat));

// 2. Volumetric folded 3D aurora curtain ribbons arranged along the overhead polar oval.
const buildCurtainGeo = (rx, rz, height, yBase, segU = 160, segV = 14) => {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array((segU + 1) * (segV + 1) * 3);
  const uvs = new Float32Array((segU + 1) * (segV + 1) * 2);
  const indices = [];

  let p = 0;
  let u = 0;
  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const y = yBase + v * height;
    // Slight outward flare along magnetic field lines as altitude increases
    const flare = 1.0 + v * 0.14;
    for (let iu = 0; iu <= segU; iu++) {
      const frac = iu / segU;
      const theta = frac * Math.PI * 2;
      positions[p++] = Math.cos(theta) * rx * flare;
      positions[p++] = y;
      positions[p++] = Math.sin(theta) * rz * flare - 12.0;
      uvs[u++] = frac;
      uvs[u++] = v;
    }
  }
  const stride = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
};

const curtainGroup = new THREE.Group();
// Tilt the entire polar oval dome gently toward the viewer so the oval crown arches across the sky
curtainGroup.rotation.x = 0.24;
scene.add(curtainGroup);

for (let layer = 0; layer < CURTAIN_LAYERS; layer++) {
  const ratio = layer / (CURTAIN_LAYERS - 1);
  const rx = OVAL_RADIUS_X * (0.68 + ratio * 0.54);
  const rz = OVAL_RADIUS_Z * (0.68 + ratio * 0.54);
  const height = 11.5 + (layer % 3) * 2.4;
  const yBase = 4.6 + Math.sin(layer * 1.7) * 1.1;

  const geo = buildCurtainGeo(rx, rz, height, yBase);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime,
      uSeed: { value: layer * 1.93 + 0.7 },
      uSpeed: { value: SHIMMER_SPEED * (0.85 + ratio * 0.45) },
      uRayDensity: { value: RAY_DENSITY * (0.9 + ratio * 0.45) },
      uFoldAmp: { value: FOLD_AMPLITUDE * (0.8 + ratio * 0.55) },
      uOpacity: { value: 0.28 - ratio * 0.06 },
      uEmerald: { value: new THREE.Color(EMERALD_HEX) },
      uViolet: { value: new THREE.Color(VIOLET_HEX) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uSeed;
      uniform float uSpeed;
      uniform float uFoldAmp;

      varying vec2 vUv;
      varying float vFold;
      varying float vDist;

      void main() {
        vUv = uv;
        float angle = uv.x * 6.2831853;
        float t = uTime * uSpeed + uSeed;

        // Multi-harmonic magnetic curtain undulations
        float w1 = sin(angle * 3.0 + t * 1.25) * 0.55;
        float w2 = sin(angle * 7.0 - t * 1.75 + uSeed) * 0.28;
        float w3 = cos(angle * 11.0 + t * 2.2) * 0.17;
        float fold = (w1 + w2 + w3) * uFoldAmp;

        vec3 pos = position;
        vec2 radial = normalize(vec2(pos.x, pos.z + 12.0) + vec2(0.0001));
        pos.x += radial.x * fold * (0.65 + 0.55 * uv.y);
        pos.z += radial.y * fold * (0.65 + 0.55 * uv.y);
        pos.y += sin(angle * 4.0 - t * 0.9) * 1.25 * (1.0 - uv.y * 0.4);

        vFold = w1 + w2;
        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        vDist = length(mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSeed;
      uniform float uSpeed;
      uniform float uRayDensity;
      uniform float uOpacity;
      uniform vec3 uEmerald;
      uniform vec3 uViolet;

      varying vec2 vUv;
      varying float vFold;
      varying float vDist;

      float hash1(float n) {
        return fract(sin(n) * 43758.5453123);
      }

      float n1(float x) {
        float i = floor(x);
        float f = fract(x);
        float u = f * f * (3.0 - 2.0 * f);
        return mix(hash1(i), hash1(i + 1.0), u);
      }

      void main() {
        float t = uTime * uSpeed;
        float uWrap = vUv.x * 6.2831853;

        // Shimmering vertical auroral rays traveling along the curtain arc
        float rayCoord = sin(uWrap) * 3.5 + cos(uWrap) * 3.5 + vUv.x * uRayDensity;
        float r1 = n1(rayCoord + t * 2.1 + uSeed * 5.0);
        float r2 = n1(rayCoord * 2.3 - t * 3.4 + uSeed * 11.0);
        float rays = pow(clamp(r1 * 0.62 + r2 * 0.58, 0.0, 1.0), 2.35);

        // Bright traveling luminescence wave along the oval
        float surge = 0.32 + 0.68 * pow(0.5 + 0.5 * sin(uWrap * 2.0 - t * 1.55 + uSeed), 1.6);
        float verticalCore = smoothstep(0.0, 0.14, vUv.y) * pow(1.0 - vUv.y, 1.45);
        float sharpBase = exp(-pow((vUv.y - 0.11) / 0.085, 2.0)) * 0.92;

        // Distinct oxygen emerald lower edge -> electric teal -> deep ionized violet-magenta crown
        vec3 tealCol = vec3(0.06, 0.78, 0.74);
        vec3 magentaCol = vec3(0.76, 0.20, 0.98);
        vec3 col = mix(uEmerald, tealCol, smoothstep(0.14, 0.34, vUv.y));
        col = mix(col, uViolet, smoothstep(0.28, 0.62, vUv.y));
        col = mix(col, magentaCol, smoothstep(0.58, 0.92, vUv.y));

        float foldBoost = 0.65 + 0.55 * abs(vFold);
        float distFade = smoothstep(72.0, 16.0, vDist);
        float energy = (verticalCore * 0.85 + sharpBase * 0.85) * (0.24 + 1.35 * rays) * surge * foldBoost * distFade;

        gl_FragColor = vec4(col * energy * uOpacity, 1.0);
      }
    `,
  });
  const ribbon = new THREE.Mesh(geo, mat);
  ribbon.frustumCulled = false;
  curtainGroup.add(ribbon);
}

// 3. Distant silhouetted arctic mountain ridge ring anchoring the horizon.
const ridgeSegs = 128;
const ridgeGeo = new THREE.CylinderGeometry(58, 62, 9.5, ridgeSegs, 3, true);
const rPos = ridgeGeo.attributes.position;
for (let i = 0; i < rPos.count; i++) {
  const y = rPos.getY(i);
  if (y > 0) {
    const ang = Math.atan2(rPos.getZ(i), rPos.getX(i));
    const peak =
      Math.sin(ang * 5.0 + 0.4) * 2.6 +
      Math.sin(ang * 11.0 + 1.9) * 1.4 +
      Math.cos(ang * 19.0) * 0.65 +
      Math.abs(Math.sin(ang * 3.0)) * 2.0;
    rPos.setY(i, y + peak * (y / 4.75));
  }
}
ridgeGeo.computeVertexNormals();
const ridgeMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  uniforms: {
    uTime,
  },
  vertexShader: /* glsl */ `
    varying float vY;
    varying vec3 vNorm;
    void main() {
      vY = position.y;
      vNorm = normal;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    varying float vY;
    varying vec3 vNorm;
    void main() {
      // Subtle icy aurora rim glow grazing the jagged ridge tops
      float snowRim = smoothstep(2.0, 7.2, vY) * (0.55 + 0.45 * sin(uTime * 0.9));
      vec3 rock = vec3(0.018, 0.032, 0.062);
      vec3 col = rock + vec3(0.06, 0.24, 0.19) * snowRim * 0.55;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const ridgeMesh = new THREE.Mesh(ridgeGeo, ridgeMat);
ridgeMesh.position.set(0, -1.4, -4);
scene.add(ridgeMesh);

// 4. Frozen arctic fjord surface below reflecting the shimmering emerald & violet oval.
const lakeGeo = new THREE.PlaneGeometry(140, 140, 1, 1);
lakeGeo.rotateX(-Math.PI / 2);
const lakeMat = new THREE.ShaderMaterial({
  uniforms: {
    uTime,
    uEmerald: { value: new THREE.Color(EMERALD_HEX) },
    uViolet: { value: new THREE.Color(VIOLET_HEX) },
  },
  vertexShader: /* glsl */ `
    varying vec3 vWorldPos;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform vec3 uEmerald;
    uniform vec3 uViolet;
    varying vec3 vWorldPos;

    void main() {
      vec2 p = vWorldPos.xz;
      float ripple = sin(p.x * 0.42 + uTime * 1.2) * 0.5 + cos(p.y * 0.65 - uTime * 0.9) * 0.5;
      float band1 = exp(-pow((p.x + sin(p.y * 0.09 + uTime * 0.8) * 7.5) / 11.0, 2.0));
      float band2 = exp(-pow((p.x - 8.5 + cos(p.y * 0.08 - uTime * 0.7) * 6.5) / 10.0, 2.0));
      float fade = smoothstep(56.0, 8.0, length(p));

      vec3 iceBase = vec3(0.012, 0.024, 0.052);
      vec3 refl = (uEmerald * band1 * 0.18 + uViolet * band2 * 0.17) * (0.86 + 0.14 * ripple) * fade;
      gl_FragColor = vec4(iceBase + refl, 1.0);
    }
  `,
});
const lakeMesh = new THREE.Mesh(lakeGeo, lakeMat);
lakeMesh.position.y = -3.6;
scene.add(lakeMesh);

const updateScene = (sec) => {
  uTime.value = sec + 2.2;
  // Gentle polar skyward pan so the arched oval stays majestically framed
  camera.position.x = Math.sin(sec * 0.26) * 2.2;
  camera.lookAt(Math.sin(sec * 0.18) * 1.4, 10.6 + Math.sin(sec * 0.34) * 0.45, -14.0);
  curtainGroup.rotation.y = sec * 0.11;

  const kp = 6.2 + Math.sin(sec * 0.8) * 0.5;
  const flux = Math.round(558 + Math.cos(sec * 1.1) * 18);
  kpEl.textContent = kp.toFixed(1);
  fluxEl.textContent = `${flux} km/s`;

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
});
