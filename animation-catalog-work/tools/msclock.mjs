// mscheck: find pages that feed an undivided millisecond clock (a requestAnimationFrame
// timestamp or performance.now(), less a start mark) into timings written in seconds.
// Such a page strobes through its whole loop many times a second, while every still of it
// looks like a valid moment, so the gate's three frames cannot see it.
// A constant counts as written in seconds when it has a fraction, or is a small integer
// above one; milliseconds are written 16, 60, 100, 250, 500, 1000.
// Usage: node tools/msclock.mjs [pattern root]   (default: the catalog's patterns folder)
import fs from 'node:fs';
import path from 'node:path';

const root = process.argv[2] || '/Users/billyribeiro/clones/animation-catalog/patterns';
const MS = '(?:now|ts|time|timestamp|t|performance\\.now\\(\\))';
const TOKEN = '(-?\\d+(?:\\.\\d+)?|[A-Za-z_$][\\w$]*(?:\\[\\d+\\])?)';
const flags = [];
let files = 0;

const secondsLike = (n) => Number.isFinite(n) && n > 1.01 && n < 120 && (n !== Math.floor(n) || n <= 9);

function constants(src) {
  const map = new Map();
  for (const m of src.matchAll(/(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(\[[-\d.,\s]*\]|[-\d.]+)/g)) {
    if (m[2].startsWith('[')) map.set(m[1], [...m[2].matchAll(/-?\d+(?:\.\d+)?/g)].map((x) => parseFloat(x[0])));
    else if (/^-?\d+(?:\.\d+)?$/.test(m[2])) map.set(m[1], parseFloat(m[2]));
  }
  return map;
}

const value = (tok, consts) => {
  if (/^-?\d+(?:\.\d+)?$/.test(tok)) return parseFloat(tok);
  const arr = /^([\w$]+)\[(\d+)\]$/.exec(tok);
  if (arr) { const a = consts.get(arr[1]); return Array.isArray(a) ? a[+arr[2]] : NaN; }
  const n = consts.get(tok);
  return typeof n === 'number' ? n : NaN;
};

function definition(src, fn) {
  const m = new RegExp(`(?:function\\s+${fn}\\s*\\(\\s*(\\w+)|(?:const|let|var)\\s+${fn}\\s*=\\s*(?:function\\s*\\w*\\s*\\(\\s*(\\w+)|(?:\\(\\s*(\\w+)\\s*\\)|(\\w+))\\s*=>))`).exec(src);
  if (!m) return null;
  const ls = src.slice(m.index).split('\n').slice(0, 120);
  const end = ls.findIndex((l, i) => i > 0 && /^\}/.test(l));
  return { param: m[1] || m[2] || m[3] || m[4], text: ls.slice(0, end < 0 ? ls.length : end + 1).join('\n') };
}

for (const cat of fs.readdirSync(root)) {
  const catDir = path.join(root, cat);
  if (!fs.statSync(catDir).isDirectory()) continue;
  for (const name of fs.readdirSync(catDir)) {
    const f = path.join(catDir, name, 'main.js');
    if (!fs.existsSync(f)) continue;
    files++;
    const src = fs.readFileSync(f, 'utf8');
    const consts = constants(src);
    const line = (i) => src.slice(0, i).split('\n').length;
    const text = (i) => src.slice(i, i + 90).replace(/\s+/g, ' ');
    const note = (why, i) => flags.push(`${cat}.${name}  line ${line(i)}  [${why}]  ${text(i)}`);
    const judged = (v) => (secondsLike(v) ? 'seconds' : Number.isNaN(v) ? 'unresolved' : '');

    // The modulus applied inline to the undivided difference.
    for (const m of src.matchAll(new RegExp(`\\(\\s*${MS}\\s*-\\s*[\\w.]+\\s*\\)\\s*%\\s*${TOKEN}`, 'g'))) {
      const why = judged(value(m[1], consts));
      if (why) note(`inline % ${why}`, m.index);
    }

    // A function that takes a loop modulus of its own parameter without converting it, and
    // is somewhere called with what looks like a millisecond value: a timestamp, a timestamp
    // less a start mark, or a name that was assigned from one without a division.
    for (const m of src.matchAll(/(?:function\s+([A-Za-z_$][\w$]*)\s*\(\s*(\w+)|(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:function\s*\w*\s*\(\s*(\w+)|(?:\(\s*(\w+)\s*\)|(\w+))\s*=>))/g)) {
      const fn = m[1] || m[3];
      const def = definition(src, fn);
      if (!def || def.param !== (m[2] || m[4] || m[5] || m[6])) continue;
      const p = def.param.replace(/\$/g, '\\$');
      if (new RegExp(`${p}\\s*[*/]\\s*(?:1000|0\\.001|1e3)\\b`).test(def.text)) continue;
      const mod = [...def.text.split('\n').slice(1).join('\n').matchAll(new RegExp(`${p}\\s*%\\s*${TOKEN}`, 'g'))].map((c) => value(c[1], consts)).filter(secondsLike);
      if (!mod.length) continue;
      const calls = [...src.matchAll(new RegExp(`(?<![.\\w$])(?<!function\\s+)${fn}\\(((?:[^()\\n]|\\([^()\\n]*\\))*)\\)`, 'g'))].map((c) => ({ arg: c[1].trim(), at: c.index }));
      // Registered straight as a frame callback, the parameter is the millisecond timestamp.
      const asCallback = new RegExp(`requestAnimationFrame\\(\\s*${fn}\\s*\\)`).test(src);
      const inSeconds = (a) => /\/\s*1000|\*\s*0\.001|\/\s*1e3|Sec\b/.test(a);
      const secFed = calls.some((c) => inSeconds(c.arg));
      const msFed = asCallback || calls.find((c) => {
        if (!c.arg || inSeconds(c.arg)) return false;
        if (/performance\.now|Date\.now|nowMs|\bms\b|Ms\b/.test(c.arg)) return true;
        if (!/^(?:now|elapsed|ts|time|t|\w+\s*-\s*\w+)$/.test(c.arg)) return false;
        // A bare name is a clock only if it was assigned from a timestamp without a division.
        const bare = /^[A-Za-z_$][\w$]*$/.test(c.arg) ? new RegExp(`(?:const|let|var)\\s+${c.arg}\\s*=\\s*[^;\\n]*`).exec(src) : null;
        return !bare || (/performance\.now|Date\.now|nowMs|\bms\b/.test(bare[0]) && !/\/\s*1000|\*\s*0\.001|\/\s*1e3/.test(bare[0]));
      });
      if (msFed) note(`${fn}(${def.param}) takes ${def.param} % ${mod[0]}${asCallback ? ', is a frame callback' : ''}${secFed ? ', also called with seconds' : ''}`, msFed === true ? m.index : msFed.at);
    }

    // A division written just after the closing parenthesis converts the clock at the call.
    for (const m of src.matchAll(new RegExp(`([A-Za-z_$][\\w$]*)\\(\\s*\\(?\\s*${MS}\\s*-\\s*[\\w.]+\\s*\\)?\\s*\\)(?!\\s*[*/])`, 'g'))) {
      const callee = m[1];
      if (/^(Math|parseInt|parseFloat|Number|String|Array|Object)$/.test(callee)) continue;
      const def = definition(src, callee);
      if (!def) continue;
      const p = def.param.replace(/\$/g, '\\$');
      const body = def.text;
      if (new RegExp(`${p}\\s*[*/]\\s*(?:1000|0\\.001|1e3)\\b`).test(body)) continue;
      if (new RegExp(`(?:const|let|var)\\s+\\w+\\s*=\\s*${p}\\s*;`).test(body)) continue;
      if (body.split('\n').length <= 2) {
        // A one-line helper (a clamp or an ease) takes the units of its call site.
        const at = src.lastIndexOf('\n', m.index) + 1;
        const call = src.slice(at, src.indexOf('\n', m.index));
        for (const c of call.matchAll(new RegExp(`(?:[-+]|[(,]\\s*)${TOKEN}\\s*[,)]`, 'g'))) {
          const why = judged(value(c[1], consts));
          if (why) { note(`${callee}: call-site constant ${why}`, at); break; }
        }
        continue;
      }
      const rest = body.split('\n').slice(1).join('\n');
      for (const c of rest.matchAll(new RegExp(`${p}\\s*(?:%|[<>]=?|[-+])\\s*${TOKEN}`, 'g'))) {
        const why = judged(value(c[1], consts));
        if (why) { note(`${callee}(${def.param}): constant ${why}`, m.index); break; }
      }
    }
  }
}

console.log(`${files} main.js files read; ${flags.length} places give an undivided millisecond clock to a constant written in seconds:`);
for (const l of [...new Set(flags)]) console.log(l);
