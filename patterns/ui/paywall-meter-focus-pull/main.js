import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const articleSurface = document.getElementById('articleSurface');
const scrim = document.getElementById('scrim');
const paywallCard = document.getElementById('paywallCard');
const meterLabel = document.getElementById('meterLabel');
const meterFill = document.getElementById('meterFill');
const accessBadge = document.getElementById('accessBadge');
const badgeText = document.getElementById('badgeText');
const unlockStrip = document.getElementById('unlockStrip');

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function render(t) {
  // Phase A (0 -> 0.52): Article blurs, meter drains 5 -> 1, scrim & card rise
  // Phase B (0.52 -> 1.0): Subscribe focus-pulls sharp, card exits, meter resets emerald & article scrolls into Section II
  const blurIn = smoothstep(0.06, 0.46, t);
  const focusPull = smoothstep(0.56, 0.86, t);
  const closeAmount = blurIn * (1 - focusPull);

  const blurPx = closeAmount * 5.2;
  const scale = 1 + closeAmount * 0.015;
  const articleOpacity = 1 - closeAmount * 0.2;

  const shiftIn = smoothstep(0.58, 0.96, t);
  const articleY = -shiftIn * 268;

  articleSurface.style.filter = blurPx > 0.05 ? `blur(${blurPx.toFixed(2)}px)` : 'none';
  articleSurface.style.transform = `translate3d(0, ${articleY.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
  articleSurface.style.opacity = articleOpacity.toFixed(3);

  // Rising scrim
  const scrimY = (1 - closeAmount) * 34;
  scrim.style.opacity = (closeAmount * 0.96).toFixed(3);
  scrim.style.transform = `translate3d(0, ${scrimY.toFixed(1)}%, 0)`;

  // Floating paywall card
  const cardIn = smoothstep(0.16, 0.46, t);
  const cardOut = smoothstep(0.56, 0.78, t);
  const cardVis = cardIn * (1 - cardOut);
  const cardY = (1 - cardIn) * 72 + cardOut * -24;
  paywallCard.style.opacity = cardVis.toFixed(3);
  paywallCard.style.transform = `translate(-50%, ${cardY.toFixed(1)}px)`;

  // Unlocked emerald top strip
  const stripVis = smoothstep(0.72, 0.92, t);
  unlockStrip.style.height = `${(stripVis * 34).toFixed(1)}px`;
  unlockStrip.style.opacity = stripVis.toFixed(3);

  // Free meter readout & bar
  if (t < 0.68) {
    const drain = smoothstep(0.05, 0.46, t);
    const fillPct = 100 - drain * 80; // 100% -> 20%
    const remaining = Math.max(1, Math.round(5 - drain * 4));
    meterFill.style.width = `${fillPct.toFixed(1)}%`;

    if (remaining <= 2) {
      meterFill.style.background = '#b83227';
      meterLabel.textContent = `${remaining} of 5 free left`;
      meterLabel.style.color = '#b83227';
      accessBadge.className = 'access-badge is-low';
      badgeText.textContent = 'Low Meter';
    } else {
      meterFill.style.background = '#191715';
      meterLabel.textContent = `${remaining} of 5 free reads`;
      meterLabel.style.color = '#191715';
      accessBadge.className = 'access-badge';
      badgeText.textContent = 'Free Meter';
    }
  } else {
    const refill = smoothstep(0.68, 0.9, t);
    const fillPct = 20 + refill * 80;
    meterFill.style.width = `${fillPct.toFixed(1)}%`;
    meterFill.style.background = '#176b47';
    meterLabel.textContent = refill > 0.65 ? 'Unlimited access' : 'Activating plan…';
    meterLabel.style.color = '#176b47';
    accessBadge.className = 'access-badge is-sub';
    badgeText.textContent = 'Subscribed';
  }
}

const proxy = { t: 0 };
const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

render(0);

if (prefersReduced) {
  proxy.t = 1;
  render(1);
} else {
  gsap.to(proxy, {
    t: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
    },
    onUpdate: () => render(proxy.t),
  });
}
