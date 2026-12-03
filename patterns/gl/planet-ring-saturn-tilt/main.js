/**
 * Saturn with a particulate ring. The ring is one instanced quad cloud whose orbital angle is
 * advanced in the vertex shader with Kepler shear (inner grains orbit faster), so motion
 * costs no CPU. Shading is analytic in both directions: on the globe, a fragment rays toward
 * the sun and darkens where the ray crosses the ring annulus; on the grains, a fragment rays
 * back toward the sun and darkens where the globe blocks it.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RING_COUNT = 16000;
const PLANET_R = 2.0;
const RING_INNER = 2.35;
const RING_OUTER = 4.7;
const ORBIT_SPEED = 0.5; // Kepler shear scale, rad/s at 2.2 planet radii
const TILT_Z = -0.26; // axial tilt toward the viewer's right
const TILT_X = 0.42; // how much of the ring's top face is shown
const SPIN = 0.4; // planet rotation, rad/s
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readoutGrains = document.querySelector('[data-grains]');
const readoutClock = document.querySelector('[data-clock]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(DPR);
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#04060e');

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(0.4, 2.4, 8.4);
camera.lookAt(0, 0, 0);

const group = new THREE.Group();
group.rotation.z = TILT_Z;
group.rotation.x = TILT_X;
scene.add(group);

const sunGroup = new THREE.Vector3(-0.55, 0.5, 0.67).normalize();

// --- the globe: latitude bands, lambert light, analytic ring shadow ---------------------------
const planetMat = new THREE.ShaderMaterial({
  uniforms: {
    uSun: { value: new THREE.Vector3() },
    uPlanetR: { value: PLANET_R },
    uRingInner: { value: RING_INNER },
    uRingOuter: { value: RING_OUTER },
    uDeep: { value: new THREE.Color('#8a744f') },
    uLight1: { value: new THREE.Color('#d8c49a') },
    uPolar: { value: new THREE.Color('#9fa3a8') },
  },
  vertexShader: /* glsl */ `
    varying vec3 vLocal;
    varying vec3 vNormalL;
    void main() {
      vLocal = position;
      vNormalL = normal;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uSun;
    uniform float uPlanetR;
    uniform float uRingInner;
    uniform float uRingOuter;
    uniform vec3 uDeep;
    uniform vec3 uLight1;
    uniform vec3 uPolar;
    varying vec3 vLocal;
    varying vec3 vNormalL;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }
    float vnoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash21(i);
      float b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0));
      float d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    void main() {
      vec3 n = normalize(vNormalL);
      float lat = vLocal.y / uPlanetR;
      float lon = atan(vLocal.z, vLocal.x);
      float warp = vnoise(vec2(lon * 2.5, lat * 3.0)) * 1.4 + vnoise(vec2(lon * 6.0 + 7.3, lat * 8.0)) * 0.5;
      float stripes = sin(lat * 16.0 + warp * 2.2) * 0.5 + 0.5;
      stripes = stripes * 0.75 + 0.25 * sin(lat * 34.0 + warp * 1.4);
      vec3 col = mix(uDeep, uLight1, clamp(stripes * 0.5 + 0.5, 0.0, 1.0));
      col = mix(col, uPolar, smoothstep(0.72, 0.95, abs(lat)));

      // ring shadow: march from the fragment toward the sun to the equatorial plane
      float shade = 1.0;
      if (abs(uSun.y) > 1e-4) {
        float s = -vLocal.y / uSun.y;
        if (s > 0.0) {
          float r = length((vLocal + uSun * s).xz);
          float inBand = smoothstep(uRingInner - 0.12, uRingInner + 0.25, r) * (1.0 - smoothstep(uRingOuter - 0.2, uRingOuter + 0.1, r));
          float gap = smoothstep(3.26, 3.4, r) * (1.0 - smoothstep(3.52, 3.66, r));
          shade = 1.0 - inBand * (1.0 - gap * 0.7) * 0.72;
        }
      }

      float lam = clamp(dot(n, normalize(uSun)), 0.0, 1.0);
      col *= 0.16 + lam * 0.95 * shade;
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }
  `,
});
const planet = new THREE.Mesh(new THREE.SphereGeometry(PLANET_R, 56, 40), planetMat);
group.add(planet);

// --- the ring: instanced grain quads, orbit angles advanced in the vertex shader ---------------
const base = new THREE.PlaneGeometry(1, 1);
const ringGeo = new THREE.InstancedBufferGeometry();
ringGeo.index = base.index;
ringGeo.setAttribute('position', base.getAttribute('position'));
ringGeo.setAttribute('uv', base.getAttribute('uv'));
ringGeo.instanceCount = RING_COUNT;

const radii = new Float32Array(RING_COUNT);
const thetas = new Float32Array(RING_COUNT);
const scales = new Float32Array(RING_COUNT);
const shades = new Float32Array(RING_COUNT);
let seed = 41;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let i = 0; i < RING_COUNT; i++) {
  radii[i] = RING_INNER + Math.pow(random(), 0.85) * (RING_OUTER - RING_INNER);
  thetas[i] = random() * Math.PI * 2;
  scales[i] = 0.045 + random() * 0.055;
  shades[i] = random();
}
ringGeo.setAttribute('aRadius', new THREE.InstancedBufferAttribute(radii, 1));
ringGeo.setAttribute('aTheta', new THREE.InstancedBufferAttribute(thetas, 1));
ringGeo.setAttribute('aScale', new THREE.InstancedBufferAttribute(scales, 1));
ringGeo.setAttribute('aShade', new THREE.InstancedBufferAttribute(shades, 1));

const ringMat = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uOrbit: { value: ORBIT_SPEED },
    uSun: { value: new THREE.Vector3() },
    uPlanetR: { value: PLANET_R },
  },
  vertexShader: /* glsl */ `
    attribute float aRadius;
    attribute float aTheta;
    attribute float aScale;
    attribute float aShade;
    uniform float uTime;
    uniform float uOrbit;
    varying float vRadius;
    varying float vShade;
    varying vec3 vLocal;
    void main() {
      // Kepler shear: inner grains pull ahead of outer ones
      float omega = pow(2.2 / aRadius, 1.5) * uOrbit;
      float theta = aTheta + uTime * omega;
      vec3 center = vec3(cos(theta) * aRadius, 0.0, sin(theta) * aRadius);
      vec3 tangent = vec3(-sin(theta), 0.0, cos(theta));
      vec3 local = center + tangent * position.x * aScale + vec3(0.0, position.y * aScale, 0.0);
      local.y += sin(aRadius * 4.0 + aShade * 6.2831) * 0.02;
      vLocal = local;
      vRadius = aRadius;
      vShade = aShade;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(local, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uSun;
    uniform float uPlanetR;
    varying float vRadius;
    varying float vShade;
    varying vec3 vLocal;
    void main() {
      float band = sin(vRadius * 21.0) * 0.5 + sin(vRadius * 47.0 + 1.7) * 0.3;
      vec3 col = mix(vec3(0.55, 0.49, 0.40), vec3(0.74, 0.68, 0.57), 0.5 + band * 0.5);
      col *= 0.72 + vShade * 0.5;

      float dens = smoothstep(2.35, 2.6, vRadius) * (1.0 - smoothstep(4.45, 4.7, vRadius));
      float gap = smoothstep(3.26, 3.4, vRadius) * (1.0 - smoothstep(3.52, 3.66, vRadius));
      dens *= (1.0 - gap * 0.9);
      dens *= 0.5 + vShade * 0.5;

      vec3 grainN = normalize(vec3(0.0, 1.0, (vShade - 0.5) * 0.35));
      float lam = clamp(dot(grainN, normalize(uSun)), 0.0, 1.0) * 0.85 + 0.22;

      // planet shadow: light travels along -uSun; the globe blocks it
      vec3 travel = -normalize(uSun);
      float along = dot(vLocal, travel);
      float shadow = 1.0;
      if (along > 0.0) {
        vec3 perp = vLocal - travel * along;
        shadow = smoothstep(uPlanetR * 0.96, uPlanetR * 1.2, length(perp));
      }

      gl_FragColor = vec4(col * lam * shadow, dens);
      #include <colorspace_fragment>
    }
  `,
  transparent: true,
  side: THREE.DoubleSide,
  depthWrite: false,
});
const ring = new THREE.Mesh(ringGeo, ringMat);
ring.frustumCulled = false;
ring.renderOrder = 2;
group.add(ring);

readoutGrains.textContent = String(RING_COUNT);

// Distant backdrop stars.
const starCount = 1400;
const starPos = new Float32Array(starCount * 3);
for (let i = 0; i < starCount; i++) {
  const v = new THREE.Vector3(random() * 2 - 1, random() * 2 - 1, random() * 2 - 1)
    .normalize()
    .multiplyScalar(40 + random() * 25);
  starPos[i * 3] = v.x;
  starPos[i * 3 + 1] = v.y;
  starPos[i * 3 + 2] = v.z;
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
scene.add(
  new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: 0xcdd8ff, size: 0.1, sizeAttenuation: true, transparent: true, opacity: 0.75, depthWrite: false })
  )
);

const sunWorld = new THREE.Vector3();
const sunPlanetLocal = new THREE.Vector3();
const sunRingLocal = new THREE.Vector3();
const quatTmp = new THREE.Quaternion();

function frame(now) {
  const t = now / 1000;
  planet.rotation.y = t * SPIN;
  ringMat.uniforms.uTime.value = t;

  // express the fixed world-space sun in each shading space
  planet.getWorldQuaternion(quatTmp);
  sunPlanetLocal.copy(sunGroup).applyQuaternion(quatTmp.invert());
  planetMat.uniforms.uSun.value.copy(sunPlanetLocal);
  sunRingLocal.copy(sunGroup).applyQuaternion(group.quaternion.clone().invert());
  ringMat.uniforms.uSun.value.copy(sunRingLocal);
  sunWorld.copy(sunGroup).multiplyScalar(60);

  renderer.render(scene, camera);
  const mins = Math.floor(t / 60);
  const secs = Math.floor(t % 60);
  readoutClock.textContent = `T+${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

renderer.render(scene, camera); // one synchronous frame before the loop starts
requestAnimationFrame(frame);
