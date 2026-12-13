/**
 * Radiator bleed key. One click runs the whole bleed on the illustrated panel: the brass
 * key turns on the square valve, air hisses out in rising wisps drawn along SVG paths, the
 * first bead of water shivers out of the valve mouth, and the key turns back snug home
 * while the step list and the status line follow the state of the job.
 */

import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TURN = 0.45; // seconds the key takes to open the valve
const HISS = 0.4; // seconds in when the air starts to hiss
const WISP_LIFE = 0.75; // seconds a wisp stays alive after it starts
const BEAD = 0.95; // seconds in when the first bead of water shivers out
const SNUG = 1.2; // seconds in when the key turns back home
const SETTLE = 1.62; // seconds in when the page calls the bleed complete
// -----------------------------------------------------------------------------------------------

const btn = document.querySelector('.bleed-btn');
const key = document.querySelector('[data-key]');
const bead = document.querySelector('[data-bead]');
const wisps = [...document.querySelectorAll('[data-wisp]')];
const status = document.querySelector('[data-status]');
const statusText = document.querySelector('[data-status-text]');
const steps = [...document.querySelectorAll('.step')];
const lens = wisps.map((p) => p.getTotalLength());

function armWisps() {
  wisps.forEach((p, i) => {
    gsap.set(p, {
      attr: { 'stroke-dasharray': `${lens[i]} ${lens[i]}`, 'stroke-dashoffset': lens[i] },
      opacity: 1,
      y: 0,
    });
  });
}

function setStep(active) {
  steps.forEach((s, i) => {
    s.classList.toggle('is-done', i < active);
    s.classList.toggle('is-active', i === active);
    const num = s.querySelector('.num');
    num.textContent = i < active ? '✓' : String(i + 1);
  });
}

function say(text, mood) {
  statusText.textContent = text;
  status.className = `status mood-${mood}`;
}

let running = false;

gsap.set(bead, { scale: 0, transformOrigin: '50% 50%' });
armWisps();
setStep(0);
say('Key seated on the valve', 'idle');

btn.addEventListener('click', () => {
  if (running) return;
  running = true;
  armWisps();
  gsap.set(key, { rotation: 0 });
  gsap.set(bead, { scale: 0, x: 0 });
  setStep(1);
  say('Turning the key…', 'turn');

  const tl = gsap.timeline({
    onComplete: () => {
      running = false;
      btn.textContent = 'Bleed again';
    },
  });

  tl.to(key, { rotation: -100, duration: TURN, ease: 'power2.inOut', transformOrigin: '50% 69%' }, 0);
  tl.call(() => {
    say('Air hissing out — keep turning', 'air');
  }, null, HISS);
  wisps.forEach((p, i) => {
    tl.to(p, { attr: { 'stroke-dashoffset': 0 }, duration: 0.4, ease: 'power1.out' }, HISS + i * 0.1);
    tl.to(p, { opacity: 0, y: -18, duration: 0.32, ease: 'power1.in' }, HISS + i * 0.1 + WISP_LIFE - 0.32);
  });
  tl.to(bead, { scale: 1, duration: 0.3, ease: 'back.out(2.4)' }, BEAD);
  tl.to(bead, { x: '+=1.4', duration: 0.05, repeat: 5, yoyo: true, ease: 'none' }, BEAD + 0.34);
  tl.call(() => {
    setStep(2);
    say('First water — snug it home', 'water');
  }, null, BEAD + 0.2);
  tl.to(key, { rotation: 0, duration: 0.28, ease: 'power3.inOut' }, SNUG);
  tl.call(() => {
    setStep(3);
    say('Bleed complete — water at the top', 'done');
  }, null, SETTLE);
});
