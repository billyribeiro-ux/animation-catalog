/**
 * Streaming chat answer.
 *
 * Sending a question pops the bubble in, runs a short thinking shimmer, then
 * streams the answer word by word — each word fades up as it lands and the
 * bubble grows around it, with a block caret pulsing at the stream's edge.
 * The send button morphs into a stop square while the answer is being written
 * and back to an arrow once it completes.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const THINK_MS = 900;  // how long the thinking shimmer holds before words arrive
const WORD_MS = 18;    // milliseconds between landed words (54 words settle about 1.9 s after the click)
const WORD_FADE = 0.16; // seconds for one word to fade up
const CARET_HOLD = 0.05; // seconds the caret lingers after the last word
const ANSWER =
  'Through Q3 the fiftieth percentile held at two hundred and twelve milliseconds, a brief spike to four hundred and eighty landed during the September index rebuild, and the October cache rewrite pulled the ninety-ninth percentile down eleven percent. The team now publishes a weekly latency digest so regressions surface before the morning peak hits.';
// ---------------------------------------------------------------------------------------------

const thread = document.querySelector('[data-thread]');
const input = document.querySelector('[data-input]');
const btn = document.querySelector('[data-send]');
let busy = false;

function send() {
  if (busy) return;
  busy = true;
  const question = input.value.trim() || 'Summarise the Q3 latency report';
  input.value = '';
  input.disabled = true;
  btn.classList.add('stop');
  btn.setAttribute('aria-label', 'Stop generating');

  const userMsg = document.createElement('div');
  userMsg.className = 'msg user';
  const userText = document.createElement('p');
  userText.textContent = question;
  userMsg.append(userText);
  thread.append(userMsg);
  gsap.from(userMsg, { y: 16, scale: 0.94, autoAlpha: 0, duration: 0.34, ease: 'back.out(1.7)', transformOrigin: '100% 100%' });

  const thinking = document.createElement('div');
  thinking.className = 'thinking';
  thinking.innerHTML = '<i></i><i></i><i></i>';
  thread.append(thinking);
  gsap.from(thinking, { autoAlpha: 0, y: 10, duration: 0.28, ease: 'power2.out' });
  thread.scrollTop = thread.scrollHeight;

  setTimeout(() => {
    thinking.remove();

    const botMsg = document.createElement('div');
    botMsg.className = 'msg bot';
    const text = document.createElement('p');
    botMsg.append(text);
    const caret = document.createElement('span');
    caret.className = 'caret';
    text.append(caret);
    thread.append(botMsg);
    gsap.from(botMsg, { autoAlpha: 0, y: 10, duration: 0.24, ease: 'power2.out' });
    // A soft pulse instead of a hard blink, so the caret never leaves the frame.
    gsap.to(caret, { opacity: 0.4, duration: 0.42, yoyo: true, repeat: -1, ease: 'sine.inOut' });

    const words = ANSWER.split(' ');
    let index = 0;
    const stream = setInterval(() => {
      if (index >= words.length) {
        clearInterval(stream);
        settle(caret);
        return;
      }
      const word = document.createElement('span');
      word.className = 'word';
      word.textContent = words[index];
      text.insertBefore(word, caret);
      text.insertBefore(document.createTextNode(' '), caret);
      gsap.from(word, { autoAlpha: 0, y: 10, duration: WORD_FADE, ease: 'power2.out' });
      thread.scrollTop = thread.scrollHeight;
      index += 1;
    }, WORD_MS);
  }, THINK_MS);
}

function settle(caret) {
  btn.classList.remove('stop');
  btn.setAttribute('aria-label', 'Send message');
  input.disabled = false;
  busy = false;
  gsap.killTweensOf(caret);
  gsap.set(caret, { opacity: 1 });
  setTimeout(() => {
    gsap.to(caret, { autoAlpha: 0, duration: 0.3, onComplete: () => caret.remove() });
  }, CARET_HOLD * 1000);
}

btn.addEventListener('click', send);
