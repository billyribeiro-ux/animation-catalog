/**
 * GPU cloth that stretches, whitens under stress and tears along its threads.
 *
 * A 64x40 verlet cloth lives in two ping-pong textures (position, previous). An 8-link
 * link texture - four structural, four shear links per particle, each with its own rest
 * length and an alive flag - drives both the spring forces of the integration pass and a
 * dedicated tear pass that kills any link stretched past its limit. Springs pull toward
 * their neighbours Jacobi-style from the same texture, pins hold the top row, the pointer
 * grabs a disc of particles and drags it, and the render pass fetches position, normals
 * and per-edge tear state straight from the textures, discarding fragments at snapped
 * edges so real holes open where the cloth failed.
 */
import * as THREE from 'three';
import { GPUComputationRenderer } from 'three/addons/misc/GPUComputationRenderer.js';

// --- Tunables ---------------------------------------------------------------------------------
const GRID_W = 64; // particles across
const GRID_H = 40; // particles down
const CLOTH_W = 2.9; // world width of the cloth
const CLOTH_H = 1.85; // world height of the cloth
const LINKS = 8; // links per particle: 4 structural, 4 shear
const SIM_DT = 1 / 180; // seconds per verlet step
const SIM_RATE = 360; // verlet steps per real second (wall-clock; capped per frame)
const MAX_STEPS = 12; // substep cap per rendered frame (the shared gate runs at 3-8 fps)
const WARM_SUBSTEPS = 90; // settle passes before the first rendered frame
const DAMPING = 0.985; // velocity kept per step
const STIFF = 0.45; // Jacobi constraint stiffness (position-based, per active link)
const GRAVITY = -7.2; // world units per sim second squared
const TEAR_STRETCH = 2.0; // stretch at which a link snaps
const GRAB_R = 0.055; // grab radius, in cloth uv
const FLOOR_Y = -1.62; // world height of the floor
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const grabEl = document.querySelector('[data-grab]');
const loadEl = document.querySelector('[data-load]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#161318');
scene.fog = new THREE.Fog('#161318', 5, 11);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 40);
camera.position.set(0, 0.12, 3.3);

const clothGroup = new THREE.Group();
clothGroup.rotation.y = 0.3;
scene.add(clothGroup);

// --- Link texture: 64 x (40 * 8), RGBA = (targetU, targetV, restLen, alive) ---------------------
const buildLinks = () => {
  const data = new Float32Array(GRID_W * GRID_H * LINKS * 4);
  const restX = CLOTH_W / (GRID_W - 1);
  const restY = CLOTH_H / (GRID_H - 1);
  const setLink = (px, py, k, dx, dy) => {
    const tx = px + dx;
    const ty = py + dy;
    const o = ((py * GRID_W + px) * LINKS + k) * 4;
    if (tx < 0 || tx >= GRID_W || ty < 0 || ty >= GRID_H) {
      data[o + 3] = 0;
      return;
    }
    data[o + 0] = (tx + 0.5) / GRID_W;
    data[o + 1] = (ty + 0.5) / GRID_H;
    data[o + 2] = Math.hypot(dx * restX, dy * restY);
    data[o + 3] = 1;
  };
  for (let py = 0; py < GRID_H; py++) {
    for (let px = 0; px < GRID_W; px++) {
      setLink(px, py, 0, 1, 0);
      setLink(px, py, 1, -1, 0);
      setLink(px, py, 2, 0, 1);
      setLink(px, py, 3, 0, -1);
      setLink(px, py, 4, 1, 1);
      setLink(px, py, 5, -1, -1);
      setLink(px, py, 6, 1, -1);
      setLink(px, py, 7, -1, 1);
    }
  }
  return data;
};

const linkGpu = new GPUComputationRenderer(GRID_W, GRID_H * LINKS, renderer);
const linksVar = linkGpu.addVariable(
  'textureLinks',
  /* glsl */ `
    uniform sampler2D uPosTex;
    uniform float uTearStretch;

    void main() {
      vec2 uv = gl_FragCoord.xy / resolution;
      vec4 l = texture2D(textureLinks, uv);
      if (l.w < 0.5) {
        gl_FragColor = l;
        return;
      }
      float linkRow = floor(uv.y * resolution.y);
      float py = floor(linkRow / ${LINKS.toFixed(1)});
      vec2 myUv = vec2(uv.x, (py + 0.5) / (resolution.y / ${LINKS.toFixed(1)}));
      vec3 myPos = texture2D(uPosTex, myUv).xyz;
      vec3 targetPos = texture2D(uPosTex, vec2(l.x, l.y)).xyz;
      float stretch = distance(targetPos, myPos) / max(l.z, 1e-5);
      if (stretch > uTearStretch) l.w = 0.0;
      gl_FragColor = l;
    }
  `,
  (() => {
    const texture = linkGpu.createTexture();
    texture.image.data.set(buildLinks());
    return texture;
  })()
);
linkGpu.setVariableDependencies(linksVar, [linksVar]);
const posTexUniform = { value: null };
linksVar.material.uniforms.uPosTex = posTexUniform;
linksVar.material.uniforms.uTearStretch = { value: TEAR_STRETCH };
const linkError = linkGpu.init();
if (linkError !== null) console.error(linkError);

// --- Cloth state: position + previous ----------------------------------------------------------
const clothGpu = new GPUComputationRenderer(GRID_W, GRID_H, renderer);
const posVar = clothGpu.addVariable(
  'texturePosition',
  /* glsl */ `
    uniform sampler2D uLinks;
    uniform float uDt2;
    uniform vec3 uWind;
    uniform float uGrabActive;
    uniform vec2 uGrabUv;
    uniform vec3 uGrabTarget;
    uniform float uClothW;
    uniform float uClothH;
    uniform float uStiff;
    uniform float uDamping;
    uniform float uGravity;
    uniform float uFloorY;

    void main() {
      vec2 uv = gl_FragCoord.xy / resolution;
      vec3 pos = texture2D(texturePosition, uv).xyz;
      vec3 prev = texture2D(texturePrevious, uv).xyz;

      vec3 acc = vec3(0.0, uGravity, 0.0) + uWind;
      acc.x += 0.5 * sin(pos.y * 2.3 + pos.x * 1.7);
      acc.z += 0.4 * sin(pos.y * 2.9 + 1.3 + pos.x * 1.3);
      vec3 vel = (pos - prev) * uDamping;
      vec3 npos = pos + vel + acc * uDt2;

      // Position-based constraint projection: pull this particle toward the rest length of
      // each active link (half the correction; Jacobi over the previous positions).
      float linkRow0 = floor(uv.y * resolution.y) * ${LINKS.toFixed(1)};
      vec3 corr = vec3(0.0);
      float cnt = 0.0;
      for (int k = 0; k < ${LINKS.toFixed(0)}; k++) {
        vec4 l = texture2D(uLinks, vec2(uv.x, (linkRow0 + float(k) + 0.5) / (resolution.y * ${LINKS.toFixed(1)})));
        if (l.w > 0.5) {
          vec3 d = texture2D(texturePosition, vec2(l.x, l.y)).xyz - npos;
          float dl = max(length(d), 1e-5);
          corr += d * ((dl - l.z) / dl) * 0.5;
          cnt += 1.0;
        }
      }
      npos += corr * (uStiff / max(cnt, 1.0));

      if (npos.y < uFloorY) {
        npos.y = uFloorY;
        npos.x = mix(prev.x, pos.x, 0.6);
        npos.z = mix(prev.z, pos.z, 0.6);
      }
      if (uv.y > (resolution.y - 1.0) / resolution.y + 0.001) {
        npos = vec3((uv.x - 0.5) * uClothW, (uv.y - 0.5) * uClothH, 0.0);
      }
      if (uGrabActive > 0.5) {
        float gd = length(uv - uGrabUv);
        npos = mix(npos, uGrabTarget, 0.5 * smoothstep(${(GRAB_R * 1.55).toFixed(3)}, ${(GRAB_R * 0.36).toFixed(3)}, gd));
      }
      gl_FragColor = vec4(npos, 1.0);
    }
  `,
  (() => {
    const texture = clothGpu.createTexture();
    const data = texture.image.data;
    for (let py = 0; py < GRID_H; py++) {
      for (let px = 0; px < GRID_W; px++) {
        const o = (py * GRID_W + px) * 4;
        data[o + 0] = (px / (GRID_W - 1) - 0.5) * CLOTH_W;
        data[o + 1] = (py / (GRID_H - 1) - 0.5) * CLOTH_H;
        data[o + 2] = 0;
        data[o + 3] = 1;
      }
    }
    return texture;
  })()
);
const prevVar = clothGpu.addVariable(
  'texturePrevious',
  /* glsl */ `
    void main() {
      vec2 uv = gl_FragCoord.xy / resolution;
      gl_FragColor = texture2D(texturePosition, uv);
    }
  `,
  (() => {
    const texture = clothGpu.createTexture();
    const data = texture.image.data;
    for (let py = 0; py < GRID_H; py++) {
      for (let px = 0; px < GRID_W; px++) {
        const o = (py * GRID_W + px) * 4;
        data[o + 0] = (px / (GRID_W - 1) - 0.5) * CLOTH_W;
        data[o + 1] = (py / (GRID_H - 1) - 0.5) * CLOTH_H;
        data[o + 2] = 0;
        data[o + 3] = 1;
      }
    }
    return texture;
  })()
);
clothGpu.setVariableDependencies(posVar, [posVar, prevVar]);
clothGpu.setVariableDependencies(prevVar, [posVar, prevVar]);
const posUniforms = posVar.material.uniforms;
posUniforms.uLinks = { value: null };
posUniforms.uDt2 = { value: SIM_DT * SIM_DT };
posUniforms.uWind = { value: new THREE.Vector3() };
posUniforms.uGrabActive = { value: 0 };
posUniforms.uGrabUv = { value: new THREE.Vector2(0.5, 0.5) };
posUniforms.uGrabTarget = { value: new THREE.Vector3() };
posUniforms.uClothW = { value: CLOTH_W };
posUniforms.uClothH = { value: CLOTH_H };
posUniforms.uStiff = { value: STIFF };
posUniforms.uDamping = { value: DAMPING };
posUniforms.uGravity = { value: GRAVITY };
posUniforms.uFloorY = { value: FLOOR_Y };
const clothError = clothGpu.init();
if (clothError !== null) console.error(clothError);

// Warm-start: settle the linen before the first capture so the early frames show a
// hanging cloth instead of the drop transient tearing links mid-air.
posTexUniform.value = clothGpu.getCurrentRenderTarget(posVar).texture;
linkGpu.compute();
posUniforms.uLinks.value = linkGpu.getCurrentRenderTarget(linksVar).texture;
for (let i = 0; i < WARM_SUBSTEPS; i++) clothGpu.compute();

// --- Render mesh -------------------------------------------------------------------------------
const posUniform = { value: null };
const linksUniform = { value: null };
const clothMat = new THREE.ShaderMaterial({
  uniforms: {
    uPos: posUniform,
    uLinks: linksUniform,
    uGridW: { value: GRID_W },
    uGridH: { value: GRID_H },
    uLinkCount: { value: LINKS },
    uSun: { value: new THREE.Vector3(0.45, 0.75, 0.55).normalize() },
  },
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    uniform sampler2D uPos;
    uniform sampler2D uLinks;
    uniform float uGridW;
    uniform float uGridH;
    uniform float uLinkCount;
    varying vec2 vUv;
    varying vec3 vNormal;
    varying float vStress;
    varying float vRightAlive;
    varying float vDownAlive;
    varying vec2 vCell;
    void main() {
      vUv = uv;
      vCell = vec2(uv.x * (uGridW - 1.0), uv.y * (uGridH - 1.0));
      vec3 p = texture2D(uPos, uv).xyz;
      vec2 e = vec2(1.0 / uGridW, 1.0 / uGridH);
      vec3 px = texture2D(uPos, uv + vec2(e.x, 0.0)).xyz;
      vec3 pX = texture2D(uPos, uv - vec2(e.x, 0.0)).xyz;
      vec3 py = texture2D(uPos, uv + vec2(0.0, e.y)).xyz;
      vec3 pY = texture2D(uPos, uv - vec2(0.0, e.y)).xyz;
      vNormal = normalize(cross(px - pX, py - pY));

      float j = floor(uv.y * (uGridH - 1.0) + 0.5);
      float row0 = j * uLinkCount;
      vec4 lRight = texture2D(uLinks, vec2(uv.x, (row0 + 0.5) / (uGridH * uLinkCount)));
      vec4 lDown = texture2D(uLinks, vec2(uv.x, (row0 + 2.5) / (uGridH * uLinkCount)));
      vRightAlive = lRight.w;
      vDownAlive = lDown.w;
      vec3 self = p;
      float sRight = distance(texture2D(uPos, lRight.xy).xyz, self) / max(lRight.z, 1e-5);
      float sDown = distance(texture2D(uPos, lDown.xy).xyz, self) / max(lDown.z, 1e-5);
      vStress = max(sRight * lRight.w, sDown * lDown.w);

      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uSun;
    varying vec2 vUv;
    varying vec3 vNormal;
    varying float vStress;
    varying float vRightAlive;
    varying float vDownAlive;
    varying vec2 vCell;

    void main() {
      float fx = fract(vCell.x);
      float fy = fract(vCell.y);
      if (fx < 0.24 && vRightAlive < 0.5) discard;
      if (fy < 0.24 && vDownAlive < 0.5) discard;

      float warp = sin(vUv.x * 190.0) * 0.5 + 0.5;
      float weft = sin(vUv.y * 130.0) * 0.5 + 0.5;
      vec3 linen = vec3(0.83, 0.79, 0.72) * (0.88 + 0.07 * warp * weft);

      vec3 n = normalize(vNormal);
      float dif = max(dot(n, uSun), 0.0) + 0.35 * max(dot(-n, uSun), 0.0);
      vec3 col = linen * (0.42 + 0.68 * dif);

      float stress = smoothstep(1.12, 1.4, vStress);
      col = mix(col, vec3(0.94, 0.62, 0.4), stress * 0.65);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const clothMesh = new THREE.Mesh(new THREE.PlaneGeometry(CLOTH_W, CLOTH_H, GRID_W - 1, GRID_H - 1), clothMat);
clothGroup.add(clothMesh);

// Rail and pins
const railMat = new THREE.MeshStandardMaterial({ color: 0x3a3540, metalness: 0.6, roughness: 0.4 });
const rail = new THREE.Mesh(new THREE.BoxGeometry(CLOTH_W + 0.24, 0.05, 0.05), railMat);
rail.position.set(0, CLOTH_H / 2 + 0.06, 0);
clothGroup.add(rail);
const pinGeo = new THREE.SphereGeometry(0.035, 10, 10);
const pinMesh = new THREE.InstancedMesh(pinGeo, railMat, Math.floor(GRID_W / 4) + 1);
const pinDummy = new THREE.Object3D();
for (let i = 0; i <= Math.floor(GRID_W / 4); i++) {
  const px = i * 4;
  pinDummy.position.set((px / (GRID_W - 1) - 0.5) * CLOTH_W, CLOTH_H / 2 - 0.01, 0);
  pinDummy.updateMatrix();
  pinMesh.setMatrixAt(i, pinDummy.matrix);
}
clothGroup.add(pinMesh);

// Studio dressing
const wall = new THREE.Mesh(
  new THREE.PlaneGeometry(14, 9),
  new THREE.ShaderMaterial({
    depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        float spot = exp(-dot(vUv - vec2(0.62, 0.6), vUv - vec2(0.62, 0.6)) * 5.5);
        vec3 col = vec3(0.086, 0.075, 0.09) + vec3(0.16, 0.13, 0.1) * spot;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
wall.position.set(0, 0.4, -2.6);
scene.add(wall);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 10), new THREE.MeshBasicMaterial({ color: '#0d0b0f' }));
floor.rotation.x = -Math.PI / 2;
floor.position.y = FLOOR_Y - 0.01;
scene.add(floor);
scene.add(new THREE.AmbientLight(0xffffff, 0.5));
const key = new THREE.DirectionalLight(0xfff0dc, 1.2);
key.position.set(1.6, 2.4, 2);
scene.add(key);

// --- Pointer grab ------------------------------------------------------------------------------
const planeNormal = new THREE.Vector3(0, 0, 1).applyQuaternion(clothGroup.quaternion).normalize();
const grabPlane = new THREE.Plane().setFromNormalAndCoplanarPoint(planeNormal, clothGroup.position);
const raycaster = new THREE.Raycaster();
const hit = new THREE.Vector3();
const localHit = new THREE.Vector3();
let grabbing = false;

const toLocalUv = (point) => {
  localHit.copy(point);
  clothGroup.worldToLocal(localHit);
  return new THREE.Vector2(localHit.x / CLOTH_W + 0.5, localHit.y / CLOTH_H + 0.5);
};

stage.addEventListener('pointerdown', (event) => {
  raycaster.setFromCamera(
    new THREE.Vector2((event.clientX / window.innerWidth) * 2 - 1, -(event.clientY / window.innerHeight) * 2 + 1),
    camera
  );
    if (raycaster.ray.intersectPlane(grabPlane, hit)) {
      const uv = toLocalUv(hit);
      if (uv.x > -0.05 && uv.x < 1.05 && uv.y > -0.05 && uv.y < 1.05) {
        grabbing = true;
        grabOrigin.copy(hit);
        posUniforms.uGrabActive.value = 1;
        posUniforms.uGrabUv.value.copy(uv.clamp(new THREE.Vector2(0.02, 0.02), new THREE.Vector2(0.98, 0.98)));
        posUniforms.uGrabTarget.value.copy(hit);
        stage.setPointerCapture(event.pointerId);
      }
    }
});
stage.addEventListener('pointermove', (event) => {
  if (!grabbing) return;
  raycaster.setFromCamera(
    new THREE.Vector2((event.clientX / window.innerWidth) * 2 - 1, -(event.clientY / window.innerHeight) * 2 + 1),
    camera
  );
  if (raycaster.ray.intersectPlane(grabPlane, hit)) {
    posUniforms.uGrabTarget.value.copy(hit);
  }
});
const release = () => {
  grabbing = false;
  posUniforms.uGrabActive.value = 0;
};
stage.addEventListener('pointerup', release);
stage.addEventListener('pointercancel', release);

// --- Loop --------------------------------------------------------------------------------------
const grabOrigin = new THREE.Vector3();
let lastNow = performance.now() / 1000;
let windPhase = 0;
let simDebt = 0;

const frame = () => {
  const now = performance.now() / 1000;
  const dt = Math.min(0.1, now - lastNow);
  lastNow = now;
  windPhase += dt * 0.55;

  posUniforms.uWind.value.set(Math.sin(windPhase * 1.1) * 0.5, 0, Math.cos(windPhase * 0.7) * 0.35);

  // Tear pass against the positions as they stand at the end of the last frame, then the
  // verlet-and-projection integration, stepped against the wall clock.
  posTexUniform.value = clothGpu.getCurrentRenderTarget(posVar).texture;
  linkGpu.compute();
  posUniforms.uLinks.value = linkGpu.getCurrentRenderTarget(linksVar).texture;
  simDebt += dt * SIM_RATE;
  let steps = 0;
  while (simDebt >= 1 && steps < MAX_STEPS) {
    clothGpu.compute();
    simDebt -= 1;
    steps++;
  }
  if (steps === 0) clothGpu.compute();

  posUniform.value = clothGpu.getCurrentRenderTarget(posVar).texture;
  linksUniform.value = linkGpu.getCurrentRenderTarget(linksVar).texture;
  renderer.render(scene, camera);

  grabEl.textContent = grabbing ? 'grabbing' : 'released';
  if (grabbing) {
    const pull = posUniforms.uGrabTarget.value.distanceTo(grabOrigin) * 30;
    loadEl.textContent = `pull ${pull.toFixed(1)} cm`;
    loadEl.classList.add('hot');
  } else {
    loadEl.textContent = 'idle';
    loadEl.classList.remove('hot');
  }
};
renderer.setAnimationLoop(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
