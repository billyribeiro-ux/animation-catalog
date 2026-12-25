import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const canvas = document.getElementById('glCanvas');
const angleVal = document.getElementById('angleVal');
const transVal = document.getElementById('transVal');
const peelVal = document.getElementById('peelVal');
const stateChip = document.getElementById('stateChip');
const scrollHint = document.getElementById('scrollHint');
const curvePath = document.getElementById('curvePath');
const curveActive = document.getElementById('curveActive');
const curveDot = document.getElementById('curveDot');
const subtitle = document.getElementById('subtitle');

// Build Malus's law SVG curve once
function buildMalusCurve() {
  const pts = [];
  for (let i = 0; i <= 48; i++) {
    const t = i / 48;
    const rad = t * (Math.PI / 2);
    const x = 10 + t * 220;
    const y = 58 - Math.cos(rad) * Math.cos(rad) * 48;
    pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  const d = pts.join(' ');
  curvePath.setAttribute('d', d);
  curveActive.setAttribute('d', d);
}
buildMalusCurve();

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight, false);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 40);
camera.position.set(0.0, 0.0, 7.95);

// Shift optical bench right of the left editorial rail
const bench = new THREE.Group();
bench.position.set(0.86, 0.0, 0.0);
scene.add(bench);

const loader = new THREE.TextureLoader();
const photoTex = loader.load('/assets/abstract-07.jpg', () => {
  updateScene(proxy.p);
});
photoTex.colorSpace = THREE.SRGBColorSpace;
photoTex.minFilter = THREE.LinearFilter;
photoTex.magFilter = THREE.LinearFilter;

// Dimensions in world units (panel sized generously inside protractor ring so no numeral clips!)
const PANEL_W = 2.52;
const PANEL_H = 1.80;
const SHEET_W = 2.64;
const SHEET_H = 1.92;

// ---- 1. Precision Protractor Dial (canvas texture behind panel) ----
function makeProtractorTexture() {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  // Outer etched ring
  ctx.strokeStyle = 'rgba(244, 241, 234, 0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 430, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(244, 241, 234, 0.08)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 396, 0, Math.PI * 2);
  ctx.stroke();

  // Crosshair axis hairlines extending out
  ctx.strokeStyle = 'rgba(244, 241, 234, 0.08)';
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.moveTo(cx - 462, cy);
  ctx.lineTo(cx + 462, cy);
  ctx.moveTo(cx, cy - 462);
  ctx.lineTo(cx, cy + 462);
  ctx.stroke();
  ctx.setLineDash([]);

  // Tick marks every 5 degrees (0° at top 12 o'clock, increasing CCW to match sheet rotation!)
  for (let deg = 0; deg < 360; deg += 5) {
    const rad = -Math.PI / 2 - (deg * Math.PI) / 180;
    const isMajor = deg % 45 === 0;
    const isMid = deg % 15 === 0;
    const rOuter = 430;
    const rInner = isMajor ? 400 : isMid ? 412 : 420;

    ctx.strokeStyle = isMajor ? 'rgba(255, 130, 80, 0.78)' : isMid ? 'rgba(244, 241, 234, 0.44)' : 'rgba(244, 241, 234, 0.2)';
    ctx.lineWidth = isMajor ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * rInner, cy + Math.sin(rad) * rInner);
    ctx.lineTo(cx + Math.cos(rad) * rOuter, cy + Math.sin(rad) * rOuter);
    ctx.stroke();

    if (deg % 30 === 0 || deg === 45 || deg === 135 || deg === 225 || deg === 315) {
      const tx = cx + Math.cos(rad) * 470;
      const ty = cy + Math.sin(rad) * 470;
      ctx.save();
      ctx.translate(tx, ty);
      ctx.font = '600 20px "Inter Var", sans-serif';
      ctx.fillStyle = deg === 0 || deg === 90 ? 'rgba(255, 170, 128, 0.96)' : 'rgba(244, 241, 234, 0.56)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${deg}°`, 0, 0);
      ctx.restore();
    }
  }

  // Subtle top alignment indicator diamond at 0°
  ctx.fillStyle = '#ff5a1f';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 442);
  ctx.lineTo(cx - 8, cy - 428);
  ctx.lineTo(cx + 8, cy - 428);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const dialMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(4.48, 4.48),
  new THREE.MeshBasicMaterial({ map: makeProtractorTexture(), transparent: true, depthWrite: false })
);
dialMesh.position.z = -0.14;
bench.add(dialMesh);

// Rotating hairline indicator needle tied to polarizer angle
const needleMat = new THREE.MeshBasicMaterial({ color: 0xff5a1f, transparent: true, opacity: 0.92 });
const needleGeo = new THREE.PlaneGeometry(0.036, 0.22);
const needle = new THREE.Mesh(needleGeo, needleMat);
needle.position.set(0, 1.88, -0.12);
const needlePivot = new THREE.Group();
needlePivot.add(needle);
bench.add(needlePivot);

// ---- 2. Machined Anodized Aluminum LCD Frame ----
const bezelGroup = new THREE.Group();
bench.add(bezelGroup);

const frameMat = new THREE.MeshStandardMaterial({
  color: 0x262a33,
  metalness: 0.35,
  roughness: 0.42,
});
const frameMesh = new THREE.Mesh(new THREE.BoxGeometry(PANEL_W + 0.28, PANEL_H + 0.28, 0.14), frameMat);
frameMesh.position.z = -0.075;
bezelGroup.add(frameMesh);

// Inner recessed dark lip
const lipMat = new THREE.MeshStandardMaterial({ color: 0x0b0c10, metalness: 0.15, roughness: 0.65 });
const lipMesh = new THREE.Mesh(new THREE.PlaneGeometry(PANEL_W + 0.08, PANEL_H + 0.08), lipMat);
lipMesh.position.z = -0.002;
bezelGroup.add(lipMesh);

// Corner stainless socket screws
const screwMat = new THREE.MeshStandardMaterial({ color: 0x9aa0ad, metalness: 0.45, roughness: 0.3 });
const screwGeo = new THREE.CylinderGeometry(0.034, 0.034, 0.02, 16);
screwGeo.rotateX(Math.PI / 2);
[
  [-1, 1],
  [1, 1],
  [-1, -1],
  [1, -1],
].forEach(([sx, sy]) => {
  const s = new THREE.Mesh(screwGeo, screwMat);
  s.position.set(sx * (PANEL_W / 2 + 0.085), sy * (PANEL_H / 2 + 0.085), 0.003);
  bezelGroup.add(s);
});

// Studio lights for bezel & specular cues
const amb = new THREE.AmbientLight(0xd8dfe8, 0.9);
scene.add(amb);
const keyLight = new THREE.DirectionalLight(0xffffff, 1.45);
keyLight.position.set(3.2, 4.0, 5.5);
scene.add(keyLight);
const rimLight = new THREE.DirectionalLight(0x88aadd, 0.65);
rimLight.position.set(-4.0, -2.5, 3.0);
scene.add(rimLight);

// ---- 3. Stationary Backlit LCD Panel (outputs full vivid image!) ----
const sharedUniforms = {
  uPhoto: { value: photoTex },
  uAngle: { value: 0.0 },
  uPeel: { value: 0.0 },
  uPanelSize: { value: new THREE.Vector2(PANEL_W, PANEL_H) },
  uSheetSize: { value: new THREE.Vector2(SHEET_W, SHEET_H) },
  uImgAspect: { value: 1600 / 1000 },
  uTime: { value: 0.0 },
};

const panelMat = new THREE.ShaderMaterial({
  uniforms: sharedUniforms,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    varying vec2 vLocalPos;
    void main() {
      vUv = uv;
      vLocalPos = position.xy;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    uniform sampler2D uPhoto;
    uniform vec2 uPanelSize;
    uniform float uImgAspect;
    uniform float uPeel;
    uniform float uAngle;

    varying vec2 vUv;
    varying vec2 vLocalPos;

    vec2 coverUv(vec2 uv, float targetAspect, float imgAspect) {
      vec2 o = uv;
      if (targetAspect > imgAspect) {
        float s = imgAspect / targetAspect;
        o.y = (uv.y - 0.5) * s + 0.5;
      } else {
        float s = targetAspect / imgAspect;
        o.x = (uv.x - 0.5) * s + 0.5;
      }
      return o;
    }

    void main() {
      float pAspect = uPanelSize.x / uPanelSize.y;
      vec2 uv = coverUv(vUv, pAspect, uImgAspect);
      vec3 col = texture2D(uPhoto, clamp(uv, 0.0, 1.0)).rgb;

      // Subtle LCD pixel sub-grid structure
      vec2 cell = fract(vUv * vec2(220.0, 156.0));
      float grid = 0.94 + 0.06 * smoothstep(0.0, 0.16, cell.x) * smoothstep(0.0, 0.16, cell.y);
      col *= grid;

      // Slight backlit luminance boost so revealed corner glows vibrantly
      col = mix(col, pow(max(col, vec3(0.001)), vec3(0.92)) * 1.08, 0.35);

      // Soft cast shadow from the curled polarizer corner onto the revealed bright LCD
      if (uPeel > 0.01) {
        float ca = cos(-uAngle);
        float sa = sin(-uAngle);
        vec2 sl = vec2(vLocalPos.x * ca - vLocalPos.y * sa, vLocalPos.x * sa + vLocalPos.y * ca);
        vec2 corner = vec2(1.32, -0.96);
        vec2 dir = normalize(vec2(-1.0, 1.0));
        float distIn = dot(sl - corner, dir);
        float foldPos = mix(0.0, 1.54, uPeel);
        float shadowBand = smoothstep(foldPos - 0.34, foldPos + 0.02, distIn) * (1.0 - smoothstep(foldPos + 0.02, foldPos + 0.24, distIn));
        col *= 1.0 - shadowBand * 0.42 * uPeel;
      }

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
});

const panelMesh = new THREE.Mesh(new THREE.PlaneGeometry(PANEL_W, PANEL_H), panelMat);
panelMesh.position.z = 0.002;
bench.add(panelMesh);

// ---- 4. Physical Curved Polarizer Film Sheet (64x48 subdivided!) ----
const segX = 64;
const segY = 48;
const sheetGeo = new THREE.PlaneGeometry(SHEET_W, SHEET_H, segX, segY);
const basePos = Float32Array.from(sheetGeo.attributes.position.array);

// Helper: deform local polarizer sheet geometry for realistic cylindrical corner peel
function updateSheetGeometry(peel) {
  const posAttr = sheetGeo.attributes.position;
  const arr = posAttr.array;

  // Local corner (SHEET_W/2, -SHEET_H/2) maps to WORLD upper-right when rotated CCW +90°!
  const cx = SHEET_W * 0.5;
  const cy = -SHEET_H * 0.5;
  // Inward normal pointing diagonally toward sheet center
  const nx = -Math.SQRT1_2;
  const ny = Math.SQRT1_2;

  const foldDist = peel * 1.56; // how far peel line sweeps inward from corner
  const radius = 0.36 + (1.0 - peel) * 0.18;

  for (let i = 0; i < posAttr.count; i++) {
    const idx = i * 3;
    const lx = basePos[idx];
    const ly = basePos[idx + 1];

    if (peel <= 0.001) {
      arr[idx] = lx;
      arr[idx + 1] = ly;
      arr[idx + 2] = 0.028;
      continue;
    }

    const dx = lx - cx;
    const dy = ly - cy;
    const distIn = dx * nx + dy * ny;
    const s = foldDist - distIn;

    if (s <= 0) {
      arr[idx] = lx;
      arr[idx + 1] = ly;
      arr[idx + 2] = 0.028;
    } else {
      // Cylindrical inextensible roll curl upward toward viewer (+Z)
      const theta = Math.min(s / radius, 2.25);
      const liftZ = radius * (1.0 - Math.cos(theta)) + Math.max(0, s - radius * 2.25) * Math.sin(2.25);
      const pull = s - radius * Math.sin(theta) - Math.max(0, s - radius * 2.25) * Math.cos(2.25);
      arr[idx] = lx + nx * pull;
      arr[idx + 1] = ly + ny * pull;
      arr[idx + 2] = 0.028 + liftZ;
    }
  }

  posAttr.needsUpdate = true;
  sheetGeo.computeVertexNormals();
}

const sheetMat = new THREE.ShaderMaterial({
  uniforms: sharedUniforms,
  transparent: true,
  side: THREE.DoubleSide,
  depthWrite: true,
  vertexShader: /* glsl */ `
    varying vec2 vLocalUv;
    varying vec3 vNormalWorld;
    varying vec3 vWorldPos;
    varying float vLift;
    varying vec2 vSheetLocal;

    void main() {
      vLocalUv = uv;
      vLift = position.z - 0.028;
      vSheetLocal = position.xy;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      vNormalWorld = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    uniform sampler2D uPhoto;
    uniform float uAngle;
    uniform float uPeel;
    uniform vec2 uPanelSize;
    uniform vec2 uSheetSize;
    uniform float uImgAspect;

    varying vec2 vLocalUv;
    varying vec3 vNormalWorld;
    varying vec3 vWorldPos;
    varying float vLift;
    varying vec2 vSheetLocal;

    vec2 coverUv(vec2 uv, float targetAspect, float imgAspect) {
      vec2 o = uv;
      if (targetAspect > imgAspect) {
        float s = imgAspect / targetAspect;
        o.y = (uv.y - 0.5) * s + 0.5;
      } else {
        float s = targetAspect / imgAspect;
        o.x = (uv.x - 0.5) * s + 0.5;
      }
      return o;
    }

    void main() {
      // Map fragment back into stationary bench coordinates (bench.position.x = 0.86)
      vec2 benchXY = vWorldPos.xy - vec2(0.86, 0.0);
      vec2 panelUv = benchXY / uPanelSize + 0.5;
      float insidePanel =
        step(0.0, panelUv.x) * step(panelUv.x, 1.0) *
        step(0.0, panelUv.y) * step(panelUv.y, 1.0);

      // Malus's law transmission: I = cos^2(theta)
      float c = cos(uAngle);
      float malus = c * c;
      float transmit = clamp(malus * 0.96 + 0.028, 0.0, 1.0);

      // Dichroic deep indigo-violet tint characteristic of crossed LCD polarizers
      vec3 extTint = vec3(0.045, 0.042, 0.078);
      vec3 lcdCol = texture2D(uPhoto, clamp(coverUv(panelUv, uPanelSize.x / uPanelSize.y, uImgAspect), 0.0, 1.0)).rgb;

      // Subtle micro linear polarization grating aligned with film local X axis
      float grating = 0.5 + 0.5 * sin(vLocalUv.y * 540.0);

      // Sharp razor-thin specular ribbon across glossy acetate film
      vec3 N = normalize(gl_FrontFacing ? vNormalWorld : -vNormalWorld);
      vec3 V = normalize(vec3(0.0, 0.0, 7.95) - vWorldPos);
      vec3 L1 = normalize(vec3(0.55, 0.65, 0.85));
      vec3 H1 = normalize(L1 + V);
      float specSharp = pow(max(dot(N, H1), 0.0), 160.0) * 0.52;
      float specRibbon = pow(max(dot(N, H1), 0.0), 28.0) * 0.36;

      // Crisp narrow diagonal glossy reflection slicing cleanly across the acetate sheet
      float diagPos = dot(vLocalUv - 0.5, normalize(vec2(0.76, 0.65))) + sin(uAngle) * 0.12;
      float flatGlint = exp(-pow((diagPos - 0.16) * 28.0, 2.0)) * 0.28 * (1.0 - smoothstep(0.02, 0.18, vLift));
      float thinGlint = exp(-pow((diagPos - 0.23) * 72.0, 2.0)) * 0.34 * (1.0 - smoothstep(0.02, 0.18, vLift));

      // Intense bright arch specular right along the curved peeled fold!
      float curlHighlight = smoothstep(0.02, 0.22, vLift) * pow(max(dot(N, normalize(vec3(-0.32, 0.52, 0.86) + V)), 0.0), 22.0) * 1.45;

      // Crisp etched edge bevel + subtle birefringent rainbow fringe along border
      vec2 edgeD = min(vLocalUv, 1.0 - vLocalUv);
      float minEdge = min(edgeD.x, edgeD.y);
      float borderLine = 1.0 - smoothstep(0.004, 0.013, minEdge);
      float fringe = smoothstep(0.032, 0.005, minEdge) * (0.28 + 0.45 * (1.0 - malus));
      vec3 rainbow = 0.5 + 0.5 * cos(vec3(0.0, 2.1, 4.2) + vLocalUv.x * 16.0 + uAngle * 3.0);

      // Thin etched polarization axis indicator lines at two opposite edges
      float axisLine = (1.0 - smoothstep(0.003, 0.009, abs(vLocalUv.y - 0.5))) *
                       (smoothstep(0.035, 0.04, vLocalUv.x) * (1.0 - smoothstep(0.11, 0.115, vLocalUv.x)) +
                        smoothstep(0.885, 0.89, vLocalUv.x) * (1.0 - smoothstep(0.96, 0.965, vLocalUv.x)));

      // Flat vs lifted sheet optical behavior
      float isLifted = smoothstep(0.015, 0.14, vLift);

      vec3 flatCol = mix(extTint, lcdCol, transmit);
      // Slight contrast dip / moody slate at mid-angle
      float midAmt = sin(uAngle * 2.0);
      flatCol = mix(flatCol, flatCol * vec3(0.86, 0.92, 1.08), midAmt * 0.35);

      // Curled flap looks like dark glossy semi-transparent smoked glassine acetate
      vec3 liftedTint = mix(vec3(0.05, 0.06, 0.09), vec3(0.24, 0.28, 0.36), specRibbon * 0.85);
      vec3 filmCol = mix(flatCol, liftedTint, isLifted);

      // Outside LCD panel (overhanging rotated ears of the sheet) -> translucent smoked polarizer film
      vec3 overhangCol = mix(vec3(0.07, 0.08, 0.11), vec3(0.20, 0.24, 0.32), grating * 0.14 + specRibbon * 0.45);
      vec3 col = mix(overhangCol, filmCol, insidePanel);

      // Composite crisp speculars, edge fringe, border glint, and axis tick
      col += vec3(0.95, 0.98, 1.0) * (specSharp + flatGlint + thinGlint + curlHighlight + specRibbon * 0.10);
      col += rainbow * fringe * 0.24;
      col += vec3(0.82, 0.88, 0.96) * borderLine * 0.58;
      col += vec3(1.0, 0.48, 0.25) * axisLine * 0.85;

      // Opacity: solid film over panel (flat), slightly translucent on lifted curl & overhang
      float alphaFlat = mix(0.46, 0.985, insidePanel);
      float alphaLifted = mix(0.46, 0.72, insidePanel);
      float alpha = mix(alphaFlat, alphaLifted, isLifted);
      alpha = max(alpha, clamp(borderLine * 0.85 + specSharp * 0.8 + curlHighlight * 0.65, 0.0, 1.0));

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), alpha);
    }
  `,
});

const sheetMesh = new THREE.Mesh(sheetGeo, sheetMat);
bench.add(sheetMesh);

// Tiny orange notch tab glued onto one sheet edge so rotation angle is super easy to read
const tabMat = new THREE.MeshStandardMaterial({ color: 0xff5a1f, roughness: 0.4, metalness: 0.1 });
const tabMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.025), tabMat);
tabMesh.position.set(0, SHEET_H * 0.5 + 0.025, 0.032);
sheetMesh.add(tabMesh);

// ---- Scroll Choreography ----
const proxy = { p: 0 };

function smooth(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function updateScene(p) {
  // Swivel from 0° (p=0) to 90° (p=0.72), hold crossed while corner peels (p=0.62 -> 1.0)!
  // At p = 0.00 -> angle = 0°, peel = 0
  // At p = 0.45 -> angle = 52° (vivid dim mid-point!), peel = 0
  // At p = 1.00 -> angle = 90° (full blacked-out crossed!), peel = 0.96 (dramatic corner curl!)
  const angleT = Math.min(p / 0.74, 1.0);
  const easedAngleT = angleT < 0.5 ? angleT * 1.08 : 0.54 + (angleT - 0.5) * 0.92;
  const angleDeg = Math.min(90, easedAngleT * 90);
  const angleRad = (angleDeg * Math.PI) / 180;

  const peel = smooth(0.66, 0.98, p) * 0.96;

  sharedUniforms.uAngle.value = angleRad;
  sharedUniforms.uPeel.value = peel;

  // Rotate sheet CCW (+angleRad) so local bottom-right corner lands at world top-right!
  sheetMesh.rotation.z = angleRad;
  needlePivot.rotation.z = angleRad;
  // Gently tilt tab visibility as sheet peels
  tabMesh.visible = true;

  updateSheetGeometry(peel);

  // Subtle camera breath while peeling to accentuate 3D corner depth
  camera.position.y = peel * -0.18;
  camera.position.x = peel * -0.14;
  camera.lookAt(0.28, 0.0, 0.0);

  // Update Malus's law HUD readouts
  const trans = Math.round(Math.cos(angleRad) * Math.cos(angleRad) * 100);
  angleVal.textContent = `${Math.round(angleDeg)}°`;
  transVal.textContent = `${trans}%`;
  peelVal.textContent = peel > 0.15 ? 'Lifted' : 'Flat';
  scrollHint.style.opacity = `${1 - smooth(0.05, 0.25, p)}`;

  // Update SVG dot along Malus curve
  const norm = angleDeg / 90;
  const dx = 10 + norm * 220;
  const dy = 58 - Math.cos(angleRad) * Math.cos(angleRad) * 48;
  curveDot.setAttribute('cx', dx.toFixed(1));
  curveDot.setAttribute('cy', dy.toFixed(1));
  const totalLen = curveActive.getTotalLength();
  curveActive.style.strokeDasharray = `${totalLen}`;
  curveActive.style.strokeDashoffset = `${totalLen * (1 - norm)}`;

  if (peel > 0.25) {
    stateChip.textContent = '03 · Crossed · Corner Peel';
    subtitle.textContent = 'At 90° the sheet blacks out the panel, then curls away at the upper corner to expose the un-extinguished LCD image beneath.';
  } else if (angleDeg > 25) {
    stateChip.textContent = `02 · ${Math.round(angleDeg)}° · Dim Mid-Point`;
    subtitle.textContent = 'Swiveling the acetate sheet diagonally drops contrast along cos²(θ) while overhanging corners reveal the raw glass edge.';
  } else {
    stateChip.textContent = '01 · Aligned · Full Pass';
    subtitle.textContent = 'A linear acetate film rotates over an LCD panel from aligned to crossed extinction, then lifts at one corner to reveal the live image beneath.';
  }

  renderer.render(scene, camera);
}

function handleResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(w, h, false);
  updateScene(proxy.p);
}

window.addEventListener('resize', handleResize);

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
photoTex.onUpdate = () => updateScene(proxy.p);
updateScene(0);

if (reduceMotion) {
  proxy.p = 1;
  updateScene(1);
} else {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
    },
    onUpdate: () => updateScene(proxy.p),
  });
}
