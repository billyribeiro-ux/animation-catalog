/**
 * Tea leaf unfurl — amber bloom in a glass pot.
 *
 * Rolled oolong pellets drop into a glass pot of hot water, sink, unfurl leaf by leaf while
 * an amber bloom expands outward through the water, and the brew settles into a slow leaf
 * ballet under drifting steam. Every position is a pure function of the clock (seconds), so
 * the page warms up instantly, seeks cleanly and never drifts out of sync on a slow
 * software renderer. Leaves are one InstancedMesh whose curl lives in a vertex-shader bend,
 * driven by a per-instance attribute.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const LEAF_COUNT = 30;       // leaves performing in the pot
const POT_X = 1.66;          // pot centre, world x (copy column sits on the left)
const WATER_LEVEL = 1.55;    // height of the water surface
const DROP_START = 0.6;      // seconds before the first pellet drops
const DROP_STAGGER = 0.055;  // seconds between pellets entering the fall
const FALL_TIME = 0.62;      // seconds a pellet is in the air
const SINK_TIME = 0.85;      // seconds a pellet takes to sink to rest
const UNFURL_START = 2.15;   // seconds before the first leaf opens
const UNFURL_STAGGER = 0.055;
const UNFURL_SPAN = 1.3;     // seconds one leaf takes to open from its pellet
const BREW_START = 2.6;      // seconds before the amber tint starts rising
const BREW_SPAN = 4.0;       // seconds the tint takes to fill the water
const BLOOM_START = 3.2;     // seconds before the expanding bloom appears
const BLOOM_SPAN = 2.2;      // seconds the bloom lives
const SWIRL_BASE = 0.1;      // steady-state swirl speed, radians per second
const SEED = 7;              // leaf layout seed, so every run composes identically
// ---------------------------------------------------------------------------------------------

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const easeOutCubic = (v) => 1 - Math.pow(1 - clamp01(v), 3);
const easeInOut = (v) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};

const rand = (() => {
  let s = SEED >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let z = Math.imul(s ^ (s >>> 15), 1 | s);
    z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z;
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  };
})();

const stage = document.querySelector('[data-stage-canvas]');
const elTemp = document.querySelector('[data-temp]');
const elPhase = document.querySelector('[data-phase]');
const elClock = document.querySelector('[data-clock]');
const elAmber = document.querySelector('[data-amber]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor('#150e08', 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#150e08');
scene.fog = new THREE.FogExp2('#2f2112', 0.028);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 90);

// Lights. The point light sits inside the water and glows up with the brew.
scene.add(new THREE.HemisphereLight(0xffe4c2, 0x241505, 0.55));
const key = new THREE.DirectionalLight(0xffd9a6, 1.6);
key.position.set(4, 7, 3);
scene.add(key);
const fill = new THREE.DirectionalLight(0x9db4c8, 0.5);
fill.position.set(-5, 3, 2);
scene.add(fill);

// --- Textures drawn once on canvases ----------------------------------------------------------
function radialTexture(size, stops) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [offset, color] of stops) grad.addColorStop(offset, color);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const shadowTex = radialTexture(256, [
  [0, 'rgba(0, 0, 0, 0.62)'],
  [0.5, 'rgba(0, 0, 0, 0.32)'],
  [1, 'rgba(0, 0, 0, 0)'],
]);
const causticTex = radialTexture(256, [
  [0, 'rgba(255, 178, 74, 0.85)'],
  [0.4, 'rgba(232, 148, 52, 0.38)'],
  [1, 'rgba(232, 148, 52, 0)'],
]);
const bloomTex = radialTexture(256, [
  [0, 'rgba(214, 134, 40, 0.5)'],
  [0.3, 'rgba(198, 118, 32, 0.28)'],
  [0.65, 'rgba(180, 100, 26, 0.12)'],
  [1, 'rgba(180, 100, 26, 0)'],
]);
const steamTex = radialTexture(128, [
  [0, 'rgba(255, 246, 232, 0.9)'],
  [0.4, 'rgba(255, 246, 232, 0.35)'],
  [1, 'rgba(255, 246, 232, 0)'],
]);

// --- The pot ----------------------------------------------------------------------------------
const potGroup = new THREE.Group();
potGroup.position.set(POT_X, 0, 0);
scene.add(potGroup);

const table = new THREE.Mesh(
  new THREE.PlaneGeometry(400, 400),
  new THREE.MeshStandardMaterial({ color: 0x1a130d, roughness: 0.85, metalness: 0.05, envMapIntensity: 0.15 })
);
table.rotation.x = -Math.PI / 2;
scene.add(table);

// Backdrop wall: the sky is drawn in-GL so the composition never relies on canvas
// transparency. Its base colour equals the fog colour, so wall and floor meet invisibly.
const wallU = {
  cBottom: { value: new THREE.Color('#2f2112') },
  cTop: { value: new THREE.Color('#150e08') },
  cGlow: { value: new THREE.Color('#8a5a22') },
};
const wall = new THREE.Mesh(
  new THREE.PlaneGeometry(90, 14),
  new THREE.ShaderMaterial({
    uniforms: wallU,
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 cBottom;
      uniform vec3 cTop;
      uniform vec3 cGlow;
      varying vec3 vWorld;
      void main() {
        float band = clamp(vWorld.y / 3.5, 0.0, 1.0);
        vec3 col = mix(cBottom, cTop, band);
        float aura = exp(-((vWorld.x - ${POT_X.toFixed(2)}) * (vWorld.x - ${POT_X.toFixed(2)}) / 14.0
          + (vWorld.y - 4.2) * (vWorld.y - 4.2) / 4.0));
        col += cGlow * aura * 0.4;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
);
wall.position.set(0.9, 6.98, -30);
scene.add(wall);

const potProfile = [
  [0.0, 0.08], [0.3, 0.09], [0.52, 0.13], [0.74, 0.28], [0.9, 0.55],
  [0.99, 0.92], [0.97, 1.22], [1.01, 1.55], [1.06, 1.88], [1.08, 2.12],
].map(([r, y]) => new THREE.Vector2(r, y));
// Interior floor height at radius r, so resting leaves can never sink through the glass.
const potFloorAt = (r) => {
  for (let k = 1; k < potProfile.length; k++) {
    if (r <= potProfile[k].x) {
      const a = potProfile[k - 1];
      const b = potProfile[k];
      return a.y + ((b.y - a.y) * (r - a.x)) / (b.x - a.x);
    }
  }
  return potProfile[potProfile.length - 1].y;
};
const glass = new THREE.Mesh(
  new THREE.LatheGeometry(potProfile, 64),
  new THREE.MeshPhysicalMaterial({
    color: 0xf4f8fb,
    metalness: 0,
    roughness: 0.07,
    transparent: true,
    opacity: 0.14,
    envMapIntensity: 0.5,
    clearcoat: 0.6,
    clearcoatRoughness: 0.08,
    side: THREE.DoubleSide,
    depthWrite: false,
  })
);
glass.renderOrder = 10;
potGroup.add(glass);

const rim = new THREE.Mesh(
  new THREE.TorusGeometry(1.075, 0.02, 8, 64),
  new THREE.MeshStandardMaterial({ color: 0xfff6e6, metalness: 1, roughness: 0.18, envMapIntensity: 1.4 })
);
rim.rotation.x = Math.PI / 2;
rim.position.y = 2.12;
potGroup.add(rim);

const shadow = new THREE.Mesh(
  new THREE.PlaneGeometry(4.2, 4.2),
  new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
);
shadow.rotation.x = -Math.PI / 2;
shadow.position.y = 0.012;
potGroup.add(shadow);

const causticMat = new THREE.MeshBasicMaterial({
  map: causticTex,
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  opacity: 0.12,
});
const caustic = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 4.8), causticMat);
caustic.rotation.x = -Math.PI / 2;
caustic.position.y = 0.02;
caustic.renderOrder = 1;
potGroup.add(caustic);

// --- Water: an inset lathe wall plus a surface disc, both custom-shaded -----------------------
const waterU = {
  uTime: { value: 0 },
  uBrew: { value: 0 },
  uLife: { value: 0 },
  uBloomR: { value: 0.5 },
  uBloomC: { value: new THREE.Vector2(POT_X, 0.1) },
  uSwirl: { value: SWIRL_BASE },
  uClear: { value: new THREE.Color('#a9c9ba') },
  uAmber: { value: new THREE.Color('#c97c18') },
};

const waterVert = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorld = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const waterSideFrag = /* glsl */ `
  uniform float uTime;
  uniform float uBrew;
  uniform float uLife;
  uniform float uBloomR;
  uniform vec2 uBloomC;
  uniform vec3 uClear;
  uniform vec3 uAmber;
  varying vec3 vWorld;
  void main() {
    float dn = length(vWorld.xz - uBloomC) / max(uBloomR, 0.001);
    // Clear toward the surface, gold settling low around the leaves.
    float depth = 1.0 - smoothstep(0.4, 1.45, vWorld.y);
    float prox = uLife * (1.0 - smoothstep(0.25, 1.0, dn)) * (0.3 + 0.7 * depth);
    float tint = clamp(uBrew * (0.3 + 0.7 * depth) + prox * 0.5, 0.0, 1.0);
    float hFrac = clamp((vWorld.y - 0.1) / 1.45, 0.0, 1.0);
    vec3 col = mix(uClear, uAmber, tint);
    col *= 0.8 + 0.2 * hFrac;
    col += uAmber * 0.14 * sin(vWorld.y * 9.0 - uTime * 1.3 + vWorld.x * 2.6 + vWorld.z * 2.2) * (0.35 + 0.65 * tint);
    float alpha = 0.08 + tint * 0.58;
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const waterTopFrag = /* glsl */ `
  uniform float uTime;
  uniform float uBrew;
  uniform float uLife;
  uniform float uBloomR;
  uniform float uSwirl;
  uniform vec2 uBloomC;
  uniform vec3 uClear;
  uniform vec3 uAmber;
  varying vec3 vWorld;
  void main() {
    vec2 centre = vec2(${POT_X.toFixed(2)}, 0.0);
    vec2 p = vWorld.xz - centre;
    float rr = clamp(length(p) / 0.94, 0.0, 1.0);
    float ang = atan(p.y, p.x);
    float swept = ang + rr * 4.0 - uTime * uSwirl;
    float streak = 0.5 + 0.5 * sin(swept * 5.0 + sin(rr * 12.0 - uTime * 0.5) * 1.6);
    float dn = length(vWorld.xz - uBloomC) / max(uBloomR, 0.001);
    // Gold spreading from above the leaf bed, clearer toward the rim.
    float prox = uLife * (1.0 - smoothstep(0.25, 1.0, dn));
    float tint = clamp(uBrew * (0.3 + 0.6 * (1.0 - rr)) + prox * 0.45, 0.0, 1.0);
    vec3 col = mix(uClear, uAmber, clamp(tint + 0.05, 0.0, 1.0));
    col *= 0.72 + 0.28 * (1.0 - rr);
    col += uAmber * streak * 0.16 * (0.3 + 0.7 * tint);
    float alpha = 0.14 + tint * 0.55;
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const waterProfile = [
  [0.28, 0.1], [0.49, 0.14], [0.69, 0.28], [0.84, 0.55],
  [0.92, 0.92], [0.9, 1.22], [0.94, 1.5], [0.94, 1.55],
].map(([r, y]) => new THREE.Vector2(r, y));
const waterWall = new THREE.Mesh(
  new THREE.LatheGeometry(waterProfile, 48),
  new THREE.ShaderMaterial({
    uniforms: waterU,
    vertexShader: waterVert,
    fragmentShader: waterSideFrag,
    transparent: true,
    depthWrite: false,
  })
);
waterWall.renderOrder = 2;
potGroup.add(waterWall);

const waterSurface = new THREE.Mesh(
  new THREE.CircleGeometry(0.94, 48),
  new THREE.ShaderMaterial({
    uniforms: waterU,
    vertexShader: waterVert,
    fragmentShader: waterTopFrag,
    transparent: true,
    depthWrite: false,
  })
);
waterSurface.rotation.x = -Math.PI / 2;
waterSurface.position.y = 1.551;
waterSurface.renderOrder = 3;
potGroup.add(waterSurface);

// The expanding amber bloom, a soft additive glow inside the water.
const bloomSprite = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: bloomTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0,
    fog: false,
  })
);
bloomSprite.position.set(0, 0.5, 0.1);
bloomSprite.renderOrder = 4;
potGroup.add(bloomSprite);

const glowLight = new THREE.PointLight(0xff9a2e, 0, 5, 2);
glowLight.position.set(0, 0.5, 0.1);
potGroup.add(glowLight);

// --- Steam ------------------------------------------------------------------------------------
const steam = [];
for (let i = 0; i < 3; i++) {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: steamTex, transparent: true, depthWrite: false, opacity: 0, fog: false })
  );
  sprite.renderOrder = 8;
  potGroup.add(sprite);
  steam.push({ sprite, off: i / 3, ph: rand() * Math.PI * 2 });
}

// --- Leaves -----------------------------------------------------------------------------------
// A tapered strip; the roll (curl) happens in the vertex shader, wrapped into a spiral pellet
// at curl = 1 and a gently bowed open leaf at curl = 0.
const leafGeo = new THREE.PlaneGeometry(0.17, 0.5, 2, 12);
{
  const pos = leafGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const frac = (y + 0.25) / 0.5;
    const taper = 0.25 + 0.75 * Math.pow(Math.sin(Math.PI * frac), 0.65);
    pos.setX(i, pos.getX(i) * taper);
  }
}
const curlAttr = new THREE.InstancedBufferAttribute(new Float32Array(LEAF_COUNT), 1);
curlAttr.setUsage(THREE.DynamicDrawUsage);
leafGeo.setAttribute('aCurl', curlAttr);
const tintAttr = new THREE.InstancedBufferAttribute(new Float32Array(LEAF_COUNT), 1);
leafGeo.setAttribute('aTint', tintAttr);

const leafMat = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  roughness: 0.38,
  metalness: 0.04,
  side: THREE.DoubleSide,
  envMapIntensity: 0.5,
});
leafMat.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      /* glsl */ `
        #include <common>
        attribute float aCurl;
        attribute float aTint;
        varying float vCurlV;
        varying float vTintV;
        float leafAngle(float y, float curl) {
          float total = 0.7 + curl * 12.3;
          return ((y + 0.25) / 0.5 - 0.5) * total;
        }
        vec3 leafBend(vec3 p, float curl) {
          float total = 0.7 + curl * 12.3;
          float phi = leafAngle(p.y, curl);
          float frac = clamp(phi / total + 0.5, 0.0, 1.0);
          float r = (0.5 / total) * (0.5 + 1.05 * frac);
          return vec3(p.x, sin(phi) * r, (cos(phi) - 1.0) * r);
        }
      `
    )
    .replace(
      '#include <beginnormal_vertex>',
      /* glsl */ `
        #include <beginnormal_vertex>
        float phiN = leafAngle(position.y, aCurl);
        objectNormal = vec3(0.0, sin(phiN), cos(phiN));
      `
    )
    .replace(
      '#include <begin_vertex>',
      /* glsl */ `
        #include <begin_vertex>
        vCurlV = aCurl;
        vTintV = aTint;
        transformed = leafBend(position, aCurl);
      `
    );
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vCurlV;\nvarying float vTintV;')
    .replace(
      '#include <color_fragment>',
      /* glsl */ `
        #include <color_fragment>
        vec3 rolledCol = vec3(0.10, 0.075, 0.038);
        vec3 openCol = vec3(0.062, 0.092, 0.03);
        diffuseColor.rgb *= mix(openCol, rolledCol, smoothstep(0.1, 0.8, vCurlV));
        diffuseColor.rgb *= 0.82 + 0.36 * vTintV;
      `
    );
};

const leavesMesh = new THREE.InstancedMesh(leafGeo, leafMat, LEAF_COUNT);
leavesMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
potGroup.add(leavesMesh);

const leaves = [];
const REST_CLEAR = 0.56; // open-leaf tip reach (0.44 max) + bob (0.045) + margin, above the floor
for (let i = 0; i < LEAF_COUNT; i++) {
  const floater = i % 5 === 2; // six leaves rise to drift just under the surface
  const rad = 0.08 + Math.sqrt(rand()) * 0.38;
  leaves.push({
    t0: DROP_START + i * DROP_STAGGER,
    rad,
    a0: rand() * Math.PI * 2,
    restY: potFloorAt(rad) + REST_CLEAR + rand() * 0.26,
    spawnY: 2.16 + rand() * 0.22,
    size: 0.8 + rand() * 0.35,
    rx0: rand() * Math.PI * 2,
    ry0: rand() * Math.PI * 2,
    rz0: rand() * Math.PI * 2,
    w1: 4.5 + rand() * 4,
    ph: rand() * Math.PI * 2,
    bobW: 0.6 + rand() * 0.5,
    orbW: 0.05 + rand() * 0.06,
    uOff: i * UNFURL_STAGGER + rand() * 0.18,
    floater,
    riseT0: 4.4 + rand() * 0.9,
    riseY: 1.32 + rand() * 0.06,
  });
  tintAttr.setX(i, rand());
}
tintAttr.needsUpdate = true;

const dummy = new THREE.Object3D();

function updateLeaves(t) {
  for (let i = 0; i < LEAF_COUNT; i++) {
    const L = leaves[i];
    const dt = t - L.t0;
    let curl = 1;
    if (dt <= 0) {
      // Not yet dropped: zero scale, parked at its spawn column (never left at unit scale).
      dummy.position.set(Math.sin(L.a0) * L.rad, L.spawnY, Math.cos(L.a0) * L.rad);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(0.0001);
    } else {
      const scaleIn = Math.min(1, dt / 0.12);
      const fallP = Math.min(dt / FALL_TIME, 1);
      const sinkP = clamp01((dt - FALL_TIME) / SINK_TIME);
      const settleT = L.t0 + FALL_TIME + SINK_TIME;
      const orbit = Math.max(0, t - settleT);
      const ang = L.a0 + orbit * L.orbW;
      const px = Math.sin(ang) * L.rad;
      const pz = Math.cos(ang) * L.rad;
      let py = L.spawnY + (WATER_LEVEL - L.spawnY) * fallP * fallP;
      py += (L.restY - WATER_LEVEL) * (1 - Math.pow(1 - sinkP, 3));
      if (L.floater) py += (L.riseY - L.restY) * easeInOut((t - L.riseT0) / 2.2);
      py += 0.045 * Math.sin(t * L.bobW + L.ph) * easeInOut((t - settleT) / 1.4);
      const spiral = (1 - fallP) * 0.2;
      dummy.position.set(
        px + Math.sin(t * 5 + L.ph * 3) * spiral,
        py,
        pz + Math.cos(t * 4.4 + L.ph * 5) * spiral
      );
      const spin = L.ph + L.w1 * Math.min(dt, FALL_TIME + 0.3) + 0.16 * orbit;
      dummy.rotation.set(L.rx0 + spin * 0.7, L.ry0 + spin * 1.3, L.rz0 + spin * 0.5);
      dummy.scale.setScalar(L.size * scaleIn);
      curl = 0.07 + 0.93 * (1 - easeInOut((t - UNFURL_START - L.uOff) / UNFURL_SPAN));
    }
    dummy.updateMatrix();
    leavesMesh.setMatrixAt(i, dummy.matrix);
    curlAttr.setX(i, curl);
  }
  leavesMesh.instanceMatrix.needsUpdate = true;
  curlAttr.needsUpdate = true;
}

// --- The frame: everything reads off the clock ------------------------------------------------
function update(t) {
  const brewP = clamp01((t - BREW_START) / BREW_SPAN);
  const brew = 0.5 - 0.5 * Math.cos(Math.PI * brewP);
  const bloomP = clamp01((t - BLOOM_START) / BLOOM_SPAN);
  const life = Math.pow(Math.sin(Math.PI * bloomP), 0.85);
  const bloomR = 0.3 + 1.45 * Math.pow(bloomP, 1.4);

  waterU.uTime.value = t;
  waterU.uBrew.value = brew;
  waterU.uLife.value = life;
  waterU.uBloomR.value = bloomR;
  waterU.uSwirl.value = SWIRL_BASE + 0.5 * Math.exp(-Math.max(0, t - 1.2) * 0.16);

  bloomSprite.material.opacity = 0.38 * life;
  const bs = 0.7 + 3.1 * Math.pow(bloomP, 1.4);
  bloomSprite.scale.set(bs, bs, 1);
  glowLight.intensity = brew * 1.5 + life * 1.1;
  causticMat.opacity = 0.1 + brew * 0.42;

  updateLeaves(t);

  for (const w of steam) {
    const u = (t * 0.22 + w.off) % 1;
    w.sprite.position.set(
      Math.sin(u * 7 + w.ph) * 0.14,
      2.0 + u * 0.3,
      Math.cos(u * 6 + w.ph * 2) * 0.1
    );
    w.sprite.material.opacity = Math.sin(u * Math.PI) * 0.3;
    const sc = 0.45 + u * 0.35;
    w.sprite.scale.set(sc, sc, 1);
  }

  camera.position.set(0.35 + Math.sin(t * 0.11) * 0.03, 2.35 + Math.sin(t * 0.21) * 0.05, 5.5);
  camera.lookAt(0.76, 0.98, 0);

  if (elPhase) {
    elPhase.textContent = t < 2.6 ? 'DROPPING' : t < 5.6 ? 'UNFURLING' : 'STEEPING';
    elTemp.textContent = (92 - Math.min(7.5, t * 0.55)).toFixed(1) + '\u00B0C';
    // Steep clock on the copy's three-minute scale (30× real time), settled at 03:00.
    const steep = Math.min(180, Math.max(0, (t - 0.8) * 30));
    const mm = String(Math.floor(steep / 60)).padStart(2, '0');
    const ss = String(Math.floor(steep % 60)).padStart(2, '0');
    elClock.textContent = mm + ':' + ss;
    elAmber.textContent = String(Math.round(brew * 100)).padStart(2, '0') + '%';
  }
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// One synchronous frame so the very first capture already shows the composed scene.
update(0.9);
renderer.render(scene, camera);

renderer.setAnimationLoop((nowMs) => {
  update(nowMs / 1000);
  renderer.render(scene, camera);
});
