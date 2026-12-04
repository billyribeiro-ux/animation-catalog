/**
 * Diagonal clip wipe carousel. The incoming slide sits on top, clipped by a polygon whose
 * leading edge is a slanted line; a proxy eases that line across the stage while a crisp
 * ink edge rides exactly along it, and the outgoing slide settles back a touch. The plate,
 * counter and dots swap at mid-wipe.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.9; // seconds for the wipe
const EASE = 'power2.inOut';
const SLANT = 0.16; // edge slant as a fraction of the stage width
const OUT_SETTLE = 0.985; // scale the outgoing slide settles to
// ---------------------------------------------------------------------------------------------

const LOOKS = [
  { src: '/assets/abstract-06.jpg', no: '07', name: 'Wool overcoat', note: 'Undyed lambswool — look 07' },
  { src: '/assets/abstract-08.jpg', no: '08', name: 'Field anorak', note: 'Waxed cotton — look 08' },
  { src: '/assets/abstract-01.jpg', no: '09', name: 'Pleat dress', note: 'Raw silk — look 09' },
  { src: '/assets/abstract-04.jpg', no: '10', name: 'Binder cardigan', note: 'Recycled wool — look 10' },
];

const stage = document.querySelector('[data-stage]');
const slides = [...document.querySelectorAll('[data-slide]')];
const edge = document.querySelector('[data-edge]');
const plate = document.querySelector('[data-plate]');
const plateName = document.querySelector('[data-name]');
const plateNote = document.querySelector('[data-note]');
const noReadout = document.querySelector('[data-no]');
const dotsWrap = document.querySelector('[data-dots]');
let index = 0;
let front = 0;
let busy = false;

const dots = LOOKS.map((look, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'dot' + (i === 0 ? ' on' : '');
  b.setAttribute('aria-label', look.name);
  b.addEventListener('click', () => {
    if (i !== index) go(i > index ? 1 : -1);
  });
  dotsWrap.appendChild(b);
  return b;
});

function go(dir) {
  if (busy) return;
  busy = true;
  const next = (index + dir + LOOKS.length) % LOOKS.length;
  const out = slides[front];
  const inn = slides[1 - front];
  front = 1 - front;
  index = next;
  inn.querySelector('img').src = LOOKS[next].src;
  inn.querySelector('img').alt = LOOKS[next].name;
  dots.forEach((d, i) => d.classList.toggle('on', i === next));
  noReadout.textContent = LOOKS[next].no;

  const w = stage.clientWidth;
  const h = stage.clientHeight;
  const s = w * SLANT;
  const theta = (Math.atan2(s, h) * 180) / Math.PI;
  const apply = () => {
    const e = proxy.e;
    inn.style.clipPath = dir === 1
      ? `polygon(0px 0px, ${e}px 0px, ${e - s}px ${h}px, 0px ${h}px)`
      : `polygon(${e - s}px 0px, ${w}px 0px, ${w}px ${h}px, ${e}px ${h}px)`;
    edge.style.transform = dir === 1
      ? `translateX(${e}px) skewX(${-theta}deg)`
      : `translateX(${e - s}px) skewX(${theta}deg)`;
  };

  const proxy = { e: dir === 1 ? -4 : w + s + 4 };
  gsap.set(inn, { zIndex: 2, scale: 1 });
  gsap.set(out, { zIndex: 1 });
  edge.style.opacity = '1';
  gsap.to(proxy, {
    e: dir === 1 ? w + s + 4 : -4,
    duration: DURATION,
    ease: EASE,
    onUpdate: apply,
    onComplete: () => {
      edge.style.opacity = '0';
      busy = false;
    },
  });
  gsap.fromTo(out, { scale: 1 }, { scale: OUT_SETTLE, duration: DURATION, ease: EASE });

  gsap
    .timeline()
    .to(plate, { autoAlpha: 0, y: 6, duration: 0.25, ease: 'power2.in' })
    .add(() => {
      plateName.textContent = LOOKS[next].name;
      plateNote.textContent = LOOKS[next].note;
    })
    .fromTo(plate, { y: -8 }, { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power2.out' });
}

document.querySelector('[data-next]').addEventListener('click', () => go(1));
document.querySelector('[data-prev]').addEventListener('click', () => go(-1));
