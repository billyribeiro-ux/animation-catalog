import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const canvas = document.getElementById('glCanvas');
const lotState = document.getElementById('lotState');
const valCycles = document.getElementById('valCycles');
const valWear = document.getElementById('valWear');
const valIndigo = document.getElementById('valIndigo');
const barFill = document.getElementById('barFill');
const stagePills = Array.from(document.querySelectorAll('.stage-pill'));

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const loader = new THREE.TextureLoader();
const printTex = loader.load('/assets/abstract-07.jpg', () => {
  if (printTex.image) {
    uniforms.uImgAspect.value = printTex.image.width / printTex.image.height;
  }
  render(proxy.p);
});
printTex.minFilter = THREE.LinearFilter;
printTex.magFilter = THREE.LinearFilter;

const uniforms = {
  uTex: { value: printTex },
  uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uImgAspect: { value: 1.6 },
  uWear: { value: 0 },
};

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uTex;
  uniform vec2 uResolution;
  uniform float uImgAspect;
  uniform float uWear;

  varying vec2 vUv;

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

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = p * 2.03 + vec2(17.1, 31.7);
      a *= 0.5;
    }
    return v;
  }

  // Distance to a softly arched whisker crease segment
  float whiskerCrease(vec2 uv, float y0, float side, float tilt, float arch, float spread) {
    float x = (uv.x - 0.5) * 2.0 * side; // 0 center -> 1 outer edge on chosen side
    float inSpan = smoothstep(-0.02, 0.14, x) * (1.0 - smoothstep(0.68, 1.05, x));
    float curveY = y0 + x * tilt + x * x * arch;
    float dist = abs(uv.y - curveY);
    float ridge = exp(-pow(dist / spread, 2.0));
    return ridge * inSpan;
  }

  void main() {
    float viewAspect = uResolution.x / max(1.0, uResolution.y);
    // Cover-fit UVs for underlying print
    vec2 puv = vUv;
    if (viewAspect > uImgAspect) {
      float scale = uImgAspect / viewAspect;
      puv.y = (puv.y - 0.5) * scale + 0.5;
    } else {
      float scale = viewAspect / uImgAspect;
      puv.x = (puv.x - 0.5) * scale + 0.5;
    }

    vec2 px = vUv * uResolution;

    // 3/1 Right-Hand Twill Weave (warp dominates 3/4, diagonal step moves right-up)
    float cell = 4.2;
    vec2 g = px / cell;
    float diag = mod(floor(g.x) + floor(g.y), 4.0);
    // 0 -> weft shows over warp, 1..3 -> warp (indigo) shows over weft
    vec2 cellF = fract(g);
    float warpCrown = sin(cellF.x * 3.14159265);
    float weftCrown = sin(cellF.y * 3.14159265);
    float isWeft = 1.0 - step(0.95, diag);

    // Subtle slub irregularity along vertical warp yarns and fine horizontal weft noise
    float warpSlub = fbm(vec2(floor(g.x) * 0.18, px.y * 0.012));
    float weftSlub = fbm(vec2(px.x * 0.018, floor(g.y) * 0.22));
    float yarnShade = mix(
      0.72 + warpCrown * 0.34 + warpSlub * 0.22,
      0.78 + weftCrown * 0.28 + weftSlub * 0.16,
      isWeft
    );

    // Organic cloth fiber macro grain
    float clothNoise = fbm(vUv * vec2(7.5, 5.2));
    float microAbrade = fbm(vUv * vec2(24.0, 19.0) + clothNoise * 1.6);
    float slubStreak = fbm(vec2(vUv.x * 52.0, vUv.y * 5.8));

    // Anatomical wear heightmap:
    // 1. Soft organic radiating hip whisker creases on left & right flanks (broken by cloth grain)
    float wWarp = (clothNoise - 0.5) * 0.032;
    float wL = 0.0;
    float wR = 0.0;
    wL += whiskerCrease(vUv + vec2(0.0, wWarp), 0.72, -1.0, -0.09, -0.05, 0.032) * 0.62;
    wL += whiskerCrease(vUv + vec2(0.0, wWarp), 0.62, -1.0, -0.03, -0.03, 0.038) * 0.72;
    wL += whiskerCrease(vUv + vec2(0.0, wWarp), 0.52, -1.0,  0.04, -0.02, 0.034) * 0.66;
    wL += whiskerCrease(vUv + vec2(0.0, wWarp), 0.42, -1.0,  0.10,  0.02, 0.028) * 0.54;
    wL += whiskerCrease(vUv + vec2(0.0, wWarp), 0.32, -1.0,  0.15,  0.03, 0.024) * 0.44;

    wR += whiskerCrease(vUv + vec2(0.0, -wWarp), 0.72,  1.0, -0.09, -0.05, 0.032) * 0.62;
    wR += whiskerCrease(vUv + vec2(0.0, -wWarp), 0.62,  1.0, -0.03, -0.03, 0.038) * 0.72;
    wR += whiskerCrease(vUv + vec2(0.0, -wWarp), 0.52,  1.0,  0.04, -0.02, 0.034) * 0.66;
    wR += whiskerCrease(vUv + vec2(0.0, -wWarp), 0.42,  1.0,  0.10,  0.02, 0.028) * 0.54;
    wR += whiskerCrease(vUv + vec2(0.0, -wWarp), 0.32,  1.0,  0.15,  0.03, 0.024) * 0.44;

    float wCombined = clamp(wL + wR, 0.0, 1.0) * (0.55 + 0.75 * microAbrade);

    // 2. Twin soft vertical thigh fade ovals
    vec2 tL = (vUv - vec2(0.32, 0.48)) / vec2(0.24, 0.38);
    vec2 tR = (vUv - vec2(0.68, 0.48)) / vec2(0.24, 0.38);
    float thighFade = max(exp(-dot(tL, tL) * 1.9), exp(-dot(tR, tR) * 1.9));

    // 3. Broad center bridge so print emerges seamlessly at high wear
    vec2 cen = (vUv - vec2(0.50, 0.49)) / vec2(0.45, 0.44);
    float centerBridge = exp(-dot(cen, cen) * 1.45);

    // 4. Outseam & top-hem roping edge wear
    float seamL = exp(-pow(abs(vUv.x - 0.028) / 0.020, 2.0));
    float seamR = exp(-pow(abs(vUv.x - 0.972) / 0.020, 2.0));
    float ropingRipple = 0.65 + 0.55 * sin(vUv.y * 120.0 + clothNoise * 4.5);
    float edgeRoping = (seamL + seamR) * ropingRipple * 0.52;

    // Combined wear potential (high values abrade FIRST, capped naturally around ~2.05)
    float wearMap =
      wCombined * 0.86 +
      thighFade * 0.72 +
      centerBridge * 0.42 +
      edgeRoping * 0.48 +
      clothNoise * 0.28 +
      microAbrade * 0.22 +
      slubStreak * 0.14;

    // Slight warp elevation bias so warp yarns abrade right before weft fills show
    wearMap += (1.0 - isWeft) * 0.07 * (0.4 + 0.6 * warpSlub);

    // Threshold abrasion curve: strictly 0.0 wear at uWear=0 (pure raw selvedge cloth!)
    float threshold = mix(3.15, 0.34, pow(uWear, 0.84));
    float wearMask = smoothstep(threshold - 0.44, threshold + 0.36, wearMap);
    float rawWear = smoothstep(threshold - 0.12, threshold + 0.38, wearMap);

    // Powdery mid-indigo sky halo around active abrasion zones
    float haloMask = smoothstep(threshold - 0.72, threshold + 0.04, wearMap) * (1.0 - wearMask * 0.3);

    // Indigo dye ramp: raw deep navy -> mid worn denim -> pale washed sky -> weft white
    vec3 indigoRaw  = vec3(0.055, 0.098, 0.195);
    vec3 indigoMid  = vec3(0.155, 0.275, 0.480);
    vec3 indigoSky  = vec3(0.460, 0.615, 0.805);
    vec3 weftEcru   = vec3(0.932, 0.908, 0.854);

    // Subtle raw indigo yarn variation
    vec3 warpColor = mix(indigoRaw, indigoMid, haloMask * 0.92 + warpSlub * 0.16);
    warpColor = mix(warpColor, indigoSky, smoothstep(0.10, 0.68, wearMask));
    warpColor = mix(warpColor, weftEcru, smoothstep(0.54, 0.96, rawWear));

    vec3 denimColor = mix(warpColor, weftEcru * 0.96, isWeft * mix(0.22, 0.94, wearMask));
    denimColor *= yarnShade;

    // Sample underlying graphic print (abstract-07.jpg)
    vec3 printCol = texture2D(uTex, clamp(puv, 0.0, 1.0)).rgb;

    // Print surfaces smoothly through heavily abraded weft areas (0% visible at raw uWear=0)
    float printGate = smoothstep(0.18, 0.78, uWear);
    float printReveal = clamp(smoothstep(0.26, 0.90, wearMask) * printGate, 0.0, 0.98);
    // Keep crisp diagonal twill thread texture across the emerging print so it feels woven in
    vec3 wovenPrint = mix(printCol, printCol * (0.86 + yarnShade * 0.24), 0.78);
    vec3 abraded = mix(denimColor, wovenPrint, printReveal);

    // Delicate powdery weft fade along whisker ridges in mid-stage (cleanly fades out by Stop 2)
    float whiskerCrest = wCombined * smoothstep(0.14, 0.46, uWear) * (1.0 - smoothstep(0.62, 0.96, uWear));
    abraded = mix(abraded, weftEcru * (0.9 + yarnShade * 0.14), whiskerCrest * 0.56);

    // Subtle tobacco gold double chain-stitching along left/right outseams
    float stitchDash = step(0.32, fract(vUv.y * 58.0));
    float st1 = exp(-pow(abs(vUv.x - 0.018) / 0.0018, 2.0));
    float st2 = exp(-pow(abs(vUv.x - 0.025) / 0.0018, 2.0));
    float st3 = exp(-pow(abs(vUv.x - 0.975) / 0.0018, 2.0));
    float st4 = exp(-pow(abs(vUv.x - 0.982) / 0.0018, 2.0));
    float stitch = clamp((st1 + st2 + st3 + st4) * stitchDash, 0.0, 1.0);
    // Subtle dark crease gutter beside the hem
    float gutter = exp(-pow(abs(vUv.x - 0.030) / 0.0035, 2.0)) + exp(-pow(abs(vUv.x - 0.970) / 0.0035, 2.0));
    abraded *= 1.0 - gutter * 0.28;
    vec3 tobacco = vec3(0.84, 0.61, 0.28) * (0.85 + 0.25 * (1.0 - uWear * 0.35));
    abraded = mix(abraded, tobacco, stitch * 0.88);

    // Red-line selvedge ID sliver along the extreme right margin
    float selWhite = step(0.990, vUv.x);
    float selRed = step(0.9945, vUv.x) * (1.0 - step(0.997, vUv.x));
    abraded = mix(abraded, vec3(0.93, 0.91, 0.86), selWhite * 0.85);
    abraded = mix(abraded, vec3(0.76, 0.16, 0.14), selRed * 0.95);

    // Soft studio lighting vignette so cloth feels dimensional and hung flat
    vec2 vn = vUv - vec2(0.5, 0.52);
    float light = 1.04 - dot(vn, vn) * 0.42;
    vec3 finalCol = clamp(abraded * light, 0.0, 1.0);

    gl_FragColor = vec4(finalCol, 1.0);
  }
`;

const quadGeo = new THREE.PlaneGeometry(2, 2);
const quadMat = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms });
scene.add(new THREE.Mesh(quadGeo, quadMat));

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  uniforms.uResolution.value.set(w, h);
}
resize();

const proxy = { p: 0 };

function render(p) {
  uniforms.uWear.value = p;
  renderer.render(scene, camera);

  const cycles = Math.round(p * 620);
  const wearPct = Math.round(p * 94);
  const indigoPct = Math.round(100 - p * 86);

  valCycles.textContent = String(cycles);
  valWear.textContent = `${wearPct}%`;
  valIndigo.textContent = `${indigoPct}%`;
  barFill.style.width = `${(p * 100).toFixed(1)}%`;

  const stageIdx = p < 0.28 ? 0 : p < 0.72 ? 1 : 2;
  lotState.textContent = stageIdx === 0 ? 'UNWORN RAW' : stageIdx === 1 ? 'WHISKERED FADES' : 'PRINT EMERGING';
  stagePills.forEach((pill, i) => {
    pill.classList.toggle('active', i === stageIdx);
  });
}

render(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  ScrollTrigger.create({
    trigger: '.scroll-track',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => {
      proxy.p = self.progress;
      render(proxy.p);
    },
  });
} else {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
    },
    onUpdate: () => render(proxy.p),
  });
}

window.addEventListener('resize', () => {
  resize();
  render(proxy.p);
});
