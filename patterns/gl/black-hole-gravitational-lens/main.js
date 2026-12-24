/**
 * Black Hole Gravitational Lens
 *
 * Full-screen WebGL raymarched Schwarzschild black hole. Each camera ray integrates the
 * exact relativistic photon geodesic acceleration (-1.5 * h² * p / r⁵), intersecting a
 * turbulent Keplerian accretion disk with Doppler beaming and lensing background stars into
 * an Einstein ring. Pointer movement orbits camera inclination from edge-on to overhead.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RAY_STEPS = 64; // geodesic raymarch steps (<= 80 for software WebGL budget)
const RENDER_SCALE = 0.78; // internal canvas scale for crisp, fast raymarching
const MIN_INCLINATION = 0.085; // edge-on rest angle in radians (~5 deg)
const MAX_INCLINATION = 1.18; // high-inclination overhead angle in radians (~68 deg)
const ORBIT_DAMPING = 8.5; // exponential smoothing rate for pointer inclination
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = document.querySelector('[data-stage]');
const targetEl = document.querySelector('[data-target]');
const incOut = document.querySelector('[data-inc]');
const dopplerOut = document.querySelector('[data-doppler]');

const renderer = new THREE.WebGLRenderer({
  antialias: false,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.0));
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uRes: { value: new THREE.Vector2(1, 1) },
  uTime: { value: 0 },
  uInclination: { value: MIN_INCLINATION },
  uAzimuth: { value: 0.0 },
  uCenterOffset: { value: new THREE.Vector2(0.16, 0.0) },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    void main() {
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    uniform vec2 uRes;
    uniform float uTime;
    uniform float uInclination;
    uniform float uAzimuth;
    uniform vec2 uCenterOffset;

    float hash31(vec3 p) {
      p = fract(p * 0.1031);
      p += dot(p, p.yzx + 33.33);
      return fract((p.x + p.y) * p.z);
    }

    float noise2(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      float a = hash31(vec3(i, 0.0));
      float b = hash31(vec3(i + vec2(1.0, 0.0), 0.0));
      float c = hash31(vec3(i + vec2(0.0, 1.0), 0.0));
      float d = hash31(vec3(i + vec2(1.0, 1.0), 0.0));
      return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
    }

    float fbmDisk(vec2 p) {
      float v = 0.0;
      float amp = 0.54;
      mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
      for (int i = 0; i < 4; i++) {
        v += amp * noise2(p);
        p = rot * p * 2.04 + vec2(1.7, 9.2);
        amp *= 0.5;
      }
      return v;
    }

    // Starfield + subtle deep-cosmos dust sampled along the lensed exit ray
    vec3 starfield(vec3 dir, float deflection) {
      vec3 d = normalize(dir);
      // Multi-scale procedural stars on a cubical lattice
      vec3 col = vec3(0.008, 0.010, 0.018);

      // Subtle deep-space milky nebula band
      float band = exp(-pow(d.y * 3.8 + d.x * 0.8, 2.0));
      float neb = noise2(d.xz * 4.5 + d.y * 2.0);
      col += vec3(0.024, 0.032, 0.056) * band * neb;

      // Crisp stars across 2 angular scales
      for (int layer = 0; layer < 2; layer++) {
        float scale = layer == 0 ? 92.0 : 155.0;
        vec3 cell = floor(d * scale);
        vec3 f = fract(d * scale) - 0.5;
        float h = hash31(cell + float(layer) * 41.0);
        if (h > 0.962) {
          vec3 jitter = vec3(
            hash31(cell + 13.7) - 0.5,
            hash31(cell + 29.1) - 0.5,
            hash31(cell + 53.3) - 0.5
          ) * 0.62;
          float dist = length(f - jitter);
          float star = exp(-dist * dist * 58.0) * smoothstep(0.962, 0.999, h);
          vec3 tint = mix(vec3(0.75, 0.86, 1.0), vec3(1.0, 0.88, 0.72), hash31(cell + 7.1));
          col += tint * star * (layer == 0 ? 1.45 : 0.95);
        }
      }

      // Gravitational Einstein ring brightening where background light bends strongly
      float einstein = smoothstep(0.35, 1.45, deflection) * exp(-pow((deflection - 1.35) * 1.6, 2.0));
      col += vec3(0.55, 0.72, 1.0) * einstein * 0.36;
      return col;
    }

    // Relativistic accretion disk emission with spiral filaments & Doppler beaming
    vec3 evalDisk(vec3 hitPos, vec3 rayDir, float t) {
      float r = length(hitPos.xz);
      float rInner = 1.65;
      float rOuter = 6.6;
      if (r < rInner || r > rOuter) return vec3(0.0);

      float radialNorm = (r - rInner) / (rOuter - rInner);
      float innerFade = smoothstep(rInner, rInner + 0.45, r);
      float outerFade = 1.0 - smoothstep(rOuter - 2.1, rOuter, r);
      float density = innerFade * outerFade;

      // Keplerian differential swirl (integer angular multiplier eliminates atan seam)
      float angle = atan(hitPos.z, hitPos.x);
      float swirl = angle + 5.8 / pow(r, 0.72) - t * (1.25 / pow(r, 0.55));
      float rings = 0.55 + 0.45 * sin(r * 6.2 - swirl * 2.0);
      float turb = fbmDisk(vec2(cos(swirl) * 1.9 + r * 0.85, sin(swirl) * 1.9 - r * 0.65));
      float filaments = smoothstep(0.20, 0.84, turb * 0.78 + rings * 0.34);

      // Orbital tangent velocity (counter-clockwise looking from +Y -> left side approaches)
      vec3 tangentVel = normalize(vec3(-hitPos.z, 0.0, hitPos.x));
      float beta = clamp(0.54 / sqrt(r), 0.0, 0.48);
      float doppler = dot(tangentVel, -normalize(rayDir));
      float beam = pow(clamp(1.0 + doppler * beta * 1.9, 0.34, 2.25), 2.35);

      // Temperature color: plasma amber receding -> hot gold -> blue-shifted white approaching
      vec3 deepAmber = vec3(0.78, 0.22, 0.03);
      vec3 plasmaGold = vec3(1.00, 0.56, 0.14);
      vec3 blueWhite = vec3(0.72, 0.89, 1.00);

      float temp = clamp((1.0 - radialNorm) * 0.62 + doppler * 0.48 + filaments * 0.20, 0.0, 1.0);
      vec3 col = mix(deepAmber, plasmaGold, smoothstep(0.05, 0.52, temp));
      col = mix(col, blueWhite, smoothstep(0.56, 0.96, temp));

      float brightness = density * (0.45 + 1.18 * filaments) * beam * (1.42 - 0.65 * radialNorm);
      return col * brightness;
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
      uv -= uCenterOffset;

      // Orbiting camera around the black hole (framed cleanly on the right with dark cosmos margin)
      float camDist = 18.8;
      float inc = uInclination;
      float az = uAzimuth;
      vec3 ro = vec3(
        camDist * cos(inc) * sin(az),
        camDist * sin(inc),
        camDist * cos(inc) * cos(az)
      );

      vec3 forward = normalize(-ro);
      vec3 worldUp = vec3(0.0, 1.0, 0.0);
      vec3 right = normalize(cross(forward, worldUp));
      vec3 up = cross(right, forward);

      vec3 rd = normalize(forward * 1.62 + right * uv.x + up * uv.y);

      // Angular momentum squared for exact Schwarzschild photon geodesic
      vec3 angMom = cross(ro, rd);
      float h2 = dot(angMom, angMom);

      vec3 pos = ro;
      vec3 vel = rd;
      vec3 accum = vec3(0.0);
      float minR = 100.0;
      bool captured = false;

      for (int i = 0; i < ${RAY_STEPS}; i++) {
        float r2 = dot(pos, pos);
        float r = sqrt(r2);
        minR = min(minR, r);

        if (r < 1.02) {
          captured = true;
          break;
        }
        if (r > 32.0 && dot(pos, vel) > 0.0) {
          break;
        }

        // Adaptive integration step size: finer near the photon sphere (r ~ 1.5)
        float dt = clamp(0.075 * r, 0.06, 0.85);
        vec3 prevPos = pos;

        // Geodesic deflection: d2x/dl2 = -1.5 * h^2 * x / r^5
        vec3 acc = -1.5 * h2 * pos / (r2 * r2 * r);
        vel = normalize(vel + acc * dt);
        pos += vel * dt;

        // Check equatorial plane crossing (y = 0) for thin accretion disk intersection
        if ((prevPos.y > 0.0 && pos.y <= 0.0) || (prevPos.y < 0.0 && pos.y >= 0.0)) {
          float frac = prevPos.y / (prevPos.y - pos.y);
          vec3 hit = mix(prevPos, pos, frac);
          accum += evalDisk(hit, vel, uTime) * 1.08;
        }

        // Soft volumetric plasma glow near inner photon ring
        float rPlane = length(pos.xz);
        float diskProximity = exp(-abs(pos.y) * 3.8) * smoothstep(6.8, 1.5, rPlane) * smoothstep(1.25, 1.85, rPlane);
        accum += vec3(1.0, 0.52, 0.16) * diskProximity * 0.018 * dt;
      }

      // Crisp luminous photon ring right outside the Schwarzschild shadow
      float photonRing = exp(-pow((minR - 1.54) * 7.5, 2.0));
      vec3 ringCol = mix(vec3(1.0, 0.66, 0.28), vec3(0.86, 0.94, 1.0), smoothstep(-0.2, 0.25, -uv.x));
      accum += ringCol * photonRing * (captured ? 0.45 : 0.92);

      // Lensed starfield + Einstein ring for rays that escape the event horizon
      vec3 bg = vec3(0.0);
      if (!captured) {
        float deflection = acos(clamp(dot(rd, normalize(vel)), -1.0, 1.0));
        bg = starfield(vel, deflection);
      }

      vec3 col = bg + accum;

      // Filmic ACES-like tone curve for glowing plasma without harsh clipping
      col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
      col = pow(clamp(col, 0.0, 1.0), vec3(0.95));

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(quad);

function resize() {
  const w = Math.max(1, Math.floor(window.innerWidth * RENDER_SCALE));
  const h = Math.max(1, Math.floor(window.innerHeight * RENDER_SCALE));
  renderer.setSize(w, h, false);
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  uniforms.uRes.value.set(w, h);
  const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
  uniforms.uCenterOffset.value.set(aspect > 1.15 ? 0.25 : 0.16, 0.0);
}
resize();

// Pointer orbit state:
// Rest: edge-on (MIN_INCLINATION ~ 5 deg)
// Hover center (50%, 50%): mid-orbit tilted ring (~32 deg)
// Hover lower-left (30%, 70%): high-inclination swirling vortex (~62 deg)
let targetInc = MIN_INCLINATION;
let targetAz = 0.0;
let curInc = MIN_INCLINATION;
let curAz = 0.0;

function updatePointer(clientX, clientY) {
  const rect = targetEl.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  const nx = (clientX - rect.left) / rect.width;
  const ny = (clientY - rect.top) / rect.height;

  const tInc = THREE.MathUtils.clamp((ny - 0.18) / 0.58, 0, 1);
  targetInc = MIN_INCLINATION + tInc * (MAX_INCLINATION - MIN_INCLINATION);
  targetAz = (nx - 0.5) * 0.95;
}

targetEl.addEventListener('pointerenter', (e) => updatePointer(e.clientX, e.clientY));
targetEl.addEventListener('pointermove', (e) => updatePointer(e.clientX, e.clientY));
targetEl.addEventListener('pointerleave', () => {
  targetInc = MIN_INCLINATION;
  targetAz = 0.0;
});

function updateReadout() {
  const deg = (curInc * 180) / Math.PI;
  let regime = 'Edge-On';
  if (deg > 48) regime = 'Vortex';
  else if (deg > 18) regime = 'Tilted Ring';
  incOut.textContent = `${deg.toFixed(1)}° · ${regime}`;

  // Relativistic Doppler factor decreases as inclination moves toward face-on
  const gFactor = 1.0 + 0.65 * Math.cos(curInc);
  dopplerOut.textContent = `g = ${gFactor.toFixed(2)}`;
}

// Synchronous first render
updateReadout();
renderer.render(scene, camera);

let lastMs = performance.now();

function frame(nowMs) {
  const dt = Math.min((nowMs - lastMs) / 1000, 0.1);
  lastMs = nowMs;

  const alpha = reduced ? 1.0 : 1.0 - Math.exp(-ORBIT_DAMPING * dt);
  curInc += (targetInc - curInc) * alpha;
  curAz += (targetAz - curAz) * alpha;

  uniforms.uTime.value = reduced ? 0.0 : nowMs / 1000;
  uniforms.uInclination.value = curInc;
  uniforms.uAzimuth.value = curAz;

  updateReadout();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
window.addEventListener('resize', resize);
