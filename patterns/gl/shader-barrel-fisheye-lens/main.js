/**
 * Interactive fisheye barrel-distortion lens warping a Swiss geometric grid backdrop.
 *
 * A single fullscreen WebGL shader computes a hemispherical Brown-Conrady / fisheye radial
 * warp around the smoothed pointer axis, refracting an anti-aliased architectural grid
 * with registration targets, vermilion accents, and glass-rim chromatic separation.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const LENS_RADIUS = 0.44; // normalized radius of the circular fisheye glass field
const BARREL_POWER = 0.86; // strength of hemispherical barrel warp inside the lens
const EDGE_CHROMATIC = 0.016; // subtle RGB dispersion near the rim of the lens
const GRID_DENSITY = 11.0; // major architectural grid divisions along viewport height
const FOLLOW_EASE = 0.14; // pointer tracking smoothing per frame
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.lens-stage');
const coordsReadout = document.querySelector('[data-coords]');
const zoomReadout = document.querySelector('[data-zoom]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const material = new THREE.ShaderMaterial({
  uniforms: {
    uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
    uPointer: { value: new THREE.Vector2(0.68, 0.56) },
    uTime: { value: 0 },
    uRadius: { value: LENS_RADIUS },
    uPower: { value: BARREL_POWER },
    uChromatic: { value: EDGE_CHROMATIC },
    uDensity: { value: GRID_DENSITY },
    uActive: { value: 0.55 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: `
    uniform vec2 uResolution;
    uniform vec2 uPointer;
    uniform float uTime;
    uniform float uRadius;
    uniform float uPower;
    uniform float uChromatic;
    uniform float uDensity;
    uniform float uActive;
    varying vec2 vUv;

    // Anti-aliased procedural Swiss architectural grid + geometric registration marks.
    vec3 evalBackdrop(vec2 p) {
      vec3 paper    = vec3(0.953, 0.937, 0.902);
      vec3 ink      = vec3(0.095, 0.090, 0.082);
      vec3 minorInk = vec3(0.750, 0.725, 0.678);
      vec3 vermil   = vec3(0.855, 0.220, 0.120);
      vec3 cobalt   = vec3(0.110, 0.305, 0.785);

      vec2 cell = p * uDensity;
      vec2 sub  = cell * 4.0;

      // Minor 4x4 subdivision lines.
      vec2 subDist = abs(fract(sub - 0.5) - 0.5) / max(vec2(0.002), fwidth(sub));
      float subLine = 1.0 - min(min(subDist.x, subDist.y), 1.0);

      // Major orthogonal grid lines.
      vec2 majDist = abs(fract(cell - 0.5) - 0.5) / max(vec2(0.002), fwidth(cell));
      float majLine = 1.0 - min(min(majDist.x, majDist.y), 1.0);

      vec3 col = mix(paper, minorInk, subLine * 0.55);
      col = mix(col, ink, majLine * 0.88);

      // Crisp crosshairs at every major intersection.
      vec2 fCell = fract(cell) - 0.5;
      float crossH = smoothstep(0.045, 0.015, abs(fCell.y)) * smoothstep(0.14, 0.09, abs(fCell.x));
      float crossV = smoothstep(0.045, 0.015, abs(fCell.x)) * smoothstep(0.14, 0.09, abs(fCell.y));
      col = mix(col, ink, max(crossH, crossV) * 0.9);

      // Architectural geometric accent motifs repeating across macro tiles.
      vec2 id = floor(cell);
      vec2 local = fract(cell) - 0.5;
      float parity = mod(id.x + id.y, 4.0);
      float diag = mod(id.x * 2.0 - id.y, 5.0);

      // Vermilion target rings on selected tiles.
      if (abs(parity) < 0.5) {
        float dRing = abs(length(local) - 0.31);
        float ring = 1.0 - smoothstep(0.025, 0.05, dRing);
        col = mix(col, vermil, ring * 0.92);
      }

      // Cobalt solid quadrant markers.
      if (abs(diag) < 0.5) {
        float sq = step(abs(local.x), 0.16) * step(abs(local.y), 0.16);
        col = mix(col, cobalt, sq * 0.9);
      }

      // Diagonal drafting ticks inside alternating cells.
      if (abs(mod(id.x + id.y * 3.0, 6.0)) < 0.5) {
        float dDiag = abs(local.x - local.y);
        float slash = (1.0 - smoothstep(0.018, 0.038, dDiag)) * step(length(local), 0.36);
        col = mix(col, vermil, slash * 0.8);
      }

      // Global concentric optical calibration circles anchored in center.
      vec2 centered = p - vec2(uResolution.x / uResolution.y * 0.5, 0.5);
      float r = length(centered);
      float cal1 = 1.0 - smoothstep(0.0022, 0.0046, abs(r - 0.34));
      float cal2 = 1.0 - smoothstep(0.0018, 0.0040, abs(r - 0.56));
      col = mix(col, ink, max(cal1, cal2) * 0.72);

      return col;
    }

    vec2 fisheyeWarp(vec2 p, vec2 center, float rad, float power) {
      vec2 d = p - center;
      float dist = length(d);
      if (dist >= rad || dist < 1e-5) {
        // Gentle global barrel pull outside the primary lens glass.
        vec2 globalD = p - center;
        float gR2 = dot(globalD, globalD);
        return center + globalD * (1.0 - 0.12 * power * exp(-gR2 * 2.4));
      }
      float normR = dist / rad;
      // Hemispherical fisheye mapping: stretches center (magnifies) and compresses rim.
      float theta = asin(clamp(normR, 0.0, 0.999));
      float warpedR = mix(normR, pow(normR, 1.0 + power * 1.45) * 0.75 + (theta / 1.5707963) * 0.25, 0.88);
      float bulge = mix(normR, warpedR * (1.0 - 0.22 * power * (1.0 - normR * normR)), 1.0);
      return center + (d / dist) * (bulge * rad);
    }

    void main() {
      float aspect = uResolution.x / uResolution.y;
      vec2 p = vec2(vUv.x * aspect, vUv.y);
      vec2 center = vec2(uPointer.x * aspect, uPointer.y);

      float rad = uRadius * (0.94 + uActive * 0.14);
      float power = uPower * (0.72 + uActive * 0.45);
      float dist = length(p - center);
      float normR = dist / rad;

      // Chromatic glass split intensifies near the circular lens edge.
      float rimFactor = smoothstep(0.25, 1.0, normR) * (1.0 - smoothstep(0.98, 1.04, normR));
      float ca = uChromatic * rimFactor * (0.7 + uActive * 0.6);

      vec2 pR = fisheyeWarp(p, center, rad, power * (1.0 + ca * 9.0));
      vec2 pG = fisheyeWarp(p, center, rad, power);
      vec2 pB = fisheyeWarp(p, center, rad, power * (1.0 - ca * 9.0));

      vec3 col;
      col.r = evalBackdrop(pR).r;
      col.g = evalBackdrop(pG).g;
      col.b = evalBackdrop(pB).b;

      // Subtle optical glass dome shading & crisp bezel ring.
      if (normR < 1.0) {
        float domeZ = sqrt(max(0.0, 1.0 - normR * normR));
        vec3 n = normalize(vec3((p - center) / rad, domeZ));
        vec3 lightDir = normalize(vec3(-0.45, 0.62, 0.65));
        float spec = pow(max(0.0, dot(reflect(-lightDir, n), vec3(0.0, 0.0, 1.0))), 26.0);
        float fresnel = pow(1.0 - domeZ, 3.0);

        col = mix(col, col * vec3(0.96, 0.98, 1.02), fresnel * 0.35);
        col += vec3(1.0, 0.99, 0.96) * spec * 0.22;
        col -= vec3(0.12, 0.11, 0.10) * smoothstep(0.86, 1.0, normR) * 0.32;
      }

      // Thin optical bezel line and center reticle.
      float bezel = 1.0 - smoothstep(0.0025, 0.006, abs(dist - rad));
      col = mix(col, vec3(0.11, 0.10, 0.09), bezel * 0.85);

      float dropShadow = smoothstep(rad + 0.055, rad, dist) * step(rad, dist);
      col *= 1.0 - dropShadow * 0.1;

      float reticle = (1.0 - smoothstep(0.0018, 0.004, abs(dist - 0.022)));
      col = mix(col, vec3(0.855, 0.22, 0.12), reticle * 0.85);

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
});

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(quad);

const target = { x: 0.68, y: 0.58, active: 0.55 };
const current = { x: 0.68, y: 0.58, active: 0.55 };
let hasMoved = false;

stage.addEventListener('pointermove', (event) => {
  hasMoved = true;
  target.x = event.clientX / window.innerWidth;
  target.y = 1.0 - event.clientY / window.innerHeight;
  target.active = 1.0;
});

stage.addEventListener('pointerleave', () => {
  target.active = 0.55;
});

function renderAt(seconds) {
  // Subtle ambient breath when idle; tracks pointer smoothly once hovered.
  const driftX = hasMoved ? 0 : Math.sin(seconds * 0.7) * 0.02;
  const driftY = hasMoved ? 0 : Math.cos(seconds * 0.6) * 0.02;

  current.x += (target.x + driftX - current.x) * FOLLOW_EASE;
  current.y += (target.y + driftY - current.y) * FOLLOW_EASE;
  current.active += (target.active - current.active) * 0.1;

  material.uniforms.uPointer.value.set(current.x, current.y);
  material.uniforms.uActive.value = current.active;
  material.uniforms.uTime.value = seconds;

  coordsReadout.textContent = `AXIS ${current.x.toFixed(2)} / ${(1 - current.y).toFixed(2)}`;
  zoomReadout.textContent = `${(1.38 + current.active * 0.44).toFixed(2)}×`;

  renderer.render(scene, camera);
}

renderAt(0);

const t0 = performance.now();
function frame(now) {
  renderAt((now - t0) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  renderer.setSize(w, h);
  material.uniforms.uResolution.value.set(w, h);
});
