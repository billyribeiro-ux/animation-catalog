/**
 * Compact dark chat card that cycles through an animated 3-dot typing indicator
 * and springs structured assistant reply bubbles into view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DOT_WAVE_DURATION = 0.42; // seconds for each typing dot bounce
const TYPING_HOLD = 0.85; // seconds the typing pill pulses before the reply springs in
const SPRING_DURATION = 0.52; // seconds for a reply bubble spring entrance
const CYCLE_PAUSE = 1.4; // seconds the finished thread holds before looping
// ---------------------------------------------------------------------------------------------

const typing1 = document.querySelector('[data-typing-1]');
const typing2 = document.querySelector('[data-typing-2]');
const reply1 = document.querySelector('[data-reply-1]');
const reply2 = document.querySelector('[data-reply-2]');
const dots1 = [...document.querySelectorAll('[data-dot-1]')];
const dots2 = [...document.querySelectorAll('[data-dot-2]')];
const agentState = document.querySelector('[data-agent-state]');
const replayBtn = document.querySelector('[data-replay]');

// Continuous smooth dot wave runs on both typing indicators.
gsap.to(dots1, {
  y: -6,
  scale: 1.18,
  opacity: 0.45,
  duration: DOT_WAVE_DURATION,
  stagger: { each: 0.14, repeat: -1, yoyo: true },
  ease: 'sine.inOut',
});
gsap.to(dots2, {
  y: -6,
  scale: 1.18,
  opacity: 0.45,
  duration: DOT_WAVE_DURATION,
  stagger: { each: 0.14, repeat: -1, yoyo: true },
  ease: 'sine.inOut',
});

function setInitialStates() {
  gsap.set(typing1, { display: 'inline-flex', opacity: 1, scale: 1, y: 0 });
  gsap.set(reply1, { display: 'none', opacity: 0, scale: 0.86, y: 14 });
  gsap.set(typing2, { display: 'none', opacity: 0, scale: 0.86, y: 12 });
  gsap.set(reply2, { display: 'none', opacity: 0, scale: 0.86, y: 14 });
  agentState.textContent = 'Typing response…';
}

setInitialStates();

const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.2 });

const tReply1 = TYPING_HOLD;
const tTyping2 = tReply1 + SPRING_DURATION + 0.25;
const tReply2 = tTyping2 + TYPING_HOLD;
const tReset = tReply2 + SPRING_DURATION + CYCLE_PAUSE;

tl.call(setInitialStates, null, 0)
  // First typing bubble exits -> Reply 1 springs in
  .to(typing1, { opacity: 0, scale: 0.78, y: -6, duration: 0.2, ease: 'power2.in' }, tReply1)
  .set(typing1, { display: 'none' }, tReply1 + 0.2)
  .set(reply1, { display: 'block' }, tReply1 + 0.2)
  .call(() => { agentState.textContent = 'Online · Checking build'; }, null, tReply1 + 0.2)
  .fromTo(
    reply1,
    { opacity: 0, scale: 0.84, y: 16 },
    { opacity: 1, scale: 1, y: 0, duration: SPRING_DURATION, ease: 'back.out(1.75)', immediateRender: false },
    tReply1 + 0.21
  )
  // Second typing bubble springs in
  .set(typing2, { display: 'inline-flex' }, tTyping2)
  .call(() => { agentState.textContent = 'Typing metrics…'; }, null, tTyping2)
  .fromTo(
    typing2,
    { opacity: 0, scale: 0.82, y: 12 },
    { opacity: 1, scale: 1, y: 0, duration: 0.3, ease: 'back.out(1.8)', immediateRender: false },
    tTyping2 + 0.01
  )
  // Second typing bubble exits -> Reply 2 status chip springs in
  .to(typing2, { opacity: 0, scale: 0.78, y: -6, duration: 0.2, ease: 'power2.in' }, tReply2)
  .set(typing2, { display: 'none' }, tReply2 + 0.2)
  .set(reply2, { display: 'flex' }, tReply2 + 0.2)
  .call(() => { agentState.textContent = 'Online · Ready'; }, null, tReply2 + 0.2)
  .fromTo(
    reply2,
    { opacity: 0, scale: 0.84, y: 16 },
    { opacity: 1, scale: 1, y: 0, duration: SPRING_DURATION, ease: 'back.out(1.75)', immediateRender: false },
    tReply2 + 0.21
  )
  // Hold finished thread, then fade cleanly before looping
  .to([reply1, reply2], { opacity: 0, y: -10, duration: 0.35, ease: 'power2.in' }, tReset);

replayBtn.addEventListener('click', () => tl.restart());
