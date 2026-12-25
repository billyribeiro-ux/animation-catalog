import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

gsap.registerPlugin(ScrollTrigger);

const TOTAL_DISHES = 24;
const RING_RX = 3.85;
const RING_RZ = 2.65;
const PLATE_W = 4.32;
const PLATE_H = 2.7;

const glCanvas = document.getElementById('glCanvas');
const uvCanvas = document.getElementById('uvCanvas');
const uvCtx = uvCanvas.getContext('2d');

const elDishCount = document.getElementById('dishCount');
const elBaselineCount = document.getElementById('baselineCount');
const elResValue = document.getElementById('resValue');
const elPhaseBadge = document.getElementById('phaseBadge');
const elUvPct = document.getElementById('uvPct');
const elUvArcs = document.getElementById('uvArcs');
const elProgressFill = document.getElementById('progressFill');

const renderer = new THREE.WebGLRenderer({
  canvas: glCanvas,
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

const scene = new THREE.Scene();

const pmrem = new THREE.PMREMGenerator(renderer);
const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
scene.environment = envRT.texture;
scene.environmentIntensity = 0.65;

const camera = new THREE.PerspectiveCamera(35, 16 / 9, 0.1, 80);

// Lights tuned for physical units in three 0.180
const hemi = new THREE.HemisphereLight(0xbcd8ff, 0x1a1e28, 1.0);
scene.add(hemi);

const keyLight = new THREE.DirectionalLight(0xffe8c6, 1.85);
keyLight.position.set(-5.5, 9.0, 6.0);
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x69b8ff, 1.1);
rimLight.position.set(7.0, 4.5, -5.5);
scene.add(rimLight);

const arrayGroup = new THREE.Group();
scene.add(arrayGroup);

// Subtle architectural ground reticle beneath the dish ring
function createGroundReticle() {
  const matLine = new THREE.LineBasicMaterial({
    color: 0x5c738f,
    transparent: true,
    opacity: 0.28,
  });
  const group = new THREE.Group();

  const rings = [0.68, 1.0, 1.12];
  rings.forEach((scale, idx) => {
    const pts = [];
    const segs = 96;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * RING_RX * scale, -0.02, Math.sin(a) * RING_RZ * scale));
    }
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    const m = idx === 1
      ? new THREE.LineBasicMaterial({ color: 0xf0b05a, transparent: true, opacity: 0.34 })
      : matLine;
    group.add(new THREE.Line(g, m));
  });

  // Cardinal hairline axes
  const axisGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-RING_RX * 1.18, -0.02, 0),
    new THREE.Vector3(RING_RX * 1.18, -0.02, 0),
    new THREE.Vector3(0, -0.02, -RING_RZ * 1.2),
    new THREE.Vector3(0, -0.02, RING_RZ * 1.2),
  ]);
  group.add(new THREE.LineSegments(axisGeo, matLine));
  return group;
}
arrayGroup.add(createGroundReticle());

// Recessed brushed chassis beneath the central plate
const chassisGeo = new THREE.BoxGeometry(PLATE_W + 0.34, 0.14, PLATE_H + 0.34);
const chassisMat = new THREE.MeshStandardMaterial({
  color: 0x1a202c,
  metalness: 0.72,
  roughness: 0.38,
});
const chassis = new THREE.Mesh(chassisGeo, chassisMat);
chassis.position.y = -0.07;
arrayGroup.add(chassis);

// Thin brass inner bezel frame around the photograph plate
const bezelGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(PLATE_W + 0.08, 0.05, PLATE_H + 0.08));
const bezelMat = new THREE.LineBasicMaterial({ color: 0xe6ab5a, transparent: true, opacity: 0.75 });
const bezel = new THREE.LineSegments(bezelGeo, bezelMat);
bezel.position.y = 0.015;
arrayGroup.add(bezel);

// Load photograph texture
const texLoader = new THREE.TextureLoader();
const photoTex = texLoader.load('/assets/depth-color.jpg', () => {
  renderAtProgress(proxy.p);
});
photoTex.colorSpace = THREE.SRGBColorSpace;
photoTex.minFilter = THREE.LinearFilter;
photoTex.magFilter = THREE.LinearFilter;
photoTex.wrapS = THREE.ClampToEdgeWrapping;
photoTex.wrapT = THREE.ClampToEdgeWrapping;

// Aperture synthesis shader on the central plate
const plateUniforms = {
  uMap: { value: photoTex },
  uProgress: { value: 0.0 },
  uAspect: { value: PLATE_W / PLATE_H },
};

const plateMat = new THREE.ShaderMaterial({
  uniforms: plateUniforms,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uMap;
    uniform float uProgress;
    uniform float uAspect;
    varying vec2 vUv;

    const float TWO_PI = 6.28318530718;

    float luma(vec3 c) {
      return dot(c, vec3(0.2126, 0.7152, 0.0722));
    }

    vec3 synthSample(vec2 uv, float spread, float aniso) {
      vec3 acc = vec3(0.0);
      float wSum = 0.0;
      for (int iy = -3; iy <= 3; iy++) {
        for (int ix = -3; ix <= 3; ix++) {
          vec2 off = vec2(float(ix), float(iy));
          float w = exp(-dot(off, off) * 0.24);
          vec2 scaled = off * vec2(spread * (1.0 - aniso * 0.35), spread * (1.0 + aniso * 0.75));
          scaled.x /= uAspect;
          vec2 suv = clamp(uv + scaled, 0.002, 0.998);
          acc += texture2D(uMap, suv).rgb * w;
          wSum += w;
        }
      }
      return acc / wSum;
    }

    void main() {
      float p = clamp(uProgress, 0.0, 1.0);

      // Sharpness climbs sharply from 0 (massive blob) to 1 (razor-sharp plate)
      float blurBroad = mix(0.145, 0.0, smoothstep(0.0, 0.92, p));
      float blurFine = mix(0.055, 0.0, smoothstep(0.12, 0.96, p));
      float aniso = (1.0 - smoothstep(0.0, 0.72, p));

      vec3 sharpCol = texture2D(uMap, vUv).rgb;
      vec3 midCol = synthSample(vUv, blurFine, aniso * 0.55);
      vec3 blobCol = synthSample(vUv, blurBroad, aniso);

      // Collapse early state into a luminous single elliptical PSF blob
      vec2 centered = (vUv - vec2(0.56, 0.55)) * vec2(uAspect * 1.15, 1.55);
      float angle = 0.42;
      float ca = cos(angle), sa = sin(angle);
      vec2 rot = mat2(ca, -sa, sa, ca) * centered;
      float lobe = exp(-dot(rot * vec2(0.95, 1.45), rot * vec2(0.95, 1.45)) * 2.2);
      float fringe = 0.88 + 0.12 * cos(rot.x * 26.0) * smoothstep(0.8, 0.05, p);

      vec3 earlyBlob = mix(vec3(0.04, 0.055, 0.095), vec3(0.96, 0.74, 0.56), lobe * 0.92);
      earlyBlob += vec3(0.32, 0.25, 0.48) * exp(-length(centered) * 1.8) * 0.42;
      earlyBlob *= fringe;

      // Blend from single lobe -> mid-sharpen interferometric reconstruction -> full crisp plate
      vec3 col = mix(earlyBlob, blobCol * 0.94, smoothstep(0.05, 0.34, p));
      col = mix(col, midCol, smoothstep(0.28, 0.68, p));
      col = mix(col, sharpCol, smoothstep(0.62, 0.96, p));

      // Subtle mid-stage sidelobe striations from incomplete UV coverage
      float midWave = sin((vUv.x * 46.0 + vUv.y * 20.0) + p * 8.0) * 0.5 + 0.5;
      float midWave2 = sin((vUv.x * -24.0 + vUv.y * 54.0) - p * 6.0) * 0.5 + 0.5;
      float midMask = smoothstep(0.1, 0.45, p) * (1.0 - smoothstep(0.58, 0.92, p));
      col *= 1.0 - midMask * 0.11 * (midWave * 0.6 + midWave2 * 0.4);
      col += midMask * vec3(0.16, 0.26, 0.38) * 0.08 * (1.0 - luma(col));

      // Delicate calibrated corner reticle marks burned on the glass plate
      vec2 gridUv = vUv * vec2(12.0, 8.0);
      vec2 gv = abs(fract(gridUv) - 0.5);
      float tick = step(0.485, max(gv.x, gv.y)) * (1.0 - smoothstep(0.45, 0.9, p) * 0.65);
      col = mix(col, vec3(0.88, 0.78, 0.62), tick * 0.09);

      // Gentle vignette around plate edge
      vec2 edge = abs(vUv - 0.5) * 2.0;
      float vig = 1.0 - smoothstep(0.82, 1.04, max(edge.x, edge.y)) * 0.25;
      col *= vig;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const plateGeo = new THREE.PlaneGeometry(PLATE_W, PLATE_H, 1, 1);
const plateMesh = new THREE.Mesh(plateGeo, plateMat);
plateMesh.rotation.x = -Math.PI / 2;
plateMesh.position.y = 0.01;
arrayGroup.add(plateMesh);

// Build 3D parabolic radio dish geometry once
function createDishParts() {
  const pts = [];
  for (let i = 0; i <= 9; i++) {
    const t = i / 9;
    const r = t * 0.34;
    const y = t * t * 0.16;
    pts.push(new THREE.Vector2(r, y));
  }
  const reflectorGeo = new THREE.LatheGeometry(pts, 20);
  const rimGeo = new THREE.TorusGeometry(0.34, 0.016, 6, 22);
  rimGeo.rotateX(Math.PI / 2);
  rimGeo.translate(0, 0.16, 0);

  const hubGeo = new THREE.CylinderGeometry(0.032, 0.038, 0.05, 8);
  hubGeo.translate(0, 0.24, 0);

  const pedestalGeo = new THREE.CylinderGeometry(0.05, 0.085, 0.32, 10);
  pedestalGeo.translate(0, 0.16, 0);

  const baseGeo = new THREE.CylinderGeometry(0.14, 0.16, 0.05, 12);
  baseGeo.translate(0, 0.025, 0);

  const strutGeo = new THREE.BufferGeometry();
  const sv = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    sv.push(Math.cos(a) * 0.27, 0.11, Math.sin(a) * 0.27, 0, 0.24, 0);
  }
  strutGeo.setAttribute('position', new THREE.Float32BufferAttribute(sv, 3));

  return { reflectorGeo, rimGeo, hubGeo, pedestalGeo, baseGeo, strutGeo };
}

const dishGeos = createDishParts();
const dishMatMetal = new THREE.MeshStandardMaterial({
  color: 0xd9e1ec,
  metalness: 0.78,
  roughness: 0.28,
  side: THREE.DoubleSide,
});
const dishMatDark = new THREE.MeshStandardMaterial({
  color: 0x3b4452,
  metalness: 0.65,
  roughness: 0.44,
});
const strutMat = new THREE.LineBasicMaterial({ color: 0xb9c7d9 });

// Precompute dish orbital parameters on two staggered rings so zero dishes collide
const dishes = [];
const dishSpecs = [];
const INNER_COUNT = 10;
const OUTER_COUNT = TOTAL_DISHES - INNER_COUNT;
for (let i = 0; i < TOTAL_DISHES; i++) {
  let baseAngle;
  let radiusScale;
  if (i === 0) {
    baseAngle = 0.22;
    radiusScale = 1.0;
  } else if (i === 1) {
    baseAngle = Math.PI + 0.22;
    radiusScale = 1.0;
  } else if (i < INNER_COUNT) {
    // Remaining 8 dishes fill the inner ring evenly without touching 0 or 1
    const k = i - 2;
    const slot = k < 4 ? k + 1 : k + 2;
    baseAngle = 0.22 + (slot / INNER_COUNT) * Math.PI * 2;
    radiusScale = 0.96;
  } else {
    // Outer ring staggered cleanly between inner slots
    const o = i - INNER_COUNT;
    baseAngle = 0.22 + ((o + 0.5) / OUTER_COUNT) * Math.PI * 2;
    radiusScale = 1.16;
  }
  const ringDir = i < INNER_COUNT ? 1 : -1;
  dishSpecs.push({ baseAngle, radiusScale, ringDir });

  const g = new THREE.Group();
  const base = new THREE.Mesh(dishGeos.baseGeo, dishMatDark);
  const ped = new THREE.Mesh(dishGeos.pedestalGeo, dishMatDark);

  const head = new THREE.Group();
  head.position.y = 0.33;
  const reflector = new THREE.Mesh(dishGeos.reflectorGeo, dishMatMetal);
  const rim = new THREE.Mesh(dishGeos.rimGeo, dishMatMetal);
  const hub = new THREE.Mesh(dishGeos.hubGeo, new THREE.MeshStandardMaterial({
    color: 0xf0b05a,
    emissive: 0xf0b05a,
    emissiveIntensity: 0.65,
    metalness: 0.4,
    roughness: 0.35,
  }));
  const struts = new THREE.LineSegments(dishGeos.strutGeo, strutMat);

  head.add(reflector, rim, hub, struts);
  // Tilt reflector slightly inward toward the zenith target
  head.rotation.x = 0.42;

  g.add(base, ped, head);
  g.visible = false;
  arrayGroup.add(g);
  dishes.push({ group: g, head, hub });
}

// Baseline vector line segments connecting active dishes
const MAX_LINES = 260;
const linePositions = new Float32Array(MAX_LINES * 2 * 3);
const lineGeo = new THREE.BufferGeometry();
lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
lineGeo.setDrawRange(0, 0);
const lineMat = new THREE.LineBasicMaterial({
  color: 0x7fd4f5,
  transparent: true,
  opacity: 0.24,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const baselineLines = new THREE.LineSegments(lineGeo, lineMat);
arrayGroup.add(baselineLines);

// Primary highlighted baseline pair (gold line between dish 0 & dish 1)
const primaryGeo = new THREE.BufferGeometry();
const primaryPos = new Float32Array(6);
primaryGeo.setAttribute('position', new THREE.BufferAttribute(primaryPos, 3));
const primaryMat = new THREE.LineBasicMaterial({
  color: 0xf0b05a,
  transparent: true,
  opacity: 0.85,
});
const primaryLine = new THREE.LineSegments(primaryGeo, primaryMat);
arrayGroup.add(primaryLine);

// Precompute dish positions array for UV plot
const activeCoords = new Array(TOTAL_DISHES);

function drawUVPlot(activeCount, progress) {
  const w = uvCanvas.width;
  const h = uvCanvas.height;
  const cx = w * 0.5;
  const cy = h * 0.5;
  const maxR = w * 0.44;

  uvCtx.clearRect(0, 0, w, h);

  // Background plate
  uvCtx.fillStyle = '#070c14';
  uvCtx.fillRect(0, 0, w, h);

  // Concentric frequency grid rings
  uvCtx.strokeStyle = 'rgba(180, 204, 232, 0.14)';
  uvCtx.lineWidth = 1.4;
  for (let r = 1; r <= 4; r++) {
    uvCtx.beginPath();
    uvCtx.arc(cx, cy, (r / 4) * maxR, 0, Math.PI * 2);
    uvCtx.stroke();
  }

  // Crosshair U/V axes
  uvCtx.beginPath();
  uvCtx.moveTo(cx - maxR - 8, cy);
  uvCtx.lineTo(cx + maxR + 8, cy);
  uvCtx.moveTo(cx, cy - maxR - 8);
  uvCtx.lineTo(cx, cy + maxR + 8);
  uvCtx.stroke();

  // Compute conjugate UV arcs from active dish pairs
  const sweepSpan = 0.28 + progress * 2.18;
  const maxArcs = Math.min(276, Math.floor((activeCount * (activeCount - 1)) / 2));

  // Scale normalization so max baseline maps to ~0.92 * maxR
  const norm = maxR / (RING_RX * 2.24);

  uvCtx.lineCap = 'round';
  let drawn = 0;
  for (let i = 0; i < activeCount; i++) {
    const a = activeCoords[i];
    if (!a) continue;
    for (let j = i + 1; j < activeCount; j++) {
      const b = activeCoords[j];
      if (!b) continue;
      const du = (a.x - b.x) * norm;
      const dv = (a.z - b.z) * norm;
      const rad = Math.hypot(du, dv);
      if (rad < 4) continue;
      const theta = Math.atan2(dv, du);

      const isPrimary = i === 0 && j === 1;
      const arcWeight = isPrimary ? 3.4 : Math.max(1.2, 2.2 - activeCount * 0.035);
      const alpha = isPrimary ? 0.96 : 0.26 + 0.34 * (1 - progress * 0.3);

      uvCtx.strokeStyle = isPrimary
        ? `rgba(240, 176, 90, ${alpha})`
        : (drawn % 3 === 0
            ? `rgba(127, 212, 245, ${alpha})`
            : `rgba(240, 176, 90, ${alpha * 0.85})`);
      uvCtx.lineWidth = arcWeight;

      // Positive UV track
      uvCtx.beginPath();
      uvCtx.arc(cx, cy, rad, theta - sweepSpan * 0.5, theta + sweepSpan * 0.5);
      uvCtx.stroke();

      // Conjugate (-u, -v) Hermitian mirror arc
      uvCtx.beginPath();
      uvCtx.arc(cx, cy, rad, theta + Math.PI - sweepSpan * 0.5, theta + Math.PI + sweepSpan * 0.5);
      uvCtx.stroke();

      // Bright instantaneous sample dots at baseline ends
      const ex = cx + Math.cos(theta) * rad;
      const ey = cy + Math.sin(theta) * rad;
      uvCtx.fillStyle = isPrimary ? '#ffe2ab' : 'rgba(255,255,255,0.68)';
      uvCtx.beginPath();
      uvCtx.arc(ex, ey, isPrimary ? 5.2 : 2.1, 0, Math.PI * 2);
      uvCtx.arc(cx - (ex - cx), cy - (ey - cy), isPrimary ? 5.2 : 2.1, 0, Math.PI * 2);
      uvCtx.fill();

      drawn++;
      if (drawn >= maxArcs) break;
    }
    if (drawn >= maxArcs) break;
  }

  // Axis labels
  uvCtx.fillStyle = 'rgba(236, 232, 224, 0.55)';
  uvCtx.font = '600 18px "Inter Var", system-ui, sans-serif';
  uvCtx.textAlign = 'right';
  uvCtx.fillText('u', cx + maxR + 6, cy - 8);
  uvCtx.textAlign = 'left';
  uvCtx.fillText('v', cx + 8, cy - maxR + 6);
}

function renderAtProgress(pRaw) {
  const p = Math.max(0, Math.min(1, pRaw));
  plateUniforms.uProgress.value = p;

  // Number of active dishes grows smoothly from 2 -> 24
  const activeFloat = 2 + p * (TOTAL_DISHES - 2);
  const activeCount = Math.min(TOTAL_DISHES, Math.round(activeFloat));

  for (let i = 0; i < TOTAL_DISHES; i++) {
    const spec = dishSpecs[i];
    const d = dishes[i];
    const theta = spec.baseAngle + p * 0.42 * spec.ringDir;
    const rx = RING_RX * spec.radiusScale;
    const rz = RING_RZ * spec.radiusScale;
    const x = Math.cos(theta) * rx;
    const z = Math.sin(theta) * rz;

    activeCoords[i] = { x, z };

    if (i < activeCount) {
      d.group.visible = true;
      const enterT = i < 2 ? 1 : Math.max(0, Math.min(1, (activeFloat - i) * 1.2 + 0.15));
      d.group.position.set(x, 0, z);
      d.group.scale.setScalar(0.35 + enterT * 0.65);
      // Aim dish head softly inward toward the plate center
      d.group.rotation.y = Math.atan2(-x, -z);
      d.hub.material.emissiveIntensity = i < 2 ? 1.15 : 0.72;
    } else {
      d.group.visible = false;
    }
  }

  // Primary gold baseline crosses plate at start, then fades cleanly below so full plate stays crisp
  primaryPos[0] = activeCoords[0].x;
  primaryPos[1] = 0.08;
  primaryPos[2] = activeCoords[0].z;
  primaryPos[3] = activeCoords[1].x;
  primaryPos[4] = 0.08;
  primaryPos[5] = activeCoords[1].z;
  primaryGeo.attributes.position.needsUpdate = true;
  primaryMat.opacity = 0.88 * (1.0 - THREE.MathUtils.smoothstep(p, 0.22, 0.78));

  // Secondary baseline network sits cleanly behind/under the central plate so final image is unobstructed
  let segIdx = 0;
  for (let i = 0; i < activeCount; i++) {
    const step = activeCount > 14 ? 2 : 1;
    for (let j = i + 1; j < activeCount; j += step) {
      if (i === 0 && j === 1) continue;
      if (segIdx >= MAX_LINES) break;
      const base = segIdx * 6;
      linePositions[base] = activeCoords[i].x;
      linePositions[base + 1] = -0.11;
      linePositions[base + 2] = activeCoords[i].z;
      linePositions[base + 3] = activeCoords[j].x;
      linePositions[base + 4] = -0.11;
      linePositions[base + 5] = activeCoords[j].z;
      segIdx++;
    }
    if (segIdx >= MAX_LINES) break;
  }
  lineGeo.attributes.position.needsUpdate = true;
  lineGeo.setDrawRange(0, segIdx * 2);
  lineMat.opacity = 0.34 - p * 0.08;

  // Subtle camera orbit pitch as array closes
  const camAz = -0.14 + p * 0.24;
  const dist = 10.6 - p * 0.55;
  camera.position.set(
    Math.sin(camAz) * dist + 0.3,
    7.5 - p * 0.65,
    Math.cos(camAz) * dist
  );
  // Shift focus slightly right so dish ring breathes comfortably clear of bottom-right UV plot
  camera.lookAt(0.82, -0.1, 0.05);

  // Render UV plot
  drawUVPlot(activeCount, p);

  // Update readouts
  const baselines = Math.floor((activeCount * (activeCount - 1)) / 2);
  const resArc = (9.4 * Math.pow(0.014, Math.pow(p, 0.72))).toFixed(2);
  const pct = Math.min(100, Math.max(1, Math.round((baselines / 276) * 100)));

  elDishCount.textContent = `${String(activeCount).padStart(2, '0')} / ${TOTAL_DISHES}`;
  elBaselineCount.textContent = `${String(baselines).padStart(3, '0')} / 276`;
  elResValue.textContent = `${resArc}″`;
  elUvPct.textContent = `${String(pct).padStart(2, '0')}%`;
  elUvArcs.textContent = baselines === 1 ? '1 Pair' : `${baselines} Pairs`;
  elProgressFill.style.width = `${(p * 100).toFixed(1)}%`;

  if (p < 0.22) {
    elPhaseBadge.textContent = 'Two-Element Lobe';
  } else if (p < 0.82) {
    elPhaseBadge.textContent = 'Aperture Filling';
  } else {
    elPhaseBadge.textContent = 'Full Synthesis Plate';
  }

  renderer.render(scene, camera);
}

function handleResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  renderAtProgress(proxy.p);
}

const proxy = { p: 0 };
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

handleResize();
window.addEventListener('resize', handleResize);

if (reducedMotion) {
  proxy.p = 1;
  renderAtProgress(1);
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
    onUpdate: () => renderAtProgress(proxy.p),
  });
}
