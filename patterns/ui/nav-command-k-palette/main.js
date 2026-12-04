/**
 * Command palette. Typing filters the rows: a row survives when every typed word appears
 * in its keywords, and non-matching rows collapse away with a short height tween. The
 * selection is sticky — it stays on its row while that row remains visible — and the
 * rounded highlight glides to whatever row ends up selected, so narrowing the query walks
 * the highlight up the list instead of teleporting it. The palette restores the last used
 * command as its selection, which is why it can start below the top of the list.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GLIDE = 0.5; // seconds the highlight takes to travel between rows
const EASE = 'power3.out'; // curve of the glide
const COLLAPSE = 0.25; // seconds a filtered-out row takes to collapse
const REVEAL = 0.3; // seconds a returning row takes to reappear
// ---------------------------------------------------------------------------------------------

const palette = document.querySelector('[data-palette]');
const input = document.querySelector('[data-input]');
const count = document.querySelector('[data-count]');
const glow = document.querySelector('[data-glow]');
const rows = [...palette.querySelectorAll('.rowi')];
const labels = [...palette.querySelectorAll('.group-label')];

let selected = rows[2]; // the palette restores the last used command
let paletteOpen = true;

function setVisible(el, show) {
  if (el.__shown === show) return;
  el.__shown = show;
  if (show) {
    el.style.display = '';
    gsap.fromTo(el, { height: 0, autoAlpha: 0 }, { height: el.__h, autoAlpha: 1, duration: REVEAL, ease: 'power2.out', overwrite: 'auto' });
  } else {
    gsap.to(el, {
      height: 0,
      autoAlpha: 0,
      duration: COLLAPSE,
      ease: 'power2.in',
      overwrite: 'auto',
      onComplete: () => {
        if (!el.__shown) el.style.display = 'none';
      },
    });
  }
}

function visibleRows() {
  return rows.filter((row) => row.__shown);
}

function placeGlow(animate = true) {
  if (!selected.__shown) {
    selected = visibleRows()[0] || selected;
  }
  gsap.to(glow, {
    y: selected.offsetTop,
    height: selected.offsetHeight,
    duration: animate ? GLIDE : 0,
    ease: EASE,
    overwrite: 'auto',
  });
}

function apply() {
  const words = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  let shown = 0;
  rows.forEach((row) => {
    const hit = words.every((word) => row.dataset.kw.includes(word));
    setVisible(row, hit);
    if (hit) shown++;
  });
  labels.forEach((label) => {
    const groupShown = rows.some((row) => row.dataset.group === label.dataset.group && row.__shown);
    setVisible(label, groupShown);
  });
  count.textContent = `${shown} of ${rows.length} commands`;
  placeGlow();
}

input.addEventListener('input', apply);

input.addEventListener('keydown', (event) => {
  const list = visibleRows();
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    const at = list.indexOf(selected);
    const next = event.key === 'ArrowDown' ? Math.min(list.length - 1, at + 1) : Math.max(0, at - 1);
    if (next !== at && list[next]) {
      selected = list[next];
      placeGlow();
    }
  } else if (event.key === 'Enter') {
    gsap.fromTo(glow, { backgroundColor: 'rgba(91, 120, 255, 0.28)' }, { backgroundColor: 'rgba(255, 255, 255, 0.07)', duration: 0.5, ease: 'power2.out' });
  } else if (event.key === 'Escape') {
    paletteOpen = false;
    gsap.to(palette, { autoAlpha: 0, duration: 0.25, ease: 'power2.in' });
  }
});

window.addEventListener('keydown', (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    paletteOpen = !paletteOpen;
    if (paletteOpen) {
      input.focus();
      gsap.to(palette, { autoAlpha: 1, duration: 0.3, ease: 'power2.out' });
    } else {
      gsap.to(palette, { autoAlpha: 0, duration: 0.25, ease: 'power2.in' });
    }
  }
});

rows.forEach((row) => {
  row.addEventListener('pointerenter', () => {
    selected = row;
    placeGlow();
  });
});

// Initial geometry: measure natural heights, show everything, park the highlight on the
// last used command (third row) so the first filter pass has somewhere to glide from.
[...rows, ...labels].forEach((el) => {
  el.__h = el.offsetHeight;
  el.__shown = true;
});
count.textContent = `${rows.length} of ${rows.length} commands`;
gsap.set(glow, { y: selected.offsetTop, height: selected.offsetHeight });
