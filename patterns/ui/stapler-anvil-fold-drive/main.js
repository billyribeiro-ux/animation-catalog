import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const track = document.getElementById('track');
const armPivot = document.getElementById('armPivot');
const railPivot = document.getElementById('railPivot');
const stapleStrip = document.getElementById('stapleStrip');
const pusherBlock = document.getElementById('pusherBlock');
const activeStaple = document.getElementById('activeStaple');
const activeStaplePath = document.getElementById('activeStaplePath');
const receiptStack = document.getElementById('receiptStack');
const topCrown = document.getElementById('topCrown');
const impactRing = document.getElementById('impactRing');
const shiftCallout = document.getElementById('shiftCallout');
const specks = document.getElementById('specks');
const spEls = ['sp1', 'sp2', 'sp3', 'sp4'].map((id) => document.getElementById(id));

// Loupe elements
const lCrown = document.getElementById('lCrown');
const lCrownHi = document.getElementById('lCrownHi');
const lLegLeft = document.getElementById('lLegLeft');
const lLegRight = document.getElementById('lLegRight');
const loupePaper = document.getElementById('loupePaper');
const loupeStateText = document.getElementById('loupeStateText');
const foldArrows = document.getElementById('foldArrows');
const clinchBadge = document.getElementById('clinchBadge');

// HUD elements
const hudPhase = document.getElementById('hudPhase');
const hudStroke = document.getElementById('hudStroke');
const hudForce = document.getElementById('hudForce');
const hudStrip = document.getElementById('hudStrip');
const seg0 = document.getElementById('seg0');
const seg1 = document.getElementById('seg1');
const seg2 = document.getElementById('seg2');

const SVG_NS = 'http://www.w3.org/2000/svg';
const STRIP_COUNT = 26;
const STRIP_PITCH = 10;

// Build metallic row of staples inside the open channel
for (let i = 0; i < STRIP_COUNT; i++) {
  const rect = document.createElementNS(SVG_NS, 'rect');
  rect.setAttribute('x', String(258 + i * STRIP_PITCH));
  rect.setAttribute('y', '252');
  rect.setAttribute('width', '7.5');
  rect.setAttribute('height', '11');
  rect.setAttribute('rx', '0.8');
  rect.setAttribute('fill', i % 2 === 0 ? '#eef4f8' : '#b7c2ce');
  rect.setAttribute('stroke', '#4e5660');
  rect.setAttribute('stroke-width', '0.6');
  stapleStrip.appendChild(rect);
}

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

const KNOBS = {
  scrub: 0.6,
  raisedAngleDeg: 22,
  clinchStart: 0.62,
};

function render(p) {
  const t = clamp(p, 0, 1);

  // Upper arm angle:
  // 0.00 -> raised at 22°
  // 0.00..0.52 -> slams down to 0°
  // 0.52..0.72 -> holds firm down during anvil fold
  // 0.72..1.00 -> rebounds slightly upward to 11° revealing seated crown
  let armAngle = KNOBS.raisedAngleDeg;
  if (t <= 0.52) {
    armAngle = lerp(KNOBS.raisedAngleDeg, 0, smooth(0.02, 0.5, t));
  } else if (t <= 0.72) {
    armAngle = 0;
  } else {
    armAngle = lerp(0, 12, smooth(0.72, 1.0, t));
  }

  // Hinge rail rises modestly behind the arm on rebound
  const railAngle = lerp(4.5, 0, smooth(0.0, 0.45, t)) + lerp(0, 3.2, smooth(0.74, 1.0, t));

  armPivot.setAttribute('transform', `rotate(${armAngle.toFixed(2)}, 634, 238)`);
  railPivot.setAttribute('transform', `rotate(${railAngle.toFixed(2)}, 634, 248)`);

  // Strip advances by one full pitch as rebound clears the nose channel
  const advance = smooth(0.72, 0.96, t) * STRIP_PITCH;
  stapleStrip.setAttribute('transform', `translate(${(-advance).toFixed(2)}, 0)`);
  pusherBlock.setAttribute('transform', `translate(${(-advance).toFixed(2)}, 0)`);

  // Receipt stack shifts slightly right from strike impulse & compresses downward
  const compress = smooth(0.32, 0.52, t) * (1 - smooth(0.7, 0.94, t));
  const shiftX = lerp(0, 9.5, smooth(0.46, 0.78, t));
  receiptStack.setAttribute('transform', `translate(${shiftX.toFixed(2)}, ${(compress * 2.5).toFixed(2)})`);
  shiftCallout.setAttribute('opacity', smooth(0.66, 0.88, t).toFixed(3));

  // Main view active staple plunging through the nose into the receipt stack
  const driveT = smooth(0.14, 0.58, t);
  const crownDrop = lerp(0, 21, driveT);
  activeStaple.setAttribute('opacity', t < 0.74 ? '1' : '0');
  activeStaplePath.setAttribute(
    'd',
    `M234 ${(252 + crownDrop).toFixed(1)} L280 ${(252 + crownDrop).toFixed(1)} L280 ${(278 + crownDrop * 1.1).toFixed(1)} M234 ${(252 + crownDrop).toFixed(1)} L234 ${(278 + crownDrop * 1.1).toFixed(1)}`
  );
  topCrown.setAttribute('opacity', smooth(0.6, 0.76, t).toFixed(3));

  // Impact shock ring & tiny paper flecks right at strike
  const hitPulse = smooth(0.44, 0.54, t) * (1 - smooth(0.58, 0.76, t));
  impactRing.setAttribute('opacity', (hitPulse * 0.85).toFixed(3));
  impactRing.setAttribute('rx', lerp(12, 48, smooth(0.44, 0.76, t)).toFixed(1));
  impactRing.setAttribute('ry', lerp(4, 15, smooth(0.44, 0.76, t)).toFixed(1));

  const speckBurst = smooth(0.46, 0.78, t);
  specks.setAttribute('opacity', (smooth(0.45, 0.55, t) * (1 - smooth(0.84, 1, t))).toFixed(3));
  spEls[0].setAttribute('transform', `translate(${(-speckBurst * 26).toFixed(1)}, ${(-speckBurst * 18).toFixed(1)})`);
  spEls[1].setAttribute('transform', `translate(${(speckBurst * 22).toFixed(1)}, ${(-speckBurst * 22).toFixed(1)})`);
  spEls[2].setAttribute('transform', `translate(${(-speckBurst * 36).toFixed(1)}, ${(-speckBurst * 10).toFixed(1)})`);
  spEls[3].setAttribute('transform', `translate(${(speckBurst * 30).toFixed(1)}, ${(-speckBurst * 12).toFixed(1)})`);

  // ===== MAGNIFIED ANVIL CROSS-SECTION LOUPE =====
  // Crown descends from y=428 (armed) -> y=462 (flush against top sheet)
  const loupeDrop = smooth(0.06, 0.58, t);
  const foldT = smooth(KNOBS.clinchStart, 0.94, t);
  const crownY = lerp(426, 463, loupeDrop);
  lCrown.setAttribute('y1', crownY.toFixed(1));
  lCrown.setAttribute('y2', crownY.toFixed(1));
  lCrownHi.setAttribute('y1', (crownY - 1.5).toFixed(1));
  lCrownHi.setAttribute('y2', (crownY - 1.5).toFixed(1));

  // Paper slightly compresses under crown force
  loupePaper.setAttribute('transform', `translate(0, ${(compress * 2.4).toFixed(2)})`);

  // Straight pierce depth below crown before folding inward
  const legBottomY = lerp(452, 508, loupeDrop);
  if (foldT <= 0.01) {
    lLegLeft.setAttribute('d', `M436 ${crownY.toFixed(1)} L436 ${legBottomY.toFixed(1)}`);
    lLegRight.setAttribute('d', `M612 ${crownY.toFixed(1)} L612 ${legBottomY.toFixed(1)}`);
  } else {
    // Classic B-clinch: straight down to bottom sheet (y=500), bend smoothly inward & slightly up!
    const kneeY = 500;
    const tipLx = lerp(436, 510, foldT);
    const tipLy = lerp(510, 503, foldT);
    const ctrlLx = lerp(436, 472, foldT);
    const ctrlLy = lerp(512, 520, foldT);

    const tipRx = lerp(612, 538, foldT);
    const tipRy = lerp(510, 503, foldT);
    const ctrlRx = lerp(612, 576, foldT);
    const ctrlRy = lerp(512, 520, foldT);

    lLegLeft.setAttribute(
      'd',
      `M436 ${crownY.toFixed(1)} L436 ${kneeY} Q${ctrlLx.toFixed(1)} ${ctrlLy.toFixed(1)} ${tipLx.toFixed(1)} ${tipLy.toFixed(1)}`
    );
    lLegRight.setAttribute(
      'd',
      `M612 ${crownY.toFixed(1)} L612 ${kneeY} Q${ctrlRx.toFixed(1)} ${ctrlRy.toFixed(1)} ${tipRx.toFixed(1)} ${tipRy.toFixed(1)}`
    );
  }

  // Fold guidance arrows mid-clinch
  const arrowVis = smooth(0.56, 0.72, t) * (1 - smooth(0.88, 0.98, t));
  foldArrows.setAttribute('opacity', (arrowVis * 0.95).toFixed(3));
  clinchBadge.setAttribute('opacity', smooth(0.84, 0.96, t).toFixed(3));

  loupeStateText.textContent =
    t < 0.22 ? 'OPEN CLEARANCE' : t < 0.64 ? 'PIERCING 5 SHEETS' : t < 0.88 ? 'FOLDING LEGS' : 'CLINCH COMPLETE';

  // HUD readouts
  const forceN = Math.round(
    t < 0.56 ? lerp(0, 48, smooth(0.18, 0.56, t)) : lerp(48, 4, smooth(0.68, 1.0, t))
  );
  hudPhase.textContent = t < 0.22 ? 'Raised Press' : t < 0.66 ? 'Driving' : 'Clinched';
  hudStroke.textContent = `${Math.round(t * 100)}%`;
  hudForce.textContent = `${forceN} N ram`;
  hudStrip.textContent = t > 0.82 ? 'Strip #048 advanced' : 'Strip #047 ready';

  seg0.style.transform = `scaleX(${clamp(t / 0.34).toFixed(3)})`;
  seg1.style.transform = `scaleX(${clamp((t - 0.34) / 0.34).toFixed(3)})`;
  seg2.style.transform = `scaleX(${clamp((t - 0.68) / 0.32).toFixed(3)})`;
}

render(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

if (reduced) {
  window.addEventListener(
    'scroll',
    () => {
      const max = Math.max(1, track.offsetHeight - window.innerHeight);
      render(window.scrollY / max);
    },
    { passive: true }
  );
} else {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: track,
      start: 'top top',
      end: 'bottom bottom',
      scrub: KNOBS.scrub,
    },
    onUpdate: () => render(proxy.p),
  });
}

window.addEventListener('resize', () => ScrollTrigger.refresh());
