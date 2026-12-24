import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const PANEL_COUNT = 7;
const SCRUB = 0.65;
const ARC_DEPTH = 260;
const MAX_YAW = 52;

const stage = document.getElementById('stage');
const pageOut = document.getElementById('pageOut');
const outCopy = document.getElementById('outCopy');
const shellLayer = document.getElementById('shellLayer');
const settledPage = document.getElementById('settledPage');
const settledInner = document.getElementById('settledInner');
const stationTicks = document.getElementById('stationTicks');

const brandMark = document.getElementById('brandMark');
const statusChip = document.getElementById('statusChip');
const statusDot = document.getElementById('statusDot');
const statusText = document.getElementById('statusText');
const metricsRow = document.getElementById('metricsRow');
const panelsLocked = document.getElementById('panelsLocked');
const rt60Value = document.getElementById('rt60Value');
const closureValue = document.getElementById('closureValue');
const scrollHint = document.getElementById('scrollHint');
const hintLabel = document.getElementById('hintLabel');
const progressFill = document.getElementById('progressFill');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const panels = [];
const tickNodes = [];

let stageW = 1280;
let stageH = 720;
let panelW = stageW / PANEL_COUNT;

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (e0, e1, x) => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
const easeOutCubic = (x) => 1 - Math.pow(1 - clamp01(x), 3);

// Build 7 shell towers, each carrying an exact horizontal slice of the incoming page
function buildPanels() {
  shellLayer.innerHTML = '';
  stationTicks.innerHTML = '';
  panels.length = 0;
  tickNodes.length = 0;

  const template = settledInner;

  for (let i = 0; i < PANEL_COUNT; i++) {
    const el = document.createElement('div');
    el.className = 'shell-panel';

    const face = document.createElement('div');
    face.className = 'panel-face';

    const slice = template.cloneNode(true);
    slice.removeAttribute('id');
    face.appendChild(slice);

    const flute = document.createElement('div');
    flute.className = 'panel-flute';
    face.appendChild(flute);

    const bevelL = document.createElement('div');
    bevelL.className = 'panel-bevel-l';
    face.appendChild(bevelL);

    const bevelR = document.createElement('div');
    bevelR.className = 'panel-bevel-r';
    face.appendChild(bevelR);

    const capTop = document.createElement('div');
    capTop.className = 'panel-cap-top';
    face.appendChild(capTop);

    const capBot = document.createElement('div');
    capBot.className = 'panel-cap-bottom';
    face.appendChild(capBot);

    const shadow = document.createElement('div');
    shadow.className = 'panel-shadow';
    face.appendChild(shadow);

    const sideL = document.createElement('div');
    sideL.className = 'panel-side is-left';
    const sideR = document.createElement('div');
    sideR.className = 'panel-side is-right';

    el.appendChild(face);
    el.appendChild(sideL);
    el.appendChild(sideR);
    shellLayer.appendChild(el);

    const norm = (i - (PANEL_COUNT - 1) / 2) / ((PANEL_COUNT - 1) / 2); // -1 .. +1
    const distFromEdge = 1 - Math.abs(norm); // 0 outer wing .. 1 center keystone

    panels.push({
      index: i,
      norm,
      distFromEdge,
      el,
      slice,
      flute,
      bevelL,
      bevelR,
      capTop,
      capBot,
      shadow,
    });

    // Floor parabolic track station marker along outer arc (y: 550..594)
    const sx = ((i + 0.5) / PANEL_COUNT) * 1280;
    const sy = 550 + norm * norm * 42;
    const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    dot.setAttribute('cx', sx.toFixed(1));
    dot.setAttribute('cy', sy.toFixed(1));
    dot.setAttribute('r', '4.5');
    dot.setAttribute('fill', '#1c1814');
    dot.setAttribute('stroke', '#d9a066');
    dot.setAttribute('stroke-width', '1.5');
    stationTicks.appendChild(dot);
    tickNodes.push(dot);
  }
}

function layout() {
  stageW = stage.clientWidth || window.innerWidth;
  stageH = stage.clientHeight || window.innerHeight;
  panelW = stageW / PANEL_COUNT;

  for (const p of panels) {
    // 1.5px overlap prevents subpixel hairlines when sealed at t=1
    const w = Math.ceil(panelW) + 1.5;
    p.el.style.width = `${w}px`;
    p.el.style.left = `${p.index * panelW}px`;
    p.slice.style.width = `${stageW}px`;
    p.slice.style.left = `${-p.index * panelW}px`;
  }
}

function mixColor(a, b, t) {
  const r = Math.round(a[0] + (b[0] - a[0]) * t);
  const g = Math.round(a[1] + (b[1] - a[1]) * t);
  const bl = Math.round(a[2] + (b[2] - a[2]) * t);
  return `rgb(${r}, ${g}, ${bl})`;
}

let lastT = 0;

function render(rawT) {
  const t = clamp01(rawT);
  lastT = t;

  if (reducedMotion) {
    const showIn = t >= 0.5;
    pageOut.style.opacity = showIn ? '0' : '1';
    shellLayer.style.opacity = '0';
    settledPage.style.opacity = showIn ? '1' : '0';
    updateChrome(showIn ? 1 : 0, showIn ? PANEL_COUNT : 0);
    return;
  }

  // Slight recede of the open stage as acoustic towers roll in
  const recede = smoothstep(0.06, 0.85, t);
  const outScale = 1 - recede * 0.08;
  const outOpacity = 1 - smoothstep(0.55, 0.92, t);
  pageOut.style.transform = `scale(${outScale.toFixed(4)})`;
  pageOut.style.opacity = outOpacity.toFixed(3);

  // Move outgoing copy cleanly up and away so panels do not read messy behind it
  const copyFade = 1 - smoothstep(0.14, 0.42, t);
  const copyY = -54 - smoothstep(0.08, 0.45, t) * 10;
  outCopy.style.opacity = copyFade.toFixed(3);
  outCopy.style.transform = `translateY(${copyY.toFixed(2)}%)`;

  let lockedCount = 0;

  for (const p of panels) {
    const sideSign = p.norm < 0 ? -1 : p.norm > 0 ? 1 : 0;

    // Outer wing shells begin rolling first and sweep cleanly along the arc;
    // inner panels follow closely so mid-frame (t=0.5) shows a bold staggered parabolic arc.
    const staggerStart = p.distFromEdge * 0.12;
    const staggerEnd = 0.80 + p.distFromEdge * 0.12;
    const localRaw = clamp01((t - staggerStart) / (staggerEnd - staggerStart));
    const local = easeOutCubic(localRaw);

    if (localRaw >= 0.94) lockedCount++;

    const remaining = 1 - local;

    // Horizontal roll from left/right stage wings; center keystone rolls down from upstage center
    let xPx = 0;
    let yPx = 0;
    let zPx = 0;
    let yawDeg = 0;
    let scaleY = 1;

    if (sideSign !== 0) {
      const wingDist = stageW * (0.52 + Math.abs(p.norm) * 0.24);
      xPx = sideSign * remaining * wingDist;
      // Parabolic depth: outer panels swing slightly closer as they curve around the stage
      const arcCurve = Math.sin(local * Math.PI);
      zPx = -remaining * ARC_DEPTH * (0.55 + 0.45 * p.distFromEdge) + arcCurve * Math.abs(p.norm) * 90;
      // Yaw tilts inward toward stage center as each shell glides on the curved track
      yawDeg = -sideSign * (remaining * MAX_YAW * (0.68 + 0.32 * Math.abs(p.norm)));
      scaleY = 1 - remaining * 0.08;
    } else {
      // Center keystone rolls upstage -> downstage and settles slightly after wings begin closing
      const cLocal = easeOutCubic(clamp01((t - 0.14) / 0.72));
      const cRem = 1 - cLocal;
      yPx = -cRem * stageH * 1.06;
      zPx = -cRem * ARC_DEPTH * 1.15;
      yawDeg = cRem * 12;
      scaleY = 1 - cRem * 0.05;
    }

    // Slight vertical trim on the outer wings during mid-roll enhances architectural shell silhouette
    const seamVis = 1 - smoothstep(0.84, 0.98, t);
    const fluteVis = 0.08 + seamVis * 0.92;
    const panelAlpha = smoothstep(0.0, 0.08, t) * (sideSign !== 0 ? 1 : smoothstep(0.1, 0.22, t));

    p.el.style.opacity = panelAlpha.toFixed(3);
    p.el.style.transform = `translate3d(${xPx.toFixed(1)}px, ${yPx.toFixed(1)}px, ${zPx.toFixed(1)}px) rotateY(${yawDeg.toFixed(2)}deg) scaleY(${scaleY.toFixed(4)})`;

    p.bevelL.style.opacity = seamVis.toFixed(3);
    p.bevelR.style.opacity = seamVis.toFixed(3);
    p.capTop.style.opacity = seamVis.toFixed(3);
    p.capBot.style.opacity = seamVis.toFixed(3);
    p.shadow.style.opacity = (seamVis * 0.85).toFixed(3);
    p.flute.style.opacity = (fluteVis * 0.42).toFixed(3);

    // Light up station ticks along the floor track as each panel locks
    const dot = tickNodes[p.index];
    if (dot) {
      dot.setAttribute('fill', localRaw >= 0.94 ? '#d9a066' : '#1c1814');
      dot.setAttribute('r', localRaw >= 0.94 ? '5.5' : '4.5');
    }
  }

  // Smoothly cross-dissolve onto the single unbroken settled page at the end
  // so typography and concentric arcs read razor-sharp with zero seam artifacts.
  const settledAlpha = smoothstep(0.89, 0.98, t);
  settledPage.style.opacity = settledAlpha.toFixed(3);
  shellLayer.style.opacity = (1 - smoothstep(0.95, 1.0, t) * 0.98).toFixed(3);

  // Subtle architectural panel lock count (cap cleanly at 7)
  const displayLocked = t >= 0.94 ? PANEL_COUNT : Math.min(PANEL_COUNT - 1, Math.floor(t * PANEL_COUNT));
  updateChrome(t, displayLocked);
}

function updateChrome(t, locked) {
  const lightMix = smoothstep(0.76, 0.96, t);
  const darkInk = [23, 21, 19];
  const lightInk = [244, 239, 230];
  const mutedDark = [94, 82, 70];
  const mutedLight = [194, 184, 170];
  const accentWarm = [198, 75, 36];
  const accentBrass = [217, 160, 102];

  const mainCol = mixColor(lightInk, darkInk, lightMix);
  const mutedCol = mixColor(mutedLight, mutedDark, lightMix);
  const accentCol = mixColor(accentBrass, accentWarm, lightMix);

  brandMark.style.color = mainCol;
  scrollHint.style.color = mutedCol;
  progressFill.style.transform = `scaleX(${t.toFixed(4)})`;
  progressFill.style.background = accentCol;

  // Give persistent header/footer chrome a crisp dark chip backing during mid-roll so text never washes out over cream panels
  const midChrome = smoothstep(0.05, 0.18, t) * (1 - smoothstep(0.82, 0.94, t));
  const chromeChipBg = midChrome > 0.01 ? `rgba(14, 15, 19, ${(midChrome * 0.84).toFixed(3)})` : 'transparent';
  const chromeChipText = midChrome > 0.25 ? 'rgb(244, 239, 230)' : mainCol;
  const chromeChipMuted = midChrome > 0.25 ? 'rgba(244, 239, 230, 0.72)' : mutedCol;

  brandMark.style.background = chromeChipBg;
  brandMark.style.color = chromeChipText;
  metricsRow.style.background = chromeChipBg;
  scrollHint.style.background = chromeChipBg;
  scrollHint.style.color = chromeChipMuted;

  const chipBgR = Math.round(14 + lightMix * (242 - 14));
  const chipBgG = Math.round(15 + lightMix * (236 - 15));
  const chipBgB = Math.round(19 + lightMix * (226 - 19));
  statusChip.style.background = `rgba(${chipBgR}, ${chipBgG}, ${chipBgB}, 0.88)`;
  statusChip.style.color = mainCol;
  statusChip.style.borderColor = lightMix > 0.5 ? 'rgba(23,21,19,0.18)' : 'rgba(217,160,102,0.34)';
  statusDot.style.background = accentCol;

  metricsRow.querySelectorAll('.metric-k').forEach((el) => {
    el.style.color = chromeChipMuted;
  });
  metricsRow.querySelectorAll('.metric-v').forEach((el) => {
    el.style.color = chromeChipText;
  });

  const rt60 = (2.6 - 0.65 * easeOutCubic(t)).toFixed(2);
  const pct = Math.round(t * 100);
  panelsLocked.textContent = `${locked} / ${PANEL_COUNT}`;
  rt60Value.textContent = `${rt60} s`;
  closureValue.textContent = `${pct}%`;

  if (t < 0.08) {
    statusText.textContent = 'Open Stage';
    hintLabel.textContent = 'Scroll to roll shell';
  } else if (t < 0.92) {
    statusText.textContent = `Shell Rolling · ${pct}%`;
    hintLabel.textContent = 'Closing acoustic arc';
  } else {
    statusText.textContent = 'Shell Sealed';
    hintLabel.textContent = 'Parabolic arc locked';
  }
}

buildPanels();
layout();
render(0);

window.addEventListener('resize', () => {
  layout();
  render(lastT);
});

const proxy = { t: 0 };
gsap.to(proxy, {
  t: 1,
  ease: 'none',
  onUpdate: () => render(proxy.t),
  scrollTrigger: {
    trigger: '#track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reducedMotion ? true : SCRUB,
    invalidateOnRefresh: true,
  },
});
