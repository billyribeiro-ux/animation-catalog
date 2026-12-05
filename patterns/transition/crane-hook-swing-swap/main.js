/**
 * Crane hook swing swap. A trolley runs in on the jib rail, drops its hook onto the old
 * panel and lifts the whole view away with a load sway; the next panel is then lowered
 * from above, lands on its footings with a squash and rebound, and the hook swings back
 * out. All positions are computed from one state object each frame, so every tween stays
 * mechanically consistent.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const APPROACH = 0.4; // seconds for the trolley to run in and drop the hook
const LIFT = 0.55; // seconds to lift the old panel away
const LIFT_AT = 0.35; // timeline second the lift starts
const LOWER = 0.75; // seconds to lower the new panel
const LOWER_AT = 0.9; // timeline second the lower starts (as the lift ends)
const SETTLE_AT = 1.65; // timeline second the panel lands
const SWAY_DEG = 2.4; // load sway at the widest point
const REBOUND = 9; // px of rebound after landing
// ---------------------------------------------------------------------------------------------

const slot = document.querySelector('[data-slot]');
const site = document.querySelector('[data-site]');
const panelA = document.querySelector('[data-panel="a"]');
const panelB = document.querySelector('[data-panel="b"]');
const seatedChip = document.querySelector('[data-seated]');
const trolley = document.querySelector('[data-trolley]');
const cable = document.querySelector('[data-cable]');
const hook = document.querySelector('[data-hook]');
const dispatchBtn = document.querySelector('[data-dispatch]');
const replayBtn = document.querySelector('[data-replay]');

const RAIL_Y = 76;
const state = { trolley: 0, cable: 0, lift: 0, drop: 0, rebound: 0, squash: 0, release: 0 };
let seat = 'A'; // which panel the hook is carrying
let slotRect = null;
let playing = false;

function layout() {
  slotRect = slot.getBoundingClientRect();
  renderCrane();
}

function renderCrane() {
  if (!slotRect) return;
  const cxSlot = slotRect.left + slotRect.width / 2;
  const trolleyX = gsap.utils.interpolate(window.innerWidth + 90, cxSlot, state.trolley);
  const travel = slotRect.top - RAIL_Y + slotRect.height + 90;

  const offset = -travel * (seat === 'A' ? state.lift : 1 - state.drop);
  const reb = state.rebound;
  const yBonus = -Math.sin(Math.min(1, reb) * Math.PI) * REBOUND;
  const hookY = slotRect.top + offset - 42 + yBonus - state.release * 70;

  const sway = Math.sin(state.lift * Math.PI * 2.4) * SWAY_DEG * (1 - state.lift);
  const swayDown = Math.sin(state.drop * Math.PI) * SWAY_DEG;
  const loadSway = sway + swayDown;
  const squash = 1 - state.squash * 0.016;

  trolley.style.transform = `translateX(${trolleyX - 24}px)`;
  cable.style.left = `${trolleyX - 1}px`;
  cable.style.height = `${Math.max(6, hookY - RAIL_Y - 18)}px`;
  hook.style.opacity = String(gsap.utils.clamp(0, 1, 1 - state.release * 1.4));
  hook.style.transform = `translate(${trolleyX - 15}px, ${hookY}px) rotate(${loadSway * -1.5}deg)`;
  const panel = seat === 'A' ? panelA : panelB;
  panel.style.transform = `translateY(${offset + yBonus}px) rotate(${loadSway}deg) scaleY(${squash})`;
}

function seatB() {
  seat = 'B';
  panelA.hidden = true;
  panelB.hidden = false;
  renderCrane();
}

function impact() {
  gsap.fromTo(
    site,
    { y: 0 },
    { y: 4, duration: 0.07, yoyo: true, repeat: 1, ease: 'power1.inOut', clearProps: 'transform' }
  );
  gsap.to(seatedChip, { opacity: 1, duration: 0.35, delay: 0.15 });
}

function reset() {
  playing = false;
  tl.pause(0);
  state.trolley = 0;
  state.cable = 0;
  state.lift = 0;
  state.drop = 0;
  state.rebound = 0;
  state.squash = 0;
  state.release = 0;
  hook.style.opacity = '';
  seat = 'A';
  panelB.hidden = true;
  panelB.style.transform = '';
  panelA.hidden = false;
  panelA.style.transform = '';
  gsap.killTweensOf([site, seatedChip]);
  gsap.set(seatedChip, { opacity: 0 });
  gsap.set(site, { y: 0 });
  renderCrane();
}

const tl = gsap.timeline({
  paused: true,
  onUpdate: renderCrane,
  onComplete: () => {
    playing = false;
  },
});
tl.to(state, { trolley: 1, cable: 1, duration: APPROACH, ease: 'power2.out' }, 0)
  .to(state, { lift: 1, duration: LIFT, ease: 'power2.in' }, LIFT_AT)
  .call(seatB, null, LIFT_AT + LIFT)
  .to(state, { drop: 1, duration: LOWER, ease: 'none' }, LOWER_AT)
  .to(state, { squash: 1, duration: 0.09, ease: 'power2.out' }, SETTLE_AT)
  .to(state, { squash: 0, duration: 0.34, ease: 'power2.out' }, SETTLE_AT + 0.09)
  .to(state, { rebound: 1, duration: 0.5, ease: 'power2.out' }, SETTLE_AT)
  .to(state, { release: 1, duration: 0.4, ease: 'power2.out' }, SETTLE_AT + 0.15)
  .call(impact, null, SETTLE_AT)
  .to(state, { cable: 0, duration: 0.45, ease: 'power2.in' }, SETTLE_AT + 0.2)
  .to(state, { trolley: 0, duration: 0.5, ease: 'power2.in' }, SETTLE_AT + 0.35);

dispatchBtn.addEventListener('click', () => {
  if (playing) return;
  playing = true;
  if (seat === 'B') {
    panelB.hidden = true;
    panelB.style.transform = '';
    panelA.hidden = false;
    seat = 'A';
  }
  tl.restart();
});
replayBtn.addEventListener('click', reset);

window.addEventListener('resize', layout);
layout();
requestAnimationFrame(function first() {
  renderCrane();
});
