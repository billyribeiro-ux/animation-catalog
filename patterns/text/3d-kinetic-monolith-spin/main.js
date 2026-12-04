/**
 * Kinetic monolith. Eight text panels are hung on the wall of an octagonal
 * cylinder — each rotated to its face angle and pushed out to the apothem — and
 * the whole column turns continuously around its central Y axis under a fixed
 * camera tilt, so the words ride past like the panels of a rotating pillar.
 */
// --- Tunables ---------------------------------------------------------------------------------
const FACES = ['Orbital', 'Bedrock', 'Cascade', 'Monolith', 'Aurora', 'Glacier', 'Drift', 'Halcyon'];
const REV_SECONDS = 16; // seconds for one full revolution of the column
const TILT = -7; // camera tilt of the whole column, degrees
// ---------------------------------------------------------------------------------------------

const pillar = document.querySelector('[data-pillar]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Apothem of a regular n-gon whose side equals the panel width.
const radius = (pillar.clientWidth / 2) / Math.tan(Math.PI / FACES.length);

FACES.forEach((word, index) => {
  const panel = document.createElement('div');
  panel.className = 'panel';
  panel.style.transform = `rotateY(${(index * 360) / FACES.length}deg) translateZ(${radius.toFixed(1)}px)`;
  const num = document.createElement('span');
  num.className = 'num';
  num.textContent = String(index + 1).padStart(2, '0');
  const label = document.createElement('span');
  label.className = 'word';
  label.textContent = word;
  const site = document.createElement('span');
  site.className = 'site';
  site.textContent = 'Atlas Works';
  panel.append(num, label, site);
  pillar.appendChild(panel);
});

function frame(now) {
  const heading = (((now / 1000) * 360) / REV_SECONDS) % 360;
  pillar.style.transform = `rotateX(${TILT}deg) rotateY(${heading.toFixed(2)}deg)`;
  requestAnimationFrame(frame);
}

if (reduced) {
  pillar.style.transform = `rotateX(${TILT}deg) rotateY(24deg)`;
} else {
  requestAnimationFrame(frame);
}
