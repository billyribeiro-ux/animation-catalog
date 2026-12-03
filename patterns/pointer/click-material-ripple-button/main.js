/**
 * Material ink ripple.
 *
 * On pointer-down a circular ink span is appended inside the pressed button, centred on the
 * exact press point and sized so that, fully scaled, it covers the button's farthest corner
 * from that point. GSAP scales it up and dissolves it; a small press-scale settles the
 * button back. Keyboard activation seeds the same ripple from the button centre.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const EXPAND = 2.2; // seconds the ink takes to flood the button
const FADE_DELAY = 1.0; // seconds before the ink starts dissolving
const FADE = 1.1; // seconds the dissolve takes
const INK_DARK = 'rgba(255, 255, 255, 0.42)'; // ink on the filled button
const INK_LIGHT = 'rgba(32, 29, 43, 0.14)'; // ink on the outlined button
// ---------------------------------------------------------------------------------------------

function seedRipple(button, x, y) {
  const rect = button.getBoundingClientRect();
  const dx = x - rect.left;
  const dy = y - rect.top;
  const radius = Math.hypot(Math.max(dx, rect.width - dx), Math.max(dy, rect.height - dy)) * 1.05;
  const ink = document.createElement('span');
  ink.className = 'ink';
  ink.style.width = `${radius * 2}px`;
  ink.style.height = `${radius * 2}px`;
  ink.style.left = `${dx - radius}px`;
  ink.style.top = `${dy - radius}px`;
  ink.style.background = button.classList.contains('primary') ? INK_DARK : INK_LIGHT;
  button.appendChild(ink);

  gsap.fromTo(ink, { scale: 0.12 }, { scale: 1, duration: EXPAND, ease: 'power2.out' });
  gsap.fromTo(
    ink,
    { opacity: 1 },
    { opacity: 0, duration: FADE, delay: FADE_DELAY, ease: 'power1.in', onComplete: () => ink.remove() },
  );
  gsap.fromTo(button, { scale: 0.965 }, { scale: 1, duration: 0.7, ease: 'back.out(2.4)' });
}

document.querySelectorAll('[data-ripple]').forEach((button) => {
  button.addEventListener('pointerdown', (event) => seedRipple(button, event.clientX, event.clientY));
  button.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      const rect = button.getBoundingClientRect();
      seedRipple(button, rect.left + rect.width / 2, rect.top + rect.height / 2);
    }
  });
});
