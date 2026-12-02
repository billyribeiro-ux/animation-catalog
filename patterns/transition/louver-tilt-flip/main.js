/**
 * Louver tilt flip: five wide horizontal louvers rotate around their horizontal centers in
 * 3D perspective with a top-to-bottom stagger, revealing the alternate view printed on their
 * reverse faces along with dynamic edge-on shading.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LOUVER_COUNT = 5; // number of wide horizontal louvers spanning the viewport
const FLIP_DURATION = 1.45; // seconds for each louver to tilt 180 degrees
const STAGGER = 0.16; // seconds between consecutive louvers starting their tilt
const DEPTH_DIP = -110; // z-axis push in pixels at midpoint for 3D clearance
const EASE = 'power2.inOut'; // rotational easing curve
// ---------------------------------------------------------------------------------------------

const stack = document.querySelector('[data-stack]');
const tplFront = document.querySelector('#tpl-front');
const tplBack = document.querySelector('#tpl-back');
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');

const louvers = [];
const frontShades = [];
const backShades = [];

for (let i = 0; i < LOUVER_COUNT; i++) {
  const louver = document.createElement('div');
  louver.className = 'louver';

  const front = document.createElement('div');
  front.className = 'louver__face louver__face--front';
  const frontSlice = document.createElement('div');
  frontSlice.className = 'louver__slice';
  frontSlice.style.top = `${-i * (100 / LOUVER_COUNT)}vh`;
  frontSlice.appendChild(tplFront.content.cloneNode(true));
  const frontShade = document.createElement('div');
  frontShade.className = 'louver__shade';
  front.append(frontSlice, frontShade);

  const back = document.createElement('div');
  back.className = 'louver__face louver__face--back';
  const backSlice = document.createElement('div');
  backSlice.className = 'louver__slice';
  backSlice.style.top = `${-i * (100 / LOUVER_COUNT)}vh`;
  backSlice.appendChild(tplBack.content.cloneNode(true));
  const backShade = document.createElement('div');
  backShade.className = 'louver__shade';
  back.append(backSlice, backShade);

  louver.append(front, back);
  stack.appendChild(louver);

  louvers.push(louver);
  frontShades.push(frontShade);
  backShades.push(backShade);
}

let flipped = false;
let timeline = null;

function toggleFlip() {
  if (timeline) timeline.kill();
  const targetFlipped = !flipped;
  const targetAngle = targetFlipped ? -180 : 0;

  timeline = gsap.timeline({
    onComplete() {
      flipped = targetFlipped;
      document.body.classList.toggle('is-flipped', flipped);
      label.textContent = flipped ? 'Tilt Louvers to Daylight' : 'Tilt Louvers to Nocturne';
      timeline = null;
    },
  });

  louvers.forEach((louver, i) => {
    const startAt = i * STAGGER;
    const proxy = { angle: gsap.getProperty(louver, 'rotateX') };

    timeline.to(proxy, {
      angle: targetAngle,
      duration: FLIP_DURATION,
      ease: EASE,
      onUpdate() {
        const deg = proxy.angle;
        const rad = (Math.abs(deg) * Math.PI) / 180;
        const edge = Math.sin(rad); // 0 at flat, 1 when edge-on at 90deg
        gsap.set(louver, {
          rotateX: deg,
          z: DEPTH_DIP * edge,
        });
        frontShades[i].style.opacity = String((edge * 0.65).toFixed(3));
        backShades[i].style.opacity = String((edge * 0.65).toFixed(3));
      },
    }, startAt);
  });

  // Switch button styling midway through the wave.
  timeline.call(() => {
    document.body.classList.toggle('is-flipped', targetFlipped);
  }, [], FLIP_DURATION * 0.55 + STAGGER * 2);
}

trigger.addEventListener('click', toggleFlip);
