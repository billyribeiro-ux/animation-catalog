/**
 * Data-table row hover actions. Hovering a row fades and slides its inline quick-action
 * buttons in with a stagger while a soft spotlight eases after the pointer across the row; the
 * other rows step back so the hovered row reads as the focus. Leaving fades the actions out
 * and restores the stack.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const IN_DURATION = 0.85;  // seconds each action button takes to arrive
const STAGGER = 0.34;      // seconds between action buttons
const OUT_DURATION = 0.35; // seconds the buttons take to leave
const LERP = 0.16;         // spotlight follow ease per frame (0-1)
// ---------------------------------------------------------------------------------------------

const rowsEl = document.querySelector('[data-rows]');
const rows = [...rowsEl.querySelectorAll('[data-row]')];

rows.forEach((row) => {
  const buttons = row.querySelectorAll('.actions button');
  const glow = row.querySelector('.glow');
  let enterTween = null;
  let raf = 0;
  let hovering = false;
  let cx = 0;
  let cy = 0;
  let tx = 0;
  let ty = 0;

  gsap.set(buttons, { autoAlpha: 0, x: 16 });

  // The spotlight trails the pointer with a lerp, so it keeps moving after the pointer stops.
  const follow = () => {
    cx += (tx - cx) * LERP;
    cy += (ty - cy) * LERP;
    glow.style.setProperty('--mx', `${cx.toFixed(1)}px`);
    glow.style.setProperty('--my', `${cy.toFixed(1)}px`);
    const settled = Math.abs(tx - cx) + Math.abs(ty - cy) < 0.5;
    raf = hovering || !settled ? requestAnimationFrame(follow) : 0;
  };

  row.addEventListener('pointerenter', (event) => {
    const box = row.getBoundingClientRect();
    tx = event.clientX - box.left;
    ty = event.clientY - box.top;
    cx = tx;
    cy = ty;
    glow.style.setProperty('--mx', `${cx.toFixed(1)}px`);
    glow.style.setProperty('--my', `${cy.toFixed(1)}px`);
    hovering = true;
    rowsEl.classList.add('has-hover');
    row.classList.add('is-hover');
    if (enterTween) enterTween.kill();
    enterTween = gsap.to(buttons, {
      autoAlpha: 1,
      x: 0,
      duration: IN_DURATION,
      ease: 'power3.out',
      stagger: STAGGER,
      overwrite: true,
    });
    gsap.to(glow, { opacity: 1, duration: 0.45, ease: 'power2.out', overwrite: true });
    if (!raf) raf = requestAnimationFrame(follow);
  });

  row.addEventListener('pointermove', (event) => {
    const box = row.getBoundingClientRect();
    tx = event.clientX - box.left;
    ty = event.clientY - box.top;
  });

  row.addEventListener('pointerleave', () => {
    hovering = false;
    rowsEl.classList.remove('has-hover');
    row.classList.remove('is-hover');
    if (enterTween) enterTween.kill();
    enterTween = gsap.to(buttons, {
      autoAlpha: 0,
      x: 16,
      duration: OUT_DURATION,
      ease: 'power2.in',
      stagger: 0.04,
      overwrite: true,
    });
    gsap.to(glow, { opacity: 0, duration: 0.45, ease: 'power2.out', overwrite: true });
  });
});
