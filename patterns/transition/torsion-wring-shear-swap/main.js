/**
 * Torsion wring, shear swap. Each page is cut into twelve vertical strips of one full-size
 * clone, clipped with inset(). A wringing twist builds across the width — left half clockwise,
 * right half counter — peaking at the centre. When the centre passes ninety degrees it is
 * edge-on and, with backfaces culled, the seam shears open: the swap lands inside the twist and
 * the new sheet's torque relaxes it flat.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const N = 12; // strips per sheet
const MAXTWIST = 118; // peak rotation at the centre; past 90 the seam shears open
const WRING_END = 0.5; // when the old sheet finishes wringing
const RELAX_START = 0.56; // when the new sheet starts relaxing flat
const RELAX_END = 1.1; // when the new sheet is flat and the pass is done
// ---------------------------------------------------------------------------------------------

const oldSheet = document.querySelector('[data-old]');
const newSheet = document.querySelector('[data-new]');
const rigOld = document.querySelector('[data-rig-old]');
const rigNew = document.querySelector('[data-rig-new]');
const trigger = document.querySelector('[data-trigger]');

function buildStrips(source, rig) {
  const strips = [];
  for (let i = 0; i < N; i++) {
    const strip = document.createElement('div');
    strip.className = 'strip';
    const left = (i * 100) / N;
    const right = 100 - ((i + 1) * 100) / N;
    strip.style.clipPath = `inset(0% ${right}% 0% ${left}%)`;
    strip.appendChild(source.cloneNode(true));
    gsap.set(strip, { transformOrigin: `${((i + 0.5) * 100) / N}% 50%` });
    rig.appendChild(strip);
    strips.push(strip);
  }
  source.style.visibility = 'hidden';
  return strips;
}

const oldStrips = buildStrips(oldSheet, rigOld);
const newStrips = buildStrips(newSheet, rigNew);

// Twist profile: zero at the edges, full torque at the centre, opposite handedness per half.
const lift = (i) => {
  const u = (i + 0.5) / N;
  return (1 - Math.abs(2 * u - 1)) * (u < 0.5 ? 1 : -1);
};

const twist = { old: 0, new: MAXTWIST };
const apply = () => {
  oldStrips.forEach((strip, i) => gsap.set(strip, { rotationY: twist.old * lift(i) }));
  newStrips.forEach((strip, i) => gsap.set(strip, { rotationY: twist.new * lift(i) }));
};
apply();

const tl = gsap.timeline({ paused: true });
tl.to(twist, { old: MAXTWIST, duration: WRING_END, ease: 'power2.in', onUpdate: apply }, 0)
  .to(rigOld, { autoAlpha: 0, duration: 0.12, ease: 'none' }, WRING_END + 0.04)
  .to(twist, { new: 0, duration: RELAX_END - RELAX_START, ease: 'power1.out', onUpdate: apply }, RELAX_START);

let playing = false;
trigger.addEventListener('click', () => {
  if (playing || tl.isActive()) return;
  playing = true;
  tl.restart();
  tl.eventCallback('onComplete', () => {
    playing = false;
    trigger.textContent = 'Wring it again';
  });
});
