/**
 * Ground track. The satellite flies an inclined, slowly precessing orbit; every frame its
 * nadir point is appended to a fixed-size ring buffer of surface points rendered as one
 * additive line whose vertex colours fade from old to new, so the track reads like a comet
 * tail that follows the pass. The buffer is pre-seeded backwards through the same orbital
 * formula so the first frame already shows a swath of track.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const GLOBE_RADIUS = 4.2;
const ORBIT_RADIUS = 7.2;
const ORBIT_PERIOD = 11; // seconds per revolution
const INCLINATION = (52 * Math.PI) / 180;
const PRECESSION = 0.05; // rad/s drift of the orbital plane
const TRAIL_POINTS = 640; // length of the ground track tail
const TRAIL_SAMPLE_DT = 0.11; // seconds between track samples
const STAR_COUNT = 1600;
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const stage = document.querySelector('.stage');
const ssEl = document.querySelector('[data-ss]');
const altEl = document.querySelector('[data-alt]');
const passEl = document.querySelector('[data-pass]');
const velEl = document.querySelector('[data-vel]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#040914');

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 400);

const lightDir = new THREE.Vector3(30, 22, 26).normalize();
const keyLight = new THREE.DirectionalLight(0xfff4e4, 1.4);
keyLight.position.copy(lightDir).multiplyScalar(40);
scene.add(keyLight);
scene.add(new THREE.HemisphereLight(0x2a3d55, 0x0a0f18, 0.5));

// The planet: stylised continents, ice caps, drifting clouds, fixed terminator.
const GLOBE_UNIT = 1 / GLOBE_RADIUS;
const globeMaterial = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uLightDir: { value: lightDir } },
  vertexShader: /* glsl */ `
    varying vec3 vNormalW;
    varying vec3 vPosO;
    varying vec3 vPosW;
    void main() {
      vPosO = position;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vPosW = wp.xyz;
      vNormalW = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform vec3 uLightDir;
    varying vec3 vNormalW;
    varying vec3 vPosO;
    varying vec3 vPosW;
    float hashf(vec3 p) {
      p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
      p *= 17.0;
      return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
    }
    float vnoise(vec3 p) {
      vec3 i = floor(p);
      vec3 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(mix(hashf(i), hashf(i + vec3(1.0, 0.0, 0.0)), f.x),
            mix(hashf(i + vec3(0.0, 1.0, 0.0)), hashf(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
        mix(mix(hashf(i + vec3(0.0, 0.0, 1.0)), hashf(i + vec3(1.0, 0.0, 1.0)), f.x),
            mix(hashf(i + vec3(0.0, 1.0, 1.0)), hashf(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
        f.z);
    }
    float fbm3(vec3 p) {
      float s = 0.0;
      float a = 0.5;
      for (int i = 0; i < 4; i++) {
        s += a * vnoise(p);
        p = p * 2.03 + 17.3;
        a *= 0.5;
      }
      return s;
    }
    void main() {
      vec3 n = normalize(vNormalW);
      vec3 view = normalize(cameraPosition - vPosW);
      float unit = ${GLOBE_UNIT.toFixed(4)};
      vec3 sp = vPosO * unit;
      float landM = smoothstep(0.5, 0.55, fbm3(sp * 1.45));
      vec3 ocean = mix(vec3(0.03, 0.14, 0.3), vec3(0.05, 0.22, 0.42), fbm3(sp * 2.8));
      vec3 terra = mix(vec3(0.18, 0.36, 0.18), vec3(0.52, 0.44, 0.26), fbm3(sp * 3.4 + 5.0));
      vec3 surf = mix(ocean, terra, landM);
      float cap = smoothstep(0.78, 0.88, abs(sp.y));
      surf = mix(surf, vec3(0.9, 0.94, 0.98), cap);
      float cloud = smoothstep(0.58, 0.76, fbm3(sp * 2.3 + vec3(uTime * 0.02, 0.0, 13.1)));
      surf = mix(surf, vec3(0.9), cloud * 0.7);
      float l = dot(n, normalize(uLightDir));
      float day = smoothstep(-0.16, 0.3, l);
      vec3 col = mix(surf * 0.05, surf, day);
      float fres = pow(1.0 - clamp(dot(n, view), 0.0, 1.0), 2.4);
      col += vec3(0.3, 0.55, 0.95) * fres * 0.35;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const globe = new THREE.Mesh(new THREE.SphereGeometry(GLOBE_RADIUS, 64, 44), globeMaterial);
scene.add(globe);

// Atmosphere rim: front-side additive fresnel shell.
const atmosphere = new THREE.Mesh(
  new THREE.SphereGeometry(GLOBE_RADIUS * 1.05, 48, 32),
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vPosW;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vPosW = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vPosW;
      void main() {
        vec3 n = normalize(vNormalW);
        vec3 view = normalize(cameraPosition - vPosW);
        float fres = pow(1.0 - abs(dot(n, view)), 3.4);
        gl_FragColor = vec4(vec3(0.35, 0.6, 1.0) * fres, fres * 0.55);
      }
    `,
  })
);
scene.add(atmosphere);

// Orbit plane group: inclination baked into the ring geometry, precession rotates the group.
const orbitGroup = new THREE.Group();
scene.add(orbitGroup);
const xAxis = new THREE.Vector3(1, 0, 0);
const yAxis = new THREE.Vector3(0, 1, 0);

const orbitPoint = (theta, radius, out) =>
  out.set(Math.cos(theta) * radius, 0, Math.sin(theta) * radius).applyAxisAngle(xAxis, INCLINATION);

{
  const pts = [];
  for (let i = 0; i < 128; i++) {
    const v = orbitPoint((i / 128) * TAU, ORBIT_RADIUS, new THREE.Vector3());
    pts.push(v);
  }
  const ring = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineBasicMaterial({ color: 0x7ad7ff, transparent: true, opacity: 0.14 })
  );
  orbitGroup.add(ring);
}

// Satellite: box bus + solar wings + a soft glow sprite so it reads at any distance.
const satellite = new THREE.Group();
{
  const bus = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 0.24, 0.24),
    new THREE.MeshStandardMaterial({ color: 0xd8dde6, metalness: 0.6, roughness: 0.4 })
  );
  satellite.add(bus);
  const wingMaterial = new THREE.MeshStandardMaterial({
    color: 0x1d3f7c,
    emissive: 0x12295c,
    emissiveIntensity: 0.7,
    metalness: 0.4,
    roughness: 0.5,
  });
  const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.03, 0.3), wingMaterial);
  wingL.position.x = -0.48;
  satellite.add(wingL);
  const wingR = wingL.clone();
  wingR.position.x = 0.48;
  satellite.add(wingR);
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(190, 235, 255, 0.9)');
  grad.addColorStop(1, 'rgba(190, 235, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(canvas),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  glow.scale.setScalar(2.2);
  satellite.add(glow);
}
scene.add(satellite);

// Faint nadir line from satellite to surface.
const nadirGeometry = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
const nadir = new THREE.Line(
  nadirGeometry,
  new THREE.LineDashedMaterial({ color: 0x7ad7ff, transparent: true, opacity: 0.3, dashSize: 0.18, gapSize: 0.14 })
);
scene.add(nadir);

// Ground track: ring buffer drawn as one fading additive line.
const trackPositions = new Float32Array(TRAIL_POINTS * 3);
const trackColors = new Float32Array(TRAIL_POINTS * 3);
for (let i = 0; i < TRAIL_POINTS; i++) {
  const f = i / (TRAIL_POINTS - 1);
  const b = 0.04 + 0.96 * f * f;
  trackColors[i * 3] = 0.5 * b;
  trackColors[i * 3 + 1] = 1.7 * b;
  trackColors[i * 3 + 2] = 2.1 * b;
}
const trackGeometry = new THREE.BufferGeometry();
trackGeometry.setAttribute('position', new THREE.BufferAttribute(trackPositions, 3));
trackGeometry.setAttribute('color', new THREE.BufferAttribute(trackColors, 3));
trackGeometry.setDrawRange(0, 0);
const track = new THREE.Line(
  trackGeometry,
  new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
);
track.frustumCulled = false;
scene.add(track);

// The same buffer drawn as dots: a 1px line alone is too faint against the ocean.
const trackDotsGeometry = new THREE.BufferGeometry();
trackDotsGeometry.setAttribute('position', trackGeometry.getAttribute('position'));
trackDotsGeometry.setDrawRange(0, 0);
const trackDots = new THREE.Points(
  trackDotsGeometry,
  new THREE.PointsMaterial({
    size: 2.4,
    sizeAttenuation: false,
    color: 0xbfe9ff,
    transparent: true,
    opacity: 0.5,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
);
trackDots.frustumCulled = false;
scene.add(trackDots);

const satPos = new THREE.Vector3();
const subPos = new THREE.Vector3();
const scratch = new THREE.Vector3();

function bodyPosition(time, out) {
  const theta = (TAU * time) / ORBIT_PERIOD;
  orbitPoint(theta, ORBIT_RADIUS, out);
  out.applyAxisAngle(yAxis, PRECESSION * time);
  return out;
}

// Pre-seed the trail backwards so frame one already shows a swath.
let trailCount = 0;
for (let k = TRAIL_POINTS - 1; k >= 0; k--) {
  bodyPosition(-k * TRAIL_SAMPLE_DT, scratch);
  scratch.normalize().multiplyScalar(GLOBE_RADIUS + 0.02);
  trackPositions[trailCount * 3] = scratch.x;
  trackPositions[trailCount * 3 + 1] = scratch.y;
  trackPositions[trailCount * 3 + 2] = scratch.z;
  trailCount++;
}
trackGeometry.setDrawRange(0, trailCount);
trackDotsGeometry.setDrawRange(0, trailCount);

function appendTrackPoint(v) {
  if (trailCount >= TRAIL_POINTS) {
    trackPositions.copyWithin(0, 3);
    trailCount = TRAIL_POINTS - 1;
  }
  trackPositions[trailCount * 3] = v.x;
  trackPositions[trailCount * 3 + 1] = v.y;
  trackPositions[trailCount * 3 + 2] = v.z;
  trailCount++;
  trackGeometry.attributes.position.needsUpdate = true;
  trackGeometry.setDrawRange(0, trailCount);
  trackDotsGeometry.setDrawRange(0, trailCount);
}

// Stars.
{
  let seed = 5;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const positions = new Float32Array(STAR_COUNT * 3);
  for (let i = 0; i < STAR_COUNT; i++) {
    const r = 120 + rnd() * 100;
    const theta = rnd() * TAU;
    const phi = Math.acos(rnd() * 2 - 1);
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.cos(phi);
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const stars = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(positions, 3)),
    new THREE.PointsMaterial({
      size: 1.5,
      sizeAttenuation: false,
      color: 0xdfe9f6,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
    })
  );
  scene.add(stars);
}

const cameraBase = new THREE.Vector3(9.5, 5.2, 13.5);
const lookAt = new THREE.Vector3(0.4, 0.2, 0);

renderer.render(scene, camera); // synchronous first frame

const ALT_SCALE = 675; // scene units to displayed km
const VEL_SCALE = 0.62;
const DIST_SCALE = 1620;

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  globeMaterial.uniforms.uTime.value = t;
  orbitGroup.rotation.y = PRECESSION * t;

  bodyPosition(t, satPos);
  satellite.position.copy(satPos);
  satellite.lookAt(0, 0, 0);
  satellite.rotation.y = t * 0.6;

  subPos.copy(satPos).normalize().multiplyScalar(GLOBE_RADIUS + 0.015);
  const nPos = nadirGeometry.attributes.position;
  nPos.setXYZ(0, satPos.x, satPos.y, satPos.z);
  nPos.setXYZ(1, subPos.x, subPos.y, subPos.z);
  nPos.needsUpdate = true;
  nadir.computeLineDistances();

  appendTrackPoint(subPos);

  camera.position.set(
    cameraBase.x + Math.sin(t * 0.05) * 0.7,
    cameraBase.y + Math.sin(t * 0.041) * 0.35,
    cameraBase.z
  );
  camera.lookAt(lookAt);
  renderer.render(scene, camera);

  // Telemetry.
  const n = scratch.copy(satPos).normalize();
  const lat = (Math.asin(THREE.MathUtils.clamp(n.y, -1, 1)) * 180) / Math.PI;
  const lon = (Math.atan2(n.x, n.z) * 180) / Math.PI;
  ssEl.textContent = `${Math.abs(lat).toFixed(1)}° ${lat >= 0 ? 'N' : 'S'} · ${Math.abs(lon).toFixed(1)}° ${lon >= 0 ? 'E' : 'W'}`;
  altEl.textContent = `${Math.round((ORBIT_RADIUS - GLOBE_RADIUS) * DIST_SCALE).toLocaleString('en-US')} KM`;
  const pass = Math.floor((t / ORBIT_PERIOD) * (1 + PRECESSION * ORBIT_PERIOD / TAU)) + 1;
  passEl.textContent = String(pass).padStart(3, '0');
  const relVel = (TAU * ORBIT_RADIUS) / ORBIT_PERIOD * VEL_SCALE;
  velEl.textContent = `${relVel.toFixed(1)} KM/S`;
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
