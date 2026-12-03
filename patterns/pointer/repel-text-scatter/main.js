/**
 * Pointer-repelled scattering headline.
 *
 * Splits the headline into individual character spans after fonts load, caches each
 * character's home center, and drives a spring-damper simulation that pushes characters
 * away from the pointer and springs them back into alignment.
 */

// --- Tunables ---------------------------------------------------------------------------------
const REPEL_RADIUS = 230; // px radius of repulsion field around the pointer
const REPEL_FORCE = 88; // max target displacement in px
const SPRING_K = 0.11; // spring stiffness returning characters home
const DAMPING = 0.78; // velocity damping per frame
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const headline = document.querySelector('[data-headline]');
const halo = document.querySelector('[data-halo]');

const items = [];
const pointer = { x: -9999, y: -9999, active: false };

function splitHeadline() {
  const lines = [...headline.querySelectorAll('.line')];
  lines.forEach((line) => {
    const text = line.textContent;
    line.textContent = '';
    for (const ch of text) {
      const span = document.createElement('span');
      span.className = 'char';
      span.textContent = ch === ' ' ? '\u00A0' : ch;
      line.appendChild(span);
      items.push({ el: span, cx: 0, cy: 0, x: 0, y: 0, vx: 0, vy: 0, rot: 0, vrot: 0 });
    }
  });
}

function measure() {
  const stageRect = stage.getBoundingClientRect();
  for (const item of items) {
    item.el.style.transform = 'none';
  }
  for (const item of items) {
    const r = item.el.getBoundingClientRect();
    item.cx = r.left - stageRect.left + r.width / 2;
    item.cy = r.top - stageRect.top + r.height / 2;
  }
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  pointer.x = event.clientX - rect.left;
  pointer.y = event.clientY - rect.top;
  pointer.active = true;
  halo.classList.add('is-visible');
  halo.style.transform = `translate3d(${pointer.x.toFixed(1)}px, ${pointer.y.toFixed(1)}px, 0)`;
});

stage.addEventListener('pointerleave', () => {
  pointer.active = false;
  halo.classList.remove('is-visible');
});

document.fonts.ready.then(() => {
  splitHeadline();
  measure();
  new ResizeObserver(measure).observe(stage);

  function frame() {
    for (const item of items) {
      let tx = 0;
      let ty = 0;
      let trot = 0;

      if (pointer.active) {
        const dx = item.cx - pointer.x;
        const dy = item.cy - pointer.y;
        const dist = Math.hypot(dx, dy);
        if (dist < REPEL_RADIUS && dist > 0.001) {
          const strength = (1 - dist / REPEL_RADIUS) ** 1.6;
          tx = (dx / dist) * REPEL_FORCE * strength;
          ty = (dy / dist) * REPEL_FORCE * strength;
          trot = (dx / REPEL_RADIUS) * 26 * strength;
        }
      }

      item.vx = (item.vx + (tx - item.x) * SPRING_K) * DAMPING;
      item.vy = (item.vy + (ty - item.y) * SPRING_K) * DAMPING;
      item.vrot = (item.vrot + (trot - item.rot) * SPRING_K) * DAMPING;

      item.x += item.vx;
      item.y += item.vy;
      item.rot += item.vrot;

      item.el.style.transform = `translate3d(${item.x.toFixed(2)}px, ${item.y.toFixed(2)}px, 0) rotate(${item.rot.toFixed(2)}deg)`;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
});
