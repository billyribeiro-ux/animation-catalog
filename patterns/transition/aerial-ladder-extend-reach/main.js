import gsap from 'gsap';
import ScrollTrigger from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SVG_NS = 'http://www.w3.org/2000/svg';

const ladderPivot = document.getElementById('ladderPivot');
const ladderSectionsGroup = document.getElementById('ladderSections');
const pistonRod = document.getElementById('pistonRod');
const firefighter = document.getElementById('firefighter');
const windowInner = document.getElementById('windowInner');
const windowSpill = document.getElementById('windowSpill');
const sashMid = document.getElementById('sashMid');
const beaconHalo = document.getElementById('beaconHalo');
const streetGlow = document.getElementById('streetGlow');
const outgoingCopy = document.getElementById('outgoingCopy');
const midTelemetry = document.getElementById('midTelemetry');
const teleVal = document.getElementById('teleVal');
const teleSub = document.getElementById('teleSub');
const incomingPortal = document.getElementById('incomingPortal');
const incomingCopy = document.getElementById('incomingCopy');
const hudText = document.getElementById('hudText');
const hudDot = document.getElementById('hudDot');

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

// Build 3 nested telescoping aluminum truss ladder sections
// Total docked vector from turntable (228, 526) to window sill (1038, 198):
// dx = 810, dy = -328 => angle = -22.05°, distance ≈ 874 px
const SECTION_LEN = 310;
const RAIL_H = 38;
const SECTIONS = [
  { railW: 7, h: RAIL_H, rungs: 9, stroke: '#cbd5e1', truss: '#798696' },
  { railW: 6, h: RAIL_H - 8, rungs: 9, stroke: '#dde5ee', truss: '#8d9aab' },
  { railW: 5, h: RAIL_H - 16, rungs: 10, stroke: '#f2f6fa', truss: '#a4b2c2' },
];

const sectionGroups = SECTIONS.map((cfg, sIdx) => {
  const g = svgEl('g', { transform: 'translate(0,0)' });
  const halfH = cfg.h / 2;

  // Vertical rungs
  const rungStep = SECTION_LEN / cfg.rungs;
  for (let i = 1; i < cfg.rungs; i++) {
    const rx = i * rungStep;
    g.appendChild(
      svgEl('line', {
        x1: rx,
        y1: -halfH + 2,
        x2: rx,
        y2: halfH - 2,
        stroke: '#e8eef5',
        'stroke-width': Math.max(2.5, 4 - sIdx * 0.5),
      })
    );
    // Diagonal Warren truss bracing along lower chord
    if (i < cfg.rungs) {
      g.appendChild(
        svgEl('line', {
          x1: rx - rungStep,
          y1: halfH,
          x2: rx,
          y2: -halfH,
          stroke: cfg.truss,
          'stroke-width': '1.6',
          opacity: '0.72',
        })
      );
    }
  }

  // Top & bottom aluminum side rails
  g.appendChild(
    svgEl('line', {
      x1: 0,
      y1: -halfH,
      x2: SECTION_LEN,
      y2: -halfH,
      stroke: 'url(#steelRail)',
      'stroke-width': cfg.railW,
      'stroke-linecap': 'square',
    })
  );
  g.appendChild(
    svgEl('line', {
      x1: 0,
      y1: halfH,
      x2: SECTION_LEN,
      y2: halfH,
      stroke: cfg.stroke,
      'stroke-width': cfg.railW - 1,
      'stroke-linecap': 'square',
    })
  );

  // Yellow tip bumper cap on outermost section
  if (sIdx === SECTIONS.length - 1) {
    g.appendChild(
      svgEl('rect', {
        x: SECTION_LEN - 10,
        y: -halfH - 3,
        width: 12,
        height: cfg.h + 6,
        rx: 2,
        fill: '#f5aa42',
        stroke: '#1d1510',
        'stroke-width': '1',
      })
    );
  }

  ladderSectionsGroup.appendChild(g);
  return g;
});

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (t) => t * t * (3 - 2 * t);
const range = (p, a, b) => smooth(clamp01((p - a) / (b - a)));
const lerp = (a, b, t) => a + (b - a) * t;

function render(p) {
  const c = clamp01(p);

  // Phase 1 (0.00 - 0.14): Outgoing dispatch, ladder stowed compact over truck
  // Phase 2 (0.10 - 0.68): Elevate angle & telescope sections rung by rung across the frame
  //                        At p = 0.50 (mid still), ladder extends dramatically diagonally ~72% across
  //                        with firefighter climbing midway and upper-right window glowing warm amber!
  // Phase 3 (0.64 - 0.78): Tip locks on sill, firefighter enters lit window
  // Phase 4 (0.76 - 0.96): Lit window expands outward to full viewport revealing abstract-05 interior

  const elevT = range(c, 0.06, 0.54);
  const extendT = range(c, 0.12, 0.68);
  const climbT = range(c, 0.24, 0.76);
  const windowGlowT = range(c, 0.30, 0.72);
  const portalT = range(c, 0.72, 0.95);

  const angle = lerp(-8, -22.1, elevT);
  ladderPivot.setAttribute('transform', `translate(228,526) rotate(${angle.toFixed(2)})`);

  // Extend nested sections along local +X axis (max total tip reach = 310 + 286 + 278 = 874 px)
  const ext1 = extendT * 286;
  const ext2 = extendT * 564;
  sectionGroups[0].setAttribute('transform', 'translate(0,0)');
  sectionGroups[1].setAttribute('transform', `translate(${ext1.toFixed(1)},0)`);
  sectionGroups[2].setAttribute('transform', `translate(${ext2.toFixed(1)},0)`);

  // Hydraulic cylinder rod gleams longer with elevation
  pistonRod.setAttribute('x2', (176 + elevT * 42).toFixed(1));

  // Total active ladder tip distance for firefighter climb path
  const currentTip = SECTION_LEN + ext2;
  const ffOp = range(c, 0.20, 0.32) * (1 - range(c, 0.72, 0.78));
  const ffX = lerp(96, currentTip - 28, climbT);
  firefighter.setAttribute('opacity', ffOp.toFixed(3));
  firefighter.setAttribute('transform', `translate(${ffX.toFixed(1)}, -6) scale(1.22)`);

  // Target window warm interior glow builds as ladder nears sill
  windowInner.setAttribute('opacity', lerp(0.16, 1.0, windowGlowT).toFixed(3));
  windowSpill.setAttribute('opacity', lerp(0.14, 0.95, windowGlowT).toFixed(3));
  sashMid.setAttribute('opacity', lerp(0.92, 0.0, range(c, 0.56, 0.72)).toFixed(3));

  // Gentle strobe pulse on fire truck beacon
  const pulse = 0.5 + 0.5 * Math.sin(c * Math.PI * 10);
  beaconHalo.setAttribute('opacity', (0.35 + 0.55 * pulse).toFixed(3));
  streetGlow.setAttribute('opacity', (0.14 + 0.16 * pulse).toFixed(3));

  // Outgoing copy clears early before ladder crosses upper space
  const outFade = 1 - range(c, 0.08, 0.24);
  outgoingCopy.style.opacity = outFade.toFixed(3);
  outgoingCopy.style.transform = `translateY(${(-range(c, 0.08, 0.24) * 20).toFixed(1)}px)`;

  // Mid hydraulic telemetry card
  const midOp = range(c, 0.26, 0.38) * (1 - range(c, 0.70, 0.78));
  midTelemetry.style.opacity = midOp.toFixed(3);
  midTelemetry.style.transform = `translateY(${((1 - range(c, 0.26, 0.38)) * 12).toFixed(1)}px)`;

  const pct = Math.round(extendT * 100);
  const meters = (extendT * 21.8).toFixed(1);
  const deg = Math.round(lerp(8, 22, elevT));
  const rung = Math.min(28, Math.round(extendT * 28));
  teleVal.textContent = `${pct}%`;
  teleSub.textContent = `ELEV ${deg}° · RUNG ${String(rung).padStart(2, '0')} / 28`;

  // Portal expansion from exact target window rectangle (x:1044..1188, y:102..260 inside 1280x720)
  // Top: 102/720 = 14.17%, Right: (1280-1188)/1280 = 7.19%, Bottom: (720-260)/720 = 63.89%, Left: 1044/1280 = 81.56%
  const top = lerp(14.17, 0, portalT);
  const right = lerp(7.19, 0, portalT);
  const bottom = lerp(63.89, 0, portalT);
  const left = lerp(81.56, 0, portalT);
  const portalVis = range(c, 0.70, 0.75);
  incomingPortal.style.opacity = portalVis.toFixed(3);
  incomingPortal.style.clipPath = `inset(${top.toFixed(2)}% ${right.toFixed(2)}% ${bottom.toFixed(2)}% ${left.toFixed(2)}% round ${lerp(4, 0, portalT).toFixed(1)}px)`;

  const inCopyT = range(c, 0.84, 0.98);
  incomingCopy.style.opacity = inCopyT.toFixed(3);
  incomingCopy.style.transform = `translateY(${((1 - inCopyT) * 24).toFixed(1)}px)`;

  // Persistent HUD chip
  if (c < 0.74) {
    hudText.textContent = `EXT ${String(pct).padStart(2, '0')}% · ${meters} M`;
    hudDot.style.background = '#ff5a36';
  } else {
    hudText.textContent = 'EXT 100% · ENTERED';
    hudDot.style.background = '#ffd066';
  }
}

render(0);

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

if (reducedMotion) {
  ScrollTrigger.create({
    trigger: '#track',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => render(self.progress >= 0.65 ? 1 : self.progress >= 0.28 ? 0.5 : 0),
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
