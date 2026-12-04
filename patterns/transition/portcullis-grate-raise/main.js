/**
 * Portcullis grate raise. Clicking the winch spins the drum, the iron grate rattles up inside
 * the gateway arch while dust shakes loose and the chains run over the drum, then the whole
 * stone facade sweeps up and past the camera to leave the courtyard view beyond. The back
 * control plays the timeline in reverse and the grate crashes back down.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RATTLE = { wobble: 3, times: 9, step: 0.09 }; // grate side-shake while it lifts
const GRATE = { delay: 0.12, dur: 1.35, ease: 'power2.inOut' }; // the lift itself
const PASS = { delay: 1.0, dur: 0.95, ease: 'power2.inOut' }; // facade sweep up and through
const WINCH_SPIN = 1.2; // seconds the crank handle turns
const DUST_COUNT = 22; // motes shaken loose from the grate
// ---------------------------------------------------------------------------------------------

const gateway = document.querySelector('[data-gateway]');
const wall = document.querySelector('[data-wall]');
const cut = document.querySelector('[data-cut]');
const rim = document.querySelector('[data-rim]');
const opening = document.querySelector('[data-opening]');
const grate = document.querySelector('[data-grate]');
const winch = document.querySelector('[data-winch]');
const handle = winch.querySelector('.handle');
const beyond = document.querySelector('[data-beyond]');
const chains = [...document.querySelectorAll('[data-chain]')];

// Dust motes live inside the opening, positioned as percentages so a resize keeps them placed.
const dustField = document.querySelector('[data-dust]');
const motes = [];
for (let i = 0; i < DUST_COUNT; i++) {
  const d = document.createElement('i');
  d.className = 'mote';
  d.style.left = `${4 + Math.random() * 92}%`;
  d.style.top = `${6 + Math.random() * 64}%`;
  dustField.appendChild(d);
  motes.push(d);
}

function layout() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const aw = Math.min(w * 0.52, 700);
  const ax = (w - aw) / 2;
  const ay = Math.round(h * 0.34);
  const cx = w / 2;
  wall.setAttribute('viewBox', `0 0 ${w} ${h}`);
  const arch = `M${ax} ${h}L${ax} ${ay}Q${cx} ${ay - h * 0.2} ${ax + aw} ${ay}L${ax + aw} ${h}`;
  cut.setAttribute('d', `M0 0H${w}V${h}H0Z ${arch}Z`);
  rim.setAttribute('d', arch);

  opening.style.left = `${ax}px`;
  opening.style.top = `${ay}px`;
  opening.style.width = `${aw}px`;
  opening.style.height = `${h - ay}px`;

  // Pointed shoe at the bottom of every bar: a zigzag clip across the grate.
  const teeth = 14;
  let clip = 'polygon(0% 0%, 100% 0%';
  for (let i = teeth; i >= 0; i--) {
    const x = (i / teeth) * 100;
    clip += `, ${x.toFixed(2)}% ${i % 2 === 0 ? 'calc(100% - 14px)' : '100%'}`;
  }
  grate.style.clipPath = `${clip})`;

  chains.forEach((chain, i) => {
    chain.style.left = `${ax + aw * (i === 0 ? 0.2 : 0.8) - 4}px`;
    chain.style.height = `${ay + 6}px`;
  });

  winch.style.left = `${Math.min(ax + aw + 56, w - 150)}px`;
  winch.style.top = `${Math.round(ay + (h - ay) * 0.42)}px`;
}
layout();
window.addEventListener('resize', layout);

const tl = gsap.timeline({ paused: true });
tl.to(handle, { rotation: 1080, duration: WINCH_SPIN, ease: 'power1.in' }, 0);
tl.to(grate, { x: RATTLE.wobble, duration: RATTLE.step, repeat: RATTLE.times, yoyo: true, ease: 'none' }, 0);
tl.fromTo(grate, { yPercent: 0 }, { yPercent: -104, duration: GRATE.dur, ease: GRATE.ease }, GRATE.delay);
tl.fromTo(chains, { backgroundPosition: '0px 0px' }, { backgroundPosition: '0px -150px', duration: 1.2, ease: 'power1.inOut' }, 0.15);
tl.add(() => {
  motes.forEach((m) => {
    gsap.fromTo(
      m,
      { y: 0, x: 0, opacity: 0.85 },
      {
        y: gsap.utils.random(70, 210),
        x: gsap.utils.random(-34, 34),
        opacity: 0,
        duration: gsap.utils.random(0.7, 1.3),
        delay: gsap.utils.random(0, 0.3),
        ease: 'power1.in',
      }
    );
  });
}, 0.1);
tl.to(gateway, { yPercent: -135, duration: PASS.dur, ease: PASS.ease }, PASS.delay);
tl.fromTo(beyond, { scale: 1.14 }, { scale: 1, duration: PASS.dur, ease: 'power2.inOut' }, PASS.delay);

let busy = false;
function play() {
  if (busy) return;
  busy = true;
  tl.play(0);
}
tl.eventCallback('onComplete', () => {
  busy = false;
});
tl.eventCallback('onReverseComplete', () => {
  busy = false;
});

winch.addEventListener('click', play);
document.querySelector('[data-back]').addEventListener('click', () => {
  if (!busy) {
    busy = true;
    tl.reverse();
  }
});
