/**
 * Terminal. The transcript is compiled into a list of timed events (typed command, output
 * line, counter, task with a progress bar) and every frame is a pure function of the clock:
 * typed characters, counters and the blinking block cursor are all read off that list, so the
 * sequence can be warm-started, looped or seeked without keeping any state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SCRIPT = [
  ['cmd', 'forge init'],
  ['out', 'Detected SvelteKit · 214 files'],
  ['out', 'Wrote forge.toml'],
  ['out', 'Linked atlas.forge.dev'],
  ['gap'],
  ['cmd', 'forge test --coverage'],
  ['count', 'Running specs', 0.9, 148],
  ['gap'],
  ['cmd', 'forge deploy --prod'],
  ['task', 'Bundling 214 modules', 2.8, 'Bundled 214 modules in 2.8s'],
  ['task', 'Promoting to 12 edge regions', 0.9, 'Edge functions live · 12 regions'],
  ['out', 'Live at https://atlas.forge.dev'],
];
const CPS = 44; // characters per second while a command is typed
const LINE_PAUSE = 0.22; // seconds an output line holds the stage before the next step
const GAP = 0.32; // seconds of blank line before a new command
const BAR_AFTER = 1.2; // tasks that run longer than this many seconds get a progress bar
const BAR_CELLS = 14; // cells in the progress bar
const HOLD = 2.8; // seconds the finished transcript stays before it fades
const FADE = 0.45; // seconds the fade takes, then the transcript restarts
const BLINK = 0.53; // seconds the cursor stays on, then off
const WARMUP = 1.2; // seconds of script already on screen when the page opens
const FONT = 15; // px size of the terminal text in a 720px-tall hero
const LEADING = 27; // px between two lines
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const PALETTE = {
  panel: '#11141a', chrome: '#0d1015', edge: 'rgba(255, 255, 255, 0.1)', ink: '#e9edf3',
  text: '#aab3c0', dim: '#5f6977', path: '#7aa7ff', ok: '#5eea7a', run: '#ffc247', track: '#222831',
};
const DOTS = ['#ff5f57', '#febc2e', '#28c840'];
// ---------------------------------------------------------------------------------------------

// Compile the script: every step gets a start, an end and the rows it occupies.
const events = [];
let clock = 0;
let rows = 1; // the resting prompt at the end
for (let [kind, text = '', duration = 0, extra = 0] of SCRIPT) {
  if (kind === 'gap') {
    clock += GAP;
    rows++;
    continue;
  }
  if (kind === 'cmd') duration = text.length / CPS;
  if (kind === 'out') duration = LINE_PAUSE;
  const bar = kind === 'task' && duration > BAR_AFTER;
  events.push({ at: clock, done: clock + duration, kind, text, duration, extra, bar });
  clock += duration;
  rows += 1 + (bar ? 1 : 0);
}
const END = clock; // when the resting prompt appears
const LOOP = END + HOLD + FADE;

const hero = document.querySelector('.hero');
const copy = document.querySelector('.copy');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const panel = { x: 0, y: 0, w: 0, h: 0, header: 0, footer: 0, pad: 0, scroll: 0 };
let width = 1;
let height = 1;
let unit = 1;
let font = FONT;
let leading = LEADING;
let charW = 9;
let glow = null;
const two = (value) => String(value).padStart(2, '0');

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.7, Math.min(1.3, Math.min(width / 1280, height / 720)));
  font = Math.round(FONT * unit);
  leading = Math.round(LEADING * unit);
  ctx.font = `${font}px ${MONO}`;
  charW = ctx.measureText('0').width;
  panel.header = Math.round(40 * unit);
  panel.footer = Math.round(32 * unit);
  panel.pad = Math.round(22 * unit);
  const inset = Math.round(48 * unit);
  const box = copy.getBoundingClientRect();
  const side = width >= 960;
  panel.x = side ? Math.max(width * 0.47, box.right + inset) : inset;
  panel.y = side ? Math.round(height * 0.12) : Math.round(box.bottom + inset * 0.6);
  panel.w = width - panel.x - inset;
  panel.h = (side ? height - panel.y : height - inset) - panel.y;
  const fit = Math.floor((panel.h - panel.header - panel.footer - panel.pad * 1.6) / leading);
  panel.scroll = Math.max(0, rows - fit);
  glow = ctx.createRadialGradient(panel.x, panel.y + panel.h, 0, panel.x, panel.y + panel.h, Math.max(width, height) * 0.7);
  glow.addColorStop(0, 'rgba(94, 234, 122, 0.1)');
  glow.addColorStop(1, 'rgba(94, 234, 122, 0)');
}

function render(now) {
  const time = (now + WARMUP) % LOOP;
  const fade = Math.min(1, (LOOP - time) / FADE);
  const blink = now % (BLINK * 2) < BLINK;
  const { x, y, w, h, header, footer, pad } = panel;
  const left = x + pad;
  const top = y + header + pad;
  const base = (row) => top + (row + 0.76) * leading;
  const write = (str, col, row, color) => {
    ctx.fillStyle = color;
    ctx.fillText(str, left + col * charW, base(row));
  };
  const marker = (row, done) => write(done ? '✓' : '▸', 2, row, done ? PALETTE.ok : PALETTE.run);
  const prompt = (row) => {
    write('~/atlas', 0, row, PALETTE.path);
    write('$', 9, row, PALETTE.dim);
  };

  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // The window: body, title bar and status bar.
  ctx.beginPath();
  ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, 12 * unit);
  ctx.fillStyle = PALETTE.panel;
  ctx.fill();
  ctx.strokeStyle = PALETTE.edge;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = PALETTE.chrome;
  ctx.fillRect(x, y, w, header);
  ctx.fillRect(x, y + h - footer, w, footer);
  ctx.fillStyle = PALETTE.edge;
  ctx.fillRect(x, y + header, w, 1);
  ctx.fillRect(x, y + h - footer - 1, w, 1);
  ctx.restore();

  // Title bar: traffic lights, a title and a pulsing "live" lamp.
  for (let index = 0; index < 3; index++) {
    ctx.fillStyle = DOTS[index];
    ctx.beginPath();
    ctx.arc(x + (20 + index * 20) * unit, y + header / 2, 5.5 * unit, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.font = `500 ${Math.round(12 * unit)}px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('forge — atlas — zsh', x + w / 2, y + header * 0.64);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.ok;
  ctx.globalAlpha = 0.55 + 0.45 * Math.sin(now * 3);
  ctx.fillText('● live', x + w - pad, y + header * 0.64);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('zsh · node 22.4 · 0 errors', left, y + h - footer * 0.36);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(`${two(Math.floor(now / 60))}:${two(Math.floor(now % 60))}.${String(Math.floor((now * 1000) % 1000)).padStart(3, '0')}`, x + w - pad, y + h - footer * 0.36);

  // The transcript.
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y + header, w, h - header - footer);
  ctx.clip();
  ctx.textAlign = 'left';
  ctx.font = `${font}px ${MONO}`;
  ctx.globalAlpha = fade;
  let row = -panel.scroll;
  let cursorRow = 0;
  let cursorCol = -1;
  let typing = false;
  for (let index = 0; index < events.length; index++) {
    const event = events[index];
    if (event.at > time) break;
    const running = time < event.done;
    const onStage = index === events.length - 1 || time < events[index + 1].at;
    if (event.kind === 'cmd') {
      prompt(row);
      const count = running ? Math.min(event.text.length, Math.floor((time - event.at) * CPS)) : event.text.length;
      write(event.text.slice(0, count), 11, row, PALETTE.ink);
      if (onStage || running) {
        cursorRow = row;
        cursorCol = 11 + count;
        typing = running;
      }
      row++;
    } else if (event.kind === 'out') {
      marker(row, true);
      write(event.text, 4, row, PALETTE.text);
      if (onStage) {
        cursorRow = row;
        cursorCol = 4 + event.text.length + 1;
      }
      row++;
    } else if (event.kind === 'count') {
      marker(row, !running);
      const progress = Math.min(1, (time - event.at) / event.duration);
      write(running ? `${event.text}  ${String(Math.floor(progress * event.extra)).padStart(3)} / ${event.extra}` : `${event.extra} specs · 0 failed · ${event.duration.toFixed(1)}s`, 4, row, PALETTE.text);
      row++;
    } else {
      marker(row, !running);
      write(running ? event.text : event.extra, 4, row, running ? PALETTE.ink : PALETTE.text);
      row++;
      if (event.bar) {
        const progress = running ? Math.min(1, (time - event.at) / event.duration) : 1;
        const filled = progress * BAR_CELLS;
        for (let cell = 0; cell < BAR_CELLS; cell++) {
          const share = Math.max(0, Math.min(1, filled - cell));
          const cellX = left + (4 + cell) * charW + 1;
          const cellY = base(row) - font * 0.62;
          ctx.globalAlpha = fade;
          ctx.fillStyle = PALETTE.track;
          ctx.fillRect(cellX, cellY, charW - 3, font * 0.66);
          if (share > 0) {
            ctx.globalAlpha = share * fade;
            ctx.fillStyle = PALETTE.ok;
            ctx.fillRect(cellX, cellY, charW - 3, font * 0.66);
          }
        }
        ctx.globalAlpha = fade;
        write(`${String(Math.round(progress * 100)).padStart(3)}%  ${(running ? time - event.at : event.duration).toFixed(1)}s`, 4 + BAR_CELLS + 1, row, PALETTE.dim);
        row++;
      }
    }
  }
  if (time >= END) {
    prompt(row);
    cursorRow = row;
    cursorCol = 11;
  }
  if (cursorCol >= 0 && (typing || blink)) {
    ctx.globalAlpha = fade;
    ctx.fillStyle = PALETTE.ink;
    ctx.fillRect(left + cursorCol * charW, base(cursorRow) - font * 0.78, charW - 1, font);
  }
  ctx.restore();
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
