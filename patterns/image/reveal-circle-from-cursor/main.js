/**
 * Reveal Circle From Cursor: entering any plate anchors a circular clip-path to the exact
 * border coordinate where the cursor crossed, expanding outward to cover the farthest corner
 * and collapsing back to the exit point when the cursor leaves.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const REVEAL_DURATION = 1.95; // seconds for the circular reveal to sweep to the farthest corner
const COLLAPSE_DURATION = 0.7; // seconds to close back toward the exit point on leave
const REVEAL_EASE = 'sine.inOut'; // expansion curve
const COLLAPSE_EASE = 'power2.in'; // collapse curve
const REVEAL_START_SCALE = 1.08; // subtle zoom inside the revealed image that settles to 1.0
// ---------------------------------------------------------------------------------------------

const statusEl = document.querySelector('[data-status]');
const originEl = document.querySelector('[data-origin]');
const radiusEl = document.querySelector('[data-radius]');

function farthestCornerRadius(x, y, width, height) {
  return Math.max(
    Math.hypot(x, y),
    Math.hypot(width - x, y),
    Math.hypot(x, height - y),
    Math.hypot(width - x, height - y)
  );
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

document.querySelectorAll('[data-card]').forEach((card) => {
  const reveal = card.querySelector('[data-reveal]');
  const revealImg = card.querySelector('[data-reveal-img]');
  const ring = card.querySelector('[data-ring]');
  const dot = card.querySelector('[data-dot]');
  const pill = card.querySelector('[data-pill]');
  const isPrimary = card.hasAttribute('data-primary');

  const state = {
    x: 0,
    y: 0,
    r: 0,
    maxR: 1,
    ringOpacity: 0,
    dotOpacity: 0,
    scale: REVEAL_START_SCALE,
    open: false,
  };

  let activeTween = null;

  function render() {
    reveal.style.clipPath = `circle(${state.r.toFixed(1)}px at ${state.x.toFixed(1)}px ${state.y.toFixed(1)}px)`;
    ring.style.left = `${state.x.toFixed(1)}px`;
    ring.style.top = `${state.y.toFixed(1)}px`;
    ring.style.width = `${(state.r * 2).toFixed(1)}px`;
    ring.style.height = `${(state.r * 2).toFixed(1)}px`;
    ring.style.opacity = state.ringOpacity.toFixed(3);

    dot.style.left = `${state.x.toFixed(1)}px`;
    dot.style.top = `${state.y.toFixed(1)}px`;
    dot.style.opacity = state.dotOpacity.toFixed(3);

    gsap.set(revealImg, { scale: state.scale, transformOrigin: '50% 50%' });

    if (isPrimary) {
      const pct = Math.min(100, Math.round((state.r / Math.max(1, state.maxR)) * 100));
      radiusEl.textContent = `${pct}%`;
      if (state.open) {
        statusEl.textContent = pct >= 98 ? 'Revealed' : 'Expanding';
        pill.textContent = pct >= 98 ? 'Revealed' : `Aperture ${pct}%`;
      } else {
        statusEl.textContent = pct <= 1 ? 'Standby' : 'Closing';
        pill.textContent = 'Hover to reveal';
      }
    }
  }

  function localPoint(event) {
    const rect = card.getBoundingClientRect();
    return {
      x: clamp(event.clientX - rect.left, 0, rect.width),
      y: clamp(event.clientY - rect.top, 0, rect.height),
      width: rect.width,
      height: rect.height,
    };
  }

  function openFrom(event) {
    if (state.open) return;
    const pt = localPoint(event);
    state.open = true;
    state.x = pt.x;
    state.y = pt.y;
    state.maxR = farthestCornerRadius(pt.x, pt.y, pt.width, pt.height) + 4;

    if (isPrimary) {
      originEl.textContent = `${String(Math.round(pt.x)).padStart(3, '0')}, ${String(Math.round(pt.y)).padStart(3, '0')}`;
    }

    if (activeTween) activeTween.kill();
    state.ringOpacity = 0.95;
    state.dotOpacity = 1;
    render();

    activeTween = gsap.timeline({ onUpdate: render });
    activeTween.to(state, { r: state.maxR, scale: 1, duration: REVEAL_DURATION, ease: REVEAL_EASE }, 0);
    activeTween.to(state, { ringOpacity: 0, duration: 0.35, ease: 'power1.out' }, REVEAL_DURATION * 0.78);
    activeTween.to(state, { dotOpacity: 0.35, duration: 0.4, ease: 'power1.out' }, REVEAL_DURATION * 0.72);
  }

  function closeTo(event) {
    if (!state.open) return;
    const pt = localPoint(event);
    state.open = false;
    state.x = pt.x;
    state.y = pt.y;
    state.maxR = farthestCornerRadius(pt.x, pt.y, pt.width, pt.height) + 4;
    if (state.r > state.maxR) state.r = state.maxR;

    if (activeTween) activeTween.kill();
    state.ringOpacity = 0.7;
    activeTween = gsap.timeline({ onUpdate: render });
    activeTween.to(state, {
      r: 0,
      scale: REVEAL_START_SCALE,
      ringOpacity: 0,
      dotOpacity: 0,
      duration: COLLAPSE_DURATION,
      ease: COLLAPSE_EASE,
    }, 0);
  }

  card.addEventListener('pointerenter', openFrom);
  card.addEventListener('pointermove', (event) => {
    if (!state.open) openFrom(event);
  });
  card.addEventListener('pointerleave', closeTo);
});
