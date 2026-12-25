import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import * as THREE from 'three';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.65;
const HORIZON_START = 0.49;
const HORIZON_END = 0.445;
const MAX_SHIMMER = 0.019;
const START_DISTANCE_M = 420;
const END_DISTANCE_M = 18;

const canvas = document.getElementById('gl-canvas');
const valDist = document.getElementById('val-dist');
const valMirage = document.getElementById('val-mirage');
const valPhase = document.getElementById('val-phase');
const barFill = document.getElementById('bar-fill');
const rayCurve = document.getElementById('ray-curve');
const rayEnd = document.getElementById('ray-end');
const rayLabel = document.getElementById('ray-label');

/* Build sky + layered desert mountain ridges + crisp minimalist route archway silhouette from /assets/depth-color.jpg */
function createHorizonCanvas(img) {
  const c = document.createElement('canvas');
  c.width = 1600;
  c.height = 900;
  const ctx = c.getContext('2d');

  // Place upper sky & mountain ridges cleanly so bottom edge is dark ridge base
  const scale = Math.max(c.width / img.width, c.height / img.height);
  const w = img.width * scale;
  const h = img.height * scale;
  ctx.drawImage(img, (c.width - w) * 0.5, (c.height - h) * 0.36, w, h);

  // Subtle crisp sunlit desert highway gantry / twin tall monolith markers flanking the road vanishing point
  // These make the upside-down inversion in the silver mirage puddle unmistakably legible!
  const px = c.width * 0.5;
  const baseY = c.height * 0.905;

  ctx.save();
  // Tall minimalist desert route steel arch & truss spanning the far highway entrance
  const archW = 290;
  const archH = 195;
  const leftX = px - archW * 0.5;
  const rightX = px + archW * 0.5;
  const topY = baseY - archH;

  // Vertical slender steel pylons
  ctx.fillStyle = '#201324';
  ctx.fillRect(leftX - 8, topY, 16, archH + 10);
  ctx.fillRect(rightX - 8, topY, 16, archH + 10);

  // Overhead highway route truss beam
  ctx.fillStyle = '#1b1120';
  ctx.fillRect(leftX - 18, topY - 12, archW + 36, 20);

  // Thin warm sunlit rim along top of truss
  ctx.fillStyle = 'rgba(255, 222, 184, 0.58)';
  ctx.fillRect(leftX - 18, topY - 12, archW + 36, 2.5);

  // Diagonal bracing lines inside small sign plaque (minimalist geometric desert route bar)
  ctx.strokeStyle = 'rgba(255, 220, 180, 0.32)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const x0 = leftX + 20 + i * 42;
    ctx.beginPath();
    ctx.moveTo(x0, topY - 10);
    ctx.lineTo(x0 + 21, topY + 6);
    ctx.lineTo(x0 + 42, topY - 10);
    ctx.stroke();
  }

  // Distinct bright rectangular desert mileage plate suspended on right side of gantry
  ctx.fillStyle = '#f8e6ce';
  ctx.fillRect(rightX - 96, topY - 40, 74, 30);
  ctx.strokeStyle = '#201324';
  ctx.lineWidth = 3;
  ctx.strokeRect(rightX - 96, topY - 40, 74, 30);
  ctx.fillStyle = '#201324';
  ctx.font = '700 15px "Mona Sans Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('RTE 66', rightX - 59, topY - 24.5);

  // Flanking slender desert telephone poles fading outward
  const poles = [
    [px - 340, baseY - 115, 7, 120],
    [px - 520, baseY - 92, 6, 98],
    [px + 340, baseY - 112, 7, 118],
    [px + 520, baseY - 90, 6, 96],
  ];
  for (const [x, y, pw, ph] of poles) {
    ctx.fillStyle = '#261729';
    ctx.fillRect(x - pw * 0.5, y, pw, ph);
    ctx.fillRect(x - 24, y + 12, 48, 5);
    ctx.fillRect(x - 16, y + 26, 32, 3.5);
  }

  ctx.restore();
  return c;
}

/* Three.js setup */
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const skyPlaceholder = new THREE.DataTexture(new Uint8Array([255, 204, 162, 255]), 1, 1);
skyPlaceholder.needsUpdate = true;

const noiseLoader = new THREE.TextureLoader();
const noiseTex = noiseLoader.load('/assets/noise.png', () => render());
noiseTex.wrapS = THREE.RepeatWrapping;
noiseTex.wrapT = THREE.RepeatWrapping;
noiseTex.minFilter = THREE.LinearFilter;
noiseTex.magFilter = THREE.LinearFilter;

const uniforms = {
  uSky: { value: skyPlaceholder },
  uNoise: { value: noiseTex },
  uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uProgress: { value: 0.0 },
  uHorizon: { value: HORIZON_START },
  uMaxShimmer: { value: MAX_SHIMMER },
};

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;

  uniform sampler2D uSky;
  uniform sampler2D uNoise;
  uniform vec2 uResolution;
  uniform float uProgress;
  uniform float uHorizon;
  uniform float uMaxShimmer;

  varying vec2 vUv;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  vec3 sampleHorizonPlate(vec2 uv) {
    float viewAspect = uResolution.x / max(uResolution.y, 1.0);
    float texAspect = 16.0 / 9.0;
    vec2 r = uv;
    if (viewAspect > texAspect) {
      float s = texAspect / viewAspect;
      r.y = (r.y - 0.5) * s + 0.5;
    } else {
      float s = viewAspect / texAspect;
      r.x = (r.x - 0.5) * s + 0.5;
    }
    return texture2D(uSky, clamp(r, vec2(0.002), vec2(0.998))).rgb;
  }

  void main() {
    float p = clamp(uProgress, 0.0, 1.0);
    float horizonY = uHorizon;

    // Mirage strength: full wide inverted silver float at p=0, collapsing shimmer at p=0.5, dry road at p=1
    float mirage = smoothstep(0.96, 0.02, p);
    float collapsePeak = sin(p * 3.14159265); // peaks sharply mid-scroll for dramatic heat-tear collapse

    // Distance below horizon (positive = road, negative = sky)
    float below = horizonY - vUv.y;

    // Subtle approach zoom on the horizon sky/mountains/gantry as we drive forward
    float skyZoom = 1.0 + p * 0.34;
    vec2 skyUv = vec2(
      0.5 + (vUv.x - 0.5) / skyZoom,
      clamp((vUv.y - horizonY) / max(1.0 - horizonY, 0.001) / skyZoom, 0.0, 1.0)
    );
    // Slight ground-band mapping so bottom of sky plate sits cleanly on horizonY
    vec2 plateUv = vec2(skyUv.x, 0.09 + skyUv.y * 0.91);

    // Rising thermal shimmer near the hot blacktop edge (strongest at p=0.0..0.6, almost gone at p=1.0)
    float heatZone = exp(-max(-below, 0.0) * 16.0) * (0.28 * mirage + 0.85 * collapsePeak);
    float n1 = texture2D(uNoise, vec2(vUv.x * 3.8, vUv.y * 12.0 + p * 2.2)).r - 0.5;
    float n2 = texture2D(uNoise, vec2(vUv.x * 9.5 + p * 1.1, vUv.y * 28.0 - p * 3.4)).r - 0.5;
    float waveX = (n1 * 0.7 + n2 * 0.3) * uMaxShimmer * heatZone;
    float waveY = sin(vUv.y * 135.0 + n1 * 10.0 + p * 14.0) * 0.0065 * heatZone;

    vec3 outCol;

    if (below <= 0.0) {
      // === TRUE UPRIGHT SKY, SUN, RIDGES & HIGHWAY GANTRY ===
      vec2 distUv = vec2(clamp(plateUv.x + waveX, 0.002, 0.998), clamp(plateUv.y + waveY, 0.002, 0.998));
      outCol = sampleHorizonPlate(distUv);

      // Gentle dusty silver haze right along the heated horizon band
      float haze = exp(-(-below) * 26.0) * (0.48 * mirage + 0.14 * (1.0 - p));
      outCol = mix(outCol, vec3(0.95, 0.86, 0.78), haze);

      // Faint bright upper edge shimmer where inverted reflection grazes the mountains
      if (mirage > 0.05) {
        float lip = smoothstep(0.016, 0.0, -below) * mirage;
        outCol += vec3(0.18, 0.15, 0.14) * lip;
      }
    } else {
      // === PERSPECTIVE HOT BLACKTOP HIGHWAY ===
      float depth = 1.0 / max(below + 0.014, 0.014); // larger = farther away
      float roadX = (vUv.x - 0.5) * depth * 0.38;
      float roadZ = depth * 0.42 + p * 6.4;

      // Asphalt micro-grain & desert gravel shoulders
      float grit = texture2D(uNoise, vec2(roadX * 2.2, roadZ * 1.15)).r;
      float gritFine = hash12(floor(vec2(roadX * 90.0, roadZ * 90.0)));
      float texVal = mix(grit, gritFine, 0.32);

      // Road half-width in perspective coordinates
      float roadHalfW = 0.56;
      float absX = abs(roadX);
      float onRoad = 1.0 - smoothstep(roadHalfW - 0.015, roadHalfW + 0.015, absX);

      // Desert gravel shoulder color (warm dusty ochre-terracotta matching sunset)
      vec3 gravelCol = mix(vec3(0.32, 0.20, 0.16), vec3(0.50, 0.31, 0.22), texVal);
      // Slight roadside dust darkening close to camera
      float nearDark = smoothstep(0.04, 0.42, below);
      gravelCol *= mix(0.86, 0.56, nearDark);

      // Hot dry charcoal-slate blacktop
      vec3 asphaltCol = mix(vec3(0.11, 0.10, 0.12), vec3(0.20, 0.18, 0.20), texVal);
      // Subtle tire-wear tracks darkening
      float tireTrack = exp(-pow(absX - 0.24, 2.0) * 95.0);
      asphaltCol *= 1.0 - 0.26 * tireTrack;
      // Warm low sunset grazing sheen down road center
      float sunGlint = exp(-pow(roadX - 0.14, 2.0) * 18.0) * exp(-below * 6.5);
      asphaltCol += vec3(0.28, 0.19, 0.14) * sunGlint;

      // Crisp white outer shoulder lines
      float edgeLine = smoothstep(0.022, 0.008, abs(absX - (roadHalfW - 0.055)));
      // Crisp dashed amber highway centerline
      float centerLineX = smoothstep(0.024, 0.009, absX);
      float dash = step(0.46, fract(roadZ * 0.45));
      float centerDash = centerLineX * dash;

      // Fade road stripes naturally toward distant vanishing point
      float stripeFade = smoothstep(0.008, 0.042, below);
      vec3 roadCol = asphaltCol;
      roadCol = mix(roadCol, vec3(0.88, 0.85, 0.81), edgeLine * stripeFade * 0.82);
      roadCol = mix(roadCol, vec3(0.95, 0.62, 0.18), centerDash * stripeFade * 0.94);

      // Subtle warm atmospheric aerial perspective on far dry road
      vec3 baseGround = mix(gravelCol, roadCol, onRoad);
      float farHaze = exp(-below * 18.0) * (0.28 + 0.18 * (1.0 - p));
      baseGround = mix(baseGround, vec3(0.76, 0.56, 0.48), farHaze);

      // === INFERIOR MIRAGE SILVER PUDDLE & INVERTED REFLECTION ===
      // Pool stretches far down the road at p=0, shrinks back toward horizon at p=0.5, disappears at p=1
      float poolDepth = mix(0.0, 0.275, pow(mirage, 0.9));
      // Wavy organic shoreline across road widths
      float shoreNoise = (n1 * 0.026 + sin(vUv.x * 26.0 + p * 12.0) * 0.008) * (0.35 + 1.1 * collapsePeak);
      float poolMask = 0.0;
      if (poolDepth > 0.004) {
        // Slightly wider across the roadbed itself, feathered organically onto dusty shoulders
        float lateralMask = 1.0 - smoothstep(0.44 + 0.34 * mirage, 0.96, abs(vUv.x - 0.5) * 2.0);
        float edgeY = poolDepth + shoreNoise;
        poolMask = (1.0 - smoothstep(edgeY - 0.048, edgeY + 0.012, below)) * smoothstep(0.0, 0.005, mirage);
        // Stronger mercury sheen near the front & middle of the puddle
        float rimGlow = exp(-pow((below - edgeY) * 24.0, 2.0)) * mirage;

        // Vertical inversion mapping: mirrors sky, glowing sun, ridges, and highway gantry upside-down!
        float reflScale = mix(1.85, 1.38, p);
        float invY = 0.09 + clamp((below / max(1.0 - horizonY, 0.001)) * reflScale / skyZoom, 0.0, 0.88);
        // Intense horizontal thermal convection tearing during mid-scroll collapse
        float tearAmp = uMaxShimmer * (0.55 * mirage + 1.65 * collapsePeak) * (0.5 + 1.2 * smoothstep(0.0, poolDepth, below));
        float tearX = (sin(below * 220.0 + p * 18.0 + n1 * 9.0) * 0.65 + n2 * 0.8) * tearAmp;
        float tearY = (sin(vUv.x * 38.0 + below * 140.0 + p * 16.0)) * 0.014 * (0.35 * mirage + 1.15 * collapsePeak);

        vec2 reflUv = vec2(
          clamp(plateUv.x + tearX, 0.002, 0.998),
          clamp(invY + tearY, 0.002, 0.998)
        );
        vec3 reflCol = sampleHorizonPlate(reflUv);

        // Give the mirage pool its unmistakable luminous silver-mercury desert sheen!
        float luma = dot(reflCol, vec3(0.299, 0.587, 0.114));
        vec3 silverTint = mix(reflCol, vec3(0.84, 0.88, 0.94) * (0.72 + 0.36 * luma), 0.32);

        // Subtle animated bright horizontal convection streaks crossing the silver pool
        float streak = smoothstep(0.55, 0.95, sin(below * 280.0 + n1 * 12.0 + p * 24.0)) * 0.14 * (0.5 + collapsePeak);
        silverTint += vec3(0.96, 0.92, 0.88) * streak;

        // Crisp bright mirror edge band right where road meets floating reflection
        float puddleAlpha = clamp(poolMask * mix(0.94, 0.55, smoothstep(0.0, 0.95, abs(vUv.x - 0.5) * 1.9)), 0.0, 1.0);
        // Let the puddle sit strongly on the road surface, slightly fainter across outer gravel
        puddleAlpha *= mix(0.68, 1.0, lateralMask);
        baseGround = mix(baseGround, silverTint, puddleAlpha);
        baseGround += vec3(0.26, 0.25, 0.26) * rimGlow * lateralMask * 0.72;
      }

      // Faint residual dry mirage sliver only right at the far vanishing point when close
      if (p < 0.94) {
        float slit = exp(-below * 60.0) * (1.0 - p) * 0.24;
        baseGround = mix(baseGround, vec3(0.96, 0.89, 0.84), slit);
      }

      outCol = baseGround;
    }

    // Subtle filmic contrast & fine desert grain
    float grain = hash12(gl_FragCoord.xy + p * 41.0);
    outCol += (grain - 0.5) * 0.015;

    // Gentle bottom vignette anchoring the foreground blacktop & telemetry chip
    float botVig = 1.0 - smoothstep(0.32, 0.0, vUv.y) * 0.24;
    outCol *= botVig;

    gl_FragColor = vec4(clamp(outCol, 0.0, 1.0), 1.0);
  }
`;

const quad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms }),
);
scene.add(quad);

function render() {
  renderer.render(scene, camera);
}

function updateUI(p) {
  uniforms.uProgress.value = p;
  uniforms.uHorizon.value = HORIZON_START + (HORIZON_END - HORIZON_START) * p;

  const dist = Math.round(START_DISTANCE_M + (END_DISTANCE_M - START_DISTANCE_M) * p);
  const miragePct = Math.round((1 - Math.min(1, p / 0.96)) * 100);

  valDist.textContent = `${dist} m`;
  valMirage.textContent = `${miragePct}%`;

  if (p < 0.25) {
    valPhase.textContent = 'Inverted';
    rayLabel.textContent = 'dn/dy +';
  } else if (p < 0.76) {
    valPhase.textContent = 'Collapsing';
    rayLabel.textContent = 'shimmer';
  } else {
    valPhase.textContent = 'Resolved';
    rayLabel.textContent = 'straight';
  }

  // Morph ray-bending diagram from curved upward mirage ray -> straight dry sightline
  const bend = (1 - p) * 34;
  const ctrlY = 14 + bend;
  const endY = 10 - (1 - p) * 4;
  rayCurve.setAttribute('d', `M 10 22 Q 74 ${ctrlY.toFixed(1)} 140 ${endY.toFixed(1)}`);
  rayEnd.setAttribute('cy', endY.toFixed(1));
  barFill.style.transform = `scaleX(${p.toFixed(3)})`;

  render();
}

/* Load local /assets/depth-color.jpg and bake sky + highway gantry plate */
const skyImg = new Image();
skyImg.onload = () => {
  const plateCanvas = createHorizonCanvas(skyImg);
  const plateTex = new THREE.CanvasTexture(plateCanvas);
  plateTex.minFilter = THREE.LinearFilter;
  plateTex.magFilter = THREE.LinearFilter;
  uniforms.uSky.value = plateTex;
  render();
};
skyImg.src = '/assets/depth-color.jpg';

updateUI(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

if (reduced) {
  updateUI(1);
} else {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate: () => updateUI(proxy.p),
  });
}

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h);
  uniforms.uResolution.value.set(w, h);
  render();
});
