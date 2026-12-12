/**
 * Flambeau footlight transition. A row of gas flambeaux catches one by one along the stage
 * apron; each lamp owns a flickering flame and a tall cone of warm light that licks the
 * page from below. The flames die in sequence, a steel-blue wash falls from above, and the
 * new page rises like a curtain through the cooler light. A back button relights the gas.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TORCH_COUNT = 9; // flambeaux across the apron
const IGNITE_STAGGER = 0.05; // seconds between lamps catching
const DIE_AT = 1.2; // timeline position where the flames start dying
const CURTAIN_AT = 1.15; // timeline position where the new page starts to rise
// ---------------------------------------------------------------------------------------------

const torchRow = document.querySelector('[data-torches]');
const warm = document.querySelector('[data-warm]');
const cool = document.querySelector('[data-cool]');
const viewB = document.querySelector('[data-view-b]');
const backBtn = document.querySelector('.back-btn');
const goBtn = document.querySelector('.go-btn');
const bCopy = viewB.querySelectorAll('.copy > *');

const torchEls = [];
const lampEls = [];
for (let i = 0; i < TORCH_COUNT; i++) {
  const torch = document.createElement('div');
  torch.className = 'torch';
  torch.style.left = `${6.5 + (i * 87) / (TORCH_COUNT - 1)}%`;
  torch.style.setProperty('--fl', `${(0.34 + Math.random() * 0.18).toFixed(2)}s`);
  torch.style.setProperty('--fc', `${(0.5 + Math.random() * 0.2).toFixed(2)}s`);
  torch.innerHTML = '<div class="lamp"><i class="cone"></i><i class="flame"></i></div><i class="post"></i><i class="collar"></i>';
  torchRow.appendChild(torch);
  torchEls.push(torch);
  lampEls.push(torch.querySelector('.lamp'));
}

let tl = null;
let busy = false;

function openPass() {
  if (busy) return;
  busy = true;
  torchEls.forEach((t) => t.classList.add('lit'));

  gsap.set(viewB, { autoAlpha: 0, yPercent: 100 });
  gsap.set(bCopy, { autoAlpha: 0, y: 24 });
  gsap.set(warm, { opacity: 0 });
  gsap.set(cool, { opacity: 0 });

  tl = gsap.timeline();
  tl.eventCallback('onReverseComplete', () => {
    torchEls.forEach((t) => t.classList.remove('lit'));
    busy = false;
    tl = null;
  });
  tl.to(lampEls, { opacity: 1, duration: 0.14, stagger: IGNITE_STAGGER, ease: 'power2.out' }, 0.06)
    .to(warm, {
      keyframes: [
        { opacity: 0.3, duration: 0.14 },
        { opacity: 0.42, duration: 0.12 },
        { opacity: 0.26, duration: 0.14 },
        { opacity: 0.4, duration: 0.13 },
        { opacity: 0.28, duration: 0.14 },
        { opacity: 0.38, duration: 0.13 },
      ],
      ease: 'power1.inOut',
    }, 0.6)
    .to(cool, { opacity: 0.4, duration: 0.35, ease: 'power1.out' }, 1.1)
    .set(viewB, { autoAlpha: 1 }, CURTAIN_AT)
    .to(viewB, { yPercent: 0, duration: 0.7, ease: 'power3.inOut' }, CURTAIN_AT)
    .to(lampEls, { opacity: 0, duration: 0.18, stagger: { each: IGNITE_STAGGER }, ease: 'power2.in' }, DIE_AT)
    .to(warm, { opacity: 0, duration: 0.4, ease: 'power1.in' }, DIE_AT + 0.1)
    .to(cool, { opacity: 0.22, duration: 0.3, ease: 'power1.out' }, 1.8)
    .to(bCopy, { autoAlpha: 1, y: 0, duration: 0.26, stagger: 0.06, ease: 'power2.out' }, 1.3);
}

goBtn.addEventListener('click', openPass);
backBtn.addEventListener('click', () => {
  if (tl && !tl.isActive()) tl.reverse();
});
