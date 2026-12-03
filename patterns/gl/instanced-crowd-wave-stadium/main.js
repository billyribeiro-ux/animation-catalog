/**
 * GPU-instanced stadium crowd performing a traveling Mexican wave across curved amphitheater
 * tiers: articulated spectator figures stand up and raise both arms overhead in the vertex
 * shader as the ripple sweeps past their sector.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const TIER_COUNT = 12; // curved rows of terraced stadium seating
const ARC_SPAN = Math.PI * 0.76; // angular sweep of the visible bowl (radians)
const INNER_RADIUS = 16.5; // front-row distance from the arena center
const TIER_DEPTH = 1.22; // radial spacing between seating rows
const TIER_RISE = 0.76; // vertical elevation gain per tier
const WAVE_SPEED = 1.48; // angular speed of the traveling crowd wave (rad/sec)
const WAVE_WIDTH = 0.24; // angular half-width of the standing crest
const STAND_LIFT = 1.28; // vertical standing rise when the wave peaks
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const sectorEl = document.querySelector('[data-sector]');
const totalEl = document.querySelector('[data-total]');
const activeEl = document.querySelector('[data-active]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#091024');

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.2, 180);
camera.position.set(0, 7.6, 5.2);
camera.lookAt(0, 5.2, -21);

const uTime = { value: 0 };

// Deterministic PRNG for crowd jersey color & timing variety.
let seed = 3319;
const rand01 = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// 1. Twilight stadium sky dome with warm floodlight glow bands above the bowl rim.
const skyGeo = new THREE.SphereGeometry(110, 36, 24);
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  vertexShader: /* glsl */ `
    varying vec3 vDir;
    void main() {
      vDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vDir;
    void main() {
      float h = clamp(vDir.y, 0.0, 1.0);
      vec3 dusk = vec3(0.095, 0.145, 0.275);
      vec3 night = vec3(0.028, 0.048, 0.115);
      vec3 sky = mix(dusk, night, pow(h, 0.52));

      // Atmospheric floodlight haze blooming above the stadium bowl
      float haze = exp(-pow((h - 0.26) / 0.18, 2.0)) * smoothstep(0.1, -0.5, vDir.z);
      sky += vec3(0.32, 0.36, 0.48) * haze * 0.32;
      gl_FragColor = vec4(sky, 1.0);
    }
  `,
});
scene.add(new THREE.Mesh(skyGeo, skyMat));

// 2. Curved stadium bowl terraced stands + emerald turf pitch margin + glowing LED fascia.
const buildBowlMesh = () => {
  const segs = 68;
  const positions = [];
  const normals = [];
  const colors = [];
  const indices = [];

  const pushQuad = (a, b, c, d, n, col) => {
    const base = positions.length / 3;
    positions.push(...a, ...b, ...c, ...d);
    normals.push(...n, ...n, ...n, ...n);
    colors.push(...col, ...col, ...col, ...col);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };

  const startAng = -Math.PI * 0.5 - ARC_SPAN * 0.56;
  const endAng = -Math.PI * 0.5 + ARC_SPAN * 0.56;

  for (let t = 0; t < TIER_COUNT + 1; t++) {
    const r0 = INNER_RADIUS + t * TIER_DEPTH;
    const r1 = r0 + TIER_DEPTH;
    const y0 = 1.6 + t * TIER_RISE;
    const yBot = t === 0 ? 0.0 : y0 - TIER_RISE;

    for (let s = 0; s < segs; s++) {
      const a0 = startAng + (s / segs) * (endAng - startAng);
      const a1 = startAng + ((s + 1) / segs) * (endAng - startAng);
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      const midA = (a0 + a1) * 0.5;
      const inNorm = [-Math.cos(midA), 0, -Math.sin(midA)];

      // Vertical riser concrete face
      const riserCol = t === 0 ? [0.10, 0.14, 0.22] : [0.15, 0.18, 0.25];
      pushQuad(
        [c0 * r0, yBot, s0 * r0],
        [c1 * r0, yBot, s1 * r0],
        [c1 * r0, y0, s1 * r0],
        [c0 * r0, y0, s0 * r0],
        inNorm,
        riserCol
      );

      // Horizontal seating deck tread
      if (t < TIER_COUNT) {
        const treadCol = t % 2 === 0 ? [0.20, 0.24, 0.32] : [0.18, 0.22, 0.30];
        pushQuad(
          [c0 * r0, y0, s0 * r0],
          [c1 * r0, y0, s1 * r0],
          [c1 * r1, y0, s1 * r1],
          [c0 * r1, y0, s0 * r1],
          [0, 1, 0],
          treadCol
        );
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);

  const mat = new THREE.ShaderMaterial({
    vertexColors: true,
    vertexShader: /* glsl */ `
      varying vec3 vColor;
      varying vec3 vNorm;
      varying vec3 vWorldPos;
      void main() {
        vColor = color;
        vNorm = normal;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying vec3 vNorm;
      varying vec3 vWorldPos;
      void main() {
        vec3 N = normalize(vNorm);
        vec3 L1 = normalize(vec3(-0.3, 0.9, 0.45));
        vec3 L2 = normalize(vec3(0.45, 0.75, 0.45));
        float lit = 0.45 + max(dot(N, L1), 0.0) * 0.48 + max(dot(N, L2), 0.0) * 0.32;
        // Subtle aisle steps spacing every 14 degrees
        float ang = atan(vWorldPos.z, vWorldPos.x);
        float aisle = smoothstep(0.015, 0.0, abs(fract(ang * 4.2) - 0.5) - 0.012);
        vec3 col = vColor * lit + vec3(0.18, 0.24, 0.34) * aisle * 0.55;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
};
scene.add(buildBowlMesh());

// Emerald illuminated pitch apron along the bottom foreground.
const pitchGeo = new THREE.CircleGeometry(INNER_RADIUS + 0.4, 56);
pitchGeo.rotateX(-Math.PI / 2);
const pitchMat = new THREE.ShaderMaterial({
  vertexShader: /* glsl */ `
    varying vec3 vWorldPos;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vWorldPos;
    void main() {
      float stripes = step(0.5, fract(vWorldPos.x * 0.32));
      vec3 grass = mix(vec3(0.06, 0.24, 0.13), vec3(0.08, 0.29, 0.16), stripes);
      float line = smoothstep(0.14, 0.02, abs(length(vWorldPos.xz) - 14.5));
      vec3 col = grass + vec3(0.7, 0.85, 0.75) * line * 0.5;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const pitchMesh = new THREE.Mesh(pitchGeo, pitchMat);
pitchMesh.position.y = 0.02;
scene.add(pitchMesh);

// Glowing stadium perimeter LED fascia ribbon synced to the wave crest!
const ledGeo = new THREE.CylinderGeometry(
  INNER_RADIUS - 0.08,
  INNER_RADIUS - 0.08,
  0.52,
  72,
  1,
  true,
  Math.PI - ARC_SPAN * 0.56,
  ARC_SPAN * 1.12
);
const ledMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  uniforms: {
    uTime,
    uWaveSpeed: { value: WAVE_SPEED },
    uWaveWidth: { value: WAVE_WIDTH },
    uArcSpan: { value: ARC_SPAN },
  },
  vertexShader: /* glsl */ `
    varying vec3 vWorldPos;
    varying vec2 vUv;
    void main() {
      vUv = uv;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform float uWaveSpeed;
    uniform float uWaveWidth;
    uniform float uArcSpan;
    varying vec3 vWorldPos;
    varying vec2 vUv;

    void main() {
      float theta = atan(vWorldPos.z, vWorldPos.x) + 1.5707963;
      float span = uArcSpan * 1.18;
      float wavePos = mod(uTime * uWaveSpeed + 0.55, span) - span * 0.5;
      float d = abs(theta - wavePos);
      float pulse = exp(-(d * d) / (uWaveWidth * uWaveWidth * 1.3));
      float ledDots = 0.78 + 0.22 * sin(vUv.x * 260.0) * sin(vUv.y * 18.0);
      vec3 baseLed = vec3(0.10, 0.34, 0.68);
      vec3 crestLed = vec3(1.0, 0.80, 0.32);
      vec3 col = mix(baseLed, crestLed, pulse) * (0.65 + 1.1 * pulse) * ledDots;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const ledRibbon = new THREE.Mesh(ledGeo, ledMat);
ledRibbon.position.y = 1.28;
scene.add(ledRibbon);

// 3. Four glowing stadium floodlight towers crowning the upper rim.
const floodGlowMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vec2 p = (vUv - 0.5) * 2.0;
      float lamp = smoothstep(0.45, 0.08, max(abs(p.x * 0.7), abs(p.y * 1.45)));
      float flare = exp(-dot(p, p) * 2.6) * 0.55;
      float streak = exp(-abs(p.y) * 9.0 - abs(p.x) * 1.4) * 0.4;
      vec3 col = vec3(1.0, 0.94, 0.80) * (lamp * 1.25 + flare + streak);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const towerMat = new THREE.MeshBasicMaterial({ color: '#1b2438' });
[-0.44, -0.16, 0.16, 0.44].forEach((offset) => {
  const ang = -Math.PI * 0.5 + offset * ARC_SPAN;
  const r = INNER_RADIUS + TIER_COUNT * TIER_DEPTH + 1.4;
  const x = Math.cos(ang) * r;
  const z = Math.sin(ang) * r;
  const yTop = 1.6 + TIER_COUNT * TIER_RISE + 5.2;

  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.42, 6.2, 0.42), towerMat);
  pole.position.set(x, yTop - 3.0, z);
  scene.add(pole);

  const glow = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 3.8), floodGlowMat);
  glow.position.set(x, yTop, z);
  glow.lookAt(0, 4, 4);
  scene.add(glow);
});

// 4. Articulated GPU-instanced crowd spectator geometry (torso + head + left & right arms).
// Encodes aPart (0=torso/head, 1=left arm, 2=right arm) and aPivot (shoulder pivot in local space).
const buildSpectatorGeo = () => {
  const parts = [
    // Torso
    { size: [0.36, 0.52, 0.22], pos: [0, 0.34, 0], part: 0, pivot: [0, 0.34, 0], shade: 1.0 },
    // Head (skin/cap highlight coded via shade > 1.5)
    { size: [0.22, 0.24, 0.22], pos: [0, 0.74, 0.02], part: 0, pivot: [0, 0.74, 0], shade: 2.0 },
    // Left arm hanging from shoulder (-0.23, 0.55, 0)
    { size: [0.11, 0.44, 0.11], pos: [-0.23, 0.36, 0.02], part: 1, pivot: [-0.23, 0.56, 0.02], shade: 0.92 },
    // Right arm hanging from shoulder (+0.23, 0.55, 0)
    { size: [0.11, 0.44, 0.11], pos: [0.23, 0.36, 0.02], part: 2, pivot: [0.23, 0.56, 0.02], shade: 0.92 },
  ];

  const posArr = [];
  const normArr = [];
  const partArr = [];
  const pivotArr = [];
  const shadeArr = [];
  const idxArr = [];
  let vertOffset = 0;

  for (const spec of parts) {
    const box = new THREE.BoxGeometry(...spec.size);
    const bp = box.attributes.position;
    const bn = box.attributes.normal;
    const bi = box.index;
    for (let i = 0; i < bp.count; i++) {
      posArr.push(bp.getX(i) + spec.pos[0], bp.getY(i) + spec.pos[1], bp.getZ(i) + spec.pos[2]);
      normArr.push(bn.getX(i), bn.getY(i), bn.getZ(i));
      partArr.push(spec.part);
      pivotArr.push(...spec.pivot);
      shadeArr.push(spec.shade);
    }
    for (let i = 0; i < bi.count; i++) {
      idxArr.push(bi.getX(i) + vertOffset);
    }
    vertOffset += bp.count;
    box.dispose();
  }

  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normArr, 3));
  geo.setAttribute('aPart', new THREE.Float32BufferAttribute(partArr, 1));
  geo.setAttribute('aPivot', new THREE.Float32BufferAttribute(pivotArr, 3));
  geo.setAttribute('aShade', new THREE.Float32BufferAttribute(shadeArr, 1));
  geo.setIndex(idxArr);
  return geo;
};

// Populate seats across all 12 curved tiers leaving natural aisle stair gaps.
const crowdPalette = [
  new THREE.Color('#ff4d4d'), // stadium crimson
  new THREE.Color('#2c7cff'), // cobalt blue
  new THREE.Color('#ffbe33'), // gold jersey
  new THREE.Color('#f2f4f8'), // white away kit
  new THREE.Color('#22c8a2'), // teal
  new THREE.Color('#ff7a38'), // orange
  new THREE.Color('#7a6cff'), // royal violet
];

const seats = [];
for (let t = 0; t < TIER_COUNT; t++) {
  const radius = INNER_RADIUS + (t + 0.56) * TIER_DEPTH;
  const y = 1.6 + t * TIER_RISE;
  const arcLen = radius * ARC_SPAN;
  const countInRow = Math.floor(arcLen / 0.84);
  for (let i = 0; i < countInRow; i++) {
    const frac = i / Math.max(1, countInRow - 1) - 0.5;
    const theta = frac * ARC_SPAN; // -ARC_SPAN/2 .. +ARC_SPAN/2
    const worldAng = -Math.PI * 0.5 + theta;
    // Leave crisp vertical stairways matching the concrete aisles
    if (Math.abs(((worldAng * 4.2) % 1 + 1) % 1 - 0.5) < 0.045) continue;
    // Slight realistic seat occupancy variation (~94% full)
    if (rand01() > 0.94) continue;

    const jitterR = (rand01() - 0.5) * 0.14;
    const x = Math.cos(worldAng) * (radius + jitterR);
    const z = Math.sin(worldAng) * (radius + jitterR);
    const col = crowdPalette[Math.floor(rand01() * crowdPalette.length)];
    seats.push({
      x,
      y,
      z,
      theta,
      worldAng,
      tierNorm: t / (TIER_COUNT - 1),
      color: col,
      scale: 0.92 + rand01() * 0.18,
      jitter: rand01(),
    });
  }
}

totalEl.textContent = seats.length.toLocaleString();

const crowdGeo = buildSpectatorGeo();
crowdGeo.instanceCount = seats.length;

const seatPosArr = new Float32Array(seats.length * 3);
const seatMetaArr = new Float32Array(seats.length * 4);
const seatColorArr = new Float32Array(seats.length * 3);

for (let i = 0; i < seats.length; i++) {
  const s = seats[i];
  seatPosArr[i * 3 + 0] = s.x;
  seatPosArr[i * 3 + 1] = s.y;
  seatPosArr[i * 3 + 2] = s.z;

  seatMetaArr[i * 4 + 0] = s.theta;
  seatMetaArr[i * 4 + 1] = s.worldAng;
  seatMetaArr[i * 4 + 2] = s.tierNorm;
  seatMetaArr[i * 4 + 3] = s.scale;

  seatColorArr[i * 3 + 0] = s.color.r;
  seatColorArr[i * 3 + 1] = s.color.g;
  seatColorArr[i * 3 + 2] = s.color.b;
}

crowdGeo.setAttribute('aSeatPos', new THREE.InstancedBufferAttribute(seatPosArr, 3));
crowdGeo.setAttribute('aSeatMeta', new THREE.InstancedBufferAttribute(seatMetaArr, 4));
crowdGeo.setAttribute('aSeatColor', new THREE.InstancedBufferAttribute(seatColorArr, 3));

const crowdMat = new THREE.ShaderMaterial({
  uniforms: {
    uTime,
    uWaveSpeed: { value: WAVE_SPEED },
    uWaveWidth: { value: WAVE_WIDTH },
    uStandLift: { value: STAND_LIFT },
    uArcSpan: { value: ARC_SPAN },
  },
  vertexShader: /* glsl */ `
    attribute float aPart;
    attribute vec3 aPivot;
    attribute float aShade;

    attribute vec3 aSeatPos;
    attribute vec4 aSeatMeta;
    attribute vec3 aSeatColor;

    uniform float uTime;
    uniform float uWaveSpeed;
    uniform float uWaveWidth;
    uniform float uStandLift;
    uniform float uArcSpan;

    varying vec3 vColor;
    varying vec3 vNormal;
    varying float vWave;
    varying float vIsHead;

    void main() {
      float theta = aSeatMeta.x;
      float worldAng = aSeatMeta.y;
      float tierNorm = aSeatMeta.z;
      float figScale = aSeatMeta.w;

      // Traveling stadium wave sweeping cleanly left-to-right across the curved stands
      // Slight diagonal phase delay across upper tiers makes the wave feel alive and organic.
      float span = uArcSpan * 1.18;
      float wavePos = mod(uTime * uWaveSpeed + 0.55, span) - span * 0.5;
      float waveTheta = theta - tierNorm * 0.14;
      float d = waveTheta - wavePos;
      float wave = exp(-(d * d) / (uWaveWidth * uWaveWidth));

      vec3 localPos = position;
      vec3 localNorm = normal;

      // Raise both arms overhead around each shoulder pivot when the wave hits!
      if (aPart > 0.5) {
        float sideSign = aPart < 1.5 ? -1.0 : 1.0;
        vec3 rel = localPos - aPivot;
        // Swing arm upward by up to 154 degrees in the Z/Y cheer plane + slight V-outward flare
        float raiseAng = wave * 2.68;
        float ca = cos(raiseAng);
        float sa = sin(raiseAng);
        // Pitch arms forward and overhead (rotate around X) + flare outward (rotate around Z)
        vec3 p1 = vec3(rel.x, rel.y * ca - rel.z * sa, rel.y * sa + rel.z * ca);
        float flare = wave * 0.28 * sideSign;
        float cf = cos(flare);
        float sf = sin(flare);
        vec3 p2 = vec3(p1.x * cf - p1.y * sf, p1.x * sf + p1.y * cf, p1.z);
        localPos = aPivot + p2;
      }

      // Standing surge + joyful tiny crest hop
      float bounce = abs(sin(uTime * 10.5 + theta * 12.0)) * 0.08 * wave;
      localPos.y += wave * uStandLift + bounce;
      localPos *= figScale;

      // Orient every spectator inward facing the center of the arena pitch
      float faceAng = -worldAng - 1.5707963;
      float cf = cos(faceAng);
      float sf = sin(faceAng);
      vec3 rotPos = vec3(localPos.x * cf - localPos.z * sf, localPos.y, localPos.x * sf + localPos.z * cf);
      vec3 rotNorm = vec3(localNorm.x * cf - localNorm.z * sf, localNorm.y, localNorm.x * sf + localNorm.z * cf);

      vec3 worldPos = aSeatPos + rotPos;

      vColor = aSeatColor;
      vNormal = normalize(rotNorm);
      vWave = wave;
      vIsHead = step(1.5, aShade);

      gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vColor;
    varying vec3 vNormal;
    varying float vWave;
    varying float vIsHead;

    void main() {
      vec3 N = normalize(vNormal);
      vec3 L1 = normalize(vec3(-0.35, 0.88, 0.45));
      vec3 L2 = normalize(vec3(0.45, 0.78, 0.42));
      float lit = 0.36 + max(dot(N, L1), 0.0) * 0.56 + max(dot(N, L2), 0.0) * 0.34;

      vec3 headCol = vec3(0.86, 0.72, 0.60);
      vec3 baseCol = mix(vColor, headCol, vIsHead);

      // Standing wave figures rise into the warm stadium floodlights while seated rows stay subdued!
      vec3 seatedCol = baseCol * lit * 0.62;
      vec3 crestCol = baseCol * lit * vec3(1.28, 1.18, 0.98) + vec3(0.45, 0.38, 0.20) * 0.52;
      vec3 col = mix(seatedCol, crestCol, vWave);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const crowdMesh = new THREE.Mesh(crowdGeo, crowdMat);
crowdMesh.frustumCulled = false;
scene.add(crowdMesh);

const updateScene = (sec) => {
  uTime.value = sec;

  // Compute live sector readout from the wave crest position
  const span = ARC_SPAN * 1.18;
  const wavePos = ((sec * WAVE_SPEED + 0.55) % span) - span * 0.5;
  const norm = Math.max(0, Math.min(1, (wavePos + ARC_SPAN * 0.5) / ARC_SPAN));
  const secNum = Math.round(104 + norm * 8);
  sectorEl.textContent = `SEC ${secNum}`;
  activeEl.textContent = String(Math.round(285 + Math.sin(sec * 3.2) * 34));

  // Slight oblique broadcast camera angle along the curved bowl so the standing wave crest stands out in 3D profile
  camera.position.x = -5.6 + Math.sin(sec * 0.24) * 2.2;
  camera.position.y = 6.2 + Math.cos(sec * 0.3) * 0.3;
  camera.position.z = 5.4;
  camera.lookAt(1.8 + Math.sin(sec * 0.2) * 1.2, 5.6, -21);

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
