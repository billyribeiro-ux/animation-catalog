/**
 * Marquee with a hover pause. The ticker runs as a linear repeat -1 tween; hovering tweens
 * the tween's own timeScale to 0 over two and a half seconds, so the band decelerates
 * gently to a readable stop instead of snapping, and leaving eases it back to full pace.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PROJECTS = ['Aster & Veil', 'Northlight', 'Kilo Press', 'Mono Club', 'Vera Hotel', 'Slow Mail'];
const SPEED_SECONDS = 22; // seconds per chunk at full pace
const DECEL_SECONDS = 2.4; // seconds to ease from full pace to a stop on hover
const RESUME_SECONDS = 1.1; // seconds to ease back to full pace on leave
const MIN_COVERAGE = 1.5; // a chunk must span at least this multiple of the viewport
// ---------------------------------------------------------------------------------------------

const row = document.querySelector('[data-row]');
const ticker = document.querySelector('[data-ticker]');

const chunk = document.createElement('span');
chunk.className = 'chunk';
const addCopy = (index) => {
  const word = document.createElement('span');
  word.textContent = PROJECTS[index % PROJECTS.length];
  if (index % 2 === 1) word.classList.add('outline');
  chunk.appendChild(word);
  chunk.appendChild(document.createElement('i'));
};
for (let index = 0; index < PROJECTS.length * 2; index++) addCopy(index);
row.appendChild(chunk);
let extra = PROJECTS.length * 2;
while (chunk.getBoundingClientRect().width < window.innerWidth * MIN_COVERAGE) {
  addCopy(extra++);
}
row.appendChild(chunk.cloneNode(true));

const loop = gsap.to(row, { xPercent: -50, ease: 'none', duration: SPEED_SECONDS, repeat: -1 });

ticker.addEventListener('pointerenter', () => {
  gsap.to(loop, { timeScale: 0, duration: DECEL_SECONDS, ease: 'power2.out', overwrite: true });
});
ticker.addEventListener('pointerleave', () => {
  gsap.to(loop, { timeScale: 1, duration: RESUME_SECONDS, ease: 'power2.inOut', overwrite: true });
});
