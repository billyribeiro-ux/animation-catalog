import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SVG_NS = 'http://www.w3.org/2000/svg';
const joints = document.getElementById('ashlar-joints');

// Subtle masonry stone joints in the embankment foreground
for (let row = 0; row < 4; row++) {
  const y = 626 + row * 24;
  const hLine = document.createElementNS(SVG_NS, 'line');
  hLine.setAttribute('x1', '0');
  hLine.setAttribute('y1', String(y));
  hLine.setAttribute('x2', '1280');
  hLine.setAttribute('y2', String(y));
  joints.appendChild(hLine);

  const offset = (row % 2) * 44;
  for (let x = offset; x < 1280; x += 88) {
    const vLine = document.createElementNS(SVG_NS, 'line');
    vLine.setAttribute('x1', String(x));
    vLine.setAttribute('y1', String(y - 24));
    vLine.setAttribute('x2', String(x));
    vLine.setAttribute('y2', String(y));
    joints.appendChild(vLine);
  }
}

const PIVOT = { x: 676, y: 508 };
const CROWN = { x: 676, y: 118 };
const ANCHOR_L = { x: 112, y: 586 };
const ANCHOR_R = { x: 1168, y: 586 };
const CAP_L = { x: 184, y: 562 };
const CAP_R = { x: 1092, y: 562 };

const obelisk = document.getElementById('obelisk');
const obeliskShadow = document.getElementById('obelisk-shadow');
const crownSheave = document.getElementById('crown-sheave');
const capBarsLeft = document.getElementById('cap-bars-left');
const capBarsRight = document.getElementById('cap-bars-right');
const sling1 = document.getElementById('sling-1');
const sling2 = document.getElementById('sling-2');
const sling3 = document.getElementById('sling-3');
const slingGuide = document.getElementById('sling-guide');
const guyLeftMain = document.getElementById('guy-left-main');
const guyLeftAux = document.getElementById('guy-left-aux');
const guyRightMain = document.getElementById('guy-right-main');
const guyRightAux = document.getElementById('guy-right-aux');
const ropeCapLeft = document.getElementById('rope-cap-left');
const ropeCapRight = document.getElementById('rope-cap-right');
const angleSweep = document.getElementById('angle-sweep');
const angleLabelGroup = document.getElementById('angle-label-group');
const angleArcLabel = document.getElementById('angle-arc-label');
const dustPuffs = document.getElementById('dust-puffs');
const sunColumn = document.getElementById('sun-column');
const plumbBadge = document.getElementById('plumb-badge');
const elevMarker = document.getElementById('elev-marker');

const roAngle = document.getElementById('ro-angle');
const roStrain = document.getElementById('ro-strain');
const roGuys = document.getElementById('ro-guys');
const phaseCaption = document.getElementById('phase-caption');
const progressFill = document.getElementById('progress-fill');

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// Quadratic catenary helper
function catenary(a, b, sag) {
  const mx = (a.x + b.x) * 0.5;
  const my = (a.y + b.y) * 0.5 + sag;
  return `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
}

// Compute point in world coordinates along obelisk shaft (local y is negative up)
function shaftPoint(rotDeg, localX, localY) {
  const r = (rotDeg * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return {
    x: PIVOT.x + localX * c - localY * s,
    y: PIVOT.y + localX * s + localY * c,
  };
}

function render(p) {
  // Smooth S-curve hoist so it breaks free cleanly, sweeps dramatically mid-scroll, seats plumb
  const liftEase = smooth(0.02, 0.94, p);
  const rotDeg = lerp(-86, 0, liftEase); // -86° = lying 4° off flat; 0° = dead vertical
  const elevDeg = 90 + rotDeg; // 4° -> 90°

  obelisk.setAttribute('transform', `translate(${PIVOT.x}, ${PIVOT.y}) rotate(${rotDeg.toFixed(2)})`);

  // Lifting collar & secondary guide band attachment points
  const collar = shaftPoint(rotDeg, -1, -258);
  const midBand = shaftPoint(rotDeg, 0, -150);
  const apex = shaftPoint(rotDeg, -1, -356);

  // Main multi-part block & tackle lines
  sling1.setAttribute('x1', String(CROWN.x - 10));
  sling1.setAttribute('y1', String(CROWN.y));
  sling1.setAttribute('x2', collar.x.toFixed(1));
  sling1.setAttribute('y2', collar.y.toFixed(1));

  sling2.setAttribute('x1', String(CROWN.x));
  sling2.setAttribute('y1', String(CROWN.y));
  sling2.setAttribute('x2', collar.x.toFixed(1));
  sling2.setAttribute('y2', collar.y.toFixed(1));

  sling3.setAttribute('x1', String(CROWN.x + 10));
  sling3.setAttribute('y1', String(CROWN.y));
  sling3.setAttribute('x2', collar.x.toFixed(1));
  sling3.setAttribute('y2', collar.y.toFixed(1));

  slingGuide.setAttribute('x1', String(CROWN.x));
  slingGuide.setAttribute('y1', String(CROWN.y));
  slingGuide.setAttribute('x2', midBand.x.toFixed(1));
  slingGuide.setAttribute('y2', midBand.y.toFixed(1));

  // Physical tension curve: low at rest, peaks dramatically around 48% lift, eases cleanly to 0 t once seated
  const tension = Math.sin(clamp01(p * 1.05) * Math.PI);
  const strainTons = p >= 0.99 ? 0 : Math.round(lerp(18, 196, tension) * (1 - smooth(0.86, 0.99, p)));

  // Color shifts from weathered hemp to strained vermilion-copper during peak haul
  const rCol = Math.round(lerp(95, 184, tension));
  const gCol = Math.round(lerp(81, 66, tension));
  const bCol = Math.round(lerp(64, 40, tension));
  const ropeColor = `rgb(${rCol}, ${gCol}, ${bCol})`;

  sling1.setAttribute('stroke', ropeColor);
  sling2.setAttribute('stroke', ropeColor);
  sling3.setAttribute('stroke', ropeColor);

  // Back-stay guys tighten from deep slack catenaries -> ruler straight under load -> slightly relaxed
  const slackLeft = lerp(88, 2, tension) + smooth(0.9, 1.0, p) * 14;
  const slackRight = lerp(74, 2, tension) + smooth(0.9, 1.0, p) * 12;

  guyLeftMain.setAttribute('d', catenary({ x: CROWN.x - 16, y: CROWN.y - 12 }, ANCHOR_L, slackLeft));
  guyLeftAux.setAttribute('d', catenary({ x: CROWN.x - 16, y: CROWN.y - 12 }, { x: ANCHOR_L.x + 28, y: ANCHOR_L.y + 8 }, slackLeft * 0.72));
  guyRightMain.setAttribute('d', catenary({ x: CROWN.x + 16, y: CROWN.y - 12 }, ANCHOR_R, slackRight));
  guyRightAux.setAttribute('d', catenary({ x: CROWN.x + 16, y: CROWN.y - 12 }, { x: ANCHOR_R.x - 28, y: ANCHOR_R.y + 8 }, slackRight * 0.72));

  guyLeftMain.setAttribute('stroke', ropeColor);
  guyRightMain.setAttribute('stroke', ropeColor);

  // Capstan hauling ropes pull taut to the derrick base / mid-shaft
  const capSag = lerp(42, 3, tension) + smooth(0.9, 1.0, p) * 18;
  ropeCapLeft.setAttribute('d', catenary(CAP_L, { x: 542, y: 404 }, capSag));
  ropeCapRight.setAttribute('d', catenary(CAP_R, { x: 786, y: 368 }, capSag));
  ropeCapLeft.setAttribute('stroke', ropeColor);
  ropeCapRight.setAttribute('stroke', ropeColor);

  // Rotate crown pulley sheave & capstan sweep bars proportionally to rope hauled in
  crownSheave.setAttribute('transform', `translate(${CROWN.x}, ${CROWN.y}) rotate(${(p * 420).toFixed(1)})`);
  const barSquash = Math.cos(p * Math.PI * 5);
  capBarsLeft.setAttribute('transform', `translate(0, -40) scale(${barSquash.toFixed(3)}, 1)`);
  capBarsRight.setAttribute('transform', `translate(0, -40) scale(${Math.cos(p * Math.PI * 5 + 0.8).toFixed(3)}, 1)`);

  // Ground shadow compresses underneath the plinth as monolith stands upright
  obeliskShadow.setAttribute('cx', lerp(500, 676, liftEase).toFixed(1));
  obeliskShadow.setAttribute('rx', lerp(188, 66, liftEase).toFixed(1));
  obeliskShadow.setAttribute('opacity', lerp(0.85, 1.0, liftEase).toFixed(2));

  // Swept elevation protractor wedge around pivot
  const R = 150;
  const endRad = ((180 + elevDeg) * Math.PI) / 180;
  const sx = PIVOT.x - R;
  const sy = PIVOT.y;
  const ex = PIVOT.x + Math.cos(endRad) * R;
  const ey = PIVOT.y + Math.sin(endRad) * R;
  angleSweep.setAttribute(
    'd',
    `M ${PIVOT.x} ${PIVOT.y} L ${sx} ${sy} A ${R} ${R} 0 0 1 ${ex.toFixed(1)} ${ey.toFixed(1)} Z`
  );
  const midRad = ((180 + Math.max(elevDeg, 16) * 0.5) * Math.PI) / 180;
  const labelR = elevDeg < 22 ? R + 16 : R - 34;
  angleLabelGroup.setAttribute(
    'transform',
    `translate(${(PIVOT.x + Math.cos(midRad) * labelR).toFixed(1)}, ${(PIVOT.y + Math.sin(midRad) * labelR).toFixed(1)})`
  );
  angleArcLabel.textContent = `${elevDeg.toFixed(0)}°`;

  // Elevation vertical marker tracks actual granite apex height
  elevMarker.setAttribute('cy', clamp01((apex.y - 152) / 356) * 356 + '');

  // Settling dust puffs & sunlit victory shaft as obelisk lands upright
  const seatT = smooth(0.86, 0.99, p);
  dustPuffs.setAttribute('opacity', (Math.sin(smooth(0.82, 1.0, p) * Math.PI) * 0.85).toFixed(2));
  dustPuffs.setAttribute('transform', `translate(0, ${lerp(6, -4, seatT).toFixed(1)})`);
  sunColumn.setAttribute('opacity', seatT.toFixed(2));
  plumbBadge.setAttribute('opacity', seatT.toFixed(2));

  // Readouts & caption
  roAngle.textContent = `${elevDeg.toFixed(1).padStart(4, '0')}°`;
  roStrain.textContent = `${strainTons} t`;
  if (p < 0.16) {
    roGuys.textContent = 'SLACK';
    phaseCaption.textContent = 'Stage 01 — Monolith seated on timber cribbing, guys slack';
  } else if (p < 0.78) {
    roGuys.textContent = 'TAUT';
    phaseCaption.textContent = 'Stage 02 — Capstans haul rope by rope as back-stays take full strain';
  } else if (p < 0.93) {
    roGuys.textContent = 'SETTLING';
    phaseCaption.textContent = 'Stage 03 — Needle nears plumb above the granite base shoe';
  } else {
    roGuys.textContent = 'SEATED';
    phaseCaption.textContent = 'Stage 04 — 220-ton monolith locked upright against the embankment';
  }

  progressFill.style.transform = `scaleX(${clamp01(p).toFixed(4)})`;
}

// Initial state
render(0);

const proxy = { p: 0 };
const mm = gsap.matchMedia();

mm.add('(prefers-reduced-motion: no-preference)', () => {
  const tween = gsap.to(proxy, {
    p: 1,
    ease: 'none',
    onUpdate: () => render(proxy.p),
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.65,
      invalidateOnRefresh: true,
    },
  });
  return () => {
    tween.scrollTrigger?.kill();
    tween.kill();
  };
});

mm.add('(prefers-reduced-motion: reduce)', () => {
  const st = ScrollTrigger.create({
    trigger: '#track',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => render(self.progress),
  });
  render(0.5);
  return () => st.kill();
});
