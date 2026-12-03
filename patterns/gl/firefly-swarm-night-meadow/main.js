/**
 * Firefly swarm over a night meadow. The swarm is one Points cloud whose position is computed
 * entirely on the GPU: each firefly wanders around its home anchor with per-particle phase,
 * and blends toward an orbit around a movable lamp when it is near. The lamp follows the
 * pointer (projected onto a plane above the grass), so the clustering reads live.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const FIREFLY_COUNT = 1500;
const BLADE_COUNT = 4200;
const FIELD = { x: 36, z: 26 }; // meadow extent
const HALO_RADIUS = 2.6; // clustering distance around the lamp
const PULL = 0.9; // how strongly fireflies commit to the lamp
const BLINK_RATE = 1.6; // average blinks per second
const LIGHT_HEIGHT = 1.5; // lamp hover height
const WANDER = 0.85; // amplitude of each firefly's idle wander
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const haloEl = document.querySelector('[data-halo]');
const blinkEl = document.querySelector('[data-blink]');
const lampEl = document.querySelector('[data-lamp]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#04080a');
scene.fog = new THREE.FogExp2(0x04080a, 0.05);

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(0, 2.6, 10);
camera.lookAt(0, 1.2, -2);

scene.add(new THREE.HemisphereLight(0x233a2c, 0x050706, 0.7));
const lampLight = new THREE.PointLight(0xd8f79f, 6, 16, 2);
scene.add(lampLight);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(90, 70),
  new THREE.MeshStandardMaterial({ color: 0x050906, roughness: 1 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

let seed = 97;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// --- Grass: instanced blades that sway and catch the lamp's halo ------------------------------
const blade = new THREE.PlaneGeometry(1, 1, 1, 3);
const grassGeo = new THREE.InstancedBufferGeometry();
grassGeo.index = blade.index;
grassGeo.setAttribute('position', blade.attributes.position);
grassGeo.setAttribute('uv', blade.attributes.uv);
grassGeo.instanceCount = BLADE_COUNT;
{
  const offs = new Float32Array(BLADE_COUNT * 3);
  const meta = new Float32Array(BLADE_COUNT * 3); // yaw, height, phase
  for (let i = 0; i < BLADE_COUNT; i++) {
    offs[i * 3 + 0] = (random() - 0.5) * FIELD.x;
    offs[i * 3 + 1] = 0;
    offs[i * 3 + 2] = (random() - 0.5) * FIELD.z - 2;
    meta[i * 3 + 0] = random() * Math.PI * 2;
    meta[i * 3 + 1] = 0.35 + random() * 0.85;
    meta[i * 3 + 2] = random() * Math.PI * 2;
  }
  grassGeo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offs, 3));
  grassGeo.setAttribute('aMeta', new THREE.InstancedBufferAttribute(meta, 3));
}
const shared = {
  uTime: { value: 0 },
  uLight: { value: new THREE.Vector3(2.2, LIGHT_HEIGHT, 0.8) },
};
const grassMat = new THREE.ShaderMaterial({
  uniforms: shared,
  side: THREE.DoubleSide,
  vertexShader: `
    attribute vec3 aOffset;
    attribute vec3 aMeta;
    uniform float uTime;
    uniform vec3 uLight;
    varying float vAlong;
    varying float vVar;
    varying float vGlow;
    varying float vHaze;
    void main() {
      float along = position.y + 0.5;
      float bend = sin(uTime * 1.25 + aMeta.z + aOffset.x * 0.35) * 0.16;
      vec3 local = vec3(position.x * (1.0 - along * 0.9) + bend * along * along, position.y, 0.0);
      float cs = cos(aMeta.x);
      float sn = sin(aMeta.x);
      vec3 turned = vec3(local.x * cs, local.y * aMeta.y, local.x * sn) + aOffset;
      vec3 wp = vec3(turned.x, turned.y + aMeta.y * 0.5, turned.z);
      float d2 = pow(distance(uLight, wp), 2.0);
      vGlow = 0.5 * exp(-d2 / 14.0);
      vAlong = along;
      vVar = fract(aMeta.z * 7.13);
      vec4 mv = modelViewMatrix * vec4(wp, 1.0);
      vHaze = smoothstep(16.0, 34.0, -mv.z);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: `
    uniform vec3 uFogTone;
    varying float vAlong;
    varying float vVar;
    varying float vGlow;
    varying float vHaze;
    void main() {
      vec3 col = mix(vec3(0.024, 0.052, 0.034), vec3(0.08, 0.135, 0.07), vAlong);
      col *= 0.85 + 0.3 * vVar;
      col += vec3(0.52, 0.66, 0.3) * vGlow * (0.35 + 0.65 * vAlong);
      col = mix(col, uFogTone, vHaze);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
grassMat.uniforms.uFogTone = { value: new THREE.Color('#04080a') };
const grass = new THREE.Mesh(grassGeo, grassMat);
grass.frustumCulled = false;
scene.add(grass);

// --- Fireflies: one Points cloud, all motion on the GPU ---------------------------------------
const geo = new THREE.BufferGeometry();
{
  const pos = new Float32Array(FIREFLY_COUNT * 3); // home anchors
  const seeds4 = new Float32Array(FIREFLY_COUNT * 4); // phase, blink speed, wander amp, wander speed
  for (let i = 0; i < FIREFLY_COUNT; i++) {
    pos[i * 3 + 0] = (random() - 0.5) * FIELD.x;
    pos[i * 3 + 1] = 0.3 + random() * 2.4;
    pos[i * 3 + 2] = (random() - 0.5) * FIELD.z - 2;
    seeds4[i * 4 + 0] = random();
    seeds4[i * 4 + 1] = (0.55 + random() * 0.9) * Math.PI * 2 * BLINK_RATE;
    seeds4[i * 4 + 2] = WANDER * (0.4 + random() * 0.9);
    seeds4[i * 4 + 3] = 0.5 + random() * 0.9;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds4, 4));
}
const uniforms = {
  uTime: shared.uTime,
  uLight: shared.uLight,
  uPointScale: { value: 1 },
};
const fireflies = new THREE.Points(
  geo,
  new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec4 aSeed;
      uniform float uTime;
      uniform vec3 uLight;
      uniform float uPointScale;
      varying float vGlow;
      varying float vWarm;
      void main() {
        float ph = aSeed.x * 6.28318;
        vec3 wander = vec3(
          sin(uTime * aSeed.w + ph * 11.0),
          sin(uTime * aSeed.w * 0.83 + ph * 17.0) * 0.55,
          cos(uTime * aSeed.w * 1.19 + ph * 7.0)
        ) * aSeed.z;
        vec3 toLamp = uLight - position;
        float d = length(toLamp);
        float close = exp(-(d * d) / ${(HALO_RADIUS * HALO_RADIUS).toFixed(2)});
        float ang = uTime * (0.6 + aSeed.w * 0.7) + ph * 5.0;
        vec3 orbit = vec3(cos(ang), sin(ang * 1.31) * 0.4, sin(ang)) * (0.45 + aSeed.z * 0.55);
        vec3 pos = mix(position + wander, uLight + orbit + wander * 0.35, close * ${PULL.toFixed(2)});
        float blink = pow(0.5 + 0.5 * sin(uTime * aSeed.y + ph * 9.0), 2.2);
        vGlow = 0.3 + 0.7 * blink;
        vWarm = close;
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_PointSize = (0.06 + 0.1 * blink + 0.05 * close) * uPointScale / max(0.1, -mv.z);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying float vGlow;
      varying float vWarm;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d2 = dot(c, c) * 4.0;
        float core = exp(-d2 * 5.0);
        float halo = exp(-d2 * 1.3) * 0.35;
        vec3 col = mix(vec3(0.7, 1.0, 0.42), vec3(1.0, 0.92, 0.55), vWarm);
        gl_FragColor = vec4(col * (core * 1.5 + halo) * vGlow, (core + halo) * vGlow);
      }
    `,
  })
);
fireflies.frustumCulled = false;
scene.add(fireflies);

// Pool of lamp light on the grass, following the lamp.
const pool = new THREE.Mesh(
  new THREE.CircleGeometry(3.4, 32),
  new THREE.ShaderMaterial({
    uniforms: { uLight: shared.uLight },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uLight;
      varying vec2 vUv;
      void main() {
        float r = length(vUv - 0.5) * 2.0;
        float a = pow(max(0.0, 1.0 - r), 2.4) * 0.4;
        gl_FragColor = vec4(vec3(0.6, 0.8, 0.4) * a, a);
      }
    `,
  })
);
pool.rotation.x = -Math.PI / 2;
pool.position.y = 0.02;
scene.add(pool);

// --- Pointer lamp -----------------------------------------------------------------------------
const ndc = new THREE.Vector2(0, 0);
let pointerSeen = false;
stage.addEventListener('pointermove', (e) => {
  ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  pointerSeen = true;
});
const lampTarget = new THREE.Vector3(2.2, LIGHT_HEIGHT, 0.8);
const ray = new THREE.Vector3();
function aimLamp(t) {
  if (pointerSeen) {
    ray.set(ndc.x, ndc.y, 0.5).unproject(camera).sub(camera.position).normalize();
    const reach = (LIGHT_HEIGHT - camera.position.y) / ray.y;
    if (reach > 0) {
      lampTarget
        .copy(camera.position)
        .addScaledVector(ray, reach)
        .clamp(
          new THREE.Vector3(-FIELD.x / 2, LIGHT_HEIGHT - 0.2, -FIELD.z / 2 - 2),
          new THREE.Vector3(FIELD.x / 2, LIGHT_HEIGHT + 0.6, 6)
        );
    }
  }
  lampTarget.y = LIGHT_HEIGHT + Math.sin(t * 0.8) * 0.15;
  shared.uLight.value.lerp(lampTarget, 0.14);
}

function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uPointScale.value = renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
}
window.addEventListener('resize', resize);
resize();

const homePos = geo.attributes.position.array;
renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  shared.uTime.value = t;
  aimLamp(t);
  lampLight.position.copy(shared.uLight.value);
  pool.position.x = shared.uLight.value.x;
  pool.position.z = shared.uLight.value.z;
  let near = 0;
  const lx = shared.uLight.value.x;
  const ly = shared.uLight.value.y;
  const lz = shared.uLight.value.z;
  for (let i = 0; i < FIREFLY_COUNT; i++) {
    const dx = homePos[i * 3] - lx;
    const dy = homePos[i * 3 + 1] - ly;
    const dz = homePos[i * 3 + 2] - lz;
    if (dx * dx + dy * dy + dz * dz < HALO_RADIUS * HALO_RADIUS) near++;
  }
  haloEl.textContent = String(near).padStart(3, '0');
  blinkEl.textContent = `${(BLINK_RATE + Math.sin(t * 0.6) * 0.2).toFixed(1)} Hz`;
  lampEl.textContent = `x ${shared.uLight.value.x.toFixed(1)} m`;
  renderer.render(scene, camera);
});
renderer.render(scene, camera);
