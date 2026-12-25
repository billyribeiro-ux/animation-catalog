import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const canvas = document.getElementById('optics');
const gl = canvas.getContext('webgl', { antialias: true, alpha: false, preserveDrawingBuffer: false });

const mountVal = document.getElementById('mount-val');
const magVal = document.getElementById('mag-val');
const aperVal = document.getElementById('aper-val');
const dofVal = document.getElementById('dof-val');
const dofBracket = document.getElementById('dof-bracket');
const phaseChip = document.getElementById('phase-chip');

const barrelRing = document.getElementById('barrel-ring');
const barrelTicks = document.getElementById('barrel-ticks');
const cropBrackets = document.getElementById('crop-brackets');
const sliverGuides = document.getElementById('sliver-guides');
const sliverTop = document.getElementById('sliver-top');
const sliverBot = document.getElementById('sliver-bot');
const sliverLabel = document.getElementById('sliver-label');

// Build engraved degree ticks on the reversing ring
const SVG_NS = 'http://www.w3.org/2000/svg';
for (let deg = 0; deg < 360; deg += 10) {
  const rad = (deg * Math.PI) / 180;
  const major = deg % 30 === 0;
  const isCardinal = deg % 90 === 0;
  // Keep ticks strictly outside the cardinal degree labels
  if (!isCardinal) {
    const r1 = major ? 283 : 289;
    const r2 = major ? 301 : 298;
    const line = document.createElementNS(SVG_NS, 'line');
    line.setAttribute('x1', (Math.cos(rad) * r1).toFixed(1));
    line.setAttribute('y1', (Math.sin(rad) * r1).toFixed(1));
    line.setAttribute('x2', (Math.cos(rad) * r2).toFixed(1));
    line.setAttribute('y2', (Math.sin(rad) * r2).toFixed(1));
    line.setAttribute('stroke', major ? 'rgba(244,241,234,0.8)' : 'rgba(244,241,234,0.34)');
    line.setAttribute('stroke-width', major ? '1.8' : '1');
    barrelTicks.appendChild(line);
  } else {
    const txt = document.createElementNS(SVG_NS, 'text');
    const rt = 298;
    const tx = Math.cos(rad) * rt;
    const ty = Math.sin(rad) * rt;
    txt.setAttribute('x', tx.toFixed(1));
    txt.setAttribute('y', (ty + 4).toFixed(1));
    txt.setAttribute('fill', '#e0b86b');
    txt.setAttribute('font-size', '11');
    txt.setAttribute('font-weight', '700');
    txt.setAttribute('text-anchor', 'middle');
    txt.setAttribute('font-family', 'Inter Var, system-ui, sans-serif');
    txt.setAttribute('transform', `rotate(${deg + 90}, ${tx.toFixed(1)}, ${ty.toFixed(1)})`);
    txt.textContent = `${deg}°`;
    barrelTicks.appendChild(txt);
  }
}

const VERT_SRC = `
  attribute vec2 aPos;
  varying vec2 vUv;
  void main() {
    vUv = aPos * 0.5 + 0.5;
    gl_Position = vec4(aPos, 0.0, 1.0);
  }
`;

// Reversed-lens optical shader: rotation flip, magnification, spherical distortion,
// chromatic dispersion, paper-thin tilted DOF sliver with disc bokeh + warm cream orbs.
const FRAG_SRC = `
  precision mediump float;
  varying vec2 vUv;
  uniform sampler2D uTex;
  uniform vec2 uRes;
  uniform vec2 uImgSize;
  uniform float uProgress;
  uniform float uAngle;
  uniform float uZoom;
  uniform float uBarrel;
  uniform float uChroma;
  uniform float uBlurAmt;
  uniform float uSliver;
  uniform float uBokehStrength;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  vec2 coverUv(vec2 uv) {
    float screenAsp = uRes.x / max(uRes.y, 1.0);
    float imgAsp = uImgSize.x / max(uImgSize.y, 1.0);
    vec2 s = vec2(1.0);
    if (screenAsp > imgAsp) {
      s.y = imgAsp / screenAsp;
    } else {
      s.x = screenAsp / imgAsp;
    }
    return (uv - 0.5) * s + 0.5;
  }

  vec2 opticalTransform(vec2 rawUv, float barrelMul, float zoomMul) {
    vec2 p = rawUv - 0.5;
    float r2 = dot(p, p);
    float dist = 1.0 + uBarrel * barrelMul * r2 * 2.15;
    p *= dist;
    float c = cos(uAngle);
    float s = sin(uAngle);
    p = mat2(c, -s, s, c) * p;
    // Anchor reversed macro across the rich rust/amber/espresso concentric bands
    float shift = smoothstep(0.35, 1.0, uProgress);
    vec2 targetOffset = mix(vec2(0.0, 0.0), vec2(0.22, -0.08), shift);
    p = p / zoomMul + targetOffset;
    return coverUv(p + 0.5);
  }

  vec3 readPhoto(vec2 uv, float shift) {
    vec2 clamped = clamp(uv + vec2(shift, -shift * 0.4), 0.002, 0.998);
    // Flip Y for WebGL image upload
    return texture2D(uTex, vec2(clamped.x, 1.0 - clamped.y)).rgb;
  }

  vec3 bokehTap(vec2 uv, float rad, float chromaShift) {
    vec3 sum = vec3(0.0);
    float weightSum = 0.0;
    // 16-tap Vogel golden-angle disc for smooth cream optical bokeh
    for (int i = 0; i < 16; i++) {
      float fi = float(i);
      float ang = fi * 2.3999632;
      float r = sqrt((fi + 0.5) / 16.0) * rad;
      vec2 off = vec2(cos(ang), sin(ang)) * r;
      off.x *= uRes.y / max(uRes.x, 1.0);
      vec2 tuv = clamp(uv + off, 0.002, 0.998);
      vec3 col = vec3(
        readPhoto(tuv, chromaShift).r,
        readPhoto(tuv, 0.0).g,
        readPhoto(tuv, -chromaShift).b
      );
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      // Warm cream highlight weighting gives true optical bokeh bloom
      float w = 1.0 + pow(max(luma, 0.0), 3.0) * 3.8 * uBokehStrength;
      sum += col * w;
      weightSum += w;
    }
    return sum / max(weightSum, 0.001);
  }

  float bokehOrb(vec2 p, vec2 center, float radius, float soft) {
    float d = length(p - center);
    float disc = 1.0 - smoothstep(radius * (1.0 - soft), radius, d);
    float rim = smoothstep(radius * 0.62, radius * 0.92, d) * (1.0 - smoothstep(radius * 0.92, radius * 1.03, d));
    return disc * 0.72 + rim * 0.55;
  }

  void main() {
    vec2 centered = (vUv - 0.5) * vec2(uRes.x / max(uRes.y, 1.0), 1.0);
    vec2 uv = opticalTransform(vUv, 1.0, uZoom);

    // Subtle paper-fiber micro grain inside the sharp macro sliver
    float grain = (hash21(floor(uv * 1600.0)) - 0.5) * 0.09 * smoothstep(0.45, 1.0, uProgress);

    // Tilted horizontal depth-of-field sliver across the frame
    float planeDist = abs((vUv.y - 0.5) + (vUv.x - 0.5) * -0.14);
    float coc = smoothstep(uSliver, uSliver + 0.24, planeDist) * uBlurAmt;

    // Sharp base with chromatic edge dispersion
    float edgeDist = length(vUv - 0.5);
    float ca = uChroma * edgeDist * 0.014;
    vec3 sharp = vec3(
      readPhoto(uv, ca).r,
      readPhoto(uv, 0.0).g,
      readPhoto(uv, -ca).b
    ) + grain;

    // Soft defocused bokeh pass
    vec3 blurred = bokehTap(uv, coc * 0.048, ca * 0.7);
    vec3 col = mix(sharp, blurred, smoothstep(0.02, 0.35, coc));

    // Luminous overlapping cream bokeh discs blooming in defocused zones during reversed macro
    float orbMask = smoothstep(0.18, 0.65, coc) * uBokehStrength;
    if (orbMask > 0.01) {
      float cream = 0.0;
      cream += bokehOrb(centered, vec2(-0.62, 0.29), 0.14, 0.28) * 0.62;
      cream += bokehOrb(centered, vec2(-0.46, 0.35), 0.095, 0.30) * 0.55;
      cream += bokehOrb(centered, vec2(-0.31, -0.34), 0.16, 0.26) * 0.58;
      cream += bokehOrb(centered, vec2(0.08, -0.28), 0.11, 0.30) * 0.48;
      cream += bokehOrb(centered, vec2(0.42, -0.32), 0.175, 0.28) * 0.64;
      cream += bokehOrb(centered, vec2(0.64, -0.21), 0.09, 0.25) * 0.52;
      cream += bokehOrb(centered, vec2(0.55, 0.28), 0.135, 0.28) * 0.60;
      cream += bokehOrb(centered, vec2(0.32, 0.36), 0.082, 0.24) * 0.46;
      cream += bokehOrb(centered, vec2(-0.08, 0.34), 0.125, 0.30) * 0.52;
      cream += bokehOrb(centered, vec2(-0.74, -0.18), 0.11, 0.28) * 0.44;
      vec3 creamTint = vec3(1.0, 0.945, 0.84);
      col = mix(col, creamTint, clamp(cream * orbMask * 0.68, 0.0, 0.72));
    }

    // Subtle optical glow along the razor-sharp macro focal sliver
    float sliverGlow = (1.0 - smoothstep(0.0, max(uSliver * 1.4, 0.02), planeDist)) * uBokehStrength * 0.09;
    col += vec3(0.95, 0.86, 0.72) * sliverGlow;

    // Physical lens vignette stronger mid-flip and at extreme macro
    float midBell = sin(uProgress * 3.14159265);
    float vigRadius = mix(0.96, 0.62, midBell * 0.75 + uProgress * 0.22);
    float vig = 1.0 - smoothstep(vigRadius - 0.32, vigRadius + 0.18, edgeDist);
    col *= mix(0.28 + 0.35 * (1.0 - midBell), 1.0, vig);

    // Slight warm darkroom grading at macro end
    col = mix(col, col * vec3(1.03, 0.99, 0.93), uProgress * 0.5);

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

function compileShader(type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  return s;
}

const uniforms = {};
let programReady = false;

if (gl) {
  const vs = compileShader(gl.VERTEX_SHADER, VERT_SRC);
  const fs = compileShader(gl.FRAGMENT_SHADER, FRAG_SRC);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  for (const name of [
    'uTex',
    'uRes',
    'uImgSize',
    'uProgress',
    'uAngle',
    'uZoom',
    'uBarrel',
    'uChroma',
    'uBlurAmt',
    'uSliver',
    'uBokehStrength',
  ]) {
    uniforms[name] = gl.getUniformLocation(prog, name);
  }

  const tex = gl.createTexture();
  const img = new Image();
  img.src = '/assets/abstract-02.jpg';

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.max(2, Math.round(window.innerWidth * dpr));
    canvas.height = Math.max(2, Math.round(window.innerHeight * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uniforms.uRes, canvas.width, canvas.height);
  };

  window.addEventListener('resize', () => {
    resize();
    if (programReady) draw(proxy.p);
  });

  img.onload = () => {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.uniform1i(uniforms.uTex, 0);
    gl.uniform2f(uniforms.uImgSize, img.naturalWidth, img.naturalHeight);
    resize();
    programReady = true;
    draw(proxy.p);
    initScroll();
  };
}

const proxy = { p: 0 };
const maxZoom = 3.2;
const minSliver = 0.048;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function draw(p) {
  if (!gl || !programReady) return;
  const e = easeInOut(p);
  const midBell = Math.sin(p * Math.PI);

  const angle = e * Math.PI;
  const zoom = lerp(1.0, maxZoom, Math.pow(p, 1.15));
  const barrel = midBell * 0.65 + p * 0.28;
  const chroma = midBell * 1.15 + p * 0.45;
  const blurAmt = Math.pow(p, 0.92) * 1.15;
  const sliver = lerp(0.55, minSliver, Math.pow(p, 0.72));
  const bokehStrength = Math.max(0, (p - 0.34) / 0.66);

  gl.uniform1f(uniforms.uProgress, p);
  gl.uniform1f(uniforms.uAngle, angle);
  gl.uniform1f(uniforms.uZoom, zoom);
  gl.uniform1f(uniforms.uBarrel, barrel);
  gl.uniform1f(uniforms.uChroma, chroma);
  gl.uniform1f(uniforms.uBlurAmt, blurAmt);
  gl.uniform1f(uniforms.uSliver, sliver);
  gl.uniform1f(uniforms.uBokehStrength, bokehStrength);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

  // Update SVG optical barrel ring & focal guides
  const ringDeg = (angle * 180) / Math.PI;
  barrelRing.setAttribute('transform', `translate(640, 360) rotate(${ringDeg.toFixed(1)})`);
  const ringOpacity = Math.max(0, midBell * 0.96);
  barrelRing.setAttribute('opacity', ringOpacity.toFixed(3));
  cropBrackets.setAttribute('opacity', Math.max(0, 1 - p * 2.2).toFixed(3));

  const sliverVis = Math.max(0, (p - 0.58) / 0.42);
  sliverGuides.setAttribute('opacity', sliverVis.toFixed(3));
  const halfPx = sliver * 720;
  sliverTop.setAttribute('y1', (360 - halfPx - 38).toFixed(1));
  sliverTop.setAttribute('y2', (360 - halfPx + 50).toFixed(1));
  sliverBot.setAttribute('y1', (360 + halfPx - 38).toFixed(1));
  sliverBot.setAttribute('y2', (360 + halfPx + 50).toFixed(1));
  sliverLabel.setAttribute('y', '362');

  // Update crisp editorial HUD readouts
  mountVal.textContent = `${Math.round(ringDeg)}° ${p < 0.15 ? 'FWD' : p > 0.85 ? 'REV' : 'FLIP'}`;
  magVal.textContent = `${zoom.toFixed(1)}×`;

  if (p < 0.25) {
    aperVal.textContent = 'ƒ/5.6 · FULL FRAME';
    dofVal.textContent = '4.80 m — Edge to Edge';
    phaseChip.textContent = '01 · Normal View';
  } else if (p < 0.72) {
    aperVal.textContent = 'ƒ/2.0 · REVERSING';
    const mm = Math.round(lerp(480, 12, (p - 0.25) / 0.47));
    dofVal.textContent = `${mm} mm — Collapsing`;
    phaseChip.textContent = '02 · Mid-Flip Zoom';
  } else {
    aperVal.textContent = 'ƒ/1.4 · CREAM BOKEH';
    const mm = lerp(1.4, 0.38, (p - 0.72) / 0.28);
    dofVal.textContent = `${mm.toFixed(2)} mm — Paper-Thin Sliver`;
    phaseChip.textContent = '03 · Inverted Macro';
  }

  // Collapse DOF bracket cleanly toward center tick
  const halfPct = lerp(46, 1.2, Math.pow(p, 0.82));
  dofBracket.style.left = `${(50 - halfPct).toFixed(2)}%`;
  dofBracket.style.right = `${(50 - halfPct).toFixed(2)}%`;
}

function initScroll() {
  if (reducedMotion) {
    window.addEventListener('scroll', () => {
      const max = Math.max(1, document.scrollingElement.scrollHeight - innerHeight);
      proxy.p = Math.min(1, Math.max(0, window.scrollY / max));
      draw(proxy.p);
    });
    return;
  }

  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
    },
    onUpdate: () => draw(proxy.p),
  });
}
