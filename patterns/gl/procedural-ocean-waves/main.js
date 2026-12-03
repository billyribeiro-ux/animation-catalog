/**
 * Procedural Ocean Waves.
 *
 * Six layered Gerstner waves displace a subdivided Three.js plane in the vertex shader while
 * computing exact analytical tangents and binormals. The fragment shader adds dual-scrolling
 * micro-ripples, Fresnel sky reflections, crisp specular sun glints, and unified horizon mist
 * matching a custom twilight sky dome so no horizon seam appears.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const OCEAN_SIZE = 220; // world-space extent of the water plane
const MESH_SEGMENTS = 148; // subdivisions along each axis (~43k triangles)
const WAVE_SPEED = 1.65; // overall time multiplier for wave propagation
const WAVE_AMPLITUDE = 1.05; // global multiplier on Gerstner wave heights
const SPECULAR_POWER = 190.0; // sharpness of the specular sun-glint column
const FOG_DENSITY = 0.0145; // exponential mist thickness toward the horizon
const SUN_ELEVATION = 0.145; // sun height in normalized direction space
const CAMERA_HEIGHT = 4.9; // base observer elevation above mean sea level
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const heightEl = document.querySelector('[data-height]');
const periodEl = document.querySelector('[data-period]');
const bearingEl = document.querySelector('[data-bearing]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.2, 420);

const sunDir = new THREE.Vector3(-0.22, SUN_ELEVATION, -0.96).normalize();

// Shared sky/mist palette so the sky dome and ocean horizon mist match seamlessly.
const SKY_ZENITH = new THREE.Color('#071122');
const SKY_MID = new THREE.Color('#132844');
const SKY_HORIZON = new THREE.Color('#3b5670');
const SUN_GLOW = new THREE.Color('#f7d2a8');

const skyUniforms = {
  uSunDir: { value: sunDir },
  uZenith: { value: SKY_ZENITH },
  uMid: { value: SKY_MID },
  uHorizon: { value: SKY_HORIZON },
  uSunGlow: { value: SUN_GLOW },
};

const skyMesh = new THREE.Mesh(
  new THREE.SphereGeometry(320, 32, 20),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform vec3 uSunDir;
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunGlow;
      varying vec3 vWorldDir;

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.24, h));
        col = mix(col, uZenith, smoothstep(0.18, 0.78, h));

        float sunAmt = max(dot(d, uSunDir), 0.0);
        col += uSunGlow * pow(sunAmt, 7.0) * 0.28;
        col += vec3(1.0, 0.91, 0.78) * pow(sunAmt, 160.0) * 0.95;

        // Soft low horizon mist band
        float mistBand = exp(-abs(d.y) * 14.0);
        col = mix(col, uHorizon * 1.08 + uSunGlow * pow(sunAmt, 3.0) * 0.16, mistBand * 0.65);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
scene.add(skyMesh);

const oceanUniforms = {
  uTime: { value: 0 },
  uAmp: { value: WAVE_AMPLITUDE },
  uSpecPow: { value: SPECULAR_POWER },
  uFogDensity: { value: FOG_DENSITY },
  uSunDir: { value: sunDir },
  uHorizon: { value: SKY_HORIZON },
  uZenith: { value: SKY_ZENITH },
  uSunGlow: { value: SUN_GLOW },
};

const oceanVertex = /* glsl */ `
  uniform float uTime;
  uniform float uAmp;

  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying float vCrest;

  vec3 gerstner(vec2 dir, float steepness, float wavelength, vec3 p, inout vec3 tangent, inout vec3 binormal) {
    float k = 6.2831853 / wavelength;
    float c = sqrt(9.8 / k);
    vec2 d = normalize(dir);
    float f = k * (dot(d, p.xz) - c * uTime);
    float a = (steepness / k) * uAmp;

    tangent += vec3(
      -d.x * d.x * (steepness * sin(f)),
      d.x * (steepness * cos(f)),
      -d.x * d.y * (steepness * sin(f))
    );
    binormal += vec3(
      -d.x * d.y * (steepness * sin(f)),
      d.y * (steepness * cos(f)),
      -d.y * d.y * (steepness * sin(f))
    );

    return vec3(
      d.x * (a * cos(f)),
      a * sin(f),
      d.y * (a * cos(f))
    );
  }

  void main() {
    vec4 worldBase = modelMatrix * vec4(position, 1.0);
    vec3 p = worldBase.xyz;
    vec3 tangent = vec3(1.0, 0.0, 0.0);
    vec3 binormal = vec3(0.0, 0.0, 1.0);

    vec3 disp = vec3(0.0);
    disp += gerstner(vec2( 0.85,  0.52), 0.24, 34.0, p, tangent, binormal);
    disp += gerstner(vec2( 0.32,  0.94), 0.20, 21.0, p, tangent, binormal);
    disp += gerstner(vec2(-0.56,  0.82), 0.16, 13.5, p, tangent, binormal);
    disp += gerstner(vec2( 0.96, -0.26), 0.13,  8.8, p, tangent, binormal);
    disp += gerstner(vec2(-0.24,  0.97), 0.10,  5.6, p, tangent, binormal);
    disp += gerstner(vec2( 0.62,  0.78), 0.08,  3.7, p, tangent, binormal);

    vec3 displaced = p + disp;
    vWorldPos = displaced;
    vNormal = normalize(cross(binormal, tangent));
    vCrest = smoothstep(0.65, 2.25, disp.y);

    gl_Position = projectionMatrix * viewMatrix * vec4(displaced, 1.0);
  }
`;

const oceanFragment = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uSpecPow;
  uniform float uFogDensity;
  uniform vec3 uSunDir;
  uniform vec3 uHorizon;
  uniform vec3 uZenith;
  uniform vec3 uSunGlow;

  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying float vCrest;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.12);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  vec3 rippleNormal(vec2 xz, float t) {
    vec2 p1 = xz * 0.42 + vec2(t * 0.55, -t * 0.38);
    vec2 p2 = xz * 0.95 + vec2(-t * 0.44, t * 0.72);
    float e = 0.08;
    float h0 = vnoise(p1) * 0.65 + vnoise(p2) * 0.35;
    float hx = vnoise(p1 + vec2(e, 0.0)) * 0.65 + vnoise(p2 + vec2(e, 0.0)) * 0.35;
    float hz = vnoise(p1 + vec2(0.0, e)) * 0.65 + vnoise(p2 + vec2(0.0, e)) * 0.35;
    return normalize(vec3((h0 - hx) * 1.45, 1.0, (h0 - hz) * 1.45));
  }

  void main() {
    vec3 toCam = cameraPosition - vWorldPos;
    float dist = length(toCam);
    vec3 V = toCam / max(dist, 0.001);

    // Blend fine procedural capillary ripples with analytical Gerstner normal
    float detailFade = exp(-dist * 0.016);
    vec3 rNorm = rippleNormal(vWorldPos.xz, uTime);
    vec3 N = normalize(vNormal + vec3(rNorm.x, 0.0, rNorm.z) * (0.28 * detailFade + 0.07));

    float NdotV = max(dot(N, V), 0.001);
    float fresnel = 0.03 + 0.97 * pow(1.0 - NdotV, 4.5);

    // Deep navy body color + subsurface teal-slate scatter on backlit wave crests
    vec3 deepNavy = vec3(0.018, 0.055, 0.115);
    vec3 shallowTint = vec3(0.055, 0.175, 0.265);
    float sss = pow(max(dot(V, -uSunDir + N * 0.45), 0.0), 3.0) * (0.35 + 0.65 * vCrest);
    vec3 waterCol = mix(deepNavy, shallowTint, clamp(vCrest * 0.42 + sss * 0.55, 0.0, 1.0));

    // Sky reflection
    vec3 R = reflect(-V, N);
    float rh = clamp(R.y, 0.0, 1.0);
    vec3 skyRefl = mix(uHorizon * 1.06, uZenith, smoothstep(0.0, 0.6, rh));
    float reflSun = max(dot(R, uSunDir), 0.0);
    skyRefl += uSunGlow * pow(reflSun, 9.0) * 0.45;

    // Dual specular glints: tight bright sparkle + broader silver sheen
    vec3 H = normalize(uSunDir + V);
    float NdotH = max(dot(N, H), 0.0);
    float glintTight = pow(NdotH, uSpecPow) * 2.8;
    float glintBroad = pow(NdotH, 26.0) * 0.28;
    vec3 spec = mix(vec3(0.84, 0.92, 1.0), uSunGlow, 0.58) * (glintTight + glintBroad);

    // Subtle wind-blown foam lacing on steep crests
    float foamMask = smoothstep(0.55, 0.95, vCrest) * smoothstep(0.45, 0.82, vnoise(vWorldPos.xz * 0.65 + uTime * 0.3));
    vec3 foamCol = vec3(0.76, 0.85, 0.92);

    vec3 col = mix(waterCol, skyRefl, fresnel * 0.86) + spec;
    col = mix(col, foamCol, foamMask * 0.35);

    // Seamless horizon mist matching the sky dome horizon color + sun scatter
    float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 1.85));
    float viewSun = max(dot(-V, uSunDir), 0.0);
    vec3 mistCol = uHorizon * 1.04 + uSunGlow * pow(viewSun, 3.0) * 0.2;
    col = mix(col, mistCol, clamp(fogFactor, 0.0, 1.0));

    // Soft filmic compression
    col = col / (col + vec3(0.72)) * 1.24;
    gl_FragColor = vec4(col, 1.0);
  }
`;

const oceanGeo = new THREE.PlaneGeometry(OCEAN_SIZE, OCEAN_SIZE, MESH_SEGMENTS, MESH_SEGMENTS);
oceanGeo.rotateX(-Math.PI / 2);

const oceanMesh = new THREE.Mesh(
  oceanGeo,
  new THREE.ShaderMaterial({
    uniforms: oceanUniforms,
    vertexShader: oceanVertex,
    fragmentShader: oceanFragment,
  })
);
oceanMesh.position.set(0, 0, -45);
scene.add(oceanMesh);

const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
window.addEventListener('pointermove', (event) => {
  pointer.tx = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.ty = (event.clientY / window.innerHeight) * 2 - 1;
});

function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', resize);

const startTime = performance.now();

function renderAt(now) {
  const elapsed = (now - startTime) * 0.001;
  const t = elapsed * WAVE_SPEED + 3.2;
  oceanUniforms.uTime.value = t;

  pointer.x += (pointer.tx - pointer.x) * 0.05;
  pointer.y += (pointer.ty - pointer.y) * 0.05;

  // Gentle ship-deck swell heave and look-around
  camera.position.set(
    Math.sin(elapsed * 0.35) * 2.4 + pointer.x * 2.2,
    CAMERA_HEIGHT + Math.sin(elapsed * 0.9) * 0.55 - pointer.y * 0.5,
    18
  );
  camera.lookAt(
    -4.5 + Math.sin(elapsed * 0.25) * 3.0 + pointer.x * 4.5,
    1.1 + Math.cos(elapsed * 0.7) * 0.35,
    -68
  );

  skyMesh.position.copy(camera.position);

  const waveH = (3.25 + Math.sin(elapsed * 1.15) * 0.38).toFixed(2);
  const period = (8.4 + Math.cos(elapsed * 0.65) * 0.4).toFixed(1);
  const deg = Math.round(292 + Math.sin(elapsed * 0.45) * 4);
  heightEl.textContent = `${waveH} M`;
  periodEl.textContent = `${period} S`;
  bearingEl.textContent = `${deg}° WNW`;

  renderer.render(scene, camera);
}

renderAt(performance.now());

function frame(now) {
  renderAt(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
