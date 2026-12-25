import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import * as THREE from 'three';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const MAX_DPR = 1.5;

const stage = document.getElementById('stage');
const phaseEl = document.getElementById('phase-label');
const pctEl = document.getElementById('pct-label');
const fillEl = document.getElementById('readout-fill');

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
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  vec2 hash22(vec2 p) {
    float n = sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123;
    float m = sin(dot(p, vec2(269.5, 183.3))) * 43758.5453123;
    return fract(vec2(n, m));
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

  float fbm3(vec2 p) {
    float s = 0.0;
    float a = 0.5;
    for (int i = 0; i < 3; i++) {
      s += a * vnoise(p);
      p = p * 2.07 + vec2(13.1, 7.7);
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

  vec3 sampleFrost(vec2 uv, float radius) {
    vec3 acc = texture2D(uTex, uv).rgb * 0.20;
    float r1 = radius * 0.65;
    float r2 = radius * 1.25;
    vec2 d0 = vec2(1.0, 0.0);
    vec2 d1 = vec2(0.5, 0.866);
    vec2 d2 = vec2(-0.5, 0.866);
    vec2 d3 = vec2(-1.0, 0.0);
    vec2 d4 = vec2(-0.5, -0.866);
    vec2 d5 = vec2(0.5, -0.866);
    acc += texture2D(uTex, clamp(uv + d0 * r1, 0.002, 0.998)).rgb * 0.08;
    acc += texture2D(uTex, clamp(uv + d1 * r1, 0.002, 0.998)).rgb * 0.08;
    acc += texture2D(uTex, clamp(uv + d2 * r1, 0.002, 0.998)).rgb * 0.08;
    acc += texture2D(uTex, clamp(uv + d3 * r1, 0.002, 0.998)).rgb * 0.08;
    acc += texture2D(uTex, clamp(uv + d4 * r1, 0.002, 0.998)).rgb * 0.08;
    acc += texture2D(uTex, clamp(uv + d5 * r1, 0.002, 0.998)).rgb * 0.08;

    acc += texture2D(uTex, clamp(uv + vec2(0.866, 0.5) * r2, 0.002, 0.998)).rgb * 0.0533;
    acc += texture2D(uTex, clamp(uv + vec2(0.0, 1.0) * r2, 0.002, 0.998)).rgb * 0.0533;
    acc += texture2D(uTex, clamp(uv + vec2(-0.866, 0.5) * r2, 0.002, 0.998)).rgb * 0.0533;
    acc += texture2D(uTex, clamp(uv + vec2(-0.866, -0.5) * r2, 0.002, 0.998)).rgb * 0.0533;
    acc += texture2D(uTex, clamp(uv + vec2(0.0, -1.0) * r2, 0.002, 0.998)).rgb * 0.0533;
    acc += texture2D(uTex, clamp(uv + vec2(0.866, -0.5) * r2, 0.002, 0.998)).rgb * 0.0533;
    return acc;
  }

  // Returns vec4(localX, localY, dropMask, haloMask)
  // Also outputs cellCenterUv via inout for true inverting refraction
  vec4 dropLayer(
    vec2 pAspect,
    vec2 rawUv,
    float scale,
    float seed,
    float presence,
    float growth,
    float sag,
    out vec2 cellCenterUv,
    out float rimShadow
  ) {
    vec2 grid = pAspect * scale;
    vec2 id = floor(grid);
    vec2 f = fract(grid) - 0.5;
    vec2 rnd = hash22(id + seed);
    float spawn = hash21(id + seed * 1.9 + 7.3);

    vec2 jitter = (rnd - 0.5) * 0.44;
    float baseR = mix(0.11, 0.27, hash21(id * 2.13 + seed));
    float rad = baseR * growth;

    float activeDrop = smoothstep(1.0 - presence - 0.14, 1.0 - presence + 0.06, spawn);
    vec2 delta = f - jitter;
    // Subtle teardrop gravity sag for larger beads
    float yNorm = delta.y / max(rad, 0.001);
    delta.x *= 1.0 + sag * clamp(-yNorm, 0.0, 1.0) * 0.18;
    delta.y *= 1.0 - sag * 0.14;

    float d = length(delta);
    float mask = (1.0 - smoothstep(rad * 0.88, rad * 1.02, d)) * activeDrop * step(0.02, growth);
    float halo = (1.0 - smoothstep(rad * 0.95, rad * 1.55, d)) * activeDrop * smoothstep(0.15, 0.85, growth);
    rimShadow = exp(-pow((d - rad * 1.03) / max(rad * 0.16, 0.01), 2.0)) * activeDrop * smoothstep(0.15, 0.9, growth);

    // Compute exact center UV in screen space
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 centerAspect = (id + 0.5 + jitter) / scale;
    cellCenterUv = vec2(centerAspect.x / aspect, centerAspect.y);

    vec2 local = delta / max(rad, 0.001);
    return vec4(local, mask, halo);
  }

  vec3 shadeBead(vec2 local, vec2 beadCenterUv, float scale, vec3 baseCol, float strength, float invertAmt) {
    float r2 = clamp(dot(local, local), 0.0, 1.0);
    float nz = sqrt(max(1.0 - r2, 0.001));
    vec3 nrm = normalize(vec3(local.x, local.y, nz));

    // True inverting convex lens sampling around the bead center
    vec2 cUv = coverUv(beadCenterUv);
    vec2 lensSpan = vec2(0.105, 0.085) * (9.0 / max(scale, 1.0)) * (1.25 + invertAmt * 1.15);
    // Flip sign on local offset so image inside droplet is inverted upside-down & left-right
    vec2 refrR = clamp(cUv - local * lensSpan * 1.05, 0.002, 0.998);
    vec2 refrG = clamp(cUv - local * lensSpan * 1.00, 0.002, 0.998);
    vec2 refrB = clamp(cUv - local * lensSpan * 0.94, 0.002, 0.998);

    vec3 refrCol = vec3(
      texture2D(uTex, refrR).r,
      texture2D(uTex, refrG).g,
      texture2D(uTex, refrB).b
    );

    // Slight rich internal contrast + cool glass tint
    refrCol = mix(refrCol, refrCol * 1.08 + vec3(0.015, 0.025, 0.032), 0.65);

    // Upper-left bright studio catchlight
    vec3 lightDir = normalize(vec3(-0.48, 0.56, 0.68));
    float spec1 = pow(max(dot(nrm, lightDir), 0.0), 30.0);
    float spec2 = pow(max(dot(nrm, normalize(vec3(-0.32, 0.62, 0.71))), 0.0), 8.0) * 0.14;

    // Lower-right bright caustic lens crescent
    vec3 causticDir = normalize(vec3(0.45, -0.58, 0.42));
    float caustic = pow(max(dot(nrm, causticDir), 0.0), 6.0) * smoothstep(0.28, 0.96, sqrt(r2));

    // Dark grazing Fresnel edge for bead separation
    float edgeDark = smoothstep(0.68, 0.99, sqrt(r2)) * 0.46;
    float edgeRim = smoothstep(0.84, 0.96, sqrt(r2)) * (1.0 - smoothstep(0.96, 1.0, sqrt(r2)));

    vec3 beadCol = refrCol * (1.0 - edgeDark);
    beadCol += vec3(0.86, 0.94, 0.98) * (caustic * 0.42 + spec2);
    beadCol += vec3(0.97, 0.99, 1.0) * (spec1 * 0.95 + edgeRim * 0.25);

    return mix(baseCol, beadCol, strength);
  }

  void main() {
    float p = clamp(uProgress, 0.0, 1.0);
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 uv = vUv;
    vec2 pAspect = vec2(uv.x * aspect, uv.y);
    vec2 imgUv = coverUv(uv);

    vec3 crisp = texture2D(uTex, imgUv).rgb;

    // Phase curves:
    // p = 0.0 -> even cold mist
    // p = 0.5 -> lush lensed bead field
    // p = 1.0 -> runnels wiped crisp paths through residual mist
    float mistBase = mix(0.95, 0.78, smoothstep(0.0, 0.55, p));
    mistBase = mix(mistBase, 0.62, smoothstep(0.55, 1.0, p));

    float beadGrowth = smoothstep(0.06, 0.46, p) * (1.0 - 0.34 * smoothstep(0.68, 1.0, p));
    float beadPresence = smoothstep(0.05, 0.48, p);
    float runnelPhase = smoothstep(0.46, 1.0, p);

    // Fine organic frost grain for mist
    float nMacro = fbm3(pAspect * 3.4 + vec2(1.7, 4.2));
    float nMicro = vnoise(pAspect * 145.0) * 0.55 + vnoise(pAspect * 310.0) * 0.45;
    float mistDensity = clamp(mistBase + (nMacro - 0.5) * 0.14 + (nMicro - 0.5) * 0.08, 0.0, 1.0);

    vec3 frostCol = sampleFrost(imgUv, 0.024 + (1.0 - p) * 0.008);
    // Cool chilled condensation veil tinted softly by the print behind
    vec3 mistTint = vec3(0.76, 0.83, 0.86);
    vec3 misted = mix(frostCol, mix(frostCol, mistTint, 0.56), 0.72);
    misted += (nMicro - 0.5) * 0.035;

    // Subtle cool vertical gradient along cold window glass
    misted *= mix(0.93, 1.03, uv.y);

    // Compute runnels clearing clean vertical streaks from top to bottom
    float clearMask = 0.0;
    float meniscusEdge = 0.0;
    vec2 headBeadLocal = vec2(0.0);
    float headBeadMask = 0.0;
    vec2 headBeadCenter = vec2(0.0);
    float headBeadRim = 0.0;

    if (runnelPhase > 0.001) {
      const int RUNNELS = 15;
      for (int i = 0; i < RUNNELS; i++) {
        float fi = float(i);
        float h1 = hash21(vec2(fi, 3.17));
        float h2 = hash21(vec2(fi, 9.41));
        float h3 = hash21(vec2(fi, 15.83));

        // Evenly staggered columns across width with organic offset
        float baseX = ((fi + 0.5) / float(RUNNELS) + (h1 - 0.5) * 0.045) * aspect;

        // Meandering path
        float freq1 = 5.0 + h2 * 4.5;
        float freq2 = 13.0 + h3 * 7.0;
        float amp1 = (0.016 + h3 * 0.022) * aspect;
        float amp2 = (0.004 + h1 * 0.006) * aspect;
        float wobble = sin(uv.y * freq1 + h2 * 6.28) * amp1 + sin(uv.y * freq2 + h1 * 6.28) * amp2;
        float xCenter = baseX + wobble;

        // Width variation along trail + slightly wider merged rivulets
        float isWide = step(0.62, h3);
        float halfW = (0.012 + h2 * 0.013 + isWide * 0.022) * aspect;
        halfW *= 0.85 + 0.30 * sin(uv.y * 9.0 + h1 * 6.28);

        // Descent progress per runnel
        float delay = h2 * 0.34;
        float speed = 0.82 + h3 * 0.58;
        float travel = clamp((runnelPhase - delay) / max(1.0 - delay, 0.2), 0.0, 1.0);
        // Most trails reach deep down or past the bottom by p = 1.0
        float headY = mix(1.08, -0.14 - h1 * 0.16, pow(travel, 0.86) * speed);

        float dx = abs(pAspect.x - xCenter);
        float inTrailX = 1.0 - smoothstep(halfW * 0.72, halfW * 1.04, dx);
        float inTrailY = smoothstep(headY - 0.012, headY + 0.018, uv.y);
        float trail = inTrailX * inTrailY * step(0.02, travel);

        // Edge meniscus highlight along the side borders of the wiped streak
        float sideDist = abs(dx - halfW * 0.86);
        float edge = exp(-pow(sideDist / max(0.0032 * aspect, 0.001), 2.0)) * inTrailY * step(0.02, travel);
        meniscusEdge = max(meniscusEdge, edge * (0.45 + 0.55 * step(xCenter, pAspect.x)));

        clearMask = max(clearMask, trail);

        // Plump leading teardrop bead riding the head of active mid-pane runnels
        if (headY > -0.08 && headY < 1.02 && travel > 0.02) {
          float bRadX = halfW * 1.24;
          float bRadY = halfW * 1.85;
          vec2 bLocal = vec2((pAspect.x - xCenter) / max(bRadX, 0.001), (uv.y - headY) / max(bRadY, 0.001));
          // Rounder at bottom, tapered upward into trail
          bLocal.x *= 1.0 + clamp(bLocal.y, 0.0, 1.0) * 0.28;
          float bd = length(bLocal);
          float bm = 1.0 - smoothstep(0.86, 1.02, bd);
          float br = exp(-pow((bd - 1.04) / 0.16, 2.0));
          if (bm > headBeadMask) {
            headBeadMask = bm;
            headBeadLocal = bLocal;
            headBeadCenter = vec2(xCenter / aspect, headY);
          }
          headBeadRim = max(headBeadRim, br);
        }
      }
    }

    // Residual mist reduced inside cleared runnel tracks
    float effMist = mistDensity * (1.0 - clearMask * 0.96);

    // Three organic rotated droplet layers for the lensed bead field
    vec2 c1; float rim1;
    vec2 c2; float rim2;
    vec2 c3; float rim3;

    // Layer 1: large inverting macro beads
    vec4 b1 = dropLayer(
      pAspect, uv, 7.6, 1.7,
      beadPresence * 0.92,
      beadGrowth * 1.04,
      smoothstep(0.32, 0.85, p),
      c1, rim1
    );
    // Layer 2: medium beads
    vec2 p2 = vec2(pAspect.x * 0.94 - pAspect.y * 0.34, pAspect.x * 0.34 + pAspect.y * 0.94);
    vec4 b2 = dropLayer(
      p2 + vec2(0.061, 0.037), uv, 13.5, 4.9,
      beadPresence * 0.96,
      beadGrowth * 0.98,
      smoothstep(0.38, 0.9, p) * 0.65,
      c2, rim2
    );
    // Layer 3: fine dense micro-beads
    vec4 b3 = dropLayer(
      pAspect + vec2(0.023, 0.089), uv, 24.5, 9.3,
      smoothstep(0.08, 0.42, p) * 0.98,
      smoothstep(0.06, 0.44, p) * 0.92,
      0.15,
      c3, rim3
    );

    // Beads inside cleared runnels are wiped away cleanly
    float wipeAtten = 1.0 - clearMask * 0.98;
    float haloClear = clamp(max(b1.w * 0.55, b2.w * 0.35), 0.0, 1.0) * (1.0 - clearMask);
    effMist = clamp(effMist - haloClear * 0.32, 0.0, 1.0);

    vec3 color = mix(crisp, misted, effMist);

    // Soft contact shadows under beads resting on frosted glass
    float dropShadows = (rim1 * 0.28 + rim2 * 0.22 + rim3 * 0.14) * wipeAtten;
    color *= 1.0 - clamp(dropShadows, 0.0, 0.42);

    // Paint micro -> medium -> large inverting bead lenses
    if (b3.z * wipeAtten > 0.01) {
      color = shadeBead(b3.xy, c3, 24.5, color, b3.z * wipeAtten, 0.65);
    }
    if (b2.z * wipeAtten > 0.01) {
      color = shadeBead(b2.xy, c2, 13.5, color, b2.z * wipeAtten, 0.95);
    }
    if (b1.z * wipeAtten > 0.01) {
      color = shadeBead(b1.xy, c1, 7.6, color, b1.z * wipeAtten, 1.25);
    }

    // Crisp glossy meniscus highlights bordering the clean runnel streaks
    color += vec3(0.86, 0.95, 0.98) * meniscusEdge * 0.34;
    // Slight darkening inside shadow side of the wiped trail rim
    float trailEdgeTint = smoothstep(0.02, 0.18, clearMask) * (1.0 - smoothstep(0.18, 0.55, clearMask));
    color *= 1.0 - trailEdgeTint * 0.14;

    // Leading heavy runnel teardrop beads
    color *= 1.0 - headBeadRim * 0.24;
    if (headBeadMask > 0.01) {
      color = shadeBead(headBeadLocal, headBeadCenter, 6.2, color, headBeadMask, 1.4);
    }

    // Subtle cold glass specular sheen across upper-left diagonal
    float paneSheen = exp(-pow((uv.x * 0.72 + uv.y * 0.52 - 0.58) / 0.22, 2.0)) * 0.045;
    color += vec3(0.88, 0.95, 1.0) * paneSheen * (0.5 + 0.5 * effMist);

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
  if (p < 0.25) {
    phaseEl.textContent = 'Even Mist';
  } else if (p < 0.68) {
    phaseEl.textContent = 'Bead Field';
  } else {
    phaseEl.textContent = 'Runnel Wipe';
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

loader.load('/assets/abstract-07.jpg', (tex) => {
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
