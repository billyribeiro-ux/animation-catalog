import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const MAX_DPR = 1.25;
const POT_RADIUS = 0.36;

const canvas = document.getElementById('gl');
const phaseLabel = document.getElementById('phase-label');
const metricTemp = document.getElementById('metric-temp');
const metricDist = document.getElementById('metric-dist');
const railFill = document.getElementById('rail-fill');
const kicker = document.getElementById('kicker');

const proxy = { p: 0 };
let vw = 1280;
let vh = 720;

const gl = canvas.getContext('webgl', { antialias: true, alpha: false });

const VERT = `
  attribute vec2 aPos;
  varying vec2 vUv;
  void main() {
    vUv = aPos * 0.5 + 0.5;
    gl_Position = vec4(aPos, 0.0, 1.0);
  }
`;

const FRAG = `
  precision highp float;

  varying vec2 vUv;
  uniform sampler2D uTex;
  uniform vec2 uRes;
  uniform float uTexAspect;
  uniform float uProgress;
  uniform float uPotRadius;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.05;
      a *= 0.5;
    }
    return v;
  }

  // Sample cover-fitted print inside pot
  vec3 samplePrint(vec2 potLocal) {
    vec2 uv = potLocal / (uPotRadius * 1.98) + 0.5;
    uv.y = 1.0 - uv.y;
    float targetAspect = 1.0;
    if (uTexAspect > targetAspect) {
      float s = targetAspect / uTexAspect;
      uv.x = uv.x * s + (1.0 - s) * 0.5;
    } else {
      float s = uTexAspect / targetAspect;
      uv.y = uv.y * s + (1.0 - s) * 0.5;
    }
    uv = clamp(uv, 0.004, 0.996);
    return texture2D(uTex, uv).rgb;
  }

  void main() {
    float aspect = uRes.x / max(uRes.y, 1.0);
    vec2 st = (vUv - 0.5) * vec2(aspect, 1.0);

    // Center the glass pot cleanly on the right half clear of left editorial typography
    vec2 potCenter = vec2(aspect * 0.175, 0.0);
    if (aspect < 1.1) {
      potCenter = vec2(0.0, -0.06);
    }
    vec2 lp = st - potCenter;
    float dist = length(lp);

    // Phase curves from scroll progress uProgress [0..1]
    // p=0.0 -> simmer nucleation (tiny clinging bubbles, soft amber ring)
    // p=0.5 -> rolling boil (intense refraction, huge swelling bubbles, hot burner, steam)
    // p=1.0 -> calm clear water (crystal clear print, zero bubbles, cool serenity)
    float simmer = 1.0 - smoothstep(0.0, 0.42, uProgress);
    float boil = sin(smoothstep(0.02, 0.96, uProgress) * 3.14159265);
    float boilSharp = pow(max(boil, 0.0), 1.25);
    float calm = smoothstep(0.62, 1.0, uProgress);
    float heat = clamp(simmer * 0.46 + boilSharp * 1.05, 0.0, 1.0);

    // Brushed slate stovetop backdrop
    float grain = (noise(st * vec2(180.0, 18.0)) - 0.5) * 0.032;
    vec3 col = mix(vec3(0.075, 0.088, 0.105), vec3(0.042, 0.048, 0.058), smoothstep(0.15, 0.95, dist));
    col += grain;

    // Soft glass pot contact shadow on countertop
    float shadow = smoothstep(uPotRadius + 0.095, uPotRadius - 0.015, length(lp - vec2(0.018, -0.024)));
    col *= 1.0 - shadow * 0.45;

    // Electric radiant burner ring glowing visibly underneath & around the glass pot rim
    float haloDist = abs(dist - uPotRadius * 1.015);
    float outerHalo = exp(-haloDist * 11.5) * heat;
    float wideGlow = exp(-max(dist - uPotRadius, 0.0) * 6.0) * step(uPotRadius * 0.92, dist) * heat;
    vec3 heatColor = mix(vec3(1.0, 0.50, 0.14), vec3(1.0, 0.30, 0.07), boilSharp);
    col += heatColor * (outerHalo * 0.58 + wideGlow * 0.42);

    // Twin borosilicate glass loop handles on left & right of pot
    vec2 hLeft = vec2(abs(lp.x) - uPotRadius * 1.015, lp.y);
    float handleRing = abs(length(vec2(hLeft.x * 1.38, hLeft.y * 0.94)) - 0.072);
    float inHandle = smoothstep(0.018, 0.008, handleRing) * step(uPotRadius * 0.97, abs(lp.x));
    if (inHandle > 0.01) {
      float rodCore = smoothstep(0.018, 0.003, handleRing);
      vec3 hCol = mix(vec3(0.20, 0.28, 0.33), vec3(0.76, 0.89, 0.94), pow(rodCore, 1.3));
      hCol += vec3(0.95, 0.98, 1.0) * smoothstep(0.007, 0.001, abs(handleRing - 0.005)) * 0.55;
      hCol += heatColor * heat * 0.22 * smoothstep(uPotRadius * 1.15, uPotRadius * 0.98, abs(lp.x));
      col = mix(col, hCol, inHandle * 0.78);
    }

    // Pot water interior
    float waterR = uPotRadius - 0.024;
    if (dist < waterR) {
      float normR = dist / waterR;

      // Rolling multi-octave boil waves (smooth organic warping without jagged edges)
      float waveAmp = (0.002 * simmer + 0.032 * boilSharp) * (1.0 - calm * 0.98);
      vec2 wavePos = lp * 6.2;
      float w0 = fbm(wavePos + vec2(uProgress * 4.2, -uProgress * 3.1));
      float wx = fbm(wavePos + vec2(0.18, 0.0) + vec2(uProgress * 4.2, -uProgress * 3.1));
      float wy = fbm(wavePos + vec2(0.0, 0.18) + vec2(uProgress * 4.2, -uProgress * 3.1));
      vec2 waveGrad = clamp(vec2(wx - w0, wy - w0) / 0.18, vec2(-1.4), vec2(1.4));

      // Accumulate spherical lens distortion + rims from nucleating and roiling bubbles
      vec2 bubbleOff = vec2(0.0);
      float bubbleSpec = 0.0;
      float bubbleRim = 0.0;

      for (int i = 0; i < 42; i++) {
        float fi = float(i);
        float seedA = hash21(vec2(fi * 1.37, 2.91));
        float seedB = hash21(vec2(fi * 4.13, 7.23));
        float seedC = hash21(vec2(fi * 9.71, 3.47));

        // Simmer bubbles cling near the hot rim; boil bubbles churn across the entire pot
        float simmerRad = mix(0.28, 0.92, pow(seedA, 0.50));
        float boilRad = mix(0.05, 0.88, pow(seedA, 0.72));
        float br = mix(simmerRad, boilRad, boilSharp) * waterR;
        float ang = seedB * 6.283185 + boilSharp * (seedC - 0.5) * 2.2;
        vec2 bCenter = vec2(cos(ang), sin(ang)) * br;

        // Bubble radius scales cleanly from simmer nucleation -> rolling boil -> disappears at calm
        float activeSimmer = step(0.12, seedC) * simmer;
        float baseSize = 0.008 + seedC * 0.015;
        float boilSize = 0.018 + pow(seedC, 1.35) * 0.050;
        float bRad = (baseSize * activeSimmer + boilSize * boilSharp) * (1.0 - smoothstep(0.68, 0.96, uProgress));

        if (bRad > 0.002) {
          vec2 d = lp - bCenter;
          float dl = length(d);
          if (dl < bRad) {
            float nr = dl / bRad;
            float dome = sqrt(max(1.0 - nr * nr, 0.0));
            vec2 dir = dl > 0.0001 ? d / dl : vec2(0.0);

            // Optical refraction bends image smoothly around bubble wall
            bubbleOff += dir * dome * bRad * 1.35;

            // Crisp translucent double rim of submerged air pocket
            float ring = smoothstep(0.74, 0.94, nr) * (1.0 - smoothstep(0.95, 1.0, nr));
            bubbleRim += ring * (0.55 + 0.45 * boilSharp);

            // Crisp pinpoint specular highlight on upper-left bubble face
            vec2 lightOff = (d / bRad) - vec2(-0.30, 0.32);
            bubbleSpec += exp(-dot(lightOff, lightOff) * 26.0) * (0.82 + 0.18 * boilSharp);
          }
        }
      }

      // Slight magnifying refraction of calm clear water meniscus near glass edge
      vec2 meniscus = lp * (0.036 * smoothstep(0.76, 1.0, normR));
      vec2 refractOffset = waveGrad * waveAmp + bubbleOff + meniscus;

      // Subtle chromatic dispersion across rolling boil wave crests
      float disp = (0.001 + 0.006 * boilSharp) * (1.0 - calm);
      vec3 rCol = samplePrint(lp + refractOffset * (1.0 + disp * 9.0));
      vec3 gCol = samplePrint(lp + refractOffset);
      vec3 bCol = samplePrint(lp + refractOffset * (1.0 - disp * 9.0));
      vec3 waterCol = vec3(rCol.r, gCol.g, bCol.b);

      // Clean cool borosilicate water tint & calm brightness clarity boost
      waterCol *= mix(vec3(0.96, 0.99, 1.02), vec3(1.06, 1.07, 1.08), calm);

      // Caustic filament shimmer intensified during rolling boil
      float caustic = pow(clamp(w0 * 1.34, 0.0, 1.0), 4.2) * (0.10 * simmer + 0.46 * boilSharp);
      waterCol += vec3(0.92, 0.97, 1.0) * caustic;

      // Bubble rims + luminous specular pinpoints
      waterCol = mix(waterCol, waterCol * 0.65 + vec3(0.32, 0.40, 0.46), clamp(bubbleRim * 0.64, 0.0, 0.72));
      waterCol += vec3(1.0, 0.99, 0.97) * clamp(bubbleSpec * 0.72, 0.0, 1.0);

      // Subtle warm glow leaking up from coil rim into heating water
      float rimHeat = smoothstep(0.62, 0.99, normR) * heat * 0.34;
      waterCol += heatColor * rimHeat;

      // Delicate curved overhead studio reflection arc across calm/simmer meniscus
      float reflArc = exp(-pow(normR - 0.87, 2.0) * 180.0) * smoothstep(0.05, 0.88, dot(normalize(lp + 0.0001), normalize(vec2(-0.68, 0.73))));
      waterCol += vec3(0.92, 0.97, 1.0) * reflArc * (0.20 + calm * 0.14);

      // Soft steam wisps curling gently over the pot only during active rolling boil
      if (boilSharp > 0.05) {
        float steamNoise = fbm(lp * 5.0 + vec2(-uProgress * 2.4, uProgress * 3.8));
        float steamMask = smoothstep(0.45, 0.84, steamNoise) * smoothstep(0.20, 0.95, normR);
        waterCol = mix(waterCol, vec3(0.92, 0.95, 0.98), steamMask * boilSharp * 0.28);
      }

      col = waterCol;
    }

    // Thick borosilicate glass pot rim wall
    if (dist >= waterR && dist < uPotRadius) {
      float t = (dist - waterR) / (uPotRadius - waterR);
      float glassBand = sin(t * 3.14159265);
      vec3 edgeCol = mix(vec3(0.18, 0.29, 0.34), vec3(0.84, 0.94, 0.98), pow(glassBand, 1.4));
      // Warm rim reflection when stove burner is active
      edgeCol += vec3(1.0, 0.46, 0.16) * heat * 0.32 * (1.0 - t);
      // Key studio highlight along upper-left glass wall
      float hi = smoothstep(-0.1, 0.92, dot(normalize(lp + 0.0001), normalize(vec2(-0.7, 0.72))));
      edgeCol += vec3(0.95, 0.98, 1.0) * hi * glassBand * 0.48;
      col = mix(col, edgeCol, 0.88);
    }

    // Soft escaping steam halo outside the pot rim during rolling boil
    if (boilSharp > 0.08 && dist >= uPotRadius && dist < uPotRadius + 0.15) {
      float haloFade = smoothstep(uPotRadius + 0.15, uPotRadius, dist);
      float sn = fbm(lp * 6.0 + vec2(1.4, -uProgress * 4.5));
      col = mix(col, vec3(0.88, 0.92, 0.96), haloFade * smoothstep(0.45, 0.88, sn) * boilSharp * 0.26);
    }

    // Left editorial readability scrim
    float scrim = 1.0 - smoothstep(0.06, 0.44, vUv.x);
    col = mix(col, vec3(0.045, 0.052, 0.062), scrim * 0.74);

    gl_FragColor = vec4(col, 1.0);
  }
`;

function compileShader(type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  return s;
}

let program = null;
let uRes = null;
let uTexAspect = null;
let uProgress = null;
let uPotRadius = null;
let ready = false;

function initGL(img) {
  if (!gl) return;
  const vs = compileShader(gl.VERTEX_SHADER, VERT);
  const fs = compileShader(gl.FRAGMENT_SHADER, FRAG);
  program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.useProgram(program);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW
  );
  const loc = gl.getAttribLocation(program, 'aPos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);

  uRes = gl.getUniformLocation(program, 'uRes');
  uTexAspect = gl.getUniformLocation(program, 'uTexAspect');
  uProgress = gl.getUniformLocation(program, 'uProgress');
  uPotRadius = gl.getUniformLocation(program, 'uPotRadius');

  gl.uniform1f(uTexAspect, (img.naturalWidth || 1600) / (img.naturalHeight || 1000));
  gl.uniform1f(uPotRadius, POT_RADIUS);

  ready = true;
}

function resize() {
  vw = window.innerWidth;
  vh = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  if (gl) {
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  render(proxy.p);
}

function render(p) {
  const progress = Math.max(0, Math.min(1, p));
  if (ready && gl) {
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uProgress, progress);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  // Compute physical readouts matching shader curves
  const simmer = Math.max(0, 1 - progress / 0.42);
  const boil = Math.pow(Math.sin(Math.max(0, Math.min(1, (progress - 0.02) / 0.94)) * Math.PI), 1.25);
  const temp = Math.round(62 + simmer * 22 + boil * 38);
  const clampedTemp = Math.min(100, temp);
  const distPct = Math.round(boil * 94 + simmer * 16);

  metricTemp.textContent = `${clampedTemp} °C`;
  metricDist.textContent = `${distPct}%`;
  railFill.style.transform = `scaleX(${progress.toFixed(3)})`;

  if (progress < 0.25) {
    phaseLabel.textContent = 'Simmer Nucleation';
    kicker.style.color = '#f0a05a';
  } else if (progress < 0.72) {
    phaseLabel.textContent = 'Rolling Boil';
    kicker.style.color = '#ff6b2b';
  } else {
    phaseLabel.textContent = 'Calm · Clear Water';
    kicker.style.color = '#86c4de';
  }
}

const sourceImg = new Image();
sourceImg.src = '/assets/abstract-07.jpg';
sourceImg.onload = () => {
  initGL(sourceImg);
  resize();
  initScroll();
};

function initScroll() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) {
    proxy.p = 0.5;
    render(0.5);
    return;
  }

  render(0);

  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB
    },
    onUpdate: () => render(proxy.p)
  });
}

window.addEventListener('resize', resize);
