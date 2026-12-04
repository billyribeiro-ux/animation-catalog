/**
 * One-time-code boxes. Six single-digit fields: each digit that lands pops its box
 * (a scale press with a springy release and a small drop-in for the digit), focus
 * auto-advances to the next empty box, and completing all six turns the approval
 * button on with a little bump. Pasting distributes the digits; backspace on an empty
 * box steps back and clears the previous one. A resend countdown ticks beside the
 * button.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const POP_SCALE = 1.16; // how far a filled box presses out
const POP_TIME = 0.5; // seconds for the springy settle
const RESEND_FROM = 27; // seconds on the resend countdown
// ---------------------------------------------------------------------------------------------

const wrap = document.querySelector('[data-otp]');
const cells = [...wrap.querySelectorAll('input')];
const verify = document.querySelector('[data-verify]');
const resend = document.querySelector('[data-resend]');
const secEl = document.querySelector('[data-sec]');

const pop = (cell) => {
  gsap.fromTo(cell, { scale: POP_SCALE }, { scale: 1, duration: POP_TIME, ease: 'back.out(2.4)', clearProps: 'transform' });
  gsap.fromTo(cell, { y: 8, opacity: 0.4 }, { y: 0, opacity: 1, duration: 0.32, ease: 'power2.out', clearProps: 'all' });
};

const digits = () => cells.map((c) => (c.value.match(/\d/) || [''])[0]).join('');

const refresh = () => {
  const full = digits().length === cells.length;
  if (full !== verify.classList.contains('on')) {
    verify.classList.toggle('on', full);
    verify.disabled = !full;
    if (full) gsap.fromTo(verify, { scale: 0.95 }, { scale: 1, duration: 0.45, ease: 'back.out(2)' });
  }
};

const advance = (from) => {
  for (let i = from; i < cells.length; i++) {
    if (!cells[i].value) {
      cells[i].focus();
      return;
    }
  }
  cells[cells.length - 1].focus();
};

const place = (start, str) => {
  const d = str.replace(/\D/g, '');
  let index = start;
  for (const ch of d) {
    if (index >= cells.length) break;
    cells[index].value = ch;
    pop(cells[index]);
    index++;
  }
  advance(start);
  refresh();
};

cells.forEach((cell, index) => {
  cell.addEventListener('focus', () => cell.select());

  cell.addEventListener('input', () => {
    const d = cell.value.replace(/\D/g, '');
    if (d.length > 1) {
      place(index, d); // paste or a multi-character drop; place() redistributes the values
    } else {
      cell.value = d;
      if (d) {
        pop(cell);
        advance(index + 1);
      }
      refresh();
    }
  });

  cell.addEventListener('keydown', (e) => {
    if (e.key === 'Backspace' && !cell.value && index > 0) {
      cells[index - 1].value = '';
      cells[index - 1].focus();
      refresh();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      cells[index - 1].focus();
    } else if (e.key === 'ArrowRight' && index < cells.length - 1) {
      cells[index + 1].focus();
    }
  });

  cell.addEventListener('paste', (e) => {
    const text = e.clipboardData ? e.clipboardData.getData('text') : '';
    if (text) {
      e.preventDefault();
      place(index, text);
    }
  });
});

let sec = RESEND_FROM;
const timer = setInterval(() => {
  sec = Math.max(0, sec - 1);
  secEl.textContent = String(sec);
  if (sec === 0) {
    clearInterval(timer);
    resend.innerHTML = 'Resend the code <b>now</b>';
  }
}, 1000);
