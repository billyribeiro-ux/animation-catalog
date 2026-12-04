/**
 * Chat bubbles entering. The conversation plays itself: a three-dot typing indicator pops in
 * at the bottom of the stream and its dots bounce, then it gives way to the message, which
 * springs cleanly from the bottom-left with a back-out overshoot (replies spring from the
 * bottom-right). The header status flips between online and typing. After the last message
 * the thread fades and the loop restarts.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TYPING_BASE = 0.55; // seconds the typing indicator always stays up
const TYPING_PER_CHAR = 0.008; // extra indicator seconds per character of the coming reply
const SPRING = 0.5; // seconds a bubble takes to spring in
const GAP = 0.35; // seconds of quiet between a bubble and the next indicator
const HOLD = 1.6; // seconds the finished conversation holds before it fades
const FADE = 0.4; // seconds the fade out takes
// ---------------------------------------------------------------------------------------------

const SEED = [
  { from: 'me', text: 'Hi — my order #2841 arrived with a cracked lid.' },
  { from: 'them', text: 'Oh no. So sorry about that — let me make it right.' },
];
const SCRIPT = [
  { from: 'them', text: 'A replacement is already packed — it lands Thursday.' },
  { from: 'me', text: 'That was fast. Thank you!' },
  { from: 'them', text: 'Anytime. Anything else I can help with?' },
];

const stream = document.querySelector('[data-stream]');
const statusEl = document.querySelector('[data-status]');
const dotEl = document.querySelector('[data-dot]');

function makeTyping() {
  const bubble = document.createElement('div');
  bubble.className = 'bubble them typing';
  for (let i = 0; i < 3; i++) {
    const dot = document.createElement('span');
    dot.className = 'dot';
    bubble.appendChild(dot);
  }
  return bubble;
}

function makeBubble(message) {
  const bubble = document.createElement('div');
  bubble.className = 'bubble ' + message.from;
  bubble.textContent = message.text;
  return bubble;
}

function setStatus(text) {
  statusEl.textContent = text;
  dotEl.style.background = text === 'online' ? '#5eea7a' : '#ffc247';
}

function playCycle() {
  stream.innerHTML = '';
  SEED.forEach((message) => stream.appendChild(makeBubble(message)));
  const timeline = gsap.timeline({ onComplete: playCycle });
  let t = 0.5;

  SCRIPT.forEach((message) => {
    const typing = makeTyping();
    const dots = typing.querySelectorAll('.dot');
    let dotsTween = null;

    timeline.call(
      () => {
        stream.appendChild(typing);
        gsap.from(typing, { y: 12, autoAlpha: 0, scale: 0.9, duration: 0.28, ease: 'power2.out' });
        dotsTween = gsap.to(dots, {
          y: -7,
          scale: 1.4,
          duration: 0.32,
          stagger: 0.13,
          yoyo: true,
          repeat: -1,
          ease: 'sine.inOut',
        });
        setStatus('typing…');
      },
      null,
      t
    );
    t += TYPING_BASE + message.text.length * TYPING_PER_CHAR;

    timeline.call(
      () => {
        if (dotsTween) dotsTween.kill();
        gsap.to(typing, {
          autoAlpha: 0,
          y: -8,
          scale: 0.9,
          duration: 0.2,
          ease: 'power2.in',
          onComplete: () => typing.remove(),
        });
        const bubble = makeBubble(message);
        stream.appendChild(bubble);
        gsap.fromTo(
          bubble,
          { y: 20, scale: 0.82, autoAlpha: 0 },
          {
            y: 0,
            scale: 1,
            autoAlpha: 1,
            duration: SPRING,
            ease: 'back.out(2)',
            transformOrigin: message.from === 'them' ? '0% 100%' : '100% 100%',
          }
        );
        setStatus('online');
      },
      null,
      t
    );
    t += SPRING + GAP;
  });

  timeline.call(
    () => {
      gsap.to(stream.children, { autoAlpha: 0, y: 10, duration: FADE, stagger: 0.05, ease: 'power2.in' });
    },
    null,
    t + HOLD
  );
  timeline.call(
    () => {
      stream.innerHTML = '';
    },
    null,
    t + HOLD + FADE + 0.5
  );
}

playCycle();
