/**
 * Magnetic field: every letter of the headline and every chip leans toward the pointer, each by
 * its own distance from it. The pull is strongest under the pointer and eases smoothly to nothing
 * at RADIUS, so neighbours follow with a graded lag and far items stay put. Each item is a damped
 * spring, so the lean overshoots and settles. A resting pointer drifts in a small circle, which
 * keeps the field breathing instead of freezing.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RADIUS = 360; // px from the pointer at which the pull reaches zero
const MAX_PULL = 0.36; // share of its distance to the pointer that an item travels under it
const STIFFNESS = 230; // spring stiffness; higher snaps harder
const DAMPING = 15; // spring damping; lower wobbles longer
const IDLE_ORBIT = 14; // px the centre of the pull drifts under a resting pointer; 0 turns it off
const IDLE_PERIOD = 3.6; // seconds for one drift around the resting pointer
const IDLE_AFTER = 0.25; // seconds of stillness before the drift starts
const GLOW_FADE = 0.35; // seconds for the soft light to appear and leave
// ---------------------------------------------------------------------------------------------

const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Full pull under the pointer, none at the radius, with no kink where an item enters the field.
const falloff = (t) => t * t * (3 - 2 * t);

const items = [];
document.querySelectorAll('[data-magnetic]').forEach((field) => {
  const setting = field.dataset.magnetic;
  const make = (element) => {
    items.push({ el: element, cx: 0, cy: 0, x: 0, y: 0, vx: 0, vy: 0 });
  };
  if (setting === 'text') {
    field.setAttribute('aria-label', field.textContent.replace(/\s+/g, ' ').trim());
    field.querySelectorAll('.line').forEach((line) => {
      const fragment = document.createDocumentFragment();
      for (const character of line.textContent) {
        if (!character.trim()) {
          fragment.append(character);
          continue;
        }
        const letter = document.createElement('span');
        letter.className = 'magnet';
        letter.textContent = character;
        fragment.append(letter);
        make(letter);
      }
      line.replaceChildren(fragment);
    });
  } else {
    field.querySelectorAll(setting).forEach(make);
  }
});

if (finePointer && !reducedMotion && items.length) {
  const glow = document.querySelector('.glow');
  document.documentElement.style.setProperty('--radius', `${RADIUS}px`);
  gsap.set(glow, { xPercent: -50, yPercent: -50 });

  const pointer = { x: 0, y: 0, at: 0 };
  let seen = false;
  let idle = 0;
  let glowAlpha = 0;

  // Resting centres in viewport space: subtract the current lean from the measured box.
  const measure = () => {
    for (const item of items) {
      const rect = item.el.getBoundingClientRect();
      item.cx = rect.left + rect.width / 2 - item.x;
      item.cy = rect.top + rect.height / 2 - item.y;
    }
  };
  const start = () => {
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, { passive: true });
  };
  document.fonts.ready.then(start);

  window.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'mouse') return;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.at = event.timeStamp;
      seen = true;
    },
    { passive: true },
  );
  document.documentElement.addEventListener('pointerleave', () => {
    seen = false;
  });

  gsap.ticker.add((time, deltaMS) => {
    const dt = Math.min(deltaMS / 1000, 0.04);
    const resting = seen && performance.now() - pointer.at > IDLE_AFTER * 1000;
    idle = resting ? Math.min(1, idle + dt / 0.8) : 0;

    // The centre of the pull: the pointer, or a slow orbit around it once the pointer rests.
    const angle = (time / IDLE_PERIOD) * Math.PI * 2;
    const ax = pointer.x + Math.cos(angle) * IDLE_ORBIT * idle;
    const ay = pointer.y + Math.sin(angle) * IDLE_ORBIT * idle;

    let inside = false;
    if (seen) {
      for (const item of items) {
        const dx = ax - item.cx;
        const dy = ay - item.cy;
        const reach = Math.max(0, 1 - Math.hypot(dx, dy) / RADIUS);
        if (reach <= 0 && item.x === 0 && item.y === 0) continue;
        if (reach > 0) inside = true;
        const pull = MAX_PULL * falloff(reach);
        item.vx += ((dx * pull - item.x) * STIFFNESS - item.vx * DAMPING) * dt;
        item.vy += ((dy * pull - item.y) * STIFFNESS - item.vy * DAMPING) * dt;
        item.x += item.vx * dt;
        item.y += item.vy * dt;
        item.el.style.transform = `translate3d(${item.x.toFixed(2)}px, ${item.y.toFixed(2)}px, 0)`;
      }
    }

    glowAlpha += ((inside ? 1 : 0) - glowAlpha) * (1 - Math.exp(-dt / (GLOW_FADE / 3)));
    gsap.set(glow, { x: ax, y: ay, opacity: glowAlpha });
  });
}
