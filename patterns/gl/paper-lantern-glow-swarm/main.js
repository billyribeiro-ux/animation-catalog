/**
 * Instanced 3D warm glowing paper lanterns rising continuously through a nocturnal indigo sky,
 * shaded with internal candle glow, bamboo frame ribs, individual flame flicker, and drifting
 * ember sparks.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const LANTERN_COUNT = 78; // instanced 3D tapered paper lanterns in the swarm
const RISE_SPEED = 1.45; // base upward drift velocity in world units per second
const SWAY_AMPLITUDE = 0.62; // horizontal thermal breeze sway distance
const VERTICAL_SPAN = 19.0; // vertical wrap height before a lantern cycles back below
const EMBER_COUNT = 420; // warm additive rising sparks drifting among the lanterns
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const riseOut = document.querySelector('[data-rise]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(stage.clientWidth || window.innerWidth, stage.clientHeight || window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(
  44,
  (stage.clientWidth || window.innerWidth) / (stage.clientHeight || window.innerHeight),
  0.1,
  90
);
camera.position.set(0, -0.6, 13.5);
camera.lookAt(0, 0.8, 0);

// Full-screen atmospheric twilight indigo sky backdrop with faint stars and warm horizon haze.
const skyMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({
    depthWrite: false,
    depthTest: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.9999, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.2);
        return fract(p.x * p.y);
      }

      void main() {
        vec3 zenith = vec3(0.016, 0.025, 0.068);
        vec3 midSky = vec3(0.044, 0.062, 0.145);
        vec3 horizon = vec3(0.115, 0.095, 0.155);
        vec3 col = mix(horizon, midSky, smoothstep(0.0, 0.48, vUv.y));
        col = mix(col, zenith, smoothstep(0.42, 1.0, vUv.y));

        // Subtle warm glow near the lower horizon from rising lanterns below.
        float warmGlow = exp(-pow((vUv.y - 0.06) * 3.8, 2.0)) * (0.65 + 0.35 * sin(vUv.x * 3.14159));
        col += vec3(0.24, 0.11, 0.04) * warmGlow * 0.48;

        // Crisp distant stars in the upper night sky.
        vec2 grid = vUv * vec2(84.0, 48.0);
        vec2 id = floor(grid);
        vec2 f = fract(grid) - 0.5;
        float h = hash21(id);
        if (h > 0.92 && vUv.y > 0.25) {
          vec2 off = (vec2(hash21(id + 3.1), hash21(id + 8.7)) - 0.5) * 0.65;
          float d = length(f - off);
          float star = smoothstep(0.14, 0.015, d);
          float tw = 0.62 + 0.38 * sin(uTime * 2.4 + h * 40.0);
          col += vec3(0.86, 0.91, 1.0) * star * tw * smoothstep(0.25, 0.65, vUv.y) * 0.72;
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
skyMesh.frustumCulled = false;
skyMesh.renderOrder = -10;
scene.add(skyMesh);

// Sculpted Kongming paper lantern profile via LatheGeometry.
function createLanternGeometry() {
  const pts = [
    new THREE.Vector2(0.24, -0.58), // open bottom wire collar
    new THREE.Vector2(0.27, -0.52),
    new THREE.Vector2(0.36, -0.22),
    new THREE.Vector2(0.45, 0.14),
    new THREE.Vector2(0.44, 0.42),
    new THREE.Vector2(0.32, 0.60),
    new THREE.Vector2(0.14, 0.68),
    new THREE.Vector2(0.001, 0.70), // rounded paper crown
  ];
  return new THREE.LatheGeometry(pts, 18);
}

const baseGeom = createLanternGeometry();
const instGeom = new THREE.InstancedBufferGeometry();
instGeom.index = baseGeom.index;
instGeom.attributes.position = baseGeom.attributes.position;
instGeom.attributes.normal = baseGeom.attributes.normal;
instGeom.attributes.uv = baseGeom.attributes.uv;

let seed = 7331;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const origins = new Float32Array(LANTERN_COUNT * 3);
const params = new Float32Array(LANTERN_COUNT * 4); // [phase, speedMul, scale, swayAmp]

for (let i = 0; i < LANTERN_COUNT; i++) {
  // Layer lanterns across hero foreground, lush midground, and distant sky depth.
  const depthLayer = i < 14 ? 0 : i < 46 ? 1 : 2;
  const z =
    depthLayer === 0
      ? 2.0 + rand() * 4.4
      : depthLayer === 1
        ? -4.8 + rand() * 6.8
        : -16.5 + rand() * 11.5;

  const spreadX = 9.5 + Math.max(0, -z) * 0.78;
  // Slightly open the bottom-left foreground so copy breathes effortlessly.
  let x = (rand() - 0.5) * 2.0 * spreadX;
  if (depthLayer === 0 && x < -2.2 && rand() < 0.6) {
    x = Math.abs(x) + 1.2;
  }
  const y = (rand() - 0.5) * VERTICAL_SPAN;

  origins[i * 3] = x;
  origins[i * 3 + 1] = y;
  origins[i * 3 + 2] = z;

  params[i * 4] = rand() * Math.PI * 2;
  params[i * 4 + 1] = 0.72 + rand() * 0.58;
  params[i * 4 + 2] = depthLayer === 0 ? 0.92 + rand() * 0.36 : 0.68 + rand() * 0.44;
  params[i * 4 + 3] = (0.55 + rand() * 0.75) * SWAY_AMPLITUDE;
}

instGeom.setAttribute('aOrigin', new THREE.InstancedBufferAttribute(origins, 3));
instGeom.setAttribute('aParam', new THREE.InstancedBufferAttribute(params, 4));
instGeom.instanceCount = LANTERN_COUNT;

const lanternUniforms = {
  uTime: { value: 0 },
  uRiseSpeed: { value: RISE_SPEED },
  uSpan: { value: VERTICAL_SPAN },
};

const lanternMaterial = new THREE.ShaderMaterial({
  uniforms: lanternUniforms,
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    attribute vec3 aOrigin;
    attribute vec4 aParam;

    uniform float uTime;
    uniform float uRiseSpeed;
    uniform float uSpan;

    varying vec3 vLocalPos;
    varying vec3 vWorldPos;
    varying vec3 vNormalDir;
    varying float vPhase;
    varying float vDepth;

    void main() {
      float phase = aParam.x;
      float speedMul = aParam.y;
      float scale = aParam.z;
      float sway = aParam.w;

      // Seamless wall-clock vertical ascent with gentle horizontal updraft sway.
      float yWrap = mod(aOrigin.y + uTime * uRiseSpeed * speedMul + uSpan * 0.5, uSpan) - uSpan * 0.5;
      float xDrift = aOrigin.x + sin(uTime * 0.65 * speedMul + phase) * sway;
      float zDrift = aOrigin.z + cos(uTime * 0.52 * speedMul + phase * 1.3) * sway * 0.65;

      // Subtle pendulum sway tilt and slow spin.
      float spin = phase + uTime * 0.35 * (speedMul - 0.4);
      float tiltZ = cos(uTime * 0.85 * speedMul + phase) * 0.11;
      float tiltX = sin(uTime * 0.72 * speedMul + phase * 1.4) * 0.08;

      float cs = cos(spin);
      float sn = sin(spin);
      vec3 p = position * scale;
      p = vec3(p.x * cs - p.z * sn, p.y, p.x * sn + p.z * cs);
      p = vec3(p.x * cos(tiltZ) - p.y * sin(tiltZ), p.x * sin(tiltZ) + p.y * cos(tiltZ), p.z);
      p = vec3(p.x, p.y * cos(tiltX) - p.z * sin(tiltX), p.y * sin(tiltX) + p.z * cos(tiltX));

      vec3 worldPos = p + vec3(xDrift, yWrap, zDrift);

      vec3 n = normal;
      n = vec3(n.x * cs - n.z * sn, n.y, n.x * sn + n.z * cs);

      vLocalPos = position;
      vWorldPos = worldPos;
      vNormalDir = normalize(n);
      vPhase = phase;

      vec4 mvPos = viewMatrix * vec4(worldPos, 1.0);
      vDepth = -mvPos.z;
      gl_Position = projectionMatrix * mvPos;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;

    varying vec3 vLocalPos;
    varying vec3 vWorldPos;
    varying vec3 vNormalDir;
    varying float vPhase;
    varying float vDepth;

    void main() {
      vec3 N = normalize(vNormalDir);
      vec3 V = normalize(cameraPosition - vWorldPos);
      float ndotv = abs(dot(N, V));

      // Warm flickering internal candle core positioned near the lower opening.
      float flicker = 0.88 + 0.08 * sin(uTime * 6.8 + vPhase * 11.0) + 0.04 * sin(uTime * 14.3 + vPhase * 5.0);
      float yNorm = clamp((vLocalPos.y + 0.58) / 1.28, 0.0, 1.0);
      float flameCore = exp(-pow((yNorm - 0.18) * 3.1, 2.0));

      // Oiled-paper subsurface palette: incandescent ivory core -> molten amber -> vermilion dome.
      vec3 hotCore = vec3(1.0, 0.96, 0.78);
      vec3 midAmber = vec3(1.0, 0.58, 0.16);
      vec3 topCoral = vec3(0.76, 0.22, 0.06);

      vec3 paper = mix(midAmber, topCoral, smoothstep(0.28, 0.98, yNorm));
      paper = mix(paper, hotCore, flameCore * (0.62 + 0.35 * ndotv));

      // Crisp silhouetted bamboo structural ribs and bottom burner collar.
      float angle = atan(vLocalPos.z, vLocalPos.x);
      float vRib = smoothstep(0.955, 0.992, abs(cos(angle * 4.0)));
      float hRib = smoothstep(0.965, 0.995, abs(sin(yNorm * 12.566)));
      float rimDark = 1.0 - smoothstep(0.0, 0.07, yNorm);
      float frame = clamp(max(vRib * 0.58, hRib * 0.38) + rimDark * 0.75, 0.0, 0.85);

      // Paper fiber grain + soft grazing-angle translucency.
      float fiber = 0.94 + 0.06 * sin(vLocalPos.y * 65.0 + sin(angle * 16.0) * 2.0);
      vec3 col = paper * fiber * flicker * (0.72 + 0.45 * ndotv);
      col *= (1.0 - frame * 0.62);

      // Gentle atmospheric haze blends distant lanterns softly into the indigo night.
      float haze = smoothstep(10.0, 34.0, vDepth);
      col = mix(col, vec3(0.68, 0.34, 0.18), haze * 0.48);

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
});

const lanternSwarm = new THREE.Mesh(instGeom, lanternMaterial);
lanternSwarm.frustumCulled = false;
scene.add(lanternSwarm);

// Soft warm additive halo sprites riding right behind each lantern for atmospheric night bloom.
const haloPos = new Float32Array(LANTERN_COUNT * 3);
const haloGeom = new THREE.BufferGeometry();
haloGeom.setAttribute('position', new THREE.BufferAttribute(haloPos, 3));
haloGeom.setAttribute('aOrigin', new THREE.BufferAttribute(origins, 3));
haloGeom.setAttribute('aParam', new THREE.BufferAttribute(params, 4));

const haloMaterial = new THREE.ShaderMaterial({
  uniforms: {
    uTime: lanternUniforms.uTime,
    uRiseSpeed: lanternUniforms.uRiseSpeed,
    uSpan: lanternUniforms.uSpan,
    uPixelRatio: { value: renderer.getPixelRatio() },
  },
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    attribute vec3 aOrigin;
    attribute vec4 aParam;

    uniform float uTime;
    uniform float uRiseSpeed;
    uniform float uSpan;
    uniform float uPixelRatio;

    varying float vFlicker;

    void main() {
      float phase = aParam.x;
      float speedMul = aParam.y;
      float scale = aParam.z;
      float sway = aParam.w;

      float yWrap = mod(aOrigin.y + uTime * uRiseSpeed * speedMul + uSpan * 0.5, uSpan) - uSpan * 0.5;
      float xDrift = aOrigin.x + sin(uTime * 0.65 * speedMul + phase) * sway;
      float zDrift = aOrigin.z + cos(uTime * 0.52 * speedMul + phase * 1.3) * sway * 0.65;

      vec4 mvPos = viewMatrix * vec4(xDrift, yWrap, zDrift, 1.0);
      gl_Position = projectionMatrix * mvPos;
      gl_PointSize = clamp((scale * 1120.0 * uPixelRatio) / max(1.0, -mvPos.z), 12.0, 180.0);
      vFlicker = 0.85 + 0.15 * sin(uTime * 6.8 + phase * 11.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vFlicker;
    void main() {
      vec2 p = (gl_PointCoord - 0.5) * 2.0;
      float d2 = dot(p, p);
      if (d2 > 1.0) discard;
      float g = exp(-d2 * 4.4) * 0.34 * vFlicker;
      gl_FragColor = vec4(vec3(1.0, 0.56, 0.18) * g, g);
    }
  `,
});
const halos = new THREE.Points(haloGeom, haloMaterial);
halos.frustumCulled = false;
scene.add(halos);

// Rising golden ember sparks drifting gently through the night air.
const emberPos = new Float32Array(EMBER_COUNT * 3);
const emberSeed = new Float32Array(EMBER_COUNT * 2);
for (let i = 0; i < EMBER_COUNT; i++) {
  emberPos[i * 3] = (rand() - 0.5) * 26.0;
  emberPos[i * 3 + 1] = (rand() - 0.5) * VERTICAL_SPAN;
  emberPos[i * 3 + 2] = -12.0 + rand() * 19.0;
  emberSeed[i * 2] = rand() * Math.PI * 2;
  emberSeed[i * 2 + 1] = 0.8 + rand() * 1.1;
}
const emberGeom = new THREE.BufferGeometry();
emberGeom.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
emberGeom.setAttribute('aSeed', new THREE.BufferAttribute(emberSeed, 2));

const emberMaterial = new THREE.ShaderMaterial({
  uniforms: {
    uTime: lanternUniforms.uTime,
    uSpan: lanternUniforms.uSpan,
    uPixelRatio: haloMaterial.uniforms.uPixelRatio,
  },
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    attribute vec2 aSeed;
    uniform float uTime;
    uniform float uSpan;
    uniform float uPixelRatio;
    varying float vAlpha;

    void main() {
      float y = mod(position.y + uTime * 1.9 * aSeed.y + uSpan * 0.5, uSpan) - uSpan * 0.5;
      float x = position.x + sin(uTime * 1.2 + aSeed.x) * 0.55;
      vec4 mvPos = viewMatrix * vec4(x, y, position.z, 1.0);
      gl_Position = projectionMatrix * mvPos;
      gl_PointSize = clamp((38.0 * uPixelRatio) / max(1.0, -mvPos.z), 1.5, 8.0);
      vAlpha = 0.45 + 0.55 * sin(uTime * 5.0 + aSeed.x * 7.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vAlpha;
    void main() {
      vec2 p = gl_PointCoord - 0.5;
      float d2 = dot(p, p);
      if (d2 > 0.25) discard;
      float a = exp(-d2 * 24.0) * vAlpha * 0.72;
      gl_FragColor = vec4(vec3(1.0, 0.78, 0.42) * a, a);
    }
  `,
});
const embers = new THREE.Points(emberGeom, emberMaterial);
embers.frustumCulled = false;
scene.add(embers);

let ptrX = 0;
let ptrY = 0;
window.addEventListener('pointermove', (e) => {
  ptrX = (e.clientX / window.innerWidth - 0.5) * 2;
  ptrY = (e.clientY / window.innerHeight - 0.5) * 2;
});

const startTime = performance.now();
let smX = 0;
let smY = 0;

function renderAt(elapsed) {
  smX += (ptrX - smX) * 0.05;
  smY += (ptrY - smY) * 0.05;

  lanternUniforms.uTime.value = elapsed;
  skyMesh.material.uniforms.uTime.value = elapsed;

  camera.position.x = Math.sin(elapsed * 0.16) * 0.85 + smX * 0.9;
  camera.position.y = -0.5 + Math.cos(elapsed * 0.2) * 0.28 - smY * 0.45;
  camera.lookAt(0, 0.9, -2.0);

  riseOut.textContent = `${(elapsed * RISE_SPEED * 2.4).toFixed(1).padStart(5, '0')} m`;

  renderer.render(scene, camera);
}

renderAt(0);

function animate(now) {
  renderAt((now - startTime) * 0.001);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

window.addEventListener('resize', () => {
  const w = stage.clientWidth || window.innerWidth;
  const h = stage.clientHeight || window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  haloMaterial.uniforms.uPixelRatio.value = renderer.getPixelRatio();
});
