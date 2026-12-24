import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SVG_NS = 'http://www.w3.org/2000/svg';
const ORBIT_LOBES = 6;
const FLOUR_COUNT = 38;

const makeSvg = (tag, attrs = {}) => {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
};

// Deterministic pseudo-random helper so flour cloud composes cleanly every reload
const seedRand = (i) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// Generate dramatic billowing flour puffs & fine floating motes around bowl rim
const flourCloud = document.getElementById('flour-cloud');
const flourNodes = [];
for (let i = 0; i < FLOUR_COUNT; i++) {
  const spread = (seedRand(i) - 0.5) * 300;
  const lift = 16 + seedRand(i + 40) * 108;
  const isPuff = i < 20;
  const r = isPuff ? 18 + seedRand(i + 80) * 26 : 2.0 + seedRand(i + 120) * 3.8;
  const el = makeSvg('circle', {
    cx: (322 + spread).toFixed(1),
    cy: (406 - lift * 0.45).toFixed(1),
    r: r.toFixed(1),
    fill: isPuff ? 'url(#flourPuff)' : '#fffdf8',
    opacity: isPuff ? '0.88' : '0.92',
  });
  flourCloud.appendChild(el);
  flourNodes.push({
    el,
    bx: 322 + spread * 0.65,
    by: 412 - lift * 0.2,
    dx: spread * 0.72,
    dy: -lift * 0.72,
    isPuff,
  });
}

// Generate flour grain dots inside loupe stage 1
const loupeFlourDots = document.getElementById('loupe-flour-dots');
for (let i = 0; i < 42; i++) {
  const ang = seedRand(i + 200) * Math.PI * 2;
  const rad = Math.sqrt(seedRand(i + 260)) * 78;
  loupeFlourDots.appendChild(
    makeSvg('circle', {
      cx: (722 + Math.cos(ang) * rad).toFixed(1),
      cy: (285 + Math.sin(ang) * rad).toFixed(1),
      r: (3 + seedRand(i + 300) * 7).toFixed(1),
      fill: i % 3 === 0 ? '#ffffff' : '#faf4e8',
      opacity: (0.45 + seedRand(i + 340) * 0.5).toFixed(2),
    })
  );
}

// Generate exact planetary epicycloid path in top-down loupe (cx=722, cy=285)
const epiFull = document.getElementById('epi-full');
const epiLive = document.getElementById('epi-live');
const epiDot = document.getElementById('epi-dot');
const bowlOrbitTrace = document.getElementById('bowl-orbit-trace');

const epiPoint = (t, cx, cy, scale = 1) => {
  const a = t * Math.PI * 2;
  const R = 38 * scale;
  const r = 30 * scale;
  const x = cx + Math.cos(a) * R + Math.cos(-a * (ORBIT_LOBES - 1)) * r;
  const y = cy + Math.sin(a) * R + Math.sin(-a * (ORBIT_LOBES - 1)) * r;
  return [x, y];
};

const buildEpiPath = (endT, cx, cy, scaleX = 1, scaleY = 1) => {
  const steps = Math.max(2, Math.round(endT * 180));
  let d = '';
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * endT;
    const [x, y] = epiPoint(t, 0, 0, 1);
    d += `${i === 0 ? 'M' : 'L'} ${(cx + x * scaleX).toFixed(1)} ${(cy + y * scaleY).toFixed(1)} `;
  }
  return d;
};

epiFull.setAttribute('d', buildEpiPath(1, 722, 285, 1, 1));
bowlOrbitTrace.setAttribute('d', buildEpiPath(1, 322, 412, 1.45, 0.34));

// DOM refs
const mixerHead = document.getElementById('mixer-head');
const speedLever = document.getElementById('speed-lever');
const attachOrbit = document.getElementById('attachment-orbit');
const toolWhisk = document.getElementById('tool-whisk');
const toolHook = document.getElementById('tool-hook');
const flourMound = document.getElementById('flour-mound');
const batterStage = document.getElementById('batter-stage');
const glossyRibbons = document.getElementById('glossy-ribbons');
const doughBall = document.getElementById('dough-ball');
const windowpaneSheet = document.getElementById('windowpane-sheet');
const windowpaneHalo = document.getElementById('windowpane-halo');

const loupeFlour = document.getElementById('loupe-flour');
const loupeOrbit = document.getElementById('loupe-orbit');
const loupeMembrane = document.getElementById('loupe-membrane');
const loupeEyebrow = document.getElementById('loupe-eyebrow');
const loupeTitle = document.getElementById('loupe-title');
const loupeBadge = document.getElementById('loupe-badge');

const valTool = document.getElementById('val-tool');
const valSpeed = document.getElementById('val-speed');
const valPct = document.getElementById('val-pct');
const stageItems = Array.from(document.querySelectorAll('.stage-item'));

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const applyState = (p) => {
  // 1. Flour poof burst strongest at t=0..0.28, settles softly downward into batter
  const poofStrength = 1 - smooth(0.08, 0.38, p);
  const expand = 0.65 + smooth(0, 0.16, p) * 0.45;
  for (let i = 0; i < flourNodes.length; i++) {
    const f = flourNodes[i];
    const x = f.bx + f.dx * expand;
    const y = f.by + f.dy * expand + (1 - poofStrength) * 58;
    f.el.setAttribute('cx', x.toFixed(1));
    f.el.setAttribute('cy', y.toFixed(1));
    f.el.setAttribute('opacity', (poofStrength * (f.isPuff ? 0.92 : 0.96)).toFixed(2));
  }
  flourMound.setAttribute('opacity', (1 - smooth(0.14, 0.38, p)).toFixed(2));

  // 2. Batter ribbons fade in for Stage 2 (0.20..0.72), swirl glossy under whisk
  const batterIn = smooth(0.18, 0.34, p);
  const batterOut = 1 - smooth(0.68, 0.82, p);
  const batterAlpha = batterIn * batterOut;
  batterStage.setAttribute('opacity', batterAlpha.toFixed(2));
  glossyRibbons.setAttribute(
    'transform',
    `translate(${(Math.sin(p * 18) * 9).toFixed(1)} ${(Math.cos(p * 14) * 3).toFixed(1)})`
  );

  // 3. Whisk planetary orbit inside bowl (displaces strongly around center in Stage 2)
  const orbitActive = smooth(0.15, 0.28, p) * (1 - smooth(0.75, 0.86, p));
  const orbitAngle = p * Math.PI * 2 * 2.25;
  const ox = Math.cos(orbitAngle) * 54 * orbitActive;
  const oy = Math.sin(orbitAngle) * 6 * orbitActive;
  attachOrbit.setAttribute('transform', `translate(${ox.toFixed(1)} ${oy.toFixed(1)})`);

  // 4. Tool swap: balloon whisk -> spiral dough hook at p=0.62..0.74
  const hookBlend = smooth(0.62, 0.72, p);
  toolWhisk.setAttribute('opacity', (1 - hookBlend).toFixed(2));
  toolHook.setAttribute('opacity', hookBlend.toFixed(2));

  // 5. Kneaded dough ball appears as hook takes over (0.66..1)
  const doughIn = smooth(0.66, 0.78, p);
  doughBall.setAttribute('opacity', doughIn.toFixed(2));

  // 6. Head tilts up gracefully at end (0.80..1.0) to clear bowl for windowpane stretch!
  // Small clean angle (-13 deg around pivot 520,306) lifts head nose nicely without clipping top!
  const tilt = smooth(0.8, 0.96, p);
  const tiltDeg = tilt * 14;
  mixerHead.setAttribute('transform', `rotate(${tiltDeg.toFixed(2)} 520 306)`);

  // 7. Backlit windowpane gluten stretch rises cleanly across front space (0.82..1.0)
  const pane = smooth(0.8, 0.95, p);
  windowpaneSheet.setAttribute('opacity', pane.toFixed(2));
  windowpaneSheet.setAttribute(
    'transform',
    `translate(0 ${((1 - pane) * 44).toFixed(1)}) scale(${(0.92 + pane * 0.08).toFixed(3)})`
  );
  windowpaneSheet.style.transformOrigin = '322px 410px';
  windowpaneHalo.setAttribute('opacity', (pane * 0.92).toFixed(2));

  // 8. Brass speed lever slides along track: 2 (low) -> 6 (high whisk) -> 4 (knead) -> 0 (off inspect)
  let leverOffset = 0;
  let rpmText = '65 RPM';
  if (p < 0.3) {
    leverOffset = (p / 0.3) * 18;
    rpmText = '65 RPM';
  } else if (p < 0.65) {
    leverOffset = 18 + smooth(0.3, 0.45, p) * 46;
    rpmText = '185 RPM';
  } else if (p < 0.85) {
    leverOffset = 64 - smooth(0.65, 0.75, p) * 26;
    rpmText = '95 RPM';
  } else {
    leverOffset = 38 * (1 - smooth(0.85, 0.95, p));
    rpmText = '0 RPM';
  }
  speedLever.setAttribute('transform', `translate(${leverOffset.toFixed(1)} 0)`);

  // 9. Right-side inspection loupe switches crisply between the 3 stories
  const showOrbit = smooth(0.22, 0.32, p) * (1 - smooth(0.76, 0.84, p));
  const showMembrane = smooth(0.78, 0.88, p);
  const showFlour = 1 - Math.max(showOrbit, showMembrane);

  loupeFlour.setAttribute('opacity', clamp01(showFlour).toFixed(2));
  loupeOrbit.setAttribute('opacity', showOrbit.toFixed(2));
  loupeMembrane.setAttribute('opacity', showMembrane.toFixed(2));

  // Animate live epicycloid trace inside loupe
  const epiP = clamp01((p - 0.16) / 0.62);
  if (showOrbit > 0.02) {
    epiLive.setAttribute('d', buildEpiPath(Math.max(0.06, epiP), 722, 285, 1, 1));
    const [dx, dy] = epiPoint(Math.max(0.06, epiP), 722, 285, 1);
    epiDot.setAttribute('cx', dx.toFixed(1));
    epiDot.setAttribute('cy', dy.toFixed(1));
  }

  // 10. Editorial active stage & metadata
  let activeIdx = 0;
  if (p >= 0.82) activeIdx = 3;
  else if (p >= 0.64) activeIdx = 2;
  else if (p >= 0.25) activeIdx = 1;

  stageItems.forEach((el, idx) => el.classList.toggle('is-active', idx === activeIdx));

  if (activeIdx === 0) {
    loupeEyebrow.textContent = 'Stage 01 · Inset';
    loupeTitle.textContent = 'Flour Aeration';
    loupeBadge.textContent = 'Dry Hydration';
    valTool.textContent = 'Balloon Whisk';
  } else if (activeIdx === 1) {
    loupeEyebrow.textContent = 'Stage 02 · Orbit';
    loupeTitle.textContent = 'Planetary Path';
    loupeBadge.textContent = 'Glossy Ribbon';
    valTool.textContent = 'Balloon Whisk';
  } else if (activeIdx === 2) {
    loupeEyebrow.textContent = 'Stage 03 · Knead';
    loupeTitle.textContent = 'Spiral Tension';
    loupeBadge.textContent = 'Hook Engaged';
    valTool.textContent = 'Dough Hook';
  } else {
    loupeEyebrow.textContent = 'Stage 04 · Test';
    loupeTitle.textContent = 'Gluten Membrane';
    loupeBadge.textContent = 'Windowpane Pass';
    valTool.textContent = 'Dough Hook';
  }

  valSpeed.textContent = rpmText;
  valPct.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
};

applyState(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

if (!reduced) {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    onUpdate: () => applyState(proxy.p),
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.65,
    },
  });
} else {
  ScrollTrigger.create({
    trigger: '.scroll-track',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => applyState(self.progress),
  });
}

window.addEventListener('resize', () => ScrollTrigger.refresh());
