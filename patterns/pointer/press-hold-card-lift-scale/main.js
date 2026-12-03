/**
 * Press-and-hold card lift & scale: pressing and holding any print card elevates it above a
 * dimming, blurring backdrop scrim while sibling cards and chrome recede smoothly out of focus.
 * Releasing the pointer springs everything cleanly back to the resting gallery grid.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const HOLD_SCALE = 1.24; // peak inspection scale while card is pressed and held
const HOLD_LIFT_Y = -28; // peak vertical elevation offset in pixels during hold
const BACKDROP_BLUR = 16; // maximum blur radius in pixels on surrounding gallery chrome
const HOLD_DURATION = 3.2; // seconds to progress from initial press lift to deep focus lock
const RELEASE_DURATION = 0.42; // seconds to settle back after pointer release
// ---------------------------------------------------------------------------------------------

const cards = [...document.querySelectorAll('[data-card]')];
const blurChrome = [...document.querySelectorAll('[data-blur-layer]')];
const scrim = document.querySelector('[data-scrim]');
const statusEl = document.querySelector('[data-status]');

const RING_CIRCUMFERENCE = 88;
let activeCard = null;
let holdTween = null;
const holdState = { progress: 0 };

function applyHoldProgress(card, p) {
  const easeScale = 1 + (HOLD_SCALE - 1) * p;
  const liftY = HOLD_LIFT_Y * p;
  const shadowBlur = 28 + p * 74;
  const shadowY = 12 + p * 40;
  const shadowAlpha = 0.08 + p * 0.36;

  gsap.set(card, {
    scale: easeScale,
    y: liftY,
    boxShadow: `0 ${shadowY.toFixed(1)}px ${shadowBlur.toFixed(1)}px rgba(15, 13, 10, ${shadowAlpha.toFixed(2)})`,
  });

  const ring = card.querySelector('[data-ring]');
  const arc = card.querySelector('[data-ring-arc]');
  const pill = card.querySelector('[data-pill]');
  const strip = card.querySelector('[data-strip]');

  const locked = p >= 0.92;
  gsap.set(ring, { opacity: Math.min(1, p * 2.4), scale: 0.8 + p * 0.25 });
  arc.setAttribute('stroke-dashoffset', (RING_CIRCUMFERENCE * (1 - p)).toFixed(1));
  arc.setAttribute('stroke', locked ? '#ff6a33' : '#f5f2ec');
  gsap.set(pill, { opacity: Math.min(1, p * 2.0), y: 8 * (1 - p) });
  pill.textContent = locked ? 'FOCUS LOCKED · 100%' : `HOLDING · ${Math.round(p * 100)}%`;
  pill.style.background = locked ? '#d9481e' : 'rgba(245, 242, 236, 0.94)';
  pill.style.color = locked ? '#ffffff' : '#171614';
  gsap.set(strip, { opacity: 0.32 + p * 0.68 });

  // Dim and blur the full-screen scrim plus every sibling card and editorial header/footer
  const blurPx = BACKDROP_BLUR * p;
  scrim.style.opacity = p.toFixed(3);
  scrim.style.backdropFilter = `blur(${(blurPx * 0.65).toFixed(1)}px)`;
  scrim.style.webkitBackdropFilter = `blur(${(blurPx * 0.65).toFixed(1)}px)`;

  const bgFilter = blurPx > 0.1 ? `blur(${blurPx.toFixed(1)}px)` : 'none';
  const siblingScale = 1 - p * 0.06;
  const siblingOpacity = 1 - p * 0.36;

  cards.forEach((other) => {
    if (other === card) return;
    other.style.filter = bgFilter;
    gsap.set(other, { scale: siblingScale, opacity: siblingOpacity });
  });
  blurChrome.forEach((el) => {
    el.style.filter = bgFilter;
    el.style.opacity = (1 - p * 0.32).toFixed(3);
  });

  if (p > 0.04) {
    statusEl.textContent = `INSPECTING · ${Math.round(p * 100)}% FOCUS`;
  } else {
    statusEl.textContent = 'RESTING · 3 PLATES VISIBLE';
  }
}

function startHold(card) {
  if (holdTween) holdTween.kill();
  if (activeCard && activeCard !== card) {
    activeCard.classList.remove('is-held');
    applyHoldProgress(activeCard, 0);
  }
  activeCard = card;
  card.classList.add('is-held');

  // Immediate tactile response on press followed by a smooth deep-focus climb while held
  holdTween = gsap.timeline({
    onUpdate() {
      applyHoldProgress(card, holdState.progress);
    },
  });
  if (holdState.progress < 0.25) {
    holdTween.to(holdState, { progress: 0.25, duration: 0.24, ease: 'power2.out' });
  }
  holdTween.to(holdState, {
    progress: 1,
    duration: Math.max(0.3, HOLD_DURATION * (1 - Math.max(holdState.progress, 0.25))),
    ease: 'none',
  });
}

function endHold() {
  if (!activeCard) return;
  const card = activeCard;
  if (holdTween) holdTween.kill();

  holdTween = gsap.to(holdState, {
    progress: 0,
    duration: Math.max(0.18, RELEASE_DURATION * holdState.progress),
    ease: 'power3.out',
    onUpdate() {
      applyHoldProgress(card, holdState.progress);
    },
    onComplete() {
      card.classList.remove('is-held');
      if (activeCard === card) activeCard = null;
    },
  });
}

cards.forEach((card) => {
  card.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    startHold(card);
  });
});

window.addEventListener('pointerup', endHold);
window.addEventListener('pointercancel', endHold);
window.addEventListener('blur', endHold);
