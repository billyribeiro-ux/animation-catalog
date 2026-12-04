/**
 * Buddhabrot nebula: real Mandelbrot escaping-orbit density accumulation across three
 * iteration bands (Nebulabrot) combined with an additive WebGL starfield of live orbit nodes.
 *
 * On load, escaping trajectories z_{n+1} = z_n^2 + c are sampled with main-cardioid rejection
 * into a 3-channel density texture (long, medium and short escape times) and paired with
 * 16,000 trajectory particles that drift and shimmer smoothly along their local orbit tangents.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const TEX_SIZE = 320; // resolution of the accumulated 3-band Nebulabrot density map
const SAMPLE_CANDIDATES = 18000; // complex c candidates tested for escaping orbits
const MAX_ESCAPE_ITERS = 220; // upper iteration cap for the deepest amber nebula band
const STAR_COUNT = 16000; // additive trajectory stars layered over the density cloud
const SHIMMER_SPEED = 1.15; // speed of spectral band pulsing and starfield orbit drift
const DPR_CAP = 1.0; // pixel ratio cap for smooth software WebGL rendering
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const phaseLabel = document.querySelector('[data-phase]');
const orbitsLabel = document.querySelector('[data-orbits]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR_CAP));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

// Deterministic PRNG for reproducible nebula density and star layout.
let seed = 133742;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Accumulate a 3-band Nebulabrot density map + collect live orbit star samples.
function buildNebulabrot() {
  const binsR = new Float32Array(TEX_SIZE * TEX_SIZE);
  const binsG = new Float32Array(TEX_SIZE * TEX_SIZE);
  const binsB = new Float32Array(TEX_SIZE * TEX_SIZE);

  const starPos = new Float32Array(STAR_COUNT * 3);
  const starDir = new Float32Array(STAR_COUNT * 2);
  const starMeta = new Float32Array(STAR_COUNT * 3); // band, phase, size
  let starCursor = 0;
  let totalHits = 0;

  const orbitX = new Float32Array(MAX_ESCAPE_ITERS);
  const orbitY = new Float32Array(MAX_ESCAPE_ITERS);

  // Domain in Mandelbrot coordinates: real in [-2.05, 0.85], imag in [-1.45, 1.45].
  const reMin = -2.05;
  const reSpan = 2.9;
  const imHalf = 1.45;

  for (let s = 0; s < SAMPLE_CANDIDATES; s++) {
    // Mix broad sampling with focused importance near the boundary.
    const cr = reMin + rand() * reSpan;
    const ci = (rand() * 2 - 1) * imHalf;

    // Fast analytical rejection of main cardioid and period-2 bulb.
    const q = (cr - 0.25) * (cr - 0.25) + ci * ci;
    if (q * (q + (cr - 0.25)) < 0.25 * ci * ci) continue;
    if ((cr + 1.0) * (cr + 1.0) + ci * ci < 0.0625) continue;

    let zr = 0;
    let zi = 0;
    let iter = 0;
    let escaped = false;

    for (let i = 0; i < MAX_ESCAPE_ITERS; i++) {
      const zr2 = zr * zr - zi * zi + cr;
      const zi2 = 2.0 * zr * zi + ci;
      zr = zr2;
      zi = zi2;
      orbitX[i] = zr;
      orbitY[i] = zi;
      if (zr * zr + zi * zi > 4.0) {
        iter = i + 1;
        escaped = true;
        break;
      }
    }

    if (!escaped || iter < 12) continue;

    const band = iter >= 65 ? 0 : iter >= 28 ? 1 : 2;
    const targetBin = band === 0 ? binsR : band === 1 ? binsG : binsB;

    // Record trajectory points with exact bilateral symmetry (imag and -imag).
    for (let i = 1; i < iter; i++) {
      const ox = orbitX[i];
      const oy = orbitY[i];
      // Rotate 90 degrees so the classic meditating silhouette stands upright:
      // screen X <- oy, screen Y <- -ox (head at top, lotus at bottom).
      const u1 = (oy + imHalf) / (2.0 * imHalf);
      const u2 = (-oy + imHalf) / (2.0 * imHalf);
      const v = 1.0 - (ox - reMin) / reSpan;

      if (v >= 0 && v < 1) {
        const py = Math.floor(v * TEX_SIZE);
        if (u1 >= 0 && u1 < 1) {
          targetBin[py * TEX_SIZE + Math.floor(u1 * TEX_SIZE)] += 1;
          totalHits++;
        }
        if (u2 >= 0 && u2 < 1) {
          targetBin[py * TEX_SIZE + Math.floor(u2 * TEX_SIZE)] += 1;
          totalHits++;
        }
      }

      // Populate live orbit star cloud from real trajectory vertices + tangent step.
      if (starCursor < STAR_COUNT && i < iter - 1 && rand() < (band === 0 ? 0.22 : 0.08)) {
        const sign = rand() < 0.5 ? 1 : -1;
        const sx = (oy * sign) / imHalf;
        const sy = -((ox - (reMin + reSpan * 0.5)) / (reSpan * 0.5));
        if (Math.abs(sx) < 1.05 && Math.abs(sy) < 1.05) {
          const nx = (orbitY[i + 1] * sign) / imHalf;
          const ny = -((orbitX[i + 1] - (reMin + reSpan * 0.5)) / (reSpan * 0.5));
          let dx = nx - sx;
          let dy = ny - sy;
          const len = Math.hypot(dx, dy) || 1;
          dx /= len;
          dy /= len;

          const base = starCursor * 3;
          starPos[base] = sx;
          starPos[base + 1] = sy;
          starPos[base + 2] = (rand() - 0.5) * 0.4;
          starDir[starCursor * 2] = dx;
          starDir[starCursor * 2 + 1] = dy;
          starMeta[base] = band / 2.0;
          starMeta[base + 1] = rand() * Math.PI * 2;
          starMeta[base + 2] = 0.65 + rand() * 1.45;
          starCursor++;
        }
      }
    }
  }

  // Fill any remaining star slots with subtle background field stars inside the halo.
  while (starCursor < STAR_COUNT) {
    const angle = rand() * Math.PI * 2;
    const rad = Math.sqrt(rand()) * 1.15;
    const base = starCursor * 3;
    starPos[base] = Math.cos(angle) * rad;
    starPos[base + 1] = Math.sin(angle) * rad;
    starPos[base + 2] = (rand() - 0.5) * 0.6;
    starDir[starCursor * 2] = -Math.sin(angle);
    starDir[starCursor * 2 + 1] = Math.cos(angle);
    starMeta[base] = rand();
    starMeta[base + 1] = rand() * Math.PI * 2;
    starMeta[base + 2] = 0.5 + rand() * 0.9;
    starCursor++;
  }

  // Log-compress density channels into an RGBA8 DataTexture.
  let maxR = 1;
  let maxG = 1;
  let maxB = 1;
  for (let i = 0; i < TEX_SIZE * TEX_SIZE; i++) {
    if (binsR[i] > maxR) maxR = binsR[i];
    if (binsG[i] > maxG) maxG = binsG[i];
    if (binsB[i] > maxB) maxB = binsB[i];
  }

  const rgba = new Uint8Array(TEX_SIZE * TEX_SIZE * 4);
  const invR = 1 / Math.log1p(maxR * 0.55);
  const invG = 1 / Math.log1p(maxG * 0.55);
  const invB = 1 / Math.log1p(maxB * 0.55);

  for (let i = 0; i < TEX_SIZE * TEX_SIZE; i++) {
    const r = Math.min(1, Math.log1p(binsR[i]) * invR);
    const g = Math.min(1, Math.log1p(binsG[i]) * invG);
    const b = Math.min(1, Math.log1p(binsB[i]) * invB);
    rgba[i * 4] = Math.round(Math.pow(r, 0.85) * 255);
    rgba[i * 4 + 1] = Math.round(Math.pow(g, 0.88) * 255);
    rgba[i * 4 + 2] = Math.round(Math.pow(b, 0.9) * 255);
    rgba[i * 4 + 3] = 255;
  }

  const densityTex = new THREE.DataTexture(rgba, TEX_SIZE, TEX_SIZE, THREE.RGBAFormat);
  densityTex.magFilter = THREE.LinearFilter;
  densityTex.minFilter = THREE.LinearFilter;
  densityTex.generateMipmaps = false;
  densityTex.needsUpdate = true;

  if (orbitsLabel) {
    orbitsLabel.textContent = `${Math.round(totalHits / 1000)}K HITS`;
  }

  return { densityTex, starPos, starDir, starMeta };
}

const { densityTex, starPos, starDir, starMeta } = buildNebulabrot();

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -2, 2);

const resolution = new THREE.Vector2();
const pointer = new THREE.Vector2();
const targetPointer = new THREE.Vector2();

// 1. Fullscreen density nebula shader with animated spectral illumination and cosmic shimmer.
const bgUniforms = {
  uDensity: { value: densityTex },
  uResolution: { value: resolution },
  uTime: { value: 0 },
  uPointer: { value: pointer },
};

const bgMaterial = new THREE.ShaderMaterial({
  uniforms: bgUniforms,
  depthWrite: false,
  depthTest: false,
  vertexShader: /* glsl */ `
    void main() {
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    uniform sampler2D uDensity;
    uniform vec2 uResolution;
    uniform float uTime;
    uniform vec2 uPointer;

    float hash21(vec2 p) {
      p = fract(p * vec2(234.34, 435.345));
      p += dot(p, p + 34.23);
      return fract(p.x * p.y);
    }

    float vnoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
        mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }

    vec3 sampleNebula(vec2 uv) {
      if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return vec3(0.0);
      vec2 px = vec2(1.0 / ${TEX_SIZE.toFixed(1)});
      vec3 c = texture2D(uDensity, uv).rgb * 0.44;
      c += texture2D(uDensity, uv + vec2(px.x, 0.0)).rgb * 0.14;
      c += texture2D(uDensity, uv - vec2(px.x, 0.0)).rgb * 0.14;
      c += texture2D(uDensity, uv + vec2(0.0, px.y)).rgb * 0.14;
      c += texture2D(uDensity, uv - vec2(0.0, px.y)).rgb * 0.14;
      return c;
    }

    void main() {
      float aspect = uResolution.x / max(uResolution.y, 1.0);
      vec2 p = (gl_FragCoord.xy - 0.5 * uResolution) / min(uResolution.x, uResolution.y);

      // Position the meditating Buddhabrot slightly right on desktop for clean editorial framing.
      vec2 centerShift = vec2(smoothstep(1.05, 1.75, aspect) * 0.24, -0.02);
      vec2 q = p - centerShift - uPointer * 0.04;

      // Gentle cosmic drift and rotational breathing so the nebula visibly lives across frames.
      float angle = 0.08 * sin(uTime * 0.62) + 0.04 * cos(uTime * 0.35);
      float ca = cos(angle);
      float sa = sin(angle);
      q = mat2(ca, -sa, sa, ca) * q;
      q *= 1.0 / (0.94 + 0.045 * sin(uTime * 0.85));

      vec2 uv = q * 1.06 + 0.5;
      vec3 dens = sampleNebula(uv);

      // Shimmering gas modulation driven by traveling interference waves.
      float n1 = vnoise(q * 7.5 + vec2(uTime * 0.45, -uTime * 0.32));
      float n2 = vnoise(q * 15.0 - vec2(uTime * 0.65, uTime * 0.5));
      float wave = 0.72 + 0.34 * sin(length(q) * 14.0 - uTime * 2.2 + n1 * 4.0);
      float shimmer = 0.76 + 0.36 * n1 * n2 * wave;

      // Spectral breathing across the three escape-depth bands.
      float pulseR = 0.85 + 0.35 * sin(uTime * 1.25);
      float pulseG = 0.85 + 0.35 * sin(uTime * 1.25 + 2.094);
      float pulseB = 0.85 + 0.35 * sin(uTime * 1.25 + 4.188);

      vec3 colR = vec3(1.05, 0.46, 0.24) * dens.r * pulseR;
      vec3 colG = vec3(0.22, 0.78, 0.96) * dens.g * pulseG;
      vec3 colB = vec3(0.46, 0.56, 1.05) * dens.b * pulseB;

      // Deep space background with subtle atmospheric halo around the nebula spine.
      vec3 space = vec3(0.015, 0.019, 0.036);
      float halo = exp(-dot(q * vec2(1.4, 1.0), q * vec2(1.4, 1.0)) * 3.8);
      space += vec3(0.04, 0.07, 0.14) * halo * (0.85 + 0.15 * sin(uTime * 0.9));

      vec3 col = space + (colR + colG + colB) * shimmer * 1.32;

      // Highlight luminous density intersections as hot white-gold filaments.
      float coreEnergy = pow(clamp((dens.r + dens.g + dens.b) * 0.42, 0.0, 1.0), 2.4);
      col += vec3(1.0, 0.93, 0.86) * coreEnergy * (0.65 + 0.35 * wave);

      // Subtle astronomical reticle rings around the nebula.
      float rad = length(q);
      float reticle = smoothstep(0.0025, 0.0, abs(rad - 0.47)) * 0.09;
      float crossHair = (smoothstep(0.0018, 0.0, abs(q.x)) + smoothstep(0.0018, 0.0, abs(q.y)))
        * smoothstep(0.50, 0.44, rad) * smoothstep(0.36, 0.44, rad) * 0.08;
      col += vec3(0.55, 0.76, 1.0) * (reticle + crossHair);

      // Filmic tone curve.
      col = col / (1.0 + col * 0.28);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMaterial));

// 2. Additive orbit starfield layered over the density cloud.
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
starGeo.setAttribute('aDir', new THREE.BufferAttribute(starDir, 2));
starGeo.setAttribute('aMeta', new THREE.BufferAttribute(starMeta, 3));

const starUniforms = {
  uTime: { value: 0 },
  uAspect: { value: window.innerWidth / window.innerHeight },
  uPointer: { value: pointer },
  uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, DPR_CAP) },
};

const starMaterial = new THREE.ShaderMaterial({
  uniforms: starUniforms,
  transparent: true,
  depthWrite: false,
  depthTest: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    attribute vec2 aDir;
    attribute vec3 aMeta;

    uniform float uTime;
    uniform float uAspect;
    uniform vec2 uPointer;
    uniform float uPixelRatio;

    varying float vBand;
    varying float vTwinkle;

    void main() {
      float band = aMeta.x;
      float phase = aMeta.y;
      float baseSize = aMeta.z;

      // Drift each star smoothly along its local Mandelbrot orbit tangent.
      float drift = sin(uTime * 1.1 + phase) * 0.028;
      vec2 q = position.xy * 0.47 + aDir * drift;

      // Match the nebula backdrop's gentle rotation and breathing.
      float angle = -(0.08 * sin(uTime * 0.62) + 0.04 * cos(uTime * 0.35));
      float ca = cos(angle);
      float sa = sin(angle);
      q = mat2(ca, -sa, sa, ca) * q;
      q *= 0.94 + 0.045 * sin(uTime * 0.85);

      vec2 centerShift = vec2(smoothstep(1.05, 1.75, uAspect) * 0.24, -0.02);
      vec2 screenPos = q + centerShift + uPointer * (0.04 + position.z * 0.03);

      // Convert square-normalized coordinates into clip space [-1, 1].
      vec2 clip = screenPos * 2.0;
      if (uAspect >= 1.0) {
        clip.x /= uAspect;
      } else {
        clip.y *= uAspect;
      }

      vBand = band;
      vTwinkle = 0.45 + 0.55 * sin(uTime * (2.2 + band * 1.4) + phase * 3.0);

      gl_Position = vec4(clip, 0.0, 1.0);
      gl_PointSize = (1.6 + baseSize * 2.4 * (0.7 + 0.45 * vTwinkle)) * uPixelRatio;
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    varying float vBand;
    varying float vTwinkle;

    void main() {
      vec2 d = gl_PointCoord - 0.5;
      float r2 = dot(d, d);
      if (r2 > 0.25) discard;

      float glow = exp(-r2 * 22.0);
      vec3 amber = vec3(1.0, 0.62, 0.34);
      vec3 cyan = vec3(0.36, 0.84, 1.0);
      vec3 violet = vec3(0.72, 0.78, 1.0);

      vec3 col = vBand < 0.5
        ? mix(amber, cyan, vBand * 2.0)
        : mix(cyan, violet, (vBand - 0.5) * 2.0);

      col = mix(col, vec3(1.0, 0.97, 0.94), glow * 0.55);
      gl_FragColor = vec4(col * glow * (0.34 + 0.66 * vTwinkle), glow * 0.85);
    }
  `,
});

const stars = new THREE.Points(starGeo, starMaterial);
stars.frustumCulled = false;
scene.add(stars);

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  renderer.setPixelRatio(dpr);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.getDrawingBufferSize(resolution);
  starUniforms.uAspect.value = window.innerWidth / Math.max(window.innerHeight, 1);
  starUniforms.uPixelRatio.value = dpr;
}

window.addEventListener('resize', resize);
window.addEventListener('pointermove', (event) => {
  targetPointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  targetPointer.y = -((event.clientY / window.innerHeight) * 2 - 1);
});

resize();

const startWall = performance.now();
function renderFrame(elapsedSeconds) {
  const scale = reduced ? 0.15 : 1.0;
  const t = elapsedSeconds * SHIMMER_SPEED * scale;
  pointer.lerp(targetPointer, 0.08);
  bgUniforms.uTime.value = t;
  starUniforms.uTime.value = t;

  if (phaseLabel) {
    const deg = ((t * 42) % 360).toFixed(1).padStart(5, '0');
    phaseLabel.textContent = `PHASE ${deg}°`;
  }

  renderer.render(scene, camera);
}

renderFrame(0);

function frame(now) {
  renderFrame((now - startWall) * 0.001);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
