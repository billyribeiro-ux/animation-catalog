/**
 * Sculpted geometric 3D bust/totem periodically shearing along horizontal glitch bands in a
 * custom vertex shader, accented by chromatic scanline fringes along displaced slices.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SHEAR_AMPLITUDE = 0.56; // max horizontal displacement of sheared bands in world units
const BAND_DENSITY = 7.5; // number of horizontal glitch slices per vertical unit
const GLITCH_RATE = 4.6; // discrete band permutation cadence per second
const SWEEP_SPEED = 1.35; // vertical glitch wave traversal speed
const ROTATION_SPEED = 0.44; // slow sculptural turntable rotation in radians per second
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const shearOut = document.querySelector('[data-shear]');
const bandOut = document.querySelector('[data-band]');
const rotOut = document.querySelector('[data-rot]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(stage.clientWidth || window.innerWidth, stage.clientHeight || window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#08090d');

const camera = new THREE.PerspectiveCamera(
  35,
  (stage.clientWidth || window.innerWidth) / (stage.clientHeight || window.innerHeight),
  0.1,
  60
);
camera.position.set(-0.35, 0.5, 8.6);
camera.lookAt(0.25, 0.05, 0);

// Sculpt a stylized modernist geometric head/bust procedurally with dense horizontal rings
// so horizontal vertex shearing creates razor-sharp displaced bands.
function createSculptedHeadGeometry() {
  const geom = new THREE.SphereGeometry(1.0, 32, 64);
  const pos = geom.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const x = v.x;
    const y = v.y;
    const z = v.z;

    // Elongate cranium and taper the lower jaw cleanly toward the chin.
    const jawTaper = y < 0 ? 1.0 - Math.pow(-y, 1.35) * 0.36 : 1.0 - Math.pow(y, 2.2) * 0.14;
    let sx = x * 0.86 * jawTaper;
    let sy = y * 1.24 + 0.72;
    let sz = z * 0.96 * (y < -0.2 ? 1.0 - (-y - 0.2) * 0.26 : 1.0);

    // Flatten the side planes slightly for an architectural neo-classical silhouette.
    if (Math.abs(x) > 0.55) {
      sx *= 0.94;
    }

    // Front facial planes (z > 0): brow ridge, recessed eye sockets, geometric nose, cheekbones.
    if (z > 0.15) {
      const front = Math.pow(Math.max(0, z), 1.4);

      // Strong horizontal brow ridge.
      const brow = Math.exp(-Math.pow((y - 0.24) / 0.12, 2)) * Math.exp(-Math.pow(x / 0.62, 2));
      sz += brow * 0.14 * front;

      // Symmetrical recessed eye hollows.
      const eyeL = Math.exp(-Math.pow((x + 0.3) / 0.16, 2) - Math.pow((y - 0.08) / 0.11, 2));
      const eyeR = Math.exp(-Math.pow((x - 0.3) / 0.16, 2) - Math.pow((y - 0.08) / 0.11, 2));
      sz -= (eyeL + eyeR) * 0.18 * front;

      // Sharp vertical totemic nose bridge.
      const noseX = Math.exp(-Math.pow(x / 0.11, 2));
      const noseY = y > -0.22 && y < 0.26 ? Math.sin(((y + 0.22) / 0.48) * Math.PI) : 0;
      const noseSlope = Math.max(0, 0.26 - y) * 1.45;
      sz += noseX * noseY * (0.14 + noseSlope * 0.16) * front;

      // Chiseled cheekbones.
      const cheekL = Math.exp(-Math.pow((x + 0.42) / 0.19, 2) - Math.pow((y + 0.12) / 0.16, 2));
      const cheekR = Math.exp(-Math.pow((x - 0.42) / 0.19, 2) - Math.pow((y + 0.12) / 0.16, 2));
      sz += (cheekL + cheekR) * 0.11 * front;
      sx += Math.sign(x) * (cheekL + cheekR) * 0.05;

      // Minimalist sculpted mouth ledge & strong chin.
      const mouth = Math.exp(-Math.pow(x / 0.24, 2) - Math.pow((y + 0.42) / 0.07, 2));
      sz += mouth * 0.07 * front;
      const chin = Math.exp(-Math.pow(x / 0.22, 2) - Math.pow((y + 0.72) / 0.16, 2));
      sz += chin * 0.13 * front;
    }

    pos.setXYZ(i, sx, sy, sz);
  }

  const faceted = geom.toNonIndexed();
  faceted.computeVertexNormals();
  return faceted;
}

// Sculpted neck, shoulders, and stepped architectural pedestal via LatheGeometry.
function createBustPlinthGeometry() {
  const profile = [
    new THREE.Vector2(0.01, -2.05),
    new THREE.Vector2(1.18, -2.05),
    new THREE.Vector2(1.18, -1.78),
    new THREE.Vector2(0.96, -1.78),
    new THREE.Vector2(0.96, -1.52),
    new THREE.Vector2(1.36, -1.28),
    new THREE.Vector2(1.42, -0.92),
    new THREE.Vector2(1.12, -0.68),
    new THREE.Vector2(0.52, -0.52),
    new THREE.Vector2(0.46, -0.18),
    new THREE.Vector2(0.5, 0.14),
    new THREE.Vector2(0.01, 0.14),
  ];
  const lathe = new THREE.LatheGeometry(profile, 28);
  // Subtle front-to-back shoulder compression so the torso reads heroically in 3/4 view.
  const pos = lathe.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y > -1.55 && y < -0.5) {
      pos.setZ(i, pos.getZ(i) * 0.66);
      pos.setX(i, pos.getX(i) * 1.12);
    }
  }
  const faceted = lathe.toNonIndexed();
  faceted.computeVertexNormals();
  return faceted;
}

// Architectural crown crest and temple flanges giving the head a cyber-totem silhouette.
function createCrestGeometry() {
  const geom = new THREE.BoxGeometry(0.14, 1.38, 0.92, 2, 28, 8);
  geom.translate(0, 1.62, -0.08);
  const faceted = geom.toNonIndexed();
  faceted.computeVertexNormals();
  return faceted;
}

function createHaloGeometry() {
  const geom = new THREE.TorusGeometry(1.78, 0.045, 10, 64);
  geom.translate(0, 0.62, -0.55);
  const faceted = geom.toNonIndexed();
  faceted.computeVertexNormals();
  return faceted;
}

const glitchUniforms = {
  uTime: { value: 0 },
  uShearAmp: { value: SHEAR_AMPLITUDE },
  uBandDensity: { value: BAND_DENSITY },
  uGlitchRate: { value: GLITCH_RATE },
  uSweepSpeed: { value: SWEEP_SPEED },
};

const glitchMaterial = new THREE.ShaderMaterial({
  uniforms: glitchUniforms,
  vertexShader: /* glsl */ `
    uniform float uTime;
    uniform float uShearAmp;
    uniform float uBandDensity;
    uniform float uGlitchRate;
    uniform float uSweepSpeed;

    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    varying float vShear;
    varying float vBandMask;
    varying float vLocalY;

    float hash11(float p) {
      p = fract(p * 0.1031);
      p *= p + 33.33;
      p *= p + p;
      return fract(p);
    }

    void main() {
      vec3 pos = position;
      vLocalY = pos.y;

      // Periodic glitch intensity burst paired with a continuously sweeping horizontal shear zone.
      float cycle = fract(uTime * 0.45 + 0.18);
      float burst = smoothstep(0.05, 0.16, cycle) * (1.0 - smoothstep(0.72, 0.92, cycle));
      float stepTick = floor(uTime * uGlitchRate);

      // Quantize Y into crisp horizontal bands of alternating thickness.
      float bandId = floor(pos.y * uBandDensity + sin(stepTick * 1.7) * 0.45);
      float bandRand = hash11(bandId * 13.7 + stepTick * 7.31);
      float fineBandId = floor(pos.y * (uBandDensity * 2.4));
      float fineRand = hash11(fineBandId * 19.3 + stepTick * 11.17);

      // Sweeping active fault line traveling across the bust vertically.
      float sweepY = sin(uTime * uSweepSpeed) * 1.45 + 0.15;
      float sweepZone = exp(-pow((pos.y - sweepY) * 3.4, 2.0));

      // Keep most bands intact so the sculpted face reads clearly while sharp slices tear sideways.
      float coarseGate = step(0.74, bandRand) * (0.45 + 0.55 * burst);
      float fineGate = step(0.84, fineRand) * (0.25 + 0.75 * sweepZone);

      float dirCoarse = (hash11(bandId * 5.1 + stepTick * 3.9) - 0.5) * 2.0;
      float dirFine = (hash11(fineBandId * 8.7 + stepTick * 2.3) - 0.5) * 2.0;

      float shearX = (coarseGate * dirCoarse * 0.92 + fineGate * dirFine * 0.58 + sweepZone * step(0.55, fineRand) * dirFine * 0.42) * uShearAmp;
      float shearZ = (coarseGate * dirFine * 0.2) * uShearAmp;

      pos.x += shearX;
      pos.z += shearZ;

      vShear = shearX;
      vBandMask = clamp(abs(shearX) / max(uShearAmp * 0.38, 0.001), 0.0, 1.0);

      vec4 wp = modelMatrix * vec4(pos, 1.0);
      vWorldPos = wp.xyz;
      vWorldNormal = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;

    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    varying float vShear;
    varying float vBandMask;
    varying float vLocalY;

    void main() {
      vec3 N = normalize(vWorldNormal);
      vec3 V = normalize(cameraPosition - vWorldPos);

      // Dramatic sculptural studio lighting: cool alabaster key, cyan rim, crimson under-rim.
      vec3 keyDir = normalize(vec3(0.55, 0.72, 0.62));
      vec3 rimCyanDir = normalize(vec3(-0.85, 0.32, -0.35));
      vec3 rimHotDir = normalize(vec3(0.75, -0.35, -0.45));

      float diffKey = max(dot(N, keyDir), 0.0);
      float diffCyan = max(dot(N, rimCyanDir), 0.0);
      float diffHot = max(dot(N, rimHotDir), 0.0);

      vec3 H = normalize(keyDir + V);
      float spec = pow(max(dot(N, H), 0.0), 34.0);
      float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.8);

      // Chiseled dark stone-titanium base shading.
      vec3 baseMat = vec3(0.14, 0.155, 0.19);
      vec3 col = baseMat * (0.18 + 0.92 * diffKey);
      col += vec3(0.86, 0.89, 0.96) * spec * 0.68;
      col += vec3(0.16, 0.86, 1.0) * (diffCyan * 0.52 + fresnel * 0.44);
      col += vec3(1.0, 0.22, 0.36) * diffHot * 0.46;

      // Crisp horizontal scanlines + chromatic channel edge tinting inside sheared glitch bands.
      float scan = 0.5 + 0.5 * sin(vLocalY * 145.0 - uTime * 22.0);
      vec3 glitchTint = vShear >= 0.0 ? vec3(0.16, 0.94, 1.0) : vec3(1.0, 0.22, 0.40);
      col = mix(col, col * (0.55 + 0.55 * scan) + glitchTint * (0.34 + 0.58 * fresnel), vBandMask * 0.85);

      // Hot razor highlight along the slice boundary.
      float sliceEdge = smoothstep(0.35, 0.95, vBandMask) * (0.65 + 0.35 * scan);
      col += mix(glitchTint, vec3(1.0), 0.35) * sliceEdge * 0.48;

      col = col / (1.0 + col * 0.32);
      gl_FragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
    }
  `,
});

const bustGroup = new THREE.Group();
bustGroup.position.set(1.22, -0.05, 0);
bustGroup.add(new THREE.Mesh(createSculptedHeadGeometry(), glitchMaterial));
bustGroup.add(new THREE.Mesh(createBustPlinthGeometry(), glitchMaterial));
bustGroup.add(new THREE.Mesh(createCrestGeometry(), glitchMaterial));
bustGroup.add(new THREE.Mesh(createHaloGeometry(), glitchMaterial));
scene.add(bustGroup);

// Subtle dark radial architectural backdrop grid glow behind the totem.
const backdrop = new THREE.Mesh(
  new THREE.PlaneGeometry(18, 12),
  new THREE.ShaderMaterial({
    depthWrite: false,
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
        vec2 p = vUv - vec2(0.56, 0.52);
        float glow = exp(-dot(p, p) * 7.5);
        float scan = smoothstep(0.96, 1.0, sin(vUv.y * 190.0 + uTime * 4.0) * 0.5 + 0.5);
        vec3 col = vec3(0.031, 0.035, 0.051);
        col += vec3(0.04, 0.14, 0.22) * glow * 0.72;
        col += vec3(0.18, 0.04, 0.08) * exp(-dot(p - vec2(0.16, -0.1), p - vec2(0.16, -0.1)) * 10.0) * 0.55;
        col += vec3(0.06, 0.14, 0.18) * scan * glow * 0.35;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
backdrop.position.set(0, 0, -4.5);
scene.add(backdrop);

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
  smX += (ptrX - smX) * 0.06;
  smY += (ptrY - smY) * 0.06;

  // Offset initial time slightly so frame 0 opens on a striking poised 3/4 sculpt angle.
  const t = elapsed + 0.42;
  glitchUniforms.uTime.value = t;
  backdrop.material.uniforms.uTime.value = t;

  const angle = -0.38 + Math.sin(t * ROTATION_SPEED) * 0.62 + smX * 0.35;
  bustGroup.rotation.y = angle;
  bustGroup.rotation.x = Math.sin(t * 0.34) * 0.08 + smY * 0.14;

  const sweepY = Math.sin(t * SWEEP_SPEED) * 1.45 + 0.1;
  const peak = (SHEAR_AMPLITUDE * (0.48 + 0.52 * Math.abs(Math.sin(t * 2.1)))).toFixed(2);
  shearOut.textContent = `${peak} u`;
  bandOut.textContent = `Y ${sweepY >= 0 ? '+' : '-'}${Math.abs(sweepY).toFixed(2)}`;
  const deg = (((angle * 180) / Math.PI) % 360 + 360) % 360;
  rotOut.textContent = `${Math.round(deg).toString().padStart(3, '0')}°`;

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
});
