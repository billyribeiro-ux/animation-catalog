/**
 * Scroll-scrubbed vocal-tract morph. Every moving part of a sagittal head section — tongue,
 * jaw, lips, velum — is redrawn each frame from a handful of parameters; scroll interpolates
 * those parameters between three postures (rest, open ah, rounded oo) and the figure follows.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the figure lags behind the scroll
const HOLD_IN = 0.1; // progress where the first morph begins
const AH_AT = 0.4; // progress where open ah is fully held
const AH_HOLD = 0.6; // progress where the second morph begins
const OO_AT = 0.9; // progress where rounded oo has settled
// ---------------------------------------------------------------------------------------------

// Anatomy, in the SVG's own user units. The jaw swings about PIVOT; the cut line (CUT_F to
// CUT_B) is the mouth floor the tongue rides on, so the tongue never crosses the jaw piece.
const PIVOT = [452, 348];
const CUT_F = [252, 384];
const CUT_B = [470, 390];
const VOWELS = {
  rest: { jaw: 0, ap: 3, prot: 0.12, hx: 368, lift: 10, tipX: 258, tipLift: 16, vel: 352 },
  ah: { jaw: -14, ap: 6, prot: 0, hx: 374, lift: 16, tipX: 268, tipLift: 10, vel: 306 },
  oo: { jaw: -1.5, ap: 8, prot: 1, hx: 382, lift: 48, tipX: 264, tipLift: 34, vel: 306 },
};

const $ = (s) => document.querySelector(s);
const jawG = $('#jaw');
const wedge = $('#wedge');
const tongue = $('#tongue');
const lipUp = $('#lipUp');
const lipLo = $('#lipLo');
const velumOut = $('#velumOut');
const velumIn = $('#velumIn');
const ldLips = $('#ldLips');
const ldTongue = $('#ldTongue');
const ldVelum = $('#ldVelum');
const dtLips = $('#dtLips');
const dtTongue = $('#dtTongue');
const dtVelum = $('#dtVelum');
const voxRest = $('[data-vox="rest"]');
const voxAh = $('[data-vox="ah"]');
const voxOo = $('[data-vox="oo"]');
const railNum = $('[data-readout]');
const railFill = $('[data-fill]');

const smooth = (u) => u * u * (3 - 2 * u);
const ramp = (p, a, b) => Math.max(0, Math.min(1, (p - a) / (b - a)));

function posture(p) {
  let from = VOWELS.rest;
  let to = null;
  let u = 0;
  if (p >= HOLD_IN && p < AH_AT) {
    to = VOWELS.ah;
    u = smooth((p - HOLD_IN) / (AH_AT - HOLD_IN));
  } else if (p >= AH_AT && p < AH_HOLD) {
    from = VOWELS.ah;
  } else if (p >= AH_HOLD && p < OO_AT) {
    from = VOWELS.ah;
    to = VOWELS.oo;
    u = smooth((p - AH_HOLD) / (OO_AT - AH_HOLD));
  } else if (p >= OO_AT) {
    from = VOWELS.oo;
  }
  const v = (k) => (to ? from[k] + (to[k] - from[k]) * u : from[k]);
  return { jaw: v('jaw'), ap: v('ap'), prot: v('prot'), hx: v('hx'), lift: v('lift'), tipX: v('tipX'), tipLift: v('tipLift'), vel: v('vel') };
}

const rot = (x, y, deg) => {
  const r = (deg * Math.PI) / 180;
  const dx = x - PIVOT[0];
  const dy = y - PIVOT[1];
  return [PIVOT[0] + dx * Math.cos(r) - dy * Math.sin(r), PIVOT[1] + dx * Math.sin(r) + dy * Math.cos(r)];
};

function upperLip(ap, prot) {
  const bx = 229;
  const by = 326 - ap * 0.35;
  const ex = 214 - 16 * prot;
  const ey = 341 - ap * 0.35 - 4 * prot;
  const ix = 232 - 10 * prot;
  const iy = 350 - ap * 0.25;
  return `M ${bx} ${by} Q ${ex - 4} ${by + 8} ${ex} ${ey} Q ${ix - 2} ${ey + 10} ${ix} ${iy} L 245 ${351 - ap * 0.25} Q ${bx + 9} ${by + 15} ${bx} ${by} Z`;
}

function lowerLip(ap, prot) {
  const ex = 215 - 16 * prot;
  const ey = 356 + ap * 0.3 + 4 * prot;
  const ix = 232 - 10 * prot;
  const iy = 368 + ap * 0.25;
  return `M 246 380 Q ${ex + 6} 374 ${ex} ${ey} Q ${ix - 2} ${ey + 8} ${ix} ${iy} L 250 394 Q 252 390 246 380 Z`;
}

function draw(p) {
  const s = posture(p);
  const rf = rot(CUT_F[0], CUT_F[1], s.jaw);
  const rb = rot(CUT_B[0], CUT_B[1], s.jaw);
  const edgeAt = (x) => rf[1] + ((rb[1] - rf[1]) * (x - rf[0])) / (rb[0] - rf[0]);
  const hy = edgeAt(s.hx) - s.lift; // tongue hump apex
  const ty = edgeAt(s.tipX) - s.tipLift; // tongue tip

  jawG.setAttribute('transform', `rotate(${s.jaw} ${PIVOT[0]} ${PIVOT[1]})`);
  wedge.setAttribute('d', `M ${CUT_F[0]} ${CUT_F[1]} L ${CUT_B[0]} ${CUT_B[1]} L ${rb[0].toFixed(1)} ${rb[1].toFixed(1)} L ${rf[0].toFixed(1)} ${rf[1].toFixed(1)} Z`);
  tongue.setAttribute(
    'd',
    `M ${s.tipX.toFixed(1)} ${ty.toFixed(1)}` +
      ` C ${(s.tipX + 22).toFixed(1)} ${(ty - 34).toFixed(1)} ${(s.hx - 75).toFixed(1)} ${(hy - 2).toFixed(1)} ${s.hx.toFixed(1)} ${hy.toFixed(1)}` +
      ` C ${(s.hx + 42).toFixed(1)} ${(hy + 8).toFixed(1)} 414 404 424 412` +
      ` L 430 448` +
      ` C 398 462 330 ${(edgeAt(330) + 10).toFixed(1)} ${(s.tipX + 4).toFixed(1)} ${(ty + 16).toFixed(1)} Z`
  );
  lipUp.setAttribute('d', upperLip(s.ap, s.prot));
  lipLo.setAttribute('d', lowerLip(s.ap, s.prot));
  const vel = `M 396 299 C 420 299 436 ${(s.vel - 5).toFixed(1)} 450 ${s.vel.toFixed(1)}`;
  velumOut.setAttribute('d', vel);
  velumIn.setAttribute('d', vel);

  const lx = 214 - 16 * s.prot;
  const ly = 341 - s.ap * 0.35 - 4 * s.prot;
  ldLips.setAttribute('points', `150 262 168 296 ${(lx - 6).toFixed(1)} ${(ly + 4).toFixed(1)}`);
  dtLips.setAttribute('cx', (lx - 6).toFixed(1));
  dtLips.setAttribute('cy', (ly + 4).toFixed(1));
  ldTongue.setAttribute('points', `528 182 470 240 ${(s.hx + 4).toFixed(1)} ${(hy - 5).toFixed(1)}`);
  dtTongue.setAttribute('cx', (s.hx + 4).toFixed(1));
  dtTongue.setAttribute('cy', (hy - 5).toFixed(1));
  ldVelum.setAttribute('points', `542 296 500 ${(s.vel - 8).toFixed(1)} 452 ${s.vel.toFixed(1)}`);
  dtVelum.setAttribute('cx', '452');
  dtVelum.setAttribute('cy', s.vel.toFixed(1));

  voxRest.style.opacity = String(1 - ramp(p, 0.16, 0.26));
  voxAh.style.opacity = String(ramp(p, 0.28, 0.38) * (1 - ramp(p, 0.62, 0.72)));
  voxOo.style.opacity = String(ramp(p, 0.78, 0.88));
}

// Progress lives on a plain object so the scrubbed timeline renders it; the drawing reads it
// from the timeline's own onUpdate, so it always matches what was rendered.
const state = { p: 0 };
const tl = gsap.timeline({
  defaults: { duration: 1 },
  onUpdate() {
    draw(state.p);
  },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      railNum.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(railFill, { scaleX: self.progress });
    },
  },
});
tl.to(state, { p: 1, ease: 'none', duration: 1 }, 0);
draw(0);
