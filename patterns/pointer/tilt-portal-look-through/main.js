/**
 * Ring portal look-through: a Three.js render target renders an alternate sunlit architectural
 * sanctuary from a parallax-shifted perspective camera, then projects it pixel-for-pixel inside
 * a tilting circular bronze portal ring in a dark obsidian exterior scene.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const PARALLAX_X = 3.4; // horizontal camera shift inside the portal world
const PARALLAX_Y = 2.3; // vertical camera shift inside the portal world
const RING_TILT = 0.26; // maximum portal ring pitch/yaw tilt in radians
const PORTAL_OFFSET_X = 1.65; // world x offset of the ring so copy sits cleanly on the left
const DAMP_RATE = 8.0; // framerate-independent exponential damping rate (per second)
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-portal-stage]');
const canvasWrap = document.querySelector('[data-canvas]');
const parallaxOut = document.querySelector('[data-parallax-out]');
const stateOut = document.querySelector('[data-state-out]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
const DPR = Math.min(window.devicePixelRatio || 1, 1.25);
renderer.setPixelRatio(DPR);
canvasWrap.appendChild(renderer.domElement);

const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 100);
camera.position.set(0, 0, 8.6);

// Dedicated square camera centered on the alternate sanctuary so the portal disc frames it cleanly
const interiorCamera = new THREE.PerspectiveCamera(46, 1, 0.1, 120);
interiorCamera.position.set(0, 0.3, 7.6);

const portalTarget = new THREE.WebGLRenderTarget(768, 768, {
  minFilter: THREE.LinearFilter,
  magFilter: THREE.LinearFilter,
});

// === Exterior scene: dark obsidian void with the brushed-bronze portal ring ===================
const exteriorScene = new THREE.Scene();
exteriorScene.background = new THREE.Color('#08090d');

const extAmbient = new THREE.AmbientLight(0x4b5268, 1.4);
exteriorScene.add(extAmbient);
const extKey = new THREE.DirectionalLight(0xffcf8b, 2.5);
extKey.position.set(5, 6, 7);
exteriorScene.add(extKey);
const extRim = new THREE.PointLight(0xffa445, 22, 24, 2);
extRim.position.set(PORTAL_OFFSET_X + 2.2, -1.8, 3.2);
exteriorScene.add(extRim);

// Subtle dark architectural frame ribs in the exterior background
const gridMat = new THREE.MeshBasicMaterial({ color: 0x181b25, transparent: true, opacity: 0.65 });
for (let i = -6; i <= 6; i++) {
  const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.014, 14), gridMat);
  bar.position.set(i * 1.35, 0, -4.5);
  exteriorScene.add(bar);
}

const portalGroup = new THREE.Group();
portalGroup.position.set(PORTAL_OFFSET_X, 0, 0);
exteriorScene.add(portalGroup);

const ringMat = new THREE.MeshStandardMaterial({
  color: 0xdca55a,
  metalness: 0.88,
  roughness: 0.24,
  emissive: 0x5c3308,
  emissiveIntensity: 0.25,
});
const outerRing = new THREE.Mesh(new THREE.TorusGeometry(2.12, 0.11, 24, 96), ringMat);
portalGroup.add(outerRing);

const innerBezel = new THREE.Mesh(
  new THREE.TorusGeometry(1.98, 0.032, 16, 96),
  new THREE.MeshStandardMaterial({
    color: 0xffdfaa,
    emissive: 0xffa63d,
    emissiveIntensity: 0.9,
    metalness: 0.5,
    roughness: 0.25,
  }),
);
innerBezel.position.z = 0.04;
portalGroup.add(innerBezel);

const dialRing = new THREE.Mesh(
  new THREE.RingGeometry(2.34, 2.365, 96),
  new THREE.MeshBasicMaterial({ color: 0x7b6a52, transparent: true, opacity: 0.45, side: THREE.DoubleSide }),
);
dialRing.position.z = 0.12;
portalGroup.add(dialRing);

const portalUniforms = {
  uPortalTex: { value: portalTarget.texture },
  uHover: { value: 0 },
};

const portalDisc = new THREE.Mesh(
  new THREE.CircleGeometry(2.04, 80),
  new THREE.ShaderMaterial({
    uniforms: portalUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec2 vLocal;
      void main() {
        vUv = uv;
        vLocal = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uPortalTex;
      uniform float uHover;
      varying vec2 vUv;
      varying vec2 vLocal;

      void main() {
        vec3 inside = texture2D(uPortalTex, vUv).rgb;
        float radial = length(vLocal);
        float edgeGlow = smoothstep(0.76, 0.99, radial);
        float vignette = mix(0.86, 1.0, smoothstep(1.0, 0.62, radial));
        vec3 col = inside * vignette;
        col = mix(col * vec3(0.78, 0.84, 0.96), col * 1.06, uHover);
        col += vec3(1.0, 0.74, 0.38) * edgeGlow * (0.32 + 0.48 * uHover);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  }),
);
portalGroup.add(portalDisc);

// === Interior scene: sunlit Mediterranean terracotta & sandstone sanctuary ===================
const interiorScene = new THREE.Scene();

const skyMesh = new THREE.Mesh(
  new THREE.SphereGeometry(52, 32, 24),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vPos;
      void main() {
        vPos = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vPos;
      void main() {
        float h = clamp(vPos.y, -0.2, 1.0);
        vec3 horizon = vec3(0.96, 0.72, 0.46);
        vec3 midSky = vec3(0.42, 0.69, 0.86);
        vec3 zenith = vec3(0.11, 0.31, 0.56);
        vec3 sky = mix(horizon, midSky, smoothstep(0.0, 0.24, h));
        sky = mix(sky, zenith, smoothstep(0.2, 0.65, h));
        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  }),
);
interiorScene.add(skyMesh);

// Bright front-angled sunlight so arches and columns show crisp sunlit faces and sculpted depth
const intAmbient = new THREE.HemisphereLight(0xfff4df, 0xd48b58, 1.45);
interiorScene.add(intAmbient);
const intSun = new THREE.DirectionalLight(0xfff0cc, 2.3);
intSun.position.set(5.5, 8.5, 9.0);
interiorScene.add(intSun);
const intFill = new THREE.DirectionalLight(0x8bc6f0, 0.95);
intFill.position.set(-6.0, 4.0, 4.0);
interiorScene.add(intFill);

// Distant warm sun disc centered behind the colonnade
const sunOrb = new THREE.Mesh(
  new THREE.SphereGeometry(2.1, 32, 32),
  new THREE.MeshBasicMaterial({ color: 0xfff3cb }),
);
sunOrb.position.set(0.4, 2.4, -22);
interiorScene.add(sunOrb);

const sandMat = new THREE.MeshStandardMaterial({ color: 0xe3b184, roughness: 0.72, metalness: 0.04 });
const stoneMat = new THREE.MeshStandardMaterial({ color: 0xf4ead8, roughness: 0.45, metalness: 0.06 });
const terraMat = new THREE.MeshStandardMaterial({ color: 0xc95d38, roughness: 0.48, metalness: 0.08 });
const goldMat = new THREE.MeshStandardMaterial({
  color: 0xffca6b,
  emissive: 0x6e3c05,
  emissiveIntensity: 0.35,
  roughness: 0.2,
  metalness: 0.86,
});

const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), sandMat);
floor.rotation.x = -Math.PI * 0.5;
floor.position.set(0, -2.25, -10);
interiorScene.add(floor);

// Stepped travertine courtyard stripes receding into -Z for strong floor parallax
for (let i = 0; i < 8; i++) {
  const band = new THREE.Mesh(new THREE.BoxGeometry(10, 0.06, 0.32), stoneMat);
  band.position.set(0, -2.22, 1.5 - i * 2.4);
  interiorScene.add(band);
}

// Symmetrical receding monumental arches framing the sanctuary corridor
const archSpecs = [
  { z: -2.0, spread: 2.05, height: 3.9, mat: stoneMat },
  { z: -6.2, spread: 2.35, height: 4.3, mat: terraMat },
  { z: -10.8, spread: 2.65, height: 4.7, mat: stoneMat },
  { z: -15.6, spread: 3.0, height: 5.2, mat: terraMat },
];
archSpecs.forEach(({ z, spread, height, mat }) => {
  const arch = new THREE.Group();
  arch.position.set(0, -2.25, z);

  const leftCol = new THREE.Mesh(new THREE.BoxGeometry(0.5, height, 0.54), mat);
  leftCol.position.set(-spread, height * 0.5, 0);
  const rightCol = new THREE.Mesh(new THREE.BoxGeometry(0.5, height, 0.54), mat);
  rightCol.position.set(spread, height * 0.5, 0);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(spread * 2 + 0.72, 0.46, 0.62), mat);
  lintel.position.set(0, height + 0.18, 0);

  arch.add(leftCol, rightCol, lintel);
  interiorScene.add(arch);
});

// Suspended golden geometric centerpiece right in the mid-foreground of the portal
const monolith = new THREE.Mesh(new THREE.OctahedronGeometry(0.76, 0), goldMat);
monolith.position.set(0, 0.22, -3.6);
interiorScene.add(monolith);

const halo = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.045, 16, 64), goldMat);
halo.position.set(0, 0.22, -3.6);
interiorScene.add(halo);

// Foreground framing columns close to the aperture for dramatic parallax sweep
const nearL = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 5.2, 24), terraMat);
nearL.position.set(-2.25, 0, 0.8);
interiorScene.add(nearL);

const nearR = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 5.2, 24), stoneMat);
nearR.position.set(2.25, 0, 0.8);
interiorScene.add(nearR);

const state = {
  hovered: false,
  targetX: 0,
  targetY: 0,
  curX: 0,
  curY: 0,
  hoverMix: 0,
};

function resize() {
  const width = Math.max(1, stage.clientWidth);
  const height = Math.max(1, stage.clientHeight);
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderScene(0);
}

function updatePointer(event) {
  const rect = stage.getBoundingClientRect();
  state.hovered = true;
  const portalCenterX = rect.left + rect.width * 0.64;
  const portalCenterY = rect.top + rect.height * 0.5;
  state.targetX = Math.max(-1, Math.min(1, (event.clientX - portalCenterX) / (rect.width * 0.36)));
  state.targetY = Math.max(-1, Math.min(1, (event.clientY - portalCenterY) / (rect.height * 0.4)));
}

stage.addEventListener('pointerenter', updatePointer);
stage.addEventListener('pointermove', updatePointer);
stage.addEventListener('pointerleave', () => {
  state.hovered = false;
  state.targetX = 0;
  state.targetY = 0;
});

function renderScene(timeSec) {
  monolith.rotation.y = 0.45 + timeSec * 0.48;
  monolith.position.y = 0.22 + Math.sin(timeSec * 1.4) * 0.14;
  halo.rotation.x = 0.6 + timeSec * 0.22;
  halo.rotation.y = -timeSec * 0.35;
  halo.position.y = monolith.position.y;
  dialRing.rotation.z = timeSec * 0.12;

  const scale = 0.94 + state.hoverMix * 0.11;
  portalGroup.scale.setScalar(scale);
  portalGroup.rotation.y = state.curX * RING_TILT;
  portalGroup.rotation.x = state.curY * RING_TILT;
  ringMat.emissiveIntensity = 0.22 + state.hoverMix * 0.72;
  portalUniforms.uHover.value = state.hoverMix;

  // Offset the interior camera inversely to peer around columns and arches inside the portal
  interiorCamera.position.set(
    -state.curX * PARALLAX_X,
    0.25 + state.curY * PARALLAX_Y,
    7.6 - state.hoverMix * 0.75,
  );
  interiorCamera.lookAt(0, 0.1, -6.5);

  renderer.setRenderTarget(portalTarget);
  renderer.render(interiorScene, interiorCamera);

  renderer.setRenderTarget(null);
  renderer.render(exteriorScene, camera);
}

new ResizeObserver(resize).observe(stage);
resize();

let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.4, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const alpha = 1 - Math.exp(-DAMP_RATE * dt);

  state.curX += (state.targetX - state.curX) * alpha;
  state.curY += (state.targetY - state.curY) * alpha;
  const targetHover = state.hovered ? 1 : 0;
  state.hoverMix += (targetHover - state.hoverMix) * alpha;

  const sx = state.curX >= 0 ? '+' : '';
  const sy = state.curY >= 0 ? '+' : '';
  parallaxOut.textContent = `${sx}${state.curX.toFixed(2)} · ${sy}${state.curY.toFixed(2)}`;
  stateOut.textContent = state.hovered ? 'ACTIVE PARALLAX' : 'STANDBY';

  renderScene(now / 1000);
  requestAnimationFrame(frame);
}

renderScene(0);
requestAnimationFrame(frame);
