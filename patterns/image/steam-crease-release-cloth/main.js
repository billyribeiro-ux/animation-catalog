import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import * as THREE from 'three';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const MAX_DPR = 1.5;

const stage = document.getElementById('stage');
const stateEl = document.getElementById('state-label');
const pctEl = document.getElementById('steam-pct');
const fillEl = document.getElementById('steam-fill');

const renderer = new THREE.WebGLRenderer({
  antialias: false,
  alpha: false,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_DPR));
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const loader = new THREE.TextureLoader();

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform sampler2D uTex;
  uniform vec2 uResolution;
  uniform vec2 uImageSize;
  uniform float uProgress;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.5);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm4(vec2 p) {
    float s = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      s += a * vnoise(p);
      p = p * 2.04 + vec2(11.3, 5.7);
      a *= 0.5;
    }
    return s;
  }

  vec2 coverUv(vec2 uv) {
    float screenAspect = uResolution.x / max(uResolution.y, 1.0);
    float imgAspect = uImageSize.x / max(uImageSize.y, 1.0);
    vec2 scale = vec2(1.0);
    if (screenAspect > imgAspect) {
      scale.y = imgAspect / screenAspect;
    } else {
      scale.x = screenAspect / imgAspect;
    }
    return (uv - 0.5) * scale + 0.5;
  }

  // Deep pleated & folded linen height field
  float foldField(vec2 p) {
    // Primary hung vertical pleats with pinched sharp linen crease ridges
    float warp = sin(p.y * 2.8 + p.x * 1.4) * 0.24 + sin(p.y * 6.1 - p.x * 0.9) * 0.07;
    float s1 = sin((p.x * 13.5 + warp * 2.2) + 0.5);
    float pleat1 = sqrt(s1 * s1 + 0.06) * 1.35 - 0.65;

    // Secondary soft billowing drapery wave
    float s2 = sin(p.x * 6.8 - p.y * 1.6 + 1.9);
    float pleat2 = s2 * 0.48;

    // Crisp diagonal fold creases as if folded from storage
    float d1 = sin((p.x * 5.2 + p.y * 7.8) * 1.05 + 0.4);
    float creaseDiag1 = 1.0 - sqrt(d1 * d1 + 0.015);
    float d2 = sin((p.x * 4.4 - p.y * 6.3) * 1.15 - 1.2);
    float creaseDiag2 = 1.0 - sqrt(d2 * d2 + 0.018);

    // Subtle secondary crinkle
    float crinkle = (vnoise(p * 11.0 + vec2(2.4, 5.1)) - 0.5) * 0.26;

    return pleat1 * 0.62 + pleat2 * 0.34 - creaseDiag1 * 0.28 - creaseDiag2 * 0.22 + crinkle;
  }

  void main() {
    float p = clamp(uProgress, 0.0, 1.0);
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 uv = vUv;
    vec2 pA = vec2(uv.x * aspect, uv.y);

    // Diagonal rolling steam front position:
    // At p=0.0: off left edge (-0.28) -> whole cloth deeply pleated
    // At p=0.5: mid-canvas (~0.50) -> steam actively rolling across middle
    // At p=1.0: off right edge (1.28) -> whole cloth pressed flat & crisp
    float frontPos = mix(-0.28, 1.28, p);
    float organicEdge = (fbm4(vec2(uv.y * 3.8 + 1.2, p * 2.1 + 0.5)) - 0.5) * 0.20;
    float slant = (uv.y - 0.5) * -0.14;
    float steamCoord = uv.x + slant + organicEdge;

    // Relaxation mask: 1.0 behind steam front (flat), 0.0 ahead (deeply pleated)
    float relaxMask = 1.0 - smoothstep(frontPos - 0.14, frontPos + 0.08, steamCoord);
    float creaseAmp = 1.0 - relaxMask;
    // Slight residual whisper of tension even when flat
    float activeAmp = mix(0.012, 1.0, creaseAmp);

    // Finite-difference normal on smooth analytic pleat field
    float eps = 0.004;
    float h0 = foldField(pA);
    float hx = foldField(pA + vec2(eps, 0.0));
    float hy = foldField(pA + vec2(0.0, eps));
    float dhdx = (hx - h0) / eps;
    float dhdy = (hy - h0) / eps;

    float slopeScale = 0.16 * activeAmp;
    vec3 nrm = normalize(vec3(-dhdx * slopeScale, -dhdy * slopeScale, 1.0));

    // Directional gallery grazing light reveals sharp linen pleats in crisp chiaroscuro
    vec3 lightDir = normalize(vec3(-0.74, 0.34, 0.58));
    float diff = clamp(dot(nrm, lightDir), 0.0, 1.0);
    float rimLight = clamp(dot(nrm, normalize(vec3(0.72, 0.25, 0.64))), 0.0, 1.0);
    float ao = clamp(0.62 + h0 * 0.42, 0.14, 1.0);
    float foldOcclusion = mix(1.0, ao, creaseAmp);

    // Fine Belgian cross-woven linen grain with subtle organic slub variation (moiré-free)
    float warpThread = sin(pA.x * 1120.0 + vnoise(pA * 18.0) * 1.2);
    float weftThread = sin(pA.y * 1120.0 + vnoise(pA * 18.0 + 7.2) * 1.2);
    float slub = vnoise(vec2(pA.x * 22.0, pA.y * 210.0)) * 0.5 + vnoise(vec2(pA.x * 210.0, pA.y * 22.0)) * 0.5;
    float weave = (warpThread * 0.5 + weftThread * 0.5) * 0.016 + (slub - 0.5) * 0.038;

    // Sample underlying photograph with strong UV displacement inside deep unsteamed folds
    vec2 foldWarp = vec2(-dhdx, -dhdy) * 0.011 * creaseAmp;
    vec2 imgUv = coverUv(uv + foldWarp);
    vec3 photo = texture2D(uTex, clamp(imgUv, 0.002, 0.998)).rgb;

    // Flat linen state: photograph is razor crisp with delicate warm woven matte texture
    vec3 flatLinen = photo * (1.0 + weave * 0.45);
    flatLinen = mix(flatLinen, vec3(0.95, 0.92, 0.87), 0.045);

    // Pleated linen state: luminous raw ecru linen hiding warped glimpses of the print!
    // Crests catch warm light & let print color bleed softly through; valleys fall into warm taupe shadow
    float crestPeep = smoothstep(0.14, 0.62, h0);
    vec3 linenBase = vec3(0.92, 0.88, 0.81);
    vec3 linenShadow = vec3(0.39, 0.34, 0.30);
    // Faint tantalizing fragmented print color glowing softly through stretched linen crests
    vec3 tintedCloth = mix(linenBase, photo * 0.96 + vec3(0.10, 0.07, 0.05), 0.22 + crestPeep * 0.48);
    float lightShade = mix(0.44, 1.12, diff) + rimLight * 0.16;
    vec3 pleatedCol = tintedCloth * lightShade * mix(0.48, 1.0, foldOcclusion) + weave * 0.85;
    pleatedCol = mix(linenShadow, pleatedCol, smoothstep(-0.92, 0.42, h0 * 0.5 + diff * 0.85));

    // Blend relaxed flat cloth <-> deeply pleated cloth
    vec3 color = mix(pleatedCol, flatLinen, relaxMask);

    // Soft transition warmth right where linen is dampened & relaxing open
    float dampEdge = exp(-pow((steamCoord - (frontPos - 0.06)) / 0.09, 2.0)) * step(0.02, p) * step(p, 0.98);
    color *= 1.0 - dampEdge * 0.06;

    // Billowing volumetric steam plume hugging the active rolling front
    float frontVisible = smoothstep(0.0, 0.12, p) * (1.0 - smoothstep(0.88, 1.0, p));
    float distSteam = steamCoord - frontPos;
    float plumeEnv = exp(-pow(distSteam / 0.115, 2.0));
    float trailPlume = exp(-pow((distSteam + 0.09) / 0.15, 2.0)) * 0.45;

    // Rising billowing vapor curl turbulence
    vec2 sUv1 = vec2(uv.x * aspect * 3.8 + distSteam * 2.5, uv.y * 3.6 - p * 2.4);
    vec2 sUv2 = vec2(uv.x * aspect * 7.6 - 1.3, uv.y * 7.0 - p * 3.8);
    float puff1 = fbm4(sUv1);
    float puff2 = fbm4(sUv2);
    float steamDensity = clamp((plumeEnv * (0.48 + puff1 * 0.85) + trailPlume * puff2) * frontVisible, 0.0, 0.94);
    steamDensity = smoothstep(0.12, 0.82, steamDensity) * 0.88;

    // Soft backlit warm-apricot glow inside steam where sunset print shines through
    vec3 steamCol = mix(vec3(0.87, 0.86, 0.85), vec3(1.0, 0.96, 0.91), smoothstep(0.2, 0.85, uv.y) * 0.65 + puff2 * 0.35);
    color = mix(color, steamCol, steamDensity);

    // Subtle gallery depth vignette
    float vig = 1.0 - smoothstep(0.58, 1.22, length((uv - 0.5) * vec2(1.12, 1.0)));
    color *= mix(0.82, 1.0, vig);

    gl_FragColor = vec4(color, 1.0);
  }
`;

const uniforms = {
  uTex: { value: null },
  uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uImageSize: { value: new THREE.Vector2(1600, 1000) },
  uProgress: { value: 0 },
};

const material = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader,
  uniforms,
});

const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(mesh);

const proxy = { p: 0 };
let textureReady = false;

function updateHud(p) {
  const pct = Math.round(p * 100);
  pctEl.textContent = `${String(pct).padStart(2, '0')}%`;
  fillEl.style.width = `${pct}%`;
  if (p < 0.22) {
    stateEl.textContent = 'Pleated';
  } else if (p < 0.8) {
    stateEl.textContent = 'Steaming';
  } else {
    stateEl.textContent = 'Pressed Flat';
  }
}

function render(p) {
  uniforms.uProgress.value = p;
  updateHud(p);
  if (textureReady) {
    renderer.render(scene, camera);
  }
}

function resize() {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_DPR));
  renderer.setSize(w, h, false);
  uniforms.uResolution.value.set(w, h);
  render(proxy.p);
}

window.addEventListener('resize', resize);

loader.load('/assets/depth-color.jpg', (tex) => {
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  uniforms.uTex.value = tex;
  if (tex.image && tex.image.width && tex.image.height) {
    uniforms.uImageSize.value.set(tex.image.width, tex.image.height);
  }
  textureReady = true;
  resize();
});

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  window.addEventListener(
    'scroll',
    () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      proxy.p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 1;
      render(proxy.p);
    },
    { passive: true },
  );
  render(0);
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
    onUpdate: () => render(proxy.p),
  });
}
