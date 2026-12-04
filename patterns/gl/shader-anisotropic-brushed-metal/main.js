/**
 * Anisotropic brushed aluminum disc shader.
 *
 * Models a CNC-turned aluminum dial with concentric circular brush grooves using a custom
 * Ward anisotropic BRDF. Tight roughness along the concentric tangent and broad roughness
 * radially produce the signature twin bowtie specular lobes rotating across the metal face.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const ALPHA_T = 0.055; // specular roughness along the concentric brush grooves
const ALPHA_B = 0.44; // specular roughness perpendicular to the grooves (radial spread)
const GROOVE_DENSITY = 440.0; // concentric lathe groove frequency across the disc radius
const ORBIT_SPEED = 0.9; // radians per second of studio light rotation
const DIAL_SPIN = 0.35; // gentle rotation speed of the machined aluminum dial
const BASE_METAL = 0.78; // linear albedo brightness of machined aluminum
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const azimuthEl = document.querySelector('[data-azimuth]');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(stage.clientWidth, stage.clientHeight);
renderer.setClearColor(0x000000, 0);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, stage.clientWidth / stage.clientHeight, 0.1, 40);
camera.position.set(0.0, 2.95, 5.15);
camera.lookAt(0.35, -0.04, 0);

// Machined chamfered aluminum dial profile revolved via LatheGeometry.
function createDialGeometry() {
  const profile = [
    new THREE.Vector2(0.0, -0.26),
    new THREE.Vector2(1.88, -0.26),
    new THREE.Vector2(1.92, -0.22),
    new THREE.Vector2(1.92, 0.14),
    new THREE.Vector2(1.83, 0.24), // crisp top chamfer bevel
    new THREE.Vector2(1.75, 0.24),
    new THREE.Vector2(1.73, 0.215), // fine recessed outer track groove
    new THREE.Vector2(1.69, 0.215),
    new THREE.Vector2(1.67, 0.24),
    new THREE.Vector2(0.46, 0.24),
    new THREE.Vector2(0.42, 0.20), // recessed central spindle dish
    new THREE.Vector2(0.0, 0.185),
  ];
  const geo = new THREE.LatheGeometry(profile, 128);
  geo.computeVertexNormals();
  return geo;
}

const vertexShader = /* glsl */ `
  varying vec3 vLocalPos;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalNormal;
  varying vec3 vWorldXAxis;
  varying vec3 vWorldZAxis;

  void main() {
    vLocalPos = position;
    vLocalNormal = normalize(normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    mat3 m3 = mat3(modelMatrix);
    vWorldNormal = normalize(m3 * normal);
    vWorldXAxis = normalize(m3 * vec3(1.0, 0.0, 0.0));
    vWorldZAxis = normalize(m3 * vec3(0.0, 0.0, 1.0));
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;

  uniform vec3 uLight1Pos;
  uniform vec3 uLight2Pos;
  uniform float uAlphaT;
  uniform float uAlphaB;
  uniform float uGrooveDensity;
  uniform float uBaseMetal;

  varying vec3 vLocalPos;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalNormal;
  varying vec3 vWorldXAxis;
  varying vec3 vWorldZAxis;

  float hash11(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
  }

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  // Ward anisotropic specular term along orthonormal tangent T and bitangent B.
  float wardAniso(vec3 N, vec3 V, vec3 L, vec3 T, vec3 B, float aT, float aB) {
    float ndotl = max(dot(N, L), 0.0);
    float ndotv = max(dot(N, V), 0.002);
    if (ndotl <= 0.001) return 0.0;

    vec3 H = normalize(L + V);
    float ndoth = max(dot(N, H), 0.002);
    float ht = dot(H, T) / aT;
    float hb = dot(H, B) / aB;

    float exponent = -2.0 * (ht * ht + hb * hb) / (1.0 + ndoth);
    float denom = 12.56637 * aT * aB * sqrt(ndotl * ndotv);
    return exp(max(exponent, -30.0)) / max(denom, 0.01);
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);

    // Radial coordinates in the dial's local XZ plane.
    vec2 radialXZ = vLocalPos.xz;
    float r = length(radialXZ);
    float angle = atan(radialXZ.y, radialXZ.x);

    // Concentric brushed tangent in world space constructed from rotated local XZ axes.
    vec3 rawT = r > 0.0005 ? normalize(-radialXZ.y * vWorldXAxis + radialXZ.x * vWorldZAxis) : vWorldXAxis;
    // Project tangent onto surface plane so bevels and outer wall stay seamlessly brushed.
    vec3 T = normalize(rawT - N * dot(rawT, N));
    vec3 B = normalize(cross(N, T));

    // Fine concentric lathe-turning micro-grooves + subtle angular hairlines.
    float ringIdx = r * uGrooveDensity;
    float g1 = hash11(floor(ringIdx));
    float g2 = hash11(floor(ringIdx * 2.1 + 17.0));
    float grooveLine = mix(g1, g2, 0.45);
    float fineStreak = hash21(vec2(floor(ringIdx * 0.6), floor(angle * 18.0)));
    float brushTex = 0.84 + 0.16 * grooveLine + 0.05 * (fineStreak - 0.5);

    // Micro-normal ripple radially across lathe grooves catches extra sparkle near highlight peaks.
    float grooveSlope = (fract(ringIdx) - 0.5) * 0.065 * smoothstep(0.08, 0.25, r);
    vec3 Np = normalize(N + B * grooveSlope);

    // Subtle radial degree ticks etched near the chamfered rim.
    float tickZone = smoothstep(1.52, 1.54, r) * (1.0 - smoothstep(1.64, 1.66, r));
    float tickWave = abs(sin(angle * 36.0));
    float majorWave = abs(sin(angle * 6.0));
    float tickMask = tickZone * (smoothstep(0.96, 0.995, tickWave) * 0.45 + smoothstep(0.99, 0.999, majorWave) * 0.45);

    // Recessed matte orange machined position indicator dot at angle = 0.
    vec2 dotPos = radialXZ - vec2(1.26, 0.0);
    float dotDist = length(dotPos);
    float isIndicator = (1.0 - smoothstep(0.062, 0.072, dotDist)) * smoothstep(0.18, 0.22, vLocalPos.y);
    float indicatorRim = smoothstep(0.095, 0.072, dotDist) * smoothstep(0.055, 0.070, dotDist) * smoothstep(0.18, 0.22, vLocalPos.y);

    // Metallic brushed aluminum base albedo (cool silver-titanium tint).
    vec3 metalAlbedo = vec3(0.79, 0.81, 0.85) * uBaseMetal * brushTex;
    metalAlbedo *= 1.0 - tickMask * 0.48;
    // Slightly darker recessed outer groove & spindle edge AO.
    float grooveAo = 1.0 - 0.35 * smoothstep(0.24, 0.215, vLocalPos.y) * smoothstep(1.66, 1.69, r) * (1.0 - smoothstep(1.73, 1.76, r));
    float dishAo = mix(0.76, 1.0, smoothstep(0.38, 0.48, r));
    metalAlbedo *= grooveAo * dishAo;

    // Slight roughness modulation per brush ring gives metallic shimmer.
    float aT = uAlphaT * (0.85 + 0.35 * grooveLine);
    float aB = uAlphaB * (0.90 + 0.22 * g2);

    // Two orbiting studio lights (bright cool daylight key + subtle warm amber counter-light).
    vec3 L1 = normalize(uLight1Pos - vWorldPos);
    vec3 L2 = normalize(uLight2Pos - vWorldPos);
    vec3 L3 = normalize(vec3(0.0, 5.5, 2.2) - vWorldPos); // soft overhead studio dome

    float spec1 = wardAniso(Np, V, L1, T, B, aT, aB);
    float spec2 = wardAniso(Np, V, L2, T, B, aT * 1.15, aB * 1.1);
    float spec3 = wardAniso(Np, V, L3, T, B, aT * 2.2, aB * 1.4) * 0.28;

    float diff1 = max(dot(Np, L1), 0.0);
    float diff2 = max(dot(Np, L2), 0.0);
    float fresnel = 0.25 + 0.75 * pow(1.0 - max(dot(Np, V), 0.0), 4.0);

    // Crisp rim highlight on the top chamfer bevel.
    float bevelMask = smoothstep(0.15, 0.75, 1.0 - abs(vLocalNormal.y)) * smoothstep(0.12, 0.24, vLocalPos.y);

    vec3 keyColor = vec3(0.98, 0.99, 1.04) * 1.45;
    vec3 warmColor = vec3(1.06, 0.84, 0.68) * 0.85;
    vec3 domeColor = vec3(0.68, 0.74, 0.86) * 0.45;

    // Anisotropic reflection environment gradient for dark anodized depth between bowtie lobes.
    vec3 R = reflect(-V, Np);
    float envGrad = smoothstep(-0.4, 0.85, R.y);
    vec3 ambient = metalAlbedo * mix(vec3(0.09, 0.10, 0.12), vec3(0.28, 0.30, 0.35), envGrad);

    vec3 col = ambient
             + metalAlbedo * (diff1 * keyColor * 0.18 + diff2 * warmColor * 0.12)
             + metalAlbedo * (spec1 * keyColor * 1.25 + spec2 * warmColor * 0.95 + spec3 * domeColor) * (0.65 + 0.55 * fresnel)
             + vec3(0.95, 0.97, 1.0) * bevelMask * (0.28 + 0.65 * pow(max(dot(N, normalize(L1 + V)), 0.0), 22.0));

    // Matte burnt-orange anodized indicator pip.
    vec3 indicatorCol = vec3(0.98, 0.30, 0.09) * (0.45 + 0.65 * diff1 + 0.25 * diff2);
    col = mix(col, indicatorCol, isIndicator);
    col *= 1.0 - indicatorRim * 0.35;

    // Filmic ACES rolloff + gamma so blazing brushed metal highlights stay silky and crisp.
    col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
    col = pow(max(col, vec3(0.0)), vec3(1.0 / 2.2));

    gl_FragColor = vec4(col, 1.0);
  }
`;

const uniforms = {
  uLight1Pos: { value: new THREE.Vector3(4.2, 4.4, 3.0) },
  uLight2Pos: { value: new THREE.Vector3(-4.0, 3.4, -2.6) },
  uAlphaT: { value: ALPHA_T },
  uAlphaB: { value: ALPHA_B },
  uGrooveDensity: { value: GROOVE_DENSITY },
  uBaseMetal: { value: BASE_METAL },
};

const dialGroup = new THREE.Group();
dialGroup.position.set(0.88, -0.04, 0);
dialGroup.rotation.x = 0.34;
scene.add(dialGroup);

const dialMesh = new THREE.Mesh(
  createDialGeometry(),
  new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms }),
);
dialGroup.add(dialMesh);

// Subtle brushed chassis recess ring & contact shadow under the aluminum dial.
const shadowCanvas = document.createElement('canvas');
shadowCanvas.width = 256;
shadowCanvas.height = 256;
const sctx = shadowCanvas.getContext('2d');
const grad = sctx.createRadialGradient(128, 128, 72, 128, 128, 122);
grad.addColorStop(0, 'rgba(4, 5, 7, 0.85)');
grad.addColorStop(0.7, 'rgba(4, 5, 7, 0.48)');
grad.addColorStop(1, 'rgba(4, 5, 7, 0)');
sctx.fillStyle = grad;
sctx.fillRect(0, 0, 256, 256);

const baseShadow = new THREE.Mesh(
  new THREE.PlaneGeometry(5.2, 5.2),
  new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false }),
);
baseShadow.rotation.x = -Math.PI / 2;
baseShadow.position.y = -0.28;
dialGroup.add(baseShadow);

let pointerOffset = 0;
let pointerOffsetTarget = 0;
window.addEventListener('pointermove', (event) => {
  pointerOffsetTarget = ((event.clientX / window.innerWidth) - 0.5) * 1.4;
});

function renderFrame(seconds) {
  pointerOffset += (pointerOffsetTarget - pointerOffset) * 0.08;
  const az = seconds * ORBIT_SPEED + pointerOffset + 0.45;

  uniforms.uLight1Pos.value.set(Math.cos(az) * 5.2, 4.2, Math.sin(az) * 5.2);
  uniforms.uLight2Pos.value.set(Math.cos(az + Math.PI * 0.88) * 4.8, 3.2, Math.sin(az + Math.PI * 0.88) * 4.8);

  dialMesh.rotation.y = seconds * DIAL_SPIN;

  const deg = (((az * 180) / Math.PI) % 360 + 360) % 360;
  azimuthEl.textContent = `${String(Math.round(deg)).padStart(3, '0')}°`;

  renderer.render(scene, camera);
}

renderFrame(0);

const startMs = performance.now();
renderer.setAnimationLoop(() => {
  renderFrame((performance.now() - startMs) * 0.001);
});

window.addEventListener('resize', () => {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
});
