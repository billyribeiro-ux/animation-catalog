import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const GAVEL_OPEN_DEG = 22;
const GAVEL_COCKED_DEG = 52;
const GAVEL_STRIKE_DEG = 0;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const els = {
  pill0: document.getElementById('pill0'),
  pill1: document.getElementById('pill1'),
  pill2: document.getElementById('pill2'),
  lotId: document.getElementById('lotId'),
  lotSub: document.getElementById('lotSub'),
  prevBid2: document.getElementById('prevBid2'),
  prevBid1: document.getElementById('prevBid1'),
  activeBid: document.getElementById('activeBid'),
  chalkRule: document.getElementById('chalkRule'),
  bidNote: document.getElementById('bidNote'),
  receiptChip: document.getElementById('receiptChip'),
  plate14: document.getElementById('plate14'),
  plate15: document.getElementById('plate15'),
  gavelGroup: document.getElementById('gavelGroup'),
  swingArc: document.getElementById('swingArc'),
  shockRings: document.getElementById('shockRings'),
  soldStamp: document.getElementById('soldStamp'),
  warningBadge: document.getElementById('warningBadge'),
  railProgress: document.getElementById('railProgress'),
  paddles: {
    104: document.getElementById('pad104'),
    118: document.getElementById('pad118'),
    207: document.getElementById('pad207'),
    219: document.getElementById('pad219'),
    312: document.getElementById('pad312'),
  },
  canvas: document.getElementById('dustCanvas'),
};

const ctx = els.canvas.getContext('2d');
let cw = 1280;
let ch = 720;

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  cw = window.innerWidth;
  ch = window.innerHeight;
  els.canvas.width = Math.round(cw * dpr);
  els.canvas.height = Math.round(ch * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// Pre-baked chalk dust mote sprite
const moteSprite = document.createElement('canvas');
moteSprite.width = 48;
moteSprite.height = 48;
{
  const mctx = moteSprite.getContext('2d');
  const g = mctx.createRadialGradient(24, 24, 2, 24, 24, 22);
  g.addColorStop(0, 'rgba(245, 239, 224, 0.85)');
  g.addColorStop(0.55, 'rgba(224, 210, 178, 0.35)');
  g.addColorStop(1, 'rgba(224, 210, 178, 0)');
  mctx.fillStyle = g;
  mctx.fillRect(0, 0, 48, 48);
}

// Deterministic chalk dust particles erupting from the sounding block on hammer strike
const dustSeeds = Array.from({ length: 34 }, (_, i) => {
  const angle = -Math.PI + ((i + 0.5) / 34) * Math.PI;
  return {
    vx: Math.cos(angle) * (60 + ((i * 47) % 165)),
    vy: Math.sin(angle) * (28 + ((i * 31) % 92)) - 14,
    size: 12 + ((i * 19) % 28),
    alpha: 0.35 + ((i * 13) % 45) / 100,
  };
});

function drawDust(p) {
  ctx.clearRect(0, 0, cw, ch);
  const strike = gsap.utils.clamp(0, 1, (p - 0.72) / 0.28);
  if (strike <= 0.01) return;

  // Approximate sounding block impact origin in viewport coordinates
  const ox = cw * 0.71;
  const oy = ch * 0.52;

  for (let i = 0; i < dustSeeds.length; i++) {
    const s = dustSeeds[i];
    const t = Math.pow(strike, 0.65);
    const x = ox + s.vx * t * (cw / 1280);
    const y = oy + (s.vy * t + 36 * strike * strike) * (ch / 720);
    const sz = s.size * (0.65 + strike * 1.15);
    ctx.globalAlpha = s.alpha * (1 - strike * 0.38);
    ctx.drawImage(moteSprite, x - sz * 0.5, y - sz * 0.5, sz, sz);
  }
  ctx.globalAlpha = 1;
}

function setActivePill(idx) {
  els.pill0.classList.toggle('active', idx === 0);
  els.pill1.classList.toggle('active', idx === 1);
  els.pill2.classList.toggle('active', idx === 2);
}

function setPaddle(el, liftY, rot, isActive, isWinner) {
  gsap.set(el, { y: liftY, rotation: rot });
  el.classList.toggle('active', isActive);
  el.classList.toggle('winner', isWinner);
}

const state = { p: 0 };

function applyProgress(p) {
  state.p = p;
  const clamped = gsap.utils.clamp(0, 1, p);
  gsap.set(els.railProgress, { scaleX: clamped });

  // Phase 1 (0..0.34): Opening bids on Lot 14
  // Phase 2 (0.34..0.72): Escalation, hesitation, gavel cocked high
  // Phase 3 (0.72..1.0): Impact, SOLD stamp, Lot 15 astrolabe unveiled
  let gavelDeg;
  if (clamped < 0.62) {
    const u = clamped / 0.62;
    gavelDeg = GAVEL_OPEN_DEG + (GAVEL_COCKED_DEG - GAVEL_OPEN_DEG) * (u * u * (3 - 2 * u));
  } else if (clamped < 0.78) {
    const u = (clamped - 0.62) / 0.16;
    gavelDeg = GAVEL_COCKED_DEG + (GAVEL_STRIKE_DEG - GAVEL_COCKED_DEG) * (u * u * u);
  } else {
    gavelDeg = GAVEL_STRIKE_DEG;
  }
  gsap.set(els.gavelGroup, { rotation: gavelDeg, svgOrigin: '0 0' });

  // Tension arc & Fair Warning badge peak around mid (0.42..0.64)
  const tension =
    clamped > 0.25 && clamped < 0.74
      ? Math.sin(((clamped - 0.25) / 0.49) * Math.PI)
      : 0;
  gsap.set(els.swingArc, { opacity: tension * 0.85 });
  gsap.set(els.warningBadge, { opacity: tension, y: (1 - tension) * -8 });

  // Impact rings, SOLD stamp & dust burst after hammer hits (0.74..1.0)
  const hit = gsap.utils.clamp(0, 1, (clamped - 0.74) / 0.18);
  gsap.set(els.shockRings, { opacity: hit, scale: 0.45 + hit * 0.62, svgOrigin: '0 0' });
  gsap.set(els.soldStamp, { opacity: hit, scale: 1.25 - hit * 0.25, svgOrigin: '0 0' });
  gsap.set(els.receiptChip, { opacity: hit });

  // Specimen plate cabinet slides from Lot 14 Chronometer -> Lot 15 Astrolabe
  const slideP = gsap.utils.clamp(0, 1, (clamped - 0.72) / 0.22);
  const easedSlide = slideP * slideP * (3 - 2 * slideP);
  gsap.set(els.plate14, { xPercent: -108 * easedSlide, opacity: 1 - easedSlide * 0.85 });
  gsap.set(els.plate15, { xPercent: 108 * (1 - easedSlide), opacity: 0.15 + easedSlide * 0.85 });

  // Chalkboard copy & numeric bid progression
  if (clamped < 0.34) {
    setActivePill(0);
    els.lotId.textContent = 'LOT 14';
    els.lotSub.textContent = 'Marine Chronometer · 1892';
    els.prevBid2.textContent = '£2,800';
    els.prevBid1.textContent = '£3,600';
    els.activeBid.textContent = '£4,200';
    els.bidNote.textContent = 'Paddle 118 opens the floor with a quiet bid on the brass chronometer.';
    gsap.set(els.chalkRule, { scaleX: 0.42 });

    setPaddle(els.paddles[104], 14, -4, false, false);
    setPaddle(els.paddles[118], -18, 2, true, false);
    setPaddle(els.paddles[207], 16, 3, false, false);
    setPaddle(els.paddles[219], 20, -2, false, false);
    setPaddle(els.paddles[312], 14, 4, false, false);
  } else if (clamped < 0.74) {
    setActivePill(1);
    const steps = ['£6,800', '£9,400', '£11,800'];
    const idx = Math.min(2, Math.floor(((clamped - 0.34) / 0.4) * 3));
    els.lotId.textContent = 'LOT 14 · FINAL';
    els.lotSub.textContent = 'Floor duel';
    els.prevBid2.textContent = idx === 0 ? '£4,200' : '£6,800';
    els.prevBid1.textContent = idx === 0 ? '£5,500' : idx === 1 ? '£7,900' : '£9,400';
    els.activeBid.textContent = steps[idx];
    els.bidNote.textContent = 'Paddles 207 and 312 hesitate as the hammer pauses high above the block.';
    gsap.set(els.chalkRule, { scaleX: 0.88 });

    setPaddle(els.paddles[104], 18, -3, false, false);
    setPaddle(els.paddles[118], 12, -2, false, false);
    setPaddle(els.paddles[207], -24, -5, true, false);
    setPaddle(els.paddles[219], -4, 3, false, false);
    setPaddle(els.paddles[312], -26, 6, true, false);
  } else {
    setActivePill(2);
    els.lotId.textContent = 'LOT 15 · OPEN';
    els.lotSub.textContent = 'Astrolabe · 1784';
    els.prevBid2.textContent = 'Reserve £6,000';
    els.prevBid1.textContent = 'Lot 14 closed · £14,500';
    els.activeBid.textContent = '£8,500';
    els.bidNote.textContent = 'Gavel down to paddle 312 — next chapter opens immediately onto the astrolabe.';
    gsap.set(els.chalkRule, { scaleX: 1 });

    setPaddle(els.paddles[104], 16, -2, false, false);
    setPaddle(els.paddles[118], 16, 0, false, false);
    setPaddle(els.paddles[207], 14, -2, false, false);
    setPaddle(els.paddles[219], 18, 2, false, false);
    setPaddle(els.paddles[312], -22, 0, false, true);
  }

  drawDust(clamped);
}

resizeCanvas();
window.addEventListener('resize', () => {
  resizeCanvas();
  applyProgress(state.p);
});

if (reducedMotion) {
  applyProgress(1);
} else {
  applyProgress(0);
  const proxy = { p: 0 };
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    onUpdate: () => applyProgress(proxy.p),
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  });
}
