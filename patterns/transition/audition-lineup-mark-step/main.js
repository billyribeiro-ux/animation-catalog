import gsap from 'gsap';
import ScrollTrigger from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SVG_NS = 'http://www.w3.org/2000/svg';

const castLayer = document.getElementById('castLayer');
const dustLayer = document.getElementById('dustLayer');
const keyBeam = document.getElementById('keyBeam');
const keyLens = document.getElementById('keyLens');
const keyHalo = document.getElementById('keyHalo');
const floorPoolEl = document.getElementById('floorPoolEl');
const workWash = document.getElementById('workWash');
const directorCue = document.getElementById('directorCue');
const wingLeft = document.getElementById('wingLeft');
const wingRight = document.getElementById('wingRight');
const spikeMark = document.getElementById('spikeMark');
const outgoingCopy = document.getElementById('outgoingCopy');
const midCaption = document.getElementById('midCaption');
const markTag = document.getElementById('markTag');
const incomingPage = document.getElementById('incomingPage');
const incomingCopy = document.getElementById('incomingCopy');
const vignette = document.getElementById('vignette');
const hudText = document.getElementById('hudText');
const hudDot = document.getElementById('hudDot');
const progressFill = document.getElementById('progressFill');
const progressLabel = document.getElementById('progressLabel');
const rehearsalLayer = document.getElementById('rehearsalLayer');

// Six distinct theatrical silhouettes positioned along the upstage chalk line (y=504 feet anchor)
const CAST_SPECS = [
  {
    num: '01',
    homeX: 300,
    homeY: 504,
    scale: 0.96,
    bodyPath:
      'M -14,-192 C -14,-208 14,-208 14,-192 C 14,-176 9,-170 8,-164 L 28,-154 C 33,-150 32,-120 30,-96 L 22,-95 L 18,-132 L 16,-84 L 22,0 L 6,0 L 2,-76 L -2,-76 L -7,0 L -22,0 L -17,-84 L -19,-132 L -24,-96 L -31,-97 C -33,-122 -32,-150 -27,-154 L -8,-164 C -9,-170 -14,-176 -14,-192 Z',
    hairPath: 'M -14,-194 C -14,-214 14,-214 14,-194 C 10,-200 -8,-202 -14,-194 Z',
  },
  {
    num: '02',
    homeX: 436,
    homeY: 504,
    scale: 0.99,
    bodyPath:
      'M -13,-202 C -13,-218 13,-218 13,-202 C 13,-186 9,-180 8,-174 L 29,-164 C 36,-156 36,-122 31,-98 L 23,-97 L 20,-138 L 21,-52 L 14,0 L 2,0 L 0,-52 L -2,0 L -15,0 L -22,-52 L -20,-138 L -24,-98 L -32,-100 C -36,-124 -36,-156 -29,-164 L -8,-174 C -9,-180 -13,-186 -13,-202 Z',
    hairPath: 'M -15,-198 C -17,-218 17,-220 16,-196 L 14,-184 L 11,-192 C 4,-202 -8,-201 -13,-190 Z',
  },
  {
    num: '03',
    homeX: 572,
    homeY: 504,
    scale: 1.04,
    bodyPath:
      'M -15,-210 C -15,-226 15,-226 15,-210 C 15,-193 10,-186 9,-180 L 34,-168 C 39,-162 39,-128 36,-102 L 26,-100 L 23,-144 L 20,-90 L 21,0 L 5,0 L 1,-82 L -2,-82 L -6,0 L -22,0 L -20,-90 L -23,-144 L -27,-100 L -37,-102 C -40,-128 -39,-162 -33,-168 L -9,-180 C -10,-186 -15,-193 -15,-210 Z',
    hairPath: 'M -16,-208 C -16,-230 16,-230 16,-208 L 12,-212 L -12,-212 Z',
  },
  {
    num: '04', // The chosen principal lead
    homeX: 708,
    homeY: 504,
    scale: 1.02,
    chosen: true,
    bodyPath:
      'M -13,-206 C -13,-222 13,-222 13,-206 C 13,-190 8,-184 7,-177 L 28,-166 C 32,-160 30,-126 26,-102 L 19,-102 L 17,-142 L 14,-98 L 32,-26 L 15,-24 L 11,0 L 1,0 L 0,-26 L -1,0 L -11,0 L -15,-24 L -32,-26 L -14,-98 L -17,-142 L -20,-102 L -27,-102 C -31,-126 -32,-160 -28,-166 L -7,-177 C -8,-184 -13,-190 -13,-206 Z',
    hairPath: 'M -16,-204 C -17,-227 17,-227 17,-202 C 19,-186 22,-176 16,-172 L 11,-186 C 4,-204 -10,-204 -14,-186 L -18,-174 C -22,-178 -19,-188 -16,-204 Z',
  },
  {
    num: '05',
    homeX: 844,
    homeY: 504,
    scale: 0.97,
    bodyPath:
      'M -14,-198 C -14,-214 14,-214 14,-198 C 14,-182 9,-176 8,-170 L 30,-158 C 35,-152 35,-118 30,-94 L 22,-94 L 20,-134 L 17,-86 L 20,0 L 5,0 L 1,-78 L -2,-78 L -6,0 L -21,0 L -18,-86 L -20,-134 L -23,-94 L -31,-94 C -36,-118 -36,-152 -30,-158 L -8,-170 C -9,-176 -14,-182 -14,-198 Z',
    hairPath: 'M -15,-198 C -14,-220 14,-220 15,-198 C 9,-207 -9,-207 -15,-198 Z',
  },
  {
    num: '06',
    homeX: 980,
    homeY: 504,
    scale: 1.0,
    bodyPath:
      'M -14,-204 C -14,-220 14,-220 14,-204 C 14,-187 9,-180 8,-174 L 31,-162 C 37,-156 36,-122 32,-98 L 24,-96 L 21,-138 L 19,-84 L 21,0 L 6,0 L 2,-76 L -2,-76 L -6,0 L -21,0 L -19,-84 L -21,-138 L -24,-96 L -32,-98 C -36,-122 -37,-156 -31,-162 L -8,-174 C -9,-180 -14,-187 -14,-204 Z',
    hairPath: 'M -15,-206 C -15,-224 12,-225 16,-208 C 20,-196 18,-182 14,-176 L 10,-196 Z',
  },
];

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

const actors = CAST_SPECS.map((spec) => {
  const g = svgEl('g', { transform: `translate(${spec.homeX},${spec.homeY}) scale(${spec.scale})` });

  // Cast shadow downstage
  const shadow = svgEl('ellipse', {
    cx: 0,
    cy: 4,
    rx: 32,
    ry: 7,
    fill: '#070406',
    opacity: 0.62,
  });

  // Silhouette fill
  const body = svgEl('path', {
    d: spec.bodyPath,
    fill: spec.chosen ? '#141016' : '#0f0c12',
    stroke: spec.chosen ? '#e5b869' : '#53475c',
    'stroke-width': spec.chosen ? '1.6' : '1',
    'stroke-opacity': spec.chosen ? '0.55' : '0.42',
  });

  const hair = svgEl('path', {
    d: spec.hairPath,
    fill: '#08060a',
  });

  // Pinned audition number card on chest
  const card = svgEl('g', { transform: 'translate(0,-134)' });
  const cardBg = svgEl('rect', {
    x: -17,
    y: -14,
    width: 34,
    height: 28,
    rx: 2,
    fill: '#f4efe4',
    stroke: '#2a201b',
    'stroke-width': '1',
  });
  const cardPinL = svgEl('circle', { cx: -12, cy: -10, r: 1.3, fill: '#5d534a' });
  const cardPinR = svgEl('circle', { cx: 12, cy: -10, r: 1.3, fill: '#5d534a' });
  const cardTxt = svgEl('text', {
    x: 0,
    y: 5,
    'text-anchor': 'middle',
    fill: '#16110e',
    'font-family': 'Inter Var, sans-serif',
    'font-size': '14',
    'font-weight': '800',
    'letter-spacing': '0.5',
  });
  cardTxt.textContent = spec.num;
  card.append(cardBg, cardPinL, cardPinR, cardTxt);

  // Small floor call tick under each actor in lineup
  const floorRing = svgEl('ellipse', {
    cx: 0,
    cy: 0,
    rx: 18,
    ry: 4,
    fill: 'none',
    stroke: spec.chosen ? '#f7e44c' : '#cfc3b0',
    'stroke-opacity': '0.28',
    'stroke-width': '1',
  });

  g.append(shadow, floorRing, body, hair, card);
  castLayer.appendChild(g);

  return { spec, g, body, card, cardBg, shadow, floorRing };
});

// Subtle dust motes floating inside the spotlight cone
const motes = Array.from({ length: 22 }, (_, i) => {
  const s = (i * 197.3) % 1;
  const cx = 560 + ((i * 73) % 160);
  const cy = 110 + ((i * 41) % 440);
  const r = 1.1 + (i % 3) * 0.65;
  const dot = svgEl('circle', {
    cx,
    cy,
    r,
    fill: '#fff5d6',
    opacity: (0.2 + (i % 4) * 0.14).toFixed(2),
  });
  dustLayer.appendChild(dot);
  return { dot, baseX: cx, baseY: cy, phase: s * Math.PI * 2 };
});

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (t) => t * t * (3 - 2 * t);
const range = (p, a, b) => smooth(clamp01((p - a) / (b - a)));
const lerp = (a, b, t) => a + (b - a) * t;

function render(p) {
  const clamped = clamp01(p);

  // Phase breakdown:
  // 0.00 - 0.10 : Clean lineup of all 6 hopefuls
  // 0.10 - 0.24 : 01 steps to mark, holds, waved off left
  // 0.24 - 0.40 : 02 & 03 step and wave off left
  // 0.40 - 0.56 : 04 steps squarely onto spike mark, single spot snaps tight (Stop 1 at p=0.50!)
  // 0.56 - 0.72 : 05 & 06 dismissed right; 04 radiates gold rim
  // 0.72 - 0.96 : 04's spotlight opens into full-bleed incoming editorial page (abstract-02)
  // 0.96 - 1.00 : Settled incoming page (Stop 2 at p=1.00!)

  const toMark1 = range(clamped, 0.08, 0.16);
  const off1 = range(clamped, 0.18, 0.30);

  const toMark2 = range(clamped, 0.18, 0.28);
  const off2 = range(clamped, 0.28, 0.39);

  const toMark3 = range(clamped, 0.28, 0.36);
  const off3 = range(clamped, 0.36, 0.46);

  const toMark4 = range(clamped, 0.38, 0.47);
  const hold4 = range(clamped, 0.42, 0.54);

  const dismissRight = range(clamped, 0.54, 0.70);
  const portal = range(clamped, 0.68, 0.94);

  // Worklights dim as key spotlight locks on
  const workOpacity = lerp(1, 0.06, range(clamped, 0.08, 0.44));
  workWash.setAttribute('opacity', workOpacity.toFixed(3));

  // Key Fresnel spotlight intensity & beam width tighten then blow open
  const beamOn = range(clamped, 0.08, 0.44);
  const beamSpread = lerp(155, 198, beamOn) + portal * 260;
  keyBeam.setAttribute('points', `616,60 664,60 ${(640 + beamSpread).toFixed(1)},624 ${(640 - beamSpread).toFixed(1)},624`);
  keyBeam.setAttribute('opacity', lerp(0.18, 0.92, beamOn).toFixed(3));
  keyLens.setAttribute('opacity', lerp(0.32, 1, beamOn).toFixed(3));
  keyHalo.setAttribute('opacity', lerp(0.16, 0.85, beamOn).toFixed(3));

  floorPoolEl.setAttribute('rx', lerp(150, 240, beamOn).toFixed(1));
  floorPoolEl.setAttribute('ry', lerp(36, 56, beamOn).toFixed(1));
  floorPoolEl.setAttribute('opacity', lerp(0.24, 0.95, beamOn).toFixed(3));

  // Floating dust motes inside beam
  dustLayer.setAttribute('opacity', (beamOn * (1 - portal)).toFixed(3));
  motes.forEach((m, idx) => {
    const dx = Math.sin(clamped * 12 + m.phase) * 14;
    const dy = (idx % 2 === 0 ? -1 : 1) * clamped * 28;
    m.dot.setAttribute('cx', (m.baseX + dx).toFixed(1));
    m.dot.setAttribute('cy', (m.baseY + dy).toFixed(1));
  });

  // Update each actor position, scale, rim highlight, opacity
  actors.forEach((actor, idx) => {
    const { spec, g, body, cardBg, shadow, floorRing } = actor;
    let x = spec.homeX;
    let y = spec.homeY;
    let sc = spec.scale;
    let op = 1;
    let stroke = '#53475c';
    let strokeOp = 0.45;
    let strokeW = 1;

    if (idx === 0) {
      x = lerp(spec.homeX, 640, toMark1);
      y = lerp(spec.homeY, 594, toMark1);
      sc = lerp(spec.scale, 1.18, toMark1);
      x = lerp(x, -90, off1);
      y = lerp(y, 550, off1);
      op = lerp(1, 0.14, off1);
    } else if (idx === 1) {
      x = lerp(spec.homeX, 640, toMark2);
      y = lerp(spec.homeY, 594, toMark2);
      sc = lerp(spec.scale, 1.18, toMark2);
      x = lerp(x, 120, off2);
      y = lerp(y, 540, off2);
      op = lerp(1, 0.24, off2);
    } else if (idx === 2) {
      x = lerp(spec.homeX, 640, toMark3);
      y = lerp(spec.homeY, 594, toMark3);
      sc = lerp(spec.scale, 1.18, toMark3);
      x = lerp(x, 224, off3);
      y = lerp(y, 548, off3);
      op = lerp(1, 0.36, off3);
    } else if (idx === 3) {
      // Chosen candidate 04 steps cleanly onto the spike mark, keeping X tape legible right below feet
      x = lerp(spec.homeX, 640, toMark4);
      y = lerp(spec.homeY, 582, toMark4);
      sc = lerp(spec.scale, 1.32, toMark4) + portal * 0.22;
      stroke = toMark4 > 0.25 ? '#ffe7a6' : '#6c5f76';
      strokeOp = lerp(0.45, 0.96, toMark4);
      strokeW = lerp(1.2, 2.8, toMark4);
      cardBg.setAttribute('fill', toMark4 > 0.3 ? '#fff7e0' : '#f4efe4');
      floorRing.setAttribute('stroke-opacity', lerp(0.28, 0.0, toMark4).toFixed(2));
      shadow.setAttribute('rx', lerp(32, 46, toMark4).toFixed(1));
      shadow.setAttribute('opacity', lerp(0.62, 0.85, toMark4).toFixed(2));
    } else if (idx === 4) {
      x = lerp(spec.homeX, 956, toMark4) + dismissRight * 340;
      y = spec.homeY;
      op = lerp(1, 0.38, toMark4) * (1 - dismissRight);
    } else if (idx === 5) {
      x = lerp(spec.homeX, 1086, toMark4) + dismissRight * 340;
      y = spec.homeY;
      op = lerp(1, 0.34, toMark4) * (1 - dismissRight);
    }

    g.setAttribute('transform', `translate(${x.toFixed(1)},${y.toFixed(1)}) scale(${sc.toFixed(3)})`);
    g.setAttribute('opacity', op.toFixed(3));
    body.setAttribute('stroke', stroke);
    body.setAttribute('stroke-opacity', strokeOp.toFixed(2));
    body.setAttribute('stroke-width', strokeW.toFixed(2));
  });

  // Director hand cue waves off candidates 01-03 stage left during mid beat
  const cueOp = Math.sin(clamp01((clamped - 0.16) / 0.44) * Math.PI);
  const cueX = lerp(-46, 2, cueOp);
  directorCue.setAttribute('opacity', (cueOp * 0.92).toFixed(3));
  directorCue.setAttribute('transform', `translate(${cueX.toFixed(1)}, -68)`);

  // Wings retract gently as the chosen bill fills the viewport
  wingLeft.setAttribute('transform', `translate(${(-portal * 110).toFixed(1)},0)`);
  wingRight.setAttribute('transform', `translate(${(portal * 110).toFixed(1)},0)`);

  // Spike mark stays vivid on mark, gently recedes into portal
  spikeMark.setAttribute('opacity', lerp(1, 0, range(clamped, 0.72, 0.90)).toFixed(3));

  // Copy choreography (never overlapping)
  const outFade = 1 - range(clamped, 0.09, 0.28);
  outgoingCopy.style.opacity = outFade.toFixed(3);
  outgoingCopy.style.transform = `translateY(${(-range(clamped, 0.09, 0.28) * 18).toFixed(1)}px)`;

  const midIn = range(clamped, 0.30, 0.44);
  const midOut = 1 - range(clamped, 0.62, 0.74);
  const midOp = midIn * midOut;
  midCaption.style.opacity = midOp.toFixed(3);
  midCaption.style.transform = `translateY(${((1 - midIn) * 14).toFixed(1)}px)`;

  const tagOp = hold4 * (1 - range(clamped, 0.64, 0.74));
  markTag.style.opacity = tagOp.toFixed(3);
  markTag.style.transform = `translateX(${((1 - hold4) * 14).toFixed(1)}px)`;

  // Incoming spotlight iris portal expands cleanly from the lit candidate on the mark
  const radius = portal * 135; // percent to cover full 1280x720 corner diagonally
  incomingPage.style.clipPath = `circle(${radius.toFixed(2)}% at 50% 56%)`;
  rehearsalLayer.style.opacity = lerp(1, 0.12, range(clamped, 0.86, 1)).toFixed(3);
  vignette.style.opacity = lerp(1, 0.2, portal).toFixed(3);

  const inCopyT = range(clamped, 0.78, 0.95);
  incomingCopy.style.opacity = inCopyT.toFixed(3);
  incomingCopy.style.transform = `translateY(${((1 - inCopyT) * 26).toFixed(1)}px)`;

  // HUD readout
  if (clamped < 0.16) {
    hudText.textContent = 'LINEUP · 06';
    progressLabel.textContent = 'CALL';
    hudDot.style.background = '#f7e44c';
  } else if (clamped < 0.32) {
    hudText.textContent = 'MARK · 01–02 OUT';
    progressLabel.textContent = 'PASS';
    hudDot.style.background = '#f2a649';
  } else if (clamped < 0.66) {
    hudText.textContent = 'HOLD · 04 / 06';
    progressLabel.textContent = 'MARK';
    hudDot.style.background = '#ffd566';
  } else {
    hudText.textContent = 'CAST · 04 · LIT';
    progressLabel.textContent = 'BILL';
    hudDot.style.background = '#ff6b3d';
  }
  progressFill.style.width = `${(clamped * 100).toFixed(1)}%`;
}

// Initial deterministic frame
render(0);

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

if (reducedMotion) {
  ScrollTrigger.create({
    trigger: '#track',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => render(self.progress >= 0.6 ? 1 : self.progress >= 0.25 ? 0.5 : 0),
  });
} else {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
    },
    onUpdate: () => render(proxy.p),
  });
}

window.addEventListener('resize', () => ScrollTrigger.refresh());
