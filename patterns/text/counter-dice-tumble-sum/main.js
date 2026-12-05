/**
 * Dice tumble sum.
 *
 * Two CSS-3D dice sit on a felt table. A click throws them: each die rises on an
 * arc with a sideways drift while its rotations spin through whole turns, then
 * bounces down and squashes as it lands exactly on the orientation that shows
 * the rolled face. The sum counts up with a pop into the readout, the running
 * tally advances, and the throw joins a row of history chips.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DIE = 96;           // pixel edge of one die
const THROW_HEIGHT = 190; // px a die rises on the throw
const TUMBLE_TIME = 1.05; // seconds of spin while airborne
const COUNT_TIME = 0.5;   // seconds the sum takes to tick up
const HISTORY_MAX = 6;    // chips kept in the history row
const PIPS = { 1: [5], 2: [3, 7], 3: [3, 5, 7], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
// Final [rotationX, rotationY] that brings each face to the front, for faces
// built as: 1 front · 2 left · 3 right · 4 top · 5 bottom · 6 back.
const FRONT = { 1: [0, 0], 2: [0, 90], 3: [0, -90], 4: [-90, 0], 5: [90, 0], 6: [0, 180] };
// ---------------------------------------------------------------------------------------------

const table = document.querySelector('[data-table]');
const diceArea = document.querySelector('[data-dice]');
const floater = document.querySelector('[data-floater]');
const sumEl = document.querySelector('[data-sum]');
const totalEl = document.querySelector('[data-total]');
const historyEl = document.querySelector('[data-history]');

const dice = [];
for (let i = 0; i < 2; i++) {
  const slot = document.createElement('div');
  slot.className = 'slot';
  const throwEl = document.createElement('div');
  throwEl.className = 'throw';
  const die = document.createElement('div');
  die.className = 'die';
  const layout = {
    1: 'translateZ(48px)',
    2: 'rotateY(-90deg) translateZ(48px)',
    3: 'rotateY(90deg) translateZ(48px)',
    4: 'rotateX(90deg) translateZ(48px)',
    5: 'rotateX(-90deg) translateZ(48px)',
    6: 'rotateY(180deg) translateZ(48px)',
  };
  for (let v = 1; v <= 6; v++) {
    const face = document.createElement('div');
    face.className = 'face';
    face.style.transform = layout[v].replace('translateZ(48px)', `translateZ(${DIE / 2}px)`);
    PIPS[v].forEach((cell) => {
      const pip = document.createElement('span');
      pip.className = 'pip';
      pip.style.gridArea = `${Math.ceil(cell / 3)} / ${((cell - 1) % 3) + 1}`;
      face.appendChild(pip);
    });
    die.appendChild(face);
  }
  const shadow = document.createElement('span');
  shadow.className = 'die-shadow';
  throwEl.appendChild(die);
  slot.appendChild(throwEl);
  slot.appendChild(shadow);
  diceArea.appendChild(slot);
  dice.push({ die, throwEl, shadow, rx: 0, ry: 0, rz: 0, value: 1 });
}

function setValue(d, v) {
  const [bx, by] = FRONT[v];
  d.rx = bx;
  d.ry = by;
  d.rz = 0;
  d.value = v;
  gsap.set(d.die, { rotationX: bx, rotationY: by, rotationZ: 0 });
}
setValue(dice[0], 3);
setValue(dice[1], 4);

let rolling = false;
let tally = 7;
let shownSum = 7;

function roll() {
  if (rolling) return;
  rolling = true;
  const rollTl = gsap.timeline({ onComplete: () => { rolling = false; } });

  dice.forEach((d, index) => {
    const v = 1 + Math.floor(Math.random() * 6);
    const [bx, by] = FRONT[v];
    // Land on whole turns past the current orientation so the spin is always
    // at least one revolution, whatever pose the die rested in.
    const rx = bx + 360 * Math.ceil((d.rx - bx + 360) / 360);
    const ry = by + 360 * Math.ceil((d.ry - by + 360) / 360);
    const rz = d.rz + 360 * (1 + Math.floor(Math.random() * 2));
    d.rx = rx;
    d.ry = ry;
    d.rz = rz;
    d.value = v;
    const drift = gsap.utils.random(-34, 34);
    const at = index * 0.08;
    rollTl
      .to(d.throwEl, { y: -THROW_HEIGHT, duration: 0.42, ease: 'power2.out' }, at)
      .to(d.throwEl, { x: drift, duration: 0.42, ease: 'power1.out' }, at)
      .to(d.throwEl, { y: 0, duration: 0.62, ease: 'bounce.out' }, at + 0.42)
      .to(d.throwEl, { x: 0, duration: 0.62, ease: 'power1.inOut' }, at + 0.42)
      .to(d.die, { rotationX: rx, rotationY: ry, rotationZ: rz, duration: TUMBLE_TIME, ease: 'power3.out' }, at)
      .to(d.die, { scaleY: 0.86, duration: 0.09, ease: 'power2.in' }, at + TUMBLE_TIME - 0.05)
      .to(d.die, { scaleY: 1, duration: 0.24, ease: 'power2.out' }, at + TUMBLE_TIME + 0.04)
      .to(d.shadow, { scaleX: 0.55, autoAlpha: 0.35, duration: 0.42, ease: 'power2.out' }, at)
      .to(d.shadow, { scaleX: 1, autoAlpha: 1, duration: 0.5, ease: 'bounce.out' }, at + 0.42);
  });

  rollTl.call(() => {
    const total = dice[0].value + dice[1].value;
    const counter = { n: shownSum };
    gsap.to(counter, {
      n: total,
      duration: COUNT_TIME,
      ease: 'power1.out',
      snap: { n: 1 },
      onUpdate: () => {
        shownSum = Math.round(counter.n);
        sumEl.textContent = String(shownSum);
      },
    });
    tally += total;
    totalEl.textContent = String(tally);
    gsap.fromTo(sumEl, { scale: 1.35 }, { scale: 1, duration: 0.5, ease: 'back.out(2.4)' });
    gsap.fromTo(totalEl, { scale: 1.2 }, { scale: 1, duration: 0.4, ease: 'back.out(2)' });

    floater.textContent = `+${total}`;
    gsap.fromTo(floater, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: -8, duration: 0.28, ease: 'power2.out' });
    gsap.to(floater, { autoAlpha: 0, y: -64, duration: 0.6, ease: 'power2.in', delay: 0.35 });

    const chip = document.createElement('span');
    chip.className = 'chip new';
    chip.textContent = `${dice[0].value} + ${dice[1].value}`;
    historyEl.prepend(chip);
    gsap.fromTo(chip, { autoAlpha: 0, y: -8, scale: 0.8 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.35, ease: 'back.out(1.8)' });
    [...historyEl.querySelectorAll('.chip')].forEach((item, i) => {
      if (i > 0) item.classList.remove('new');
    });
    while (historyEl.children.length > HISTORY_MAX) historyEl.lastElementChild.remove();
  }, null, 1.25);
}

table.addEventListener('pointerdown', roll);
