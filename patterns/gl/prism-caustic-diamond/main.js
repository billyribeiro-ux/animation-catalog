/**
 * Prism Caustic Diamond.
 *
 * A procedurally sculpted brilliant-cut diamond rotates gently above a dark mineral floor.
 * A custom dispersion GLSL shader drives chromatic internal facet reflections while the
 * floor shader projects rotating, overlapping spectral rainbow caustic rays synchronized
 * directly to the diamond's angle and facet count.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const ROTATION_SPEED = 0.82; // diamond rotation speed (rad/s)
const DISPERSION_SPREAD = 0.16; // angular RGB spectral separation in caustics & crystal
const CAUSTIC_INTENSITY = 0.92; // brightness of the rainbow caustics on the dark floor
const FACET_SIDES = 16; // radial symmetry around the brilliant-cut crown and pavilion
const FLOOR_CAUSTIC_RADIUS = 5.4; // outer radius of projected caustic rays on the floor
const DIAMOND_SCALE = 1.32; // world scale of the faceted crystal
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const angleEl = document.querySelector('[data-angle]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor('#05050a', 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 3.4, 8.6);
camera.lookAt(0, -0.35, 0);

const assembly = new THREE.Group();
scene.add(assembly);

/**
 * Procedurally constructs a sharp brilliant-cut diamond (table, crown, girdle, pavilion, culet)
 * with flat non-indexed faces so every facet catches crisp specular and chromatic flashes.
 */
function createBrilliantDiamond(sides) {
  const tableR = 0.62;
  const crownY = 0.56;
  const midCrownR = 0.9;
  const midCrownY = 0.34;
  const girdleR = 1.08;
  const girdleTopY = 0.08;
  const girdleBotY = -0.02;
  const midPavR = 0.62;
  const midPavY = -0.68;
  const culetY = -1.32;

  const verts = [];
  const pushTri = (a, b, c) => {
    verts.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };
  const ringPt = (r, y, idx, halfShift = 0) => {
    const a = ((idx + halfShift) / sides) * Math.PI * 2;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  };

  const centerTop = [0, crownY, 0];
  const culet = [0, culetY, 0];

  for (let i = 0; i < sides; i++) {
    const next = (i + 1) % sides;
    const t0 = ringPt(tableR, crownY, i);
    const t1 = ringPt(tableR, crownY, next);
    const mc0 = ringPt(midCrownR, midCrownY, i, 0.5);
    const mcPrev = ringPt(midCrownR, midCrownY, (i - 1 + sides) % sides, 0.5);
    const gt0 = ringPt(girdleR, girdleTopY, i);
    const gt1 = ringPt(girdleR, girdleTopY, next);
    const gb0 = ringPt(girdleR, girdleBotY, i);
    const gb1 = ringPt(girdleR, girdleBotY, next);
    const mp0 = ringPt(midPavR, midPavY, i, 0.5);
    const mpPrev = ringPt(midPavR, midPavY, (i - 1 + sides) % sides, 0.5);

    // Table polygon.
    pushTri(centerTop, t1, t0);
    // Star and bezel crown facets.
    pushTri(t0, t1, mc0);
    pushTri(t0, mc0, gt0);
    pushTri(t0, gt0, mcPrev);
    pushTri(mc0, gt1, gt0);
    // Thin girdle bevel.
    pushTri(gt0, gt1, gb1);
    pushTri(gt0, gb1, gb0);
    // Upper pavilion & lower pavilion facets converging to culet.
    pushTri(gb0, gb1, mp0);
    pushTri(gb0, mp0, mpPrev);
    pushTri(mpPrev, mp0, culet);
    pushTri(mp0, gb1, culet);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geom.computeVertexNormals();
  return geom;
}

// --- 1. Brilliant Diamond Dispersion Shader ---------------------------------------------------
const diamondMat = new THREE.ShaderMaterial({
  transparent: true,
  side: THREE.DoubleSide,
  uniforms: {
    uTime: { value: 0 },
    uDispersion: { value: DISPERSION_SPREAD },
    uLightDir: { value: new THREE.Vector3(0.45, 0.85, 0.55).normalize() },
  },
  vertexShader: /* glsl */ `
    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    varying vec3 vLocalPos;
    void main() {
      vLocalPos = position;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      vWorldNormal = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform float uDispersion;
    uniform vec3 uLightDir;

    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    varying vec3 vLocalPos;

    vec3 spectralHue(float x) {
      vec3 c = 0.5 + 0.5 * cos(6.283185 * (x + vec3(0.0, 0.33, 0.67)));
      return pow(c, vec3(1.2));
    }

    void main() {
      vec3 N = normalize(vWorldNormal);
      if (!gl_FrontFacing) N = -N;
      vec3 V = normalize(cameraPosition - vWorldPos);
      float ndotv = clamp(dot(N, V), 0.0, 1.0);
      float fresnel = pow(1.0 - ndotv, 2.4);

      // Simulate internal total reflection across R, G, B refracted angles.
      vec3 R = reflect(-V, N);
      vec3 refrR = refract(-V, N, 1.0 / (2.417 - uDispersion * 0.45));
      vec3 refrG = refract(-V, N, 1.0 / 2.417);
      vec3 refrB = refract(-V, N, 1.0 / (2.417 + uDispersion * 0.45));

      float envR = pow(0.5 + 0.5 * sin(refrR.x * 9.0 + refrR.y * 7.0 + uTime * 0.8), 3.0);
      float envG = pow(0.5 + 0.5 * sin(refrG.x * 9.0 + refrG.y * 7.0 + uTime * 0.8 + 0.35), 3.0);
      float envB = pow(0.5 + 0.5 * sin(refrB.x * 9.0 + refrB.y * 7.0 + uTime * 0.8 + 0.7), 3.0);
      vec3 internalFire = vec3(envR, envG, envB);

      // Sharp directional fire glints per facet.
      vec3 H = normalize(uLightDir + V);
      float spec = pow(max(dot(N, H), 0.0), 72.0);
      vec3 L2 = normalize(vec3(-0.7, 0.45, 0.6));
      float spec2 = pow(max(dot(N, normalize(L2 + V)), 0.0), 40.0);

      float rainbowPhase = fract(dot(R, vec3(0.55, 0.4, 0.72)) * 1.4 + N.x * 0.7 + uTime * 0.12);
      vec3 prismFlash = spectralHue(rainbowPhase);

      // Keep upward-facing table facet crisp crystal-silver with subtle icy specular.
      float tableMask = smoothstep(0.82, 0.98, N.y);
      vec3 crystalBody = mix(vec3(0.08, 0.11, 0.19), vec3(0.76, 0.88, 1.0), fresnel * 0.78);
      vec3 col = crystalBody * 0.72;
      col += internalFire * (0.48 + 0.52 * (1.0 - ndotv)) * (1.0 - tableMask * 0.65);
      col += prismFlash * (pow(fresnel, 1.8) * 0.88 + spec2 * 0.95) * (1.0 - tableMask * 0.75);
      col += vec3(0.84, 0.93, 1.0) * tableMask * (0.28 + 0.35 * spec);
      col += vec3(1.0, 0.99, 1.0) * spec * 1.85;

      // Bright caustic reflection at the pavilion tip.
      float culetGlow = smoothstep(-0.6, -1.3, vLocalPos.y) * 0.45;
      col += prismFlash * culetGlow;

      gl_FragColor = vec4(col, 0.94);
    }
  `,
});

const diamondGeom = createBrilliantDiamond(FACET_SIDES);
const diamondGroup = new THREE.Group();
diamondGroup.position.set(0, 1.25, 0);
diamondGroup.scale.setScalar(DIAMOND_SCALE);

const diamondMesh = new THREE.Mesh(diamondGeom, diamondMat);
const diamondEdges = new THREE.LineSegments(
  new THREE.EdgesGeometry(diamondGeom, 10),
  new THREE.LineBasicMaterial({
    color: 0xdff4ff,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
  })
);
diamondGroup.add(diamondMesh, diamondEdges);
assembly.add(diamondGroup);

// --- 2. Dark Floor with Real-Time Shifting Spectral Rainbow Caustics --------------------------
const floorMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: {
    uTime: { value: 0 },
    uAngle: { value: 0 },
    uDispersion: { value: DISPERSION_SPREAD },
    uIntensity: { value: CAUSTIC_INTENSITY },
    uFacets: { value: FACET_SIDES * 0.5 },
    uRadius: { value: FLOOR_CAUSTIC_RADIUS },
  },
  vertexShader: /* glsl */ `
    varying vec3 vLocal;
    void main() {
      vLocal = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform float uAngle;
    uniform float uDispersion;
    uniform float uIntensity;
    uniform float uFacets;
    uniform float uRadius;

    varying vec3 vLocal;

    // Evaluates one sharp caustic fan field at a given angular & radial dispersion offset.
    float causticBand(vec2 p, float angleOffset, float radialShift) {
      float r = length(p);
      float a = atan(p.y, p.x);

      // Sharp refracted needle rays radiating from pavilion facets.
      float primary = sin((a - uAngle * 1.0 + angleOffset) * uFacets + sin(r * 2.4 - uTime * 1.2) * 0.35);
      primary = pow(max(0.0, primary * 0.5 + 0.5), 14.0);

      // Secondary counter-spinning internal reflection filaments.
      float secondary = sin((a + uAngle * 0.72 - angleOffset * 1.5) * (uFacets * 0.75) - r * 1.9);
      secondary = pow(max(0.0, secondary * 0.5 + 0.5), 12.0);

      // Delicate curved caustic focal rings where refracted beams cross on the dark floor.
      float ring1 = exp(-pow((r - (1.45 + radialShift + 0.22 * sin(a * 4.0 - uAngle * 2.0))) * 3.4, 2.0));
      float ring2 = exp(-pow((r - (2.75 + radialShift * 1.5 + 0.32 * cos(a * 3.0 + uAngle * 1.5))) * 2.4, 2.0));
      float ring3 = exp(-pow((r - (4.05 + radialShift * 1.9 + 0.42 * sin(a * 5.0 - uAngle))) * 1.85, 2.0));

      float beamReach = smoothstep(0.28, 1.05, r) * (1.0 - smoothstep(uRadius * 0.52, uRadius, r));
      float rayField = (primary * (0.38 + ring1 * 1.35 + ring2 * 1.05) + secondary * (ring2 * 0.95 + ring3 * 0.85)) * beamReach;

      // Focused jewel-like glint pool right beneath the culet.
      float centerFocus = exp(-r * r * (2.6 - radialShift * 0.4)) * (0.45 + 0.55 * pow(0.5 + 0.5 * sin(a * 6.0 - uAngle * 2.0 + angleOffset * 5.0), 3.0));
      return rayField + centerFocus * 0.55;
    }

    void main() {
      vec2 p = vLocal.xz;
      float r = length(p);
      float radialFade = 1.0 - smoothstep(uRadius * 0.55, uRadius, r);
      if (radialFade <= 0.001) discard;

      // Sample 5 spectral channels (red, amber, green, cyan, violet) at displaced angles/radii.
      float cRed    = causticBand(p, -uDispersion * 1.65, -0.24);
      float cOrange = causticBand(p, -uDispersion * 0.82, -0.11);
      float cGreen  = causticBand(p,  0.0,                 0.0);
      float cCyan   = causticBand(p,  uDispersion * 0.85,  0.12);
      float cViolet = causticBand(p,  uDispersion * 1.72,  0.25);

      vec3 spectral =
        vec3(1.0, 0.14, 0.24) * cRed +
        vec3(1.0, 0.62, 0.08) * cOrange * 0.72 +
        vec3(0.18, 0.98, 0.46) * cGreen * 0.68 +
        vec3(0.12, 0.86, 1.0) * cCyan * 0.88 +
        vec3(0.62, 0.22, 1.0) * cViolet * 0.95;

      // Dark obsidian-slate studio floor with subtle specular sheen so caustics pop with vivid color.
      float mineralGrain = 0.92 + 0.08 * sin(p.x * 18.0) * cos(p.y * 18.0);
      vec3 floorBase = vec3(0.025, 0.028, 0.048) * exp(-r * r * 0.14);
      vec3 rawCol = floorBase + spectral * uIntensity * mineralGrain;

      // Crisp small specular core only at tight overlap points; compress highlights to preserve rich color.
      float whiteCore = min(cRed, min(cGreen, cCyan));
      rawCol += vec3(0.85, 0.92, 1.0) * whiteCore * 0.45;
      vec3 col = rawCol / (1.0 + rawCol * 0.52);

      gl_FragColor = vec4(col, radialFade);
    }
  `,
});

const floorGeom = new THREE.PlaneGeometry(FLOOR_CAUSTIC_RADIUS * 2.1, FLOOR_CAUSTIC_RADIUS * 2.1);
floorGeom.rotateX(-Math.PI / 2);
const floorMesh = new THREE.Mesh(floorGeom, floorMat);
floorMesh.position.y = -0.95;
assembly.add(floorMesh);

// --- 3. Floating Spectral Sparkle Motes -------------------------------------------------------
const SPARK_COUNT = 260;
const sparkGeom = new THREE.BufferGeometry();
const sparkPos = new Float32Array(SPARK_COUNT * 3);
const sparkSeed = new Float32Array(SPARK_COUNT * 2);
let rng = 55109;
const nextR = () => {
  rng = (rng * 16807) % 2147483647;
  return (rng - 1) / 2147483646;
};
for (let i = 0; i < SPARK_COUNT; i++) {
  const a = nextR() * Math.PI * 2;
  const rad = 0.7 + nextR() * 4.6;
  sparkPos[i * 3] = Math.cos(a) * rad;
  sparkPos[i * 3 + 1] = -0.85 + nextR() * 3.6;
  sparkPos[i * 3 + 2] = Math.sin(a) * rad;
  sparkSeed[i * 2] = nextR();
  sparkSeed[i * 2 + 1] = nextR();
}
sparkGeom.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
sparkGeom.setAttribute('aSeed', new THREE.BufferAttribute(sparkSeed, 2));

const sparkMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: {
    uTime: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.5) },
  },
  vertexShader: /* glsl */ `
    attribute vec2 aSeed;
    uniform float uTime;
    uniform float uPixelRatio;
    varying float vHue;
    varying float vAlpha;
    void main() {
      vec3 p = position;
      float spin = uTime * 0.22 + aSeed.x * 6.283;
      p.y += sin(uTime * 0.9 + aSeed.y * 12.0) * 0.15;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      vHue = fract(aSeed.x + uTime * 0.08);
      vAlpha = 0.25 + 0.75 * pow(0.5 + 0.5 * sin(uTime * 3.6 + spin * 3.0), 3.0);
      gl_PointSize = (6.0 + 9.0 * aSeed.y) * uPixelRatio / max(-mv.z, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vHue;
    varying float vAlpha;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      if (d > 0.5) discard;
      float soft = pow(1.0 - d * 2.0, 2.4);
      vec3 rainbow = 0.55 + 0.45 * cos(6.283185 * (vHue + vec3(0.0, 0.33, 0.67)));
      gl_FragColor = vec4(rainbow * soft * 1.2, soft * vAlpha * 0.78);
    }
  `,
});
assembly.add(new THREE.Points(sparkGeom, sparkMat));

// --- Pointer Light Shift & Responsive Framing -------------------------------------------------
const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
window.addEventListener('pointermove', (event) => {
  pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
});

function resize() {
  const aspect = window.innerWidth / window.innerHeight;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  assembly.position.x = aspect > 1.2 ? 1.65 : 0;
  assembly.position.y = aspect > 1.2 ? -0.1 : -0.25;
}
resize();

const startSec = performance.now() / 1000;

function renderFrame(t) {
  pointer.sx += (pointer.x - pointer.sx) * 0.06;
  pointer.sy += (pointer.y - pointer.sy) * 0.06;

  const angle = t * ROTATION_SPEED;
  diamondGroup.rotation.y = angle;
  diamondGroup.rotation.z = Math.sin(t * 0.9) * 0.14 + pointer.sx * 0.16;
  diamondGroup.rotation.x = Math.cos(t * 0.75) * 0.11 + pointer.sy * 0.14;
  diamondGroup.position.y = 1.22 + Math.sin(t * 1.4) * 0.16;

  diamondMat.uniforms.uTime.value = t;
  diamondMat.uniforms.uLightDir.value
    .set(0.45 + pointer.sx * 0.35 + Math.sin(t * 0.6) * 0.25, 0.85, 0.55 + Math.cos(t * 0.6) * 0.25)
    .normalize();

  floorMat.uniforms.uTime.value = t;
  floorMat.uniforms.uAngle.value = angle;
  sparkMat.uniforms.uTime.value = t;

  const deg = String(Math.round(((angle * 180) / Math.PI) % 360)).padStart(3, '0');
  angleEl.textContent = `CROWN ${deg}°`;

  renderer.render(scene, camera);
}

renderFrame(0.45);

function tick() {
  renderFrame(performance.now() / 1000 - startSec + 0.45);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

window.addEventListener('resize', resize);
