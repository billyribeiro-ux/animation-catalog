/**
 * Procedural MatCap clay sculpture shader.
 *
 * Synthesizes a 512x512 studio terracotta-clay MatCap sphere entirely in JavaScript (key
 * softbox, warm wrap-diffuse subsurface tint, cool skylight rim and clay micro-pores), then
 * shades a smoothly displaced high-detail icosahedron with tangent-space recomputed normals
 * and crevice ambient occlusion.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const MATCAP_SIZE = 512; // resolution of the procedurally generated matcap texture
const DISPLACE_AMP = 0.34; // depth of sculpted organic folds and ridges
const DISPLACE_FREQ = 1.55; // spatial scale of the 3D sculptural noise field
const MORPH_SPEED = 0.52; // speed at which the clay folds continuously morph
const TURN_SPEED = 0.42; // turntable rotation speed in radians per second
const CREVICE_AO = 0.48; // ambient occlusion darkening inside sculpted valleys
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const swatchCanvas = document.querySelector('[data-swatch]');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(stage.clientWidth, stage.clientHeight);
renderer.setClearColor(0x000000, 0);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, stage.clientWidth / stage.clientHeight, 0.1, 30);
camera.position.set(0, 0.08, 7.2);

// Synthesize a high-res procedural sculptor's terracotta clay matcap texture.
function buildProceduralClayMatcap(size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const data = img.data;

  const norm3 = (x, y, z) => {
    const l = Math.hypot(x, y, z) || 1;
    return [x / l, y / l, z / l];
  };
  const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  const keyDir = norm3(-0.52, 0.68, 0.52); // main studio softbox upper-left
  const fillDir = norm3(0.74, -0.18, 0.65); // warm studio bounce card right
  const rimDir = norm3(0.28, 0.72, -0.63); // cool overhead backlight rim
  const viewDir = [0, 0, 1];

  const halfKey = norm3(keyDir[0] + viewDir[0], keyDir[1] + viewDir[1], keyDir[2] + viewDir[2]);
  const halfFill = norm3(fillDir[0] + viewDir[0], fillDir[1] + viewDir[1], fillDir[2] + viewDir[2]);

  for (let py = 0; py < size; py++) {
    const ny = 1 - ((py + 0.5) / size) * 2;
    for (let px = 0; px < size; px++) {
      const nx = ((px + 0.5) / size) * 2 - 1;
      const r2 = nx * nx + ny * ny;

      // Clamp normals outside unit circle onto sphere silhouette so bilinear filtering stays clean.
      let sx = nx;
      let sy = ny;
      let sz = 0;
      if (r2 < 1.0) {
        sz = Math.sqrt(1.0 - r2);
      } else {
        const inv = 1.0 / Math.sqrt(r2);
        sx *= inv;
        sy *= inv;
      }
      const N = [sx, sy, sz];

      // Wrap diffuse simulates subsurface scattering in dense modeling clay.
      const ndotl = dot3(N, keyDir);
      const wrapKey = Math.max(0, (ndotl + 0.38) / 1.38);
      const sharpKey = Math.max(0, ndotl);
      const fill = Math.max(0, (dot3(N, fillDir) + 0.35) / 1.35);
      const rim = Math.max(0, dot3(N, rimDir));
      const fresnel = Math.pow(1.0 - Math.max(0, sz), 3.0);

      // Soft satin clay specular (sculptor's waxed terracotta).
      const specKey = Math.pow(Math.max(0, dot3(N, halfKey)), 22.0) * 0.28
                    + Math.pow(Math.max(0, dot3(N, halfKey)), 6.0) * 0.14;
      const specFill = Math.pow(Math.max(0, dot3(N, halfFill)), 10.0) * 0.08;

      // Warm terracotta clay base palette + subtle warm terminator glow.
      const terminator = Math.exp(-Math.pow((ndotl - 0.05) * 3.4, 2.0)) * 0.18;
      const hemi = 0.5 + 0.5 * sy;

      let r = 0.14 + hemi * 0.08 + wrapKey * 0.56 + sharpKey * 0.14 + fill * 0.19 + terminator * 0.42 + specKey * 0.95 + specFill * 0.65 + fresnel * (0.14 + rim * 0.26);
      let g = 0.07 + hemi * 0.05 + wrapKey * 0.31 + sharpKey * 0.08 + fill * 0.12 + terminator * 0.16 + specKey * 0.80 + specFill * 0.52 + fresnel * (0.13 + rim * 0.28);
      let b = 0.055 + hemi * 0.045 + wrapKey * 0.21 + sharpKey * 0.06 + fill * 0.09 + terminator * 0.06 + specKey * 0.68 + specFill * 0.44 + fresnel * (0.16 + rim * 0.34);

      // Subtle fine ceramic micro-grain.
      const grain = (Math.sin(px * 12.9898 + py * 78.233) * 43758.5453) % 1;
      const micro = (Math.abs(grain) - 0.5) * 0.014;

      // Filmic soft shoulder + sRGB gamma.
      const tone = (v) => {
        const x = Math.max(0, v + micro);
        const mapped = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
        return Math.min(255, Math.max(0, Math.round(Math.pow(mapped, 1 / 2.2) * 255)));
      };

      const idx = (py * size + px) * 4;
      data[idx] = tone(r);
      data[idx + 1] = tone(g);
      data[idx + 2] = tone(b);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Copy a crisp preview into the HUD matcap swatch badge.
  const sctx = swatchCanvas.getContext('2d');
  sctx.drawImage(canvas, 0, 0, swatchCanvas.width, swatchCanvas.height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

const matcapTexture = buildProceduralClayMatcap(MATCAP_SIZE);

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uDisplaceAmp;
  uniform float uDisplaceFreq;

  varying vec3 vViewPos;
  varying vec3 vViewNormal;
  varying float vDisp;

  // Compact smooth 3D gradient-like value noise for organic sculptural displacement.
  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);

    float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

    return mix(
      mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
      mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
      f.z
    );
  }

  float sculptField(vec3 dir, float t) {
    vec3 p = dir * uDisplaceFreq;
    float n1 = noise3(p + vec3(t * 0.42, -t * 0.28, t * 0.34)) * 2.0 - 1.0;
    float n2 = noise3(p * 2.15 + vec3(-t * 0.35, t * 0.48, 2.3)) * 2.0 - 1.0;
    // Flowing carved ribbon folds characteristic of hand-modeled ceramic sculptures.
    float fold = sin(dir.y * 4.4 + n1 * 2.6 + dir.x * 2.2 + t * 0.65);
    float ridge = sin((dir.z * 3.8 - dir.x * 3.1) + n2 * 2.2 - t * 0.5) * 0.55;
    return (fold * 0.55 + ridge * 0.45 + n1 * 0.42 + n2 * 0.22);
  }

  vec3 displacedPoint(vec3 basePos, float t) {
    float radius = length(basePos);
    vec3 dir = basePos / max(radius, 1e-5);
    float h = sculptField(dir, t);
    // Subtle vertical sculptural elongation like a gallery monolith bust.
    vec3 shaped = dir * (radius + h * uDisplaceAmp);
    shaped.y *= 1.14;
    return shaped;
  }

  void main() {
    vec3 dir = normalize(position);
    float radius = length(position);
    float h = sculptField(dir, uTime);
    vDisp = h;

    vec3 p0 = displacedPoint(position, uTime);

    // Accurate tangent-space normal via finite differences on the displaced sphere.
    vec3 upRef = abs(dir.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    vec3 T = normalize(cross(upRef, dir));
    vec3 B = cross(dir, T);
    float eps = 0.014;

    vec3 pT = displacedPoint(normalize(dir + T * eps) * radius, uTime);
    vec3 pB = displacedPoint(normalize(dir + B * eps) * radius, uTime);
    vec3 calcN = normalize(cross(pT - p0, pB - p0));
    if (dot(calcN, dir) < 0.0) calcN = -calcN;

    vec4 mvPos = modelViewMatrix * vec4(p0, 1.0);
    vViewPos = mvPos.xyz;
    vViewNormal = normalize(normalMatrix * calcN);

    gl_Position = projectionMatrix * mvPos;
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;

  uniform sampler2D uMatcap;
  uniform float uCreviceAo;

  varying vec3 vViewPos;
  varying vec3 vViewNormal;
  varying float vDisp;

  void main() {
    // View-aligned spherical MatCap UV prevents perspective distortion near mesh silhouettes.
    vec3 viewDir = normalize(-vViewPos);
    vec3 N = normalize(vViewNormal);

    vec3 xAxis = normalize(vec3(viewDir.z, 0.0, -viewDir.x));
    vec3 yAxis = cross(viewDir, xAxis);
    vec2 mUv = vec2(dot(xAxis, N), dot(yAxis, N)) * 0.492 + 0.5;

    vec3 col = texture2D(uMatcap, mUv).rgb;

    // Darken deep sculpted valleys for convincing gallery crevice ambient occlusion.
    float ao = mix(1.0 - uCreviceAo, 1.04, smoothstep(-0.95, 0.85, vDisp));
    col *= ao;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const uniforms = {
  uMatcap: { value: matcapTexture },
  uTime: { value: 0 },
  uDisplaceAmp: { value: DISPLACE_AMP },
  uDisplaceFreq: { value: DISPLACE_FREQ },
  uCreviceAo: { value: CREVICE_AO },
};

const sculptGroup = new THREE.Group();
sculptGroup.position.set(0.82, 0.16, 0);
scene.add(sculptGroup);

// High-resolution icosahedron (~30.4k tris) gives smooth folds with zero polar seams.
const sculptGeo = new THREE.IcosahedronGeometry(1.26, 38);
const sculptMat = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms });
const sculptMesh = new THREE.Mesh(sculptGeo, sculptMat);
sculptGroup.add(sculptMesh);

// Warm soft museum plinth contact shadow below the floating sculpture.
const shadowCanvas = document.createElement('canvas');
shadowCanvas.width = 256;
shadowCanvas.height = 256;
const sctx = shadowCanvas.getContext('2d');
const sgrad = sctx.createRadialGradient(128, 128, 12, 128, 128, 116);
sgrad.addColorStop(0, 'rgba(68, 42, 28, 0.28)');
sgrad.addColorStop(0.55, 'rgba(68, 42, 28, 0.11)');
sgrad.addColorStop(1, 'rgba(68, 42, 28, 0)');
sctx.fillStyle = sgrad;
sctx.fillRect(0, 0, 256, 256);

const plinthShadow = new THREE.Mesh(
  new THREE.PlaneGeometry(3.4, 3.4),
  new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false }),
);
plinthShadow.rotation.x = -Math.PI / 2;
plinthShadow.position.set(0.82, -1.94, 0);
scene.add(plinthShadow);

const pointer = new THREE.Vector2(0, 0);
const pointerTarget = new THREE.Vector2(0, 0);
window.addEventListener('pointermove', (event) => {
  pointerTarget.x = (event.clientX / window.innerWidth - 0.5) * 2;
  pointerTarget.y = (0.5 - event.clientY / window.innerHeight) * 2;
});

function renderFrame(seconds) {
  pointer.lerp(pointerTarget, 0.06);
  uniforms.uTime.value = seconds * MORPH_SPEED;

  sculptMesh.rotation.y = seconds * TURN_SPEED + pointer.x * 0.45;
  sculptMesh.rotation.x = Math.sin(seconds * 0.48) * 0.18 - pointer.y * 0.28;
  sculptGroup.position.y = 0.08 + Math.sin(seconds * 1.1) * 0.09;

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
