/**
 * Wind-swept field of instanced grass blades.
 *
 * A single 7-triangle tapered blade geometry is instanced thousands of times across an
 * undulating hill. All wind bending, gust travel, backlit translucency, and horizon haze
 * are evaluated in the vertex and fragment shaders so the field moves fluidly in one draw call.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const BLADE_COUNT = 9000; // total instanced grass blades
const FIELD_SIZE = 28; // world-unit span of the meadow
const WIND_SPEED = 1.95; // gust travel speed across the field
const GUST_STRENGTH = 0.72; // peak bend displacement during gusts
const BLADE_HEIGHT = 1.18; // nominal height of a blade in world units
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const countReadout = document.querySelector('[data-count]');
const gustReadout = document.querySelector('[data-gust]');
countReadout.textContent = BLADE_COUNT.toLocaleString('en-US');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
renderer.setSize(stage.clientWidth, stage.clientHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(44, stage.clientWidth / stage.clientHeight, 0.1, 160);

// Deterministic PRNG so the meadow layout is rich and repeatable.
let seed = 4219;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

const hillHeight = (x, z) =>
  Math.sin(x * 0.14 + 0.4) * 0.55 +
  Math.cos(z * 0.16 - 0.5) * 0.48 +
  Math.sin((x + z) * 0.09) * 0.35;

// Sky dome with warm golden-hour horizon gradient (no tone-mapping seam).
const skyGeo = new THREE.SphereGeometry(95, 32, 20);
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    uSunDir: { value: new THREE.Vector3(-0.62, 0.24, -0.75).normalize() },
  },
  vertexShader: /* glsl */ `
    varying vec3 vDir;
    void main() {
      vDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uSunDir;
    varying vec3 vDir;
    void main() {
      float h = clamp(vDir.y * 1.35 + 0.08, 0.0, 1.0);
      vec3 horizon = vec3(0.91, 0.85, 0.72);
      vec3 midSky = vec3(0.76, 0.79, 0.75);
      vec3 zenith = vec3(0.49, 0.61, 0.68);
      vec3 col = mix(horizon, midSky, smoothstep(0.0, 0.38, h));
      col = mix(col, zenith, smoothstep(0.32, 0.92, h));
      float sunAmt = max(dot(normalize(vDir), uSunDir), 0.0);
      col += vec3(1.0, 0.88, 0.62) * pow(sunAmt, 12.0) * 0.42;
      col += vec3(1.0, 0.96, 0.84) * pow(sunAmt, 96.0) * 0.55;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
scene.add(new THREE.Mesh(skyGeo, skyMat));

// Undulating meadow soil bed matching the exact hill function and horizon fog.
const groundGeo = new THREE.PlaneGeometry(FIELD_SIZE * 2.2, FIELD_SIZE * 2.2, 48, 48);
groundGeo.rotateX(-Math.PI / 2);
const gPos = groundGeo.attributes.position;
for (let i = 0; i < gPos.count; i++) {
  const gx = gPos.getX(i);
  const gz = gPos.getZ(i);
  gPos.setY(i, hillHeight(gx, gz) - 0.04);
}
groundGeo.computeVertexNormals();

const groundMat = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uFogColor: { value: new THREE.Color(0.91, 0.85, 0.72) },
  },
  vertexShader: /* glsl */ `
    varying vec3 vWorld;
    varying vec3 vNorm;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorld = wp.xyz;
      vNorm = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uFogColor;
    varying vec3 vWorld;
    varying vec3 vNorm;
    void main() {
      float ndl = max(dot(vNorm, normalize(vec3(-0.62, 0.55, -0.75))), 0.0);
      vec3 soil = mix(vec3(0.14, 0.19, 0.09), vec3(0.29, 0.36, 0.16), ndl);
      float dist = length(vWorld - cameraPosition);
      float fog = smoothstep(10.0, 34.0, dist);
      gl_FragColor = vec4(mix(soil, uFogColor, fog), 1.0);
    }
  `,
});
scene.add(new THREE.Mesh(groundGeo, groundMat));

// Tapered 4-segment blade geometry (9 vertices, 7 triangles).
function buildBladeGeometry() {
  const geo = new THREE.InstancedBufferGeometry();
  const positions = new Float32Array([
    -0.5, 0.0, 0.0,   0.5, 0.0, 0.0,
    -0.44, 0.25, 0.02, 0.44, 0.25, 0.02,
    -0.34, 0.52, 0.06, 0.34, 0.52, 0.06,
    -0.19, 0.78, 0.12, 0.19, 0.78, 0.12,
     0.0, 1.0, 0.20,
  ]);
  const uvs = new Float32Array([
    0, 0.0,  1, 0.0,
    0, 0.25, 1, 0.25,
    0, 0.52, 1, 0.52,
    0, 0.78, 1, 0.78,
    0.5, 1.0,
  ]);
  const indices = [
    0, 1, 2,  1, 3, 2,
    2, 3, 4,  3, 5, 4,
    4, 5, 6,  5, 7, 6,
    6, 7, 8,
  ];
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);

  const origin = new Float32Array(BLADE_COUNT * 4);
  const style = new Float32Array(BLADE_COUNT * 4);

  // Distribute with slight bias toward foreground & midground so the camera view is dense.
  const cols = Math.round(Math.sqrt(BLADE_COUNT));
  const step = FIELD_SIZE / cols;
  for (let i = 0; i < BLADE_COUNT; i++) {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const x = (col - cols * 0.5 + random()) * step;
    // Keep a clean foreground margin well ahead of the camera lens (camera at z = 9.2).
    const z = (row / cols) * FIELD_SIZE - FIELD_SIZE + 5.8 + (random() - 0.5) * step;
    const yaw = random() * Math.PI * 2;
    const h = BLADE_HEIGHT * (0.62 + random() * 0.85);
    origin[i * 4] = x;
    origin[i * 4 + 1] = z;
    origin[i * 4 + 2] = yaw;
    origin[i * 4 + 3] = h;

    style[i * 4] = 0.065 + random() * 0.045; // blade width
    style[i * 4 + 1] = 0.12 + random() * 0.36; // resting lean
    style[i * 4 + 2] = random() * Math.PI * 2; // flutter phase
    style[i * 4 + 3] = random(); // colour variation
  }

  geo.setAttribute('aOrigin', new THREE.InstancedBufferAttribute(origin, 4));
  geo.setAttribute('aStyle', new THREE.InstancedBufferAttribute(style, 4));
  geo.instanceCount = BLADE_COUNT;
  return geo;
}

const grassMat = new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  uniforms: {
    uTime: { value: 0 },
    uWindSpeed: { value: WIND_SPEED },
    uGustStrength: { value: GUST_STRENGTH },
    uSunDir: { value: new THREE.Vector3(-0.62, 0.32, -0.75).normalize() },
    uFogColor: { value: new THREE.Color(0.91, 0.85, 0.72) },
  },
  vertexShader: /* glsl */ `
    attribute vec4 aOrigin;
    attribute vec4 aStyle;

    uniform float uTime;
    uniform float uWindSpeed;
    uniform float uGustStrength;

    varying float vHeight;
    varying float vGust;
    varying float vTint;
    varying float vEdge;
    varying vec3 vWorldPos;
    varying vec3 vNormalDir;

    float terrainY(vec2 p) {
      return sin(p.x * 0.14 + 0.4) * 0.55
           + cos(p.y * 0.16 - 0.5) * 0.48
           + sin((p.x + p.y) * 0.09) * 0.35;
    }

    void main() {
      vec2 baseXZ = aOrigin.xy;
      float yaw = aOrigin.z;
      float hScale = aOrigin.w;
      float wScale = aStyle.x;
      float restLean = aStyle.y;
      float phase = aStyle.z;
      vTint = aStyle.w;

      float t = uv.y;
      vHeight = t;
      vEdge = abs(uv.x - 0.5) * 2.0;

      // Sweeping diagonal wind gusts + secondary cross-breeze wave.
      float projA = dot(baseXZ, vec2(0.76, 0.65));
      float projB = dot(baseXZ, vec2(-0.35, 0.93));
      float mainWave = sin(projA * 0.38 - uTime * uWindSpeed);
      float subWave = sin(projB * 0.62 - uTime * uWindSpeed * 1.45 + 1.3);
      float gustBand = smoothstep(-0.35, 0.85, mainWave * 0.72 + subWave * 0.28);
      float flutter = sin(uTime * 4.2 + phase + projA * 1.4) * 0.12;
      float windAmt = (0.18 + gustBand * 0.92 + flutter) * uGustStrength;
      vGust = clamp(gustBand, 0.0, 1.0);

      // Local blade coordinates rotated by yaw.
      float cy = cos(yaw);
      float sy = sin(yaw);
      float lx = position.x * wScale;
      float lz = position.z * restLean * hScale;
      vec2 rotXZ = vec2(lx * cy - lz * sy, lx * sy + lz * cy);

      // Quadratic bend along the prevailing wind vector.
      vec2 windDir = normalize(vec2(0.84, 0.54));
      float bend = t * t * windAmt * hScale;
      float droop = bend * bend * 0.34;

      vec3 worldPos = vec3(
        baseXZ.x + rotXZ.x + windDir.x * bend,
        terrainY(baseXZ) + position.y * hScale - droop,
        baseXZ.y + rotXZ.y + windDir.y * bend
      );
      vWorldPos = worldPos;

      // Approximate tilted blade normal for sunlight sheen & translucency.
      vec3 faceNorm = normalize(vec3(-sy, 0.35 + vGust * 0.45, cy) + vec3(windDir.x, 0.25, windDir.y) * t * 0.6);
      vNormalDir = faceNorm;

      gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uSunDir;
    uniform vec3 uFogColor;

    varying float vHeight;
    varying float vGust;
    varying float vTint;
    varying float vEdge;
    varying vec3 vWorldPos;
    varying vec3 vNormalDir;

    void main() {
      vec3 rootCol = vec3(0.11, 0.19, 0.07);
      vec3 midGreen = mix(vec3(0.23, 0.39, 0.13), vec3(0.35, 0.46, 0.15), vTint);
      vec3 goldTip = mix(vec3(0.73, 0.67, 0.27), vec3(0.89, 0.76, 0.37), vTint);

      vec3 col = mix(rootCol, midGreen, smoothstep(0.0, 0.55, vHeight));
      col = mix(col, goldTip, smoothstep(0.48, 1.0, vHeight));

      vec3 viewDir = normalize(cameraPosition - vWorldPos);
      vec3 n = normalize(vNormalDir);
      float diff = abs(dot(n, uSunDir)) * 0.55 + 0.45;
      // Backlit translucent glow catches sunlit wind waves strongly.
      float backLight = pow(max(dot(viewDir, -uSunDir), 0.0), 3.0);
      float sheen = (0.35 + vGust * 0.95) * smoothstep(0.25, 1.0, vHeight);

      col *= diff;
      col += vec3(0.98, 0.84, 0.44) * (backLight * 0.42 + vGust * 0.28) * sheen;
      // Subtle center-ridge darkening for crisp blade definition.
      col *= 0.88 + 0.14 * (1.0 - vEdge);

      float dist = length(cameraPosition - vWorldPos);
      float fog = smoothstep(9.5, 31.0, dist);
      col = mix(col, uFogColor, fog);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const meadow = new THREE.Mesh(buildBladeGeometry(), grassMat);
meadow.frustumCulled = false;
scene.add(meadow);

// Floating pollen/sunlight motes drifting in the wind.
const moteCount = 160;
const motePos = new Float32Array(moteCount * 3);
const motePhase = new Float32Array(moteCount);
for (let i = 0; i < moteCount; i++) {
  motePos[i * 3] = (random() - 0.5) * 20;
  motePos[i * 3 + 1] = 0.8 + random() * 3.6;
  motePos[i * 3 + 2] = (random() - 0.5) * 18 - 1;
  motePhase[i] = random() * Math.PI * 2;
}
const moteGeo = new THREE.BufferGeometry();
moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
moteGeo.setAttribute('aPhase', new THREE.BufferAttribute(motePhase, 1));
const moteMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: { uTime: { value: 0 } },
  vertexShader: /* glsl */ `
    attribute float aPhase;
    uniform float uTime;
    varying float vAlpha;
    void main() {
      vec3 p = position;
      p.x = mod(p.x + uTime * 1.15 + 10.0, 20.0) - 10.0;
      p.y += sin(uTime * 1.8 + aPhase) * 0.22;
      p.z = mod(p.z + uTime * 0.65 + 10.0, 18.0) - 10.0;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_PointSize = clamp(24.0 / -mv.z, 2.0, 7.0);
      vAlpha = 0.35 + 0.35 * sin(uTime * 2.4 + aPhase);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vAlpha;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      if (d > 0.5) discard;
      float soft = smoothstep(0.5, 0.05, d);
      gl_FragColor = vec4(1.0, 0.94, 0.72, soft * vAlpha);
    }
  `,
});
scene.add(new THREE.Points(moteGeo, moteMat));

const startMs = performance.now();
function renderFrame(elapsed) {
  const t = elapsed + 2.4; // warm-start mid-gust
  grassMat.uniforms.uTime.value = t;
  groundMat.uniforms.uTime.value = t;
  moteMat.uniforms.uTime.value = t;

  // Gentle camera breathe looking across the undulating golden-hour ridge.
  const swayX = Math.sin(t * 0.35) * 0.55;
  const swayY = Math.cos(t * 0.28) * 0.14;
  camera.position.set(swayX, 2.35 + swayY, 9.2);
  camera.lookAt(swayX * 0.25 - 1.2, 1.05, -4.5);

  const gustKnots = 10.5 + 8.4 * (0.5 + 0.5 * Math.sin(t * WIND_SPEED * 0.72));
  gustReadout.textContent = `${gustKnots.toFixed(1)} kt`;

  renderer.render(scene, camera);
}

renderFrame(0);
renderer.setAnimationLoop(() => {
  renderFrame((performance.now() - startMs) / 1000);
});

window.addEventListener('resize', () => {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
});
