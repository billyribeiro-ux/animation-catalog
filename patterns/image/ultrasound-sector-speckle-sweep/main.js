import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const canvas = document.getElementById('glCanvas');
const hudSvg = document.getElementById('hudSvg');
const tgcBars = document.getElementById('tgcBars');
const valAngle = document.getElementById('valAngle');
const valMi = document.getElementById('valMi');
const valSector = document.getElementById('valSector');
const valGain = document.getElementById('valGain');
const valSweep = document.getElementById('valSweep');
const knobDial = document.getElementById('knobDial');
const knobArc = document.getElementById('knobArc');
const calState = document.getElementById('calState');
const calDist = document.getElementById('calDist');

// Build TGC mini sliders once
const tgcDepths = ['02', '05', '08', '11', '14'];
const tgcBase = [0.22, 0.34, 0.48, 0.62, 0.74];
const tgcThumbs = tgcDepths.map((d, i) => {
  const row = document.createElement('div');
  row.className = 'tgc-row';
  row.innerHTML = `<span>${d}</span><div class="tgc-track"><div class="tgc-thumb"></div></div>`;
  tgcBars.appendChild(row);
  return row.querySelector('.tgc-thumb');
});

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const loader = new THREE.TextureLoader();
const photoTex = loader.load('/assets/depth-color.jpg', () => {
  if (photoTex.image) {
    uniforms.uImgAspect.value = photoTex.image.width / photoTex.image.height;
  }
  draw(proxy.p);
});
photoTex.minFilter = THREE.LinearFilter;
photoTex.magFilter = THREE.LinearFilter;

const MAX_HALF_RAD = (39 * Math.PI) / 180;
const MIN_HALF_RAD = (9 * Math.PI) / 180;

const uniforms = {
  uTex: { value: photoTex },
  uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uImgAspect: { value: 1.6 },
  uProgress: { value: 0 },
  uHalfAngle: { value: MIN_HALF_RAD },
  uGain: { value: 0.38 },
  uApex: { value: new THREE.Vector2(0.5, 0.90) }, // UV y-up: near top center
  uRMin: { value: 0.08 },
  uRMax: { value: 0.74 },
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
  uniform float uProgress;
  uniform float uHalfAngle;
  uniform float uGain;
  uniform vec2 uApex;
  uniform float uRMin;
  uniform float uRMax;

  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.23);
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

  float luma(vec3 c) {
    return dot(c, vec3(0.299, 0.587, 0.114));
  }

  void main() {
    float aspect = uResolution.x / max(1.0, uResolution.y);
    // Aspect-corrected vector from probe apex (measured in viewport heights)
    vec2 d = vec2((vUv.x - uApex.x) * aspect, uApex.y - vUv.y);
    float r = length(d);
    float ang = atan(d.x, max(0.0001, d.y)); // 0 = straight down, +/- right/left

    float radialMask = smoothstep(uRMin, uRMin + 0.014, r) * (1.0 - smoothstep(uRMax - 0.014, uRMax, r));
    float edgeSoft = 0.014;
    float fanMask = (1.0 - smoothstep(uHalfAngle - edgeSoft, uHalfAngle + 0.004, abs(ang))) * radialMask;

    // Subtle dark amber phosphor screen background glow
    vec3 bgCol = vec3(0.025, 0.017, 0.010);
    float ambientGlow = exp(-pow(r * 1.45, 2.0)) * 0.065;
    bgCol += vec3(0.85, 0.45, 0.08) * ambientGlow;

    // Map polar fan space cleanly into cover-cropped photograph UVs
    vec2 photoUv = vec2(
      0.5 + d.x * 0.92,
      0.92 - (r - uRMin) / (uRMax - uRMin) * 0.88
    );
    photoUv = clamp(photoUv, vec2(0.005), vec2(0.995));

    // Three-tap lateral beam smoothing simulating finite acoustic focus
    float beamSpread = mix(0.009, 0.0022, smoothstep(0.0, 0.85, uProgress));
    float imgCenter = luma(texture2D(uTex, photoUv).rgb);
    float imgLeft   = luma(texture2D(uTex, clamp(photoUv + vec2(-beamSpread, 0.0), 0.0, 1.0)).rgb);
    float imgRight  = luma(texture2D(uTex, clamp(photoUv + vec2( beamSpread, 0.0), 0.0, 1.0)).rgb);
    float imgUp     = luma(texture2D(uTex, clamp(photoUv + vec2(0.0,  beamSpread * 0.8), 0.0, 1.0)).rgb);
    float imgDown   = luma(texture2D(uTex, clamp(photoUv + vec2(0.0, -beamSpread * 0.8), 0.0, 1.0)).rgb);

    float baseSig = imgCenter * 0.48 + (imgLeft + imgRight + imgUp + imgDown) * 0.13;
    // Acoustic impedance edge echo boost (bright ridges like tissue boundaries!)
    float gradEdge = length(vec2(imgRight - imgLeft, imgUp - imgDown)) * 5.2;
    float sig = mix(baseSig * 0.82, baseSig * 1.05, uGain) + gradEdge * (0.55 + uGain * 0.35);

    // Depth-dependent attenuation compensated by TGC
    float depthNorm = clamp((r - uRMin) / (uRMax - uRMin), 0.0, 1.0);
    float atten = mix(0.88, 0.72 + uGain * 0.36, depthNorm);
    sig *= atten;

    // Multiplicative Rayleigh / polar tissue speckle grain
    float grainA = vnoise(vec2(ang * 110.0, r * 240.0));
    float grainB = vnoise(vec2(ang * 255.0 + 7.3, r * 430.0 + 13.1));
    float fineGrain = hash21(vec2(floor(ang * 320.0), floor(r * 510.0)));
    float speckle = mix(0.55, 1.48, grainA * 0.48 + grainB * 0.34 + fineGrain * 0.18);
    float speckleAmt = mix(0.85, 0.50, uProgress * 0.50);
    sig *= mix(1.0, speckle, speckleAmt);

    // Subtle arc-by-arc scanline rings inside the acoustic fan
    float arcRing = sin(r * 380.0) * 0.5 + 0.5;
    float radialRay = sin(ang * 185.0) * 0.5 + 0.5;
    sig *= (0.89 + arcRing * 0.14) * (0.94 + radialRay * 0.08);

    // Arc rebuild front sweep (glowing active radial scan beam along both expanding flanks & leading echo arc)
    float flankDist = abs(abs(ang) - uHalfAngle);
    float flankBeam = exp(-flankDist * 145.0) * radialMask * 0.85;

    float sweepR = mix(uRMin + 0.16, uRMax - 0.02, 0.25 + 0.75 * uProgress);
    float arcPulse = exp(-abs(r - sweepR) * 56.0) * (1.0 - smoothstep(uHalfAngle - 0.01, uHalfAngle + 0.01, abs(ang))) * radialMask * 0.28;

    // Contrast shaping & rich amber CRT phosphor palette (keeps bright sun legible without clipping sky)
    float e = clamp(pow(max(0.0, sig), mix(1.42, 1.24, uGain)) * (0.72 + uGain * 0.38), 0.0, 1.25);
    vec3 cDark  = vec3(0.05, 0.024, 0.007);
    vec3 cMid   = vec3(0.60, 0.27, 0.03);
    vec3 cBright= vec3(0.98, 0.61, 0.13);
    vec3 cPeak  = vec3(1.00, 0.92, 0.70);

    vec3 sectorCol = mix(cDark, cMid, smoothstep(0.03, 0.38, e));
    sectorCol = mix(sectorCol, cBright, smoothstep(0.36, 0.78, e));
    sectorCol = mix(sectorCol, cPeak, smoothstep(0.80, 1.18, e));

    // Faint un-scanned sector grid ghost inside full 39° envelope
    float fullEnvMask = (1.0 - smoothstep(0.675, 0.685, abs(ang))) * radialMask;
    float ghostRings = smoothstep(0.94, 0.99, abs(sin(r * 46.0)));
    float ghostCol = fullEnvMask * ghostRings * 0.08;

    vec3 col = bgCol + vec3(0.95, 0.56, 0.12) * ghostCol;
    col = mix(col, sectorCol, fanMask);

    // Bright leading scan edge & phosphor arc sweep glow
    col += vec3(1.0, 0.78, 0.36) * (flankBeam * 0.72 + arcPulse * 0.85);

    // Subtle CRT horizontal scanlines & corner vignette
    float scanline = 0.94 + 0.06 * sin(gl_FragCoord.y * 1.65);
    vec2 vn = vUv - 0.5;
    float vig = 1.0 - dot(vn, vn) * 0.65;
    col *= scanline * vig;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const quadGeo = new THREE.PlaneGeometry(2, 2);
const quadMat = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms });
scene.add(new THREE.Mesh(quadGeo, quadMat));

function polarPt(cx, cy, rPx, angRad) {
  return {
    x: cx + Math.sin(angRad) * rPx,
    y: cy + Math.cos(angRad) * rPx,
  };
}

function sectorPath(cx, cy, r0, r1, halfAng) {
  const a0 = polarPt(cx, cy, r0, -halfAng);
  const a1 = polarPt(cx, cy, r0, halfAng);
  const b1 = polarPt(cx, cy, r1, halfAng);
  const b0 = polarPt(cx, cy, r1, -halfAng);
  return (
    `M ${a0.x.toFixed(1)} ${a0.y.toFixed(1)} ` +
    `A ${r0.toFixed(1)} ${r0.toFixed(1)} 0 0 0 ${a1.x.toFixed(1)} ${a1.y.toFixed(1)} ` +
    `L ${b1.x.toFixed(1)} ${b1.y.toFixed(1)} ` +
    `A ${r1.toFixed(1)} ${r1.toFixed(1)} 0 0 1 ${b0.x.toFixed(1)} ${b0.y.toFixed(1)} Z`
  );
}

function arcPath(cx, cy, r, halfAng) {
  const p0 = polarPt(cx, cy, r, -halfAng);
  const p1 = polarPt(cx, cy, r, halfAng);
  return `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} A ${r.toFixed(1)} ${r.toFixed(1)} 0 0 0 ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
}

function makeSvg(tag, attrs = {}) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

function knobArcD(cx, cy, r, startDeg, endDeg) {
  const s = ((startDeg - 90) * Math.PI) / 180;
  const e = ((endDeg - 90) * Math.PI) / 180;
  const x0 = cx + Math.cos(s) * r;
  const y0 = cy + Math.sin(s) * r;
  const x1 = cx + Math.cos(e) * r;
  const y1 = cy + Math.sin(e) * r;
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${x0.toFixed(1)} ${y0.toFixed(1)} A ${r} ${r} 0 ${large} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
}

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  uniforms.uResolution.value.set(w, h);
  hudSvg.setAttribute('viewBox', `0 0 ${w} ${h}`);
}

resize();

const proxy = { p: 0 };

function draw(p) {
  const w = window.innerWidth;
  const h = window.innerHeight;

  const halfAng = MIN_HALF_RAD + (MAX_HALF_RAD - MIN_HALF_RAD) * p;
  const gainNorm = 0.34 + 0.56 * p;
  const gainDb = Math.round(38 + 46 * p);

  uniforms.uProgress.value = p;
  uniforms.uHalfAngle.value = halfAng;
  uniforms.uGain.value = gainNorm;

  renderer.render(scene, camera);

  // Build crisp SVG clinical reticle, probe head, depth ruler, and calipers
  const apexX = w * uniforms.uApex.value.x;
  const apexY = h * (1 - uniforms.uApex.value.y);
  const rMinPx = h * uniforms.uRMin.value;
  const rMaxPx = h * uniforms.uRMax.value;

  hudSvg.innerHTML = '';

  // Full possible envelope dashed outline
  hudSvg.appendChild(makeSvg('path', {
    d: sectorPath(apexX, apexY, rMinPx, rMaxPx, MAX_HALF_RAD),
    fill: 'none',
    stroke: 'rgba(255, 170, 51, 0.22)',
    'stroke-width': 1,
    'stroke-dasharray': '5 6',
  }));

  // Active scanned sector border
  hudSvg.appendChild(makeSvg('path', {
    d: sectorPath(apexX, apexY, rMinPx, rMaxPx, halfAng),
    fill: 'none',
    stroke: 'rgba(255, 198, 108, 0.72)',
    'stroke-width': 1.4,
  }));

  // Range arcs inside full envelope (every 2cm: 2, 4, 6, 8, 10, 12, 14)
  for (let i = 1; i <= 7; i++) {
    const t = i / 7;
    const rr = rMinPx + (rMaxPx - rMinPx) * t;
    hudSvg.appendChild(makeSvg('path', {
      d: arcPath(apexX, apexY, rr, MAX_HALF_RAD),
      fill: 'none',
      stroke: i % 2 === 0 ? 'rgba(255, 170, 51, 0.16)' : 'rgba(255, 170, 51, 0.08)',
      'stroke-width': 1,
    }));

    // Depth ruler ticks placed along right edge outside the full fan envelope
    const tickBase = polarPt(apexX, apexY, rr, MAX_HALF_RAD);
    const tickEnd = polarPt(apexX, apexY, rr, MAX_HALF_RAD + 0.028);
    hudSvg.appendChild(makeSvg('line', {
      x1: (tickBase.x + 8).toFixed(1),
      y1: tickBase.y.toFixed(1),
      x2: (tickEnd.x + 14).toFixed(1),
      y2: tickEnd.y.toFixed(1),
      stroke: 'rgba(255, 192, 92, 0.75)',
      'stroke-width': 1.2,
    }));

    const lbl = makeSvg('text', {
      x: (tickEnd.x + 22).toFixed(1),
      y: (tickEnd.y + 3).toFixed(1),
      fill: 'rgba(255, 214, 142, 0.85)',
      'font-family': "ui-monospace, 'SFMono-Regular', Menlo, monospace",
      'font-size': '10',
      'letter-spacing': '0.08em',
    });
    lbl.textContent = `${i * 2} cm`;
    hudSvg.appendChild(lbl);
  }

  // Degree tick marks along bottom outer arc
  const degTicks = [-36, -24, -12, 0, 12, 24, 36];
  for (const dg of degTicks) {
    const ar = (dg * Math.PI) / 180;
    const pIn = polarPt(apexX, apexY, rMaxPx + 4, ar);
    const pOut = polarPt(apexX, apexY, rMaxPx + 12, ar);
    const active = Math.abs(ar) <= halfAng + 0.02;
    hudSvg.appendChild(makeSvg('line', {
      x1: pIn.x.toFixed(1),
      y1: pIn.y.toFixed(1),
      x2: pOut.x.toFixed(1),
      y2: pOut.y.toFixed(1),
      stroke: active ? 'rgba(255, 210, 125, 0.9)' : 'rgba(255, 170, 51, 0.28)',
      'stroke-width': dg === 0 ? 1.8 : 1.1,
    }));
    const pLbl = polarPt(apexX, apexY, rMaxPx + 24, ar);
    const t = makeSvg('text', {
      x: pLbl.x.toFixed(1),
      y: (pLbl.y + 3).toFixed(1),
      'text-anchor': 'middle',
      fill: active ? 'rgba(255, 224, 160, 0.9)' : 'rgba(255, 170, 51, 0.35)',
      'font-family': "ui-monospace, 'SFMono-Regular', Menlo, monospace",
      'font-size': '9',
    });
    t.textContent = `${dg > 0 ? '+' : ''}${dg}°`;
    hudSvg.appendChild(t);
  }

  // Phased-array transducer probe housing & element bars at top apex
  const probeG = makeSvg('g');
  probeG.appendChild(makeSvg('path', {
    d: arcPath(apexX, apexY, rMinPx - 6, MAX_HALF_RAD * 0.92),
    fill: 'none',
    stroke: '#ffaa33',
    'stroke-width': 3.2,
    'stroke-linecap': 'round',
  }));
  // Piezo element array pips
  for (let i = -6; i <= 6; i++) {
    const ar = (i / 6) * (MAX_HALF_RAD * 0.85);
    const lit = Math.abs(ar) <= halfAng + 0.03;
    const ep = polarPt(apexX, apexY, rMinPx - 12, ar);
    probeG.appendChild(makeSvg('circle', {
      cx: ep.x.toFixed(1),
      cy: ep.y.toFixed(1),
      r: 2.1,
      fill: lit ? '#ffe6a8' : 'rgba(255, 170, 51, 0.25)',
    }));
  }
  const pTag = makeSvg('text', {
    x: apexX.toFixed(1),
    y: (apexY + 26).toFixed(1),
    'text-anchor': 'middle',
    fill: 'rgba(255, 214, 142, 0.78)',
    'font-family': "ui-monospace, 'SFMono-Regular', Menlo, monospace",
    'font-size': '9',
    'letter-spacing': '0.18em',
  });
  pTag.textContent = 'P4-2 APEX';
  probeG.appendChild(pTag);
  hudSvg.appendChild(probeG);

  // Caliper markers locking onto the acoustic cavity across the mid/end fan
  if (p > 0.22) {
    const cAlpha = Math.min(1, (p - 0.22) / 0.26);
    const calA = polarPt(apexX, apexY, rMinPx + (rMaxPx - rMinPx) * 0.42, -0.14);
    const calB = polarPt(apexX, apexY, rMinPx + (rMaxPx - rMinPx) * 0.68, Math.min(halfAng * 0.66, 0.24));

    const drawCross = (pt, label, dxOff) => {
      const s = 10;
      hudSvg.appendChild(makeSvg('path', {
        d: `M ${(pt.x - s).toFixed(1)} ${pt.y.toFixed(1)} H ${(pt.x + s).toFixed(1)} M ${pt.x.toFixed(1)} ${(pt.y - s).toFixed(1)} V ${(pt.y + s).toFixed(1)}`,
        stroke: `rgba(10, 6, 2, ${(cAlpha * 0.92).toFixed(2)})`,
        'stroke-width': 4.4,
      }));
      hudSvg.appendChild(makeSvg('path', {
        d: `M ${(pt.x - s).toFixed(1)} ${pt.y.toFixed(1)} H ${(pt.x + s).toFixed(1)} M ${pt.x.toFixed(1)} ${(pt.y - s).toFixed(1)} V ${(pt.y + s).toFixed(1)}`,
        stroke: `rgba(255, 240, 198, ${cAlpha.toFixed(2)})`,
        'stroke-width': 1.9,
      }));
      hudSvg.appendChild(makeSvg('circle', {
        cx: pt.x.toFixed(1),
        cy: pt.y.toFixed(1),
        r: 4.5,
        fill: 'none',
        stroke: `rgba(10, 6, 2, ${(cAlpha * 0.85).toFixed(2)})`,
        'stroke-width': 3.2,
      }));
      hudSvg.appendChild(makeSvg('circle', {
        cx: pt.x.toFixed(1),
        cy: pt.y.toFixed(1),
        r: 4.5,
        fill: 'none',
        stroke: `rgba(255, 170, 51, ${cAlpha.toFixed(2)})`,
        'stroke-width': 1.3,
      }));
      const pillW = 28;
      const pillX = dxOff < 0 ? pt.x + dxOff - pillW : pt.x + dxOff;
      hudSvg.appendChild(makeSvg('rect', {
        x: pillX.toFixed(1),
        y: (pt.y - 21).toFixed(1),
        width: pillW,
        height: 16,
        rx: 2,
        fill: `rgba(14, 8, 3, ${(cAlpha * 0.88).toFixed(2)})`,
        stroke: `rgba(255, 170, 51, ${(cAlpha * 0.68).toFixed(2)})`,
        'stroke-width': 1,
      }));
      const t = makeSvg('text', {
        x: (pillX + pillW * 0.5).toFixed(1),
        y: (pt.y - 9.5).toFixed(1),
        fill: `rgba(255, 236, 184, ${cAlpha.toFixed(2)})`,
        'font-family': "ui-monospace, 'SFMono-Regular', Menlo, monospace",
        'font-size': '10',
        'font-weight': '700',
        'text-anchor': 'middle',
      });
      t.textContent = label;
      hudSvg.appendChild(t);
    };

    if (p < 0.72) {
      // Partial caliper lock sweeping outward
      const midPt = {
        x: calA.x + (calB.x - calA.x) * Math.min(1, (p - 0.22) / 0.55),
        y: calA.y + (calB.y - calA.y) * Math.min(1, (p - 0.22) / 0.55),
      };
      hudSvg.appendChild(makeSvg('line', {
        x1: calA.x.toFixed(1),
        y1: calA.y.toFixed(1),
        x2: midPt.x.toFixed(1),
        y2: midPt.y.toFixed(1),
        stroke: `rgba(10, 6, 2, ${(cAlpha * 0.8).toFixed(2)})`,
        'stroke-width': 3.5,
        'stroke-dasharray': '4 4',
      }));
      hudSvg.appendChild(makeSvg('line', {
        x1: calA.x.toFixed(1),
        y1: calA.y.toFixed(1),
        x2: midPt.x.toFixed(1),
        y2: midPt.y.toFixed(1),
        stroke: `rgba(255, 210, 118, ${(cAlpha * 0.95).toFixed(2)})`,
        'stroke-width': 1.4,
        'stroke-dasharray': '4 4',
      }));
      drawCross(calA, '+A', -10);
      calState.textContent = 'CALIPER · LOCKING';
      const cm = (3.4 * Math.min(1, (p - 0.22) / 0.55) + 1.8).toFixed(2);
      calDist.textContent = `Δ ${cm} CM`;
    } else {
      hudSvg.appendChild(makeSvg('line', {
        x1: calA.x.toFixed(1),
        y1: calA.y.toFixed(1),
        x2: calB.x.toFixed(1),
        y2: calB.y.toFixed(1),
        stroke: 'rgba(10, 6, 2, 0.85)',
        'stroke-width': 3.6,
        'stroke-dasharray': '4 4',
      }));
      hudSvg.appendChild(makeSvg('line', {
        x1: calA.x.toFixed(1),
        y1: calA.y.toFixed(1),
        x2: calB.x.toFixed(1),
        y2: calB.y.toFixed(1),
        stroke: 'rgba(255, 232, 168, 0.95)',
        'stroke-width': 1.5,
        'stroke-dasharray': '4 4',
      }));
      drawCross(calA, '+A', -10);
      drawCross(calB, '+B', 10);
      const midX = (calA.x + calB.x) * 0.5;
      const midY = (calA.y + calB.y) * 0.5 - 12;
      hudSvg.appendChild(makeSvg('rect', {
        x: (midX - 30).toFixed(1),
        y: (midY - 11).toFixed(1),
        width: 60,
        height: 18,
        rx: 2,
        fill: 'rgba(14, 8, 3, 0.9)',
        stroke: 'rgba(255, 170, 51, 0.72)',
        'stroke-width': 1,
      }));
      const lbl = makeSvg('text', {
        x: midX.toFixed(1),
        y: (midY + 2).toFixed(1),
        'text-anchor': 'middle',
        fill: '#ffe6a8',
        'font-family': "ui-monospace, 'SFMono-Regular', Menlo, monospace",
        'font-size': '10',
        'font-weight': '700',
      });
      lbl.textContent = '6.42 cm';
      hudSvg.appendChild(lbl);
      calState.textContent = 'CALIPER · LOCKED';
      calDist.textContent = 'Δ 6.42 CM';
    }
  } else {
    calState.textContent = 'CALIPER · STANDBY';
    calDist.textContent = 'Δ — CM';
  }

  // Update numeric HUD and rotary Gain Knob
  const fullDeg = Math.round(((halfAng * 2) * 180) / Math.PI);
  valAngle.textContent = `${fullDeg}°`;
  valGain.textContent = `${gainDb} dB`;
  valSweep.textContent = `ARC ${Math.round((halfAng / MAX_HALF_RAD) * 100)}%`;
  valMi.textContent = `${(0.8 + p * 0.4).toFixed(1)} / ${(0.3 + p * 0.2).toFixed(1)}`;
  valSector.textContent = p < 0.25 ? 'NARROW' : p < 0.72 ? 'HALF FAN' : 'FULL';

  const knobDeg = -130 + p * 260;
  knobDial.setAttribute('transform', `rotate(${knobDeg.toFixed(1)} 32 32)`);
  knobArc.setAttribute('d', knobArcD(32, 32, 24, -130, knobDeg));

  tgcThumbs.forEach((thumb, i) => {
    const pos = Math.min(92, (tgcBase[i] * 0.65 + p * 0.42 + i * 0.03) * 100);
    thumb.style.left = `calc(${pos.toFixed(1)}% - 3px)`;
  });
}

draw(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  ScrollTrigger.create({
    trigger: '.scroll-track',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => {
      proxy.p = self.progress;
      draw(proxy.p);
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
    onUpdate: () => draw(proxy.p),
  });
}

window.addEventListener('resize', () => {
  resize();
  draw(proxy.p);
});
