/**
 * Card deck deal fan: five stacked portfolio cards deal outward from a neat center stack into a
 * wide horizontal arc fan scrubbed by scroll.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the dealt fan lags behind scroll
const MAX_FAN_ANGLE = 12; // outer card tilt in degrees at full spread
const ARC_DROP = 44; // vertical drop in px for outermost cards
const SPREAD_RATIO = 0.178; // per-card horizontal offset as fraction of viewport width
// ---------------------------------------------------------------------------------------------

const cards = gsap.utils.toArray('[data-card]');
const stateLabel = document.querySelector('[data-state]');
const fill = document.querySelector('[data-fill]');

const mid = (cards.length - 1) / 2;
const deal = { progress: 0 };

function easeInOutQuad(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function layout(p) {
  const stepX = Math.min(238, window.innerWidth * SPREAD_RATIO);

  cards.forEach((card, index) => {
    const offset = index - mid; // -2, -1, 0, +1, +2
    const absNorm = Math.abs(offset) / mid; // 0..1

    // Slight outer-first stagger while keeping 50% scroll clearly mid-fan.
    const delay = (1 - absNorm) * 0.1;
    const local = Math.max(0, Math.min(1, (p - delay) / (1 - delay)));
    const t = easeInOutQuad(local);

    const stackX = offset * 6;
    const stackY = (cards.length - 1 - index) * -3.5 + Math.abs(offset) * 3;
    const stackRot = offset * 1.8;

    const fanX = offset * stepX;
    const fanY = absNorm * absNorm * ARC_DROP - 10;
    const fanRot = (offset / mid) * MAX_FAN_ANGLE;

    const x = stackX + (fanX - stackX) * t;
    const y = stackY + (fanY - stackY) * t;
    const rotation = stackRot + (fanRot - stackRot) * t;
    const scale = 0.94 + 0.06 * (1 - absNorm * (1 - t));

    gsap.set(card, { x, y, rotation, scale });
  });

  const pct = Math.round(p * 100);
  const phase = pct < 12 ? 'STACKED' : pct > 88 ? 'FANNED' : 'DEALING';
  stateLabel.textContent = `${phase} · ${String(pct).padStart(3, '0')}%`;
  gsap.set(fill, { scaleX: p });
}

layout(0);

const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

tl.to(deal, {
  progress: 1,
  onUpdate: () => layout(deal.progress),
});

window.addEventListener('resize', () => layout(deal.progress));
