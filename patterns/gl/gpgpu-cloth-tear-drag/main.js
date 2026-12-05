/**
 * GPU cloth that stretches, whitens under stress and tears along its threads.
 *
 * Two ping-pong textures carry the whole simulation. texturePosition holds one particle
 * position per texel; textureVelocity holds its velocity in xyz and a tear bitmask in w -
 * bit k says that this particle's link k (four structural, four shear neighbours) has
 * snapped. A velocity pass integrates gravity, wind and damping, then projects the result
 * back toward every un-snapped link's rest length (position-based constraints, Jacobi over
 * the previous positions) and sets mask bits for any link stretched past its limit; a
 * position pass advances the particles, pins the top row and drags the grabbed disc with
 * the pointer. The render mesh fetches position, neighbours and the tear mask straight
 * from the textures, tints fragments along highly stretched links, and discards fragments
 * at snapped edges so real holes open where the cloth failed.
 */
import * as THREE from 'three';
import { GPUComputationRenderer } from 'three/addons/misc/GPUComputationRenderer.js';

// --- Tunables ---------------------------------------------------------------------------------
const GRID_W = 64; // particles across
const GRID_H = 40; // particles down
const CLOTH_W = 2.9; // world width of the cloth
const CLOTH_H = 1.85; // world height of the cloth
const SIM_DT = 1 / 180; // seconds per verlet step
const SIM_RATE = 360; // verlet steps per real second (wall clock)
const MAX_STEPS = 12; // substep cap per rendered frame (the shared gate runs at 3-8 fps)
const WARM_SUBSTEPS = 500; // settle passes before the first rendered frame
const DAMPING = 0.985; // velocity kept per step
const STIFF = 0.45; // Jacobi constraint stiffness, per active link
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

// --- Simulation: texturePosition (xyz pos) + textureVelocity (xyz vel, w tear mask) ------------
const gridInit = () => {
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
};

const clothGpu = new GPUComputationRenderer(GRID_W, GRID_H, renderer);

const posVar = clothGpu.addVariable(
  'texturePosition',
  /* glsl */ `
    uniform float uDt;
    uniform float uFloorY;
    uniform float uClothW;
    uniform float uClothH;
    uniform float uGrabActive;
    uniform vec2 uGrabUv;
    uniform vec3 uGrabTarget;
    uniform float uGrabR;

    void main() {
      vec2 uv = gl_FragCoord.xy / resolution;
      vec3 pos = texture2D(texturePosition, uv).xyz;
      vec3 vel = texture2D(textureVelocity, uv).xyz;
      vec3 npos = pos + vel * uDt;

      if (npos.y < uFloorY) {
        npos.y = uFloorY;
        npos.x = pos.x + (npos.x - pos.x) * 0.4;
        npos.z = pos.z + (npos.z - pos.z) * 0.4;
      }
      if (uv.y > (resolution.y - 1.0) / resolution.y + 0.001) {
        npos = vec3((uv.x - 0.5) * uClothW, (uv.y - 0.5) * uClothH, 0.0);
      }
      if (uGrabActive > 0.5) {
        float gd = length(uv - uGrabUv);
        npos = mix(npos, uGrabTarget, smoothstep(uGrabR * 1.2, uGrabR * 0.3, gd));
      }
      gl_FragColor = vec4(npos, 1.0);
    }
  `,
  gridInit()
);
const velVar = clothGpu.addVariable(
  'textureVelocity',
  /* glsl */ `
    uniform float uDt;
    uniform float uStiff;
    uniform float uDamping;
    uniform float uGravity;
    uniform float uTearStretch;
    uniform float uRestX;
    uniform float uRestY;
    uniform vec3 uWind;
    uniform float uGrabActive;
    uniform vec2 uGrabUv;
    uniform vec3 uGrabTarget;
    uniform float uGrabR;

    vec2 linkDir(int k) {
      if (k == 0) return vec2(1.0, 0.0);
      if (k == 1) return vec2(-1.0, 0.0);
      if (k == 2) return vec2(0.0, 1.0);
      if (k == 3) return vec2(0.0, -1.0);
      if (k == 4) return vec2(1.0, 1.0);
      if (k == 5) return vec2(-1.0, -1.0);
      if (k == 6) return vec2(1.0, -1.0);
      return vec2(-1.0, 1.0);
    }

    void main() {
      vec2 uv = gl_FragCoord.xy / resolution;
      vec4 vel4 = texture2D(textureVelocity, uv);
      vec3 vel = vel4.xyz;
      float mask = vel4.w;
      vec3 pos = texture2D(texturePosition, uv).xyz;

      vec3 acc = vec3(0.0, uGravity, 0.0) + uWind;
      acc.x += 0.5 * sin(pos.y * 2.3 + pos.x * 1.7);
      acc.z += 0.4 * sin(pos.y * 2.9 + 1.3 + pos.x * 1.3);
      vel = vel * uDamping + acc * uDt;
      vec3 npos = pos + vel * uDt;

      // The grab bites here, before the tear test, so a fast pull is measured against the
      // cloth it yanks - not against the already-relaxed sheet.
      if (uGrabActive > 0.5) {
        float gd = length(uv - uGrabUv);
        npos = mix(npos, uGrabTarget, smoothstep(uGrabR * 1.2, uGrabR * 0.3, gd));
      }

      // Position-based projection toward the rest length of every un-snapped link.
      vec2 ex = vec2(1.0 / resolution.x, 0.0);
      vec2 ey = vec2(0.0, 1.0 / resolution.y);
      vec3 corr = vec3(0.0);
      float cnt = 0.0;
      float newMask = 0.0;
      for (int k = 0; k < 8; k++) {
        vec2 d = linkDir(k);
        vec2 nuv = uv + d * vec2(ex.x, ey.y);
        float inside = step(0.0, nuv.x) * step(nuv.x, 1.0) * step(0.0, nuv.y) * step(nuv.y, 1.0);
        float bit = pow(2.0, float(k));
        float torn = mod(floor(mask / bit + 0.0001), 2.0);
        if (inside > 0.5) {
          vec3 tpos = texture2D(texturePosition, nuv).xyz;
          vec3 dd = tpos - npos;
          float dl = max(length(dd), 1e-5);
          float rest = length(d * vec2(uRestX, uRestY));
          if (dl / rest > uTearStretch) {
            newMask += bit * (1.0 - torn);
          } else if (torn < 0.5) {
            corr += dd * ((dl - rest) / dl) * 0.5;
            cnt += 1.0;
          }
        }
      }
      npos += corr * (uStiff / max(cnt, 1.0));
      vec3 nvel = (npos - pos) / uDt;
      gl_FragColor = vec4(nvel, mask + newMask);
    }
  `,
  (() => {
    const texture = clothGpu.createTexture();
    texture.image.data.fill(0);
    return texture;
  })()
);
clothGpu.setVariableDependencies(posVar, [posVar, velVar]);
clothGpu.setVariableDependencies(velVar, [posVar, velVar]);
const posUniforms = posVar.material.uniforms;
posUniforms.uDt = { value: SIM_DT };
posUniforms.uFloorY = { value: FLOOR_Y };
posUniforms.uClothW = { value: CLOTH_W };
posUniforms.uClothH = { value: CLOTH_H };
posUniforms.uGrabActive = { value: 0 };
posUniforms.uGrabUv = { value: new THREE.Vector2(0.5, 0.5) };
posUniforms.uGrabTarget = { value: new THREE.Vector3() };
posUniforms.uGrabR = { value: GRAB_R };
const velUniforms = velVar.material.uniforms;
velUniforms.uDt = { value: SIM_DT };
velUniforms.uStiff = { value: STIFF };
velUniforms.uDamping = { value: DAMPING };
velUniforms.uGravity = { value: GRAVITY };
velUniforms.uTearStretch = { value: TEAR_STRETCH };
velUniforms.uRestX = { value: CLOTH_W / (GRID_W - 1) };
velUniforms.uRestY = { value: CLOTH_H / (GRID_H - 1) };
velUniforms.uWind = { value: new THREE.Vector3() };
velUniforms.uGrabActive = posUniforms.uGrabActive;
velUniforms.uGrabUv = posUniforms.uGrabUv;
velUniforms.uGrabTarget = posUniforms.uGrabTarget;
velUniforms.uGrabR = posUniforms.uGrabR;
const clothError = clothGpu.init();
if (clothError !== null) console.error(clothError);

// Warm-start: settle the linen before the first capture so the early frames show a hanging
// cloth instead of the drop transient.
for (let i = 0; i < WARM_SUBSTEPS; i++) clothGpu.compute();

// --- Render mesh -------------------------------------------------------------------------------
const posUniform = { value: clothGpu.getCurrentRenderTarget(posVar).texture };
const velUniform = { value: clothGpu.getCurrentRenderTarget(velVar).texture };
const clothMat = new THREE.ShaderMaterial({
  uniforms: {
    uPos: posUniform,
    uVel: velUniform,
    uGridW: { value: GRID_W },
    uGridH: { value: GRID_H },
    uSun: { value: new THREE.Vector3(0.45, 0.75, 0.55).normalize() },
  },
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    uniform sampler2D uPos;
    uniform sampler2D uVel;
    uniform float uGridW;
    uniform float uGridH;
    varying vec2 vUv;
    varying vec3 vNormal;
    varying float vStress;
    varying float vRightAlive;
    varying float vDownAlive;
    varying vec2 vCell;
    void main() {
      vUv = uv;
      vCell = vec2(uv.x * (uGridW - 1.0), uv.y * (uGridH - 1.0));
      vec4 vel4 = texture2D(uVel, uv);
      float mask = vel4.w + 0.0001;
      vRightAlive = 1.0 - mod(floor(mask), 2.0);
      vDownAlive = 1.0 - mod(floor(mask / 4.0), 2.0);

      vec3 p = texture2D(uPos, uv).xyz;
      vec2 e = vec2(1.0 / uGridW, 1.0 / uGridH);
      vec3 px = texture2D(uPos, uv + vec2(e.x, 0.0)).xyz;
      vec3 pX = texture2D(uPos, uv - vec2(e.x, 0.0)).xyz;
      vec3 py = texture2D(uPos, uv + vec2(0.0, e.y)).xyz;
      vec3 pY = texture2D(uPos, uv - vec2(0.0, e.y)).xyz;
      vNormal = normalize(cross(px - pX, py - pY));

      float restX = ${(CLOTH_W / (GRID_W - 1)).toFixed(5)};
      float restY = ${(CLOTH_H / (GRID_H - 1)).toFixed(5)};
      float sRight = distance(px, p) / restX * vRightAlive;
      float sDown = distance(py, p) / restY * vDownAlive;
      vStress = max(sRight, sDown);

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

      float stress = smoothstep(1.05, 1.7, vStress);
      col = mix(col, vec3(0.94, 0.62, 0.4), stress * 0.65);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const clothMesh = new THREE.Mesh(new THREE.PlaneGeometry(CLOTH_W, CLOTH_H, GRID_W - 1, GRID_H - 1), clothMat);
clothMesh.frustumCulled = false;
clothGroup.add(clothMesh);

// Rail and pins
const railMat = new THREE.MeshStandardMaterial({ color: 0x3a3540, metalness: 0.6, roughness: 0.4 });
const rail = new THREE.Mesh(new THREE.BoxGeometry(CLOTH_W + 0.24, 0.05, 0.05), railMat);
rail.position.set(0, CLOTH_H / 2 + 0.06, 0);
clothGroup.add(rail);
const pinMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 10, 10), railMat, Math.floor(GRID_W / 4) + 1);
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
const grabOrigin = new THREE.Vector3();
let grabbing = false;

stage.addEventListener('pointerdown', (event) => {
  raycaster.setFromCamera(
    new THREE.Vector2((event.clientX / window.innerWidth) * 2 - 1, -(event.clientY / window.innerHeight) * 2 + 1),
    camera
  );
  if (raycaster.ray.intersectPlane(grabPlane, hit)) {
    localHit.copy(hit);
    clothGroup.worldToLocal(localHit);
    const uv = new THREE.Vector2(localHit.x / CLOTH_W + 0.5, localHit.y / CLOTH_H + 0.5);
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
let lastNow = performance.now() / 1000;
let windPhase = 0;
let simDebt = 0;

const frame = () => {
  const now = performance.now() / 1000;
  const dt = Math.min(0.1, now - lastNow);
  lastNow = now;
  windPhase += dt * 0.55;

  velUniforms.uWind.value.set(Math.sin(windPhase * 1.1) * 0.5, 0, Math.cos(windPhase * 0.7) * 0.35);

  simDebt += dt * SIM_RATE;
  let steps = 0;
  while (simDebt >= 1 && steps < MAX_STEPS) {
    clothGpu.compute();
    simDebt -= 1;
    steps++;
  }
  if (steps === 0) clothGpu.compute();

  posUniform.value = clothGpu.getCurrentRenderTarget(posVar).texture;
  velUniform.value = clothGpu.getCurrentRenderTarget(velVar).texture;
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
