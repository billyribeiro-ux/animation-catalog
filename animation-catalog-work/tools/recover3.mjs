// Rebuilds the stage 3 work directory as it stood when the model limit stopped the work, from
// the harness's own record of every tool call of the session and its subagents.
//   node recover3.mjs <copy of db.sqlite> <work root> [from ISO] [to ISO]
// Every recorded Write and Edit is applied again and every recorded shell command is run again
// in the order it happened, inside a shell that cannot reach the network or write outside the
// work root. Paths under /tmp/catalog-* are mapped into the work root, so nothing is written
// to /tmp. A command that would start a server, a browser, a build or a long sleep is not run;
// only the files it writes with a heredoc are restored. `date` is replaced by one that prints
// the time of the recorded step, so notes keep their original times.
import { DatabaseSync } from 'node:sqlite';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

// --main-only replays the main session's own steps alone (for a window in which subagents only
// worked inside the catalog, which the confinement keeps read-only).
const argv = process.argv.slice(2).filter((arg) => arg !== '--main-only');
const mainOnly = process.argv.includes('--main-only');
const [dbFile, workRoot, fromArg, toArg] = argv;
if (!dbFile || !workRoot) {
  console.error('usage: recover3.mjs <db.sqlite copy> <work root> [from ISO] [to ISO]');
  process.exit(2);
}
const MAIN = 'sess_01235dc9-3c59-454e-a879-06791b8a11a3';
const FROM = Date.parse(fromArg ?? '2026-12-05T23:00:00Z');
const TO = Date.parse(toArg ?? '2026-12-06T04:00:00Z');
const scratch = path.join(workRoot, '.replay');
fs.mkdirSync(path.join(scratch, 'bin'), { recursive: true });
const mapPath = (file) => file.replace(/^\/tmp\/(catalog-[\w-]+)/, (_, name) => path.join(workRoot, name));
const mapText = (text) => text.replace(/\/tmp\/catalog-[\w-]+/g, (found) => mapPath(found));
const stamp = (ms) => new Date(ms).toISOString().slice(5, 16).replace('T', ' ');

// The confinement: everything allowed except the network and writes outside these places.
const profile = path.join(scratch, 'replay.sb');
const tmpRoot = fs.realpathSync(process.env.TMPDIR ?? '/tmp');
fs.writeFileSync(profile, `(version 1)
(allow default)
(deny network*)
(deny file-write*)
(allow file-write* (subpath ${JSON.stringify(fs.realpathSync(workRoot))}) (subpath ${JSON.stringify(tmpRoot)}) (subpath "/private/tmp") (subpath "/dev") (literal "/dev/null") (literal "/dev/stdout") (literal "/dev/stderr"))
`);
// A `date` that answers with the time of the recorded step.
const fakeBin = path.join(scratch, 'bin');
fs.writeFileSync(path.join(fakeBin, 'date'), `#!/bin/sh
# Prints the time of the replayed step (REPLAY_TIME, ISO) in the asked format.
fmt=""; utc=0
for a in "$@"; do case "$a" in -u) utc=1;; +*) fmt="$a";; esac; done
if [ -z "$REPLAY_TIME" ]; then exec /bin/date "$@"; fi
if [ -n "$fmt" ]; then TZ=UTC /bin/date -u -j -f "%Y-%m-%dT%H:%M:%S" "$REPLAY_TIME" "$fmt"; else TZ=UTC /bin/date -u -j -f "%Y-%m-%dT%H:%M:%S" "$REPLAY_TIME" "+%a %b %e %H:%M:%S UTC %Y"; fi
`, { mode: 0o755 });
const run = (command, time, cwd = workRoot) => spawnSync('/usr/bin/sandbox-exec', ['-f', profile, '/bin/bash', '-c', command], {
  cwd, encoding: 'utf8', timeout: 90_000, maxBuffer: 64 * 1024 * 1024,
  env: { PATH: `${fakeBin}:${path.dirname(process.execPath)}:/usr/bin:/bin:/usr/sbin:/sbin:/usr/local/bin:/opt/homebrew/bin`, HOME: process.env.HOME, LANG: 'en_US.UTF-8', REPLAY_TIME: new Date(time).toISOString(), NODE_DISABLE_COMPILE_CACHE: '1', TMPDIR: process.env.TMPDIR ?? '/tmp' },
});

// The confinement must hold before anything is replayed.
const outside = '/Users/billyribeiro/clones/animation-catalog/.replay-must-not-exist';
fs.rmSync(outside, { force: true });
const probeOutside = run(`echo x > ${JSON.stringify(outside)}`, Date.now());
if (fs.existsSync(outside)) { fs.rmSync(outside, { force: true }); console.error('the confinement does not block writes outside the work root; stopping'); process.exit(1); }
const probeInside = run(`echo x > ${JSON.stringify(path.join(scratch, 'probe'))}`, Date.now());
if (probeInside.status !== 0 || probeOutside.error) { console.error(`the confined shell does not work: inside ${probeInside.status} ${String(probeInside.stderr).slice(0, 200)}; outside ${probeOutside.error ?? probeOutside.status}`); process.exit(1); }
const probeDate = run('date -u +"%H:%M"', Date.parse('2026-12-06T03:09:00Z'));
if (probeDate.stdout.trim() !== '03:09') { console.error(`the replay's date does not answer with the recorded time: ${probeDate.stdout.trim()} ${probeDate.stderr}`); process.exit(1); }

const SKIP = [
  [/\bsleep\s+[0-9]{2,}/, 'a long sleep'], [/serve\.mjs/, 'a server'], [/\bgit\b/, 'git'], [/\bcurl\b/, 'curl'], [/\bwget\b/, 'wget'],
  [/\bp?kill(all)?\b/, 'a kill'], [/\bkill\s+-[0-9]/, 'a kill'], [/\blsof\b/, 'lsof'], [/\bpgrep\b/, 'pgrep'], [/osascript/, 'osascript'], [/\blaunchctl\b/, 'launchctl'], [/\bsudo\b/, 'sudo'], [/\bopen\s+[/"'~.]/, 'open'],
  [/playwright|chromium|puppeteer|headless|BROWSER_ARGS|launchChromium/i, 'a browser'],
  [/tools\/(build|verify|health|watch|serve|backlog)\.mjs/, 'a catalog tool'],
  [/\b(cardsmoke3|galleryplay3|e2e3|e2e3phone|viewer3|sweep3|closeout3|longruns3|contact3|cardlook3|viewershot3|playtrace3|boxtrace3|lazytrace3|playcause3|playthreshold3|framelimit3|phonedebug3|e2edebug3|stopcheck3|agents3|status3|wait3)\b/, 'a browser run, a wait or a status probe'],
];
// The command without the bodies of its heredocs: a reason to skip must be in what the shell
// would run, not in a file's content ("curl" in a brief about curling paper is not curl).
const skeleton = (command) => {
  let out = '';
  let rest = command;
  for (;;) {
    const start = /<<-?\s*["']?([A-Za-z_0-9]+)["']?[ \t]*\n/.exec(rest);
    if (!start) return out + rest;
    out += rest.slice(0, start.index);
    rest = rest.slice(start.index + start[0].length);
    const end = rest.indexOf(`\n${start[1]}`);
    if (end < 0) return out;
    rest = rest.slice(end + start[1].length + 1);
  }
};
// The heredoc writes of a command that is not run, each as a small command of its own.
const heredocs = (command) => {
  const out = [];
  const pattern = /cat\s+(>{1,2})\s*["']?(\/tmp\/catalog-[\w-]+\/[^\s"'|;&]+|[A-Za-z0-9_.][A-Za-z0-9_./-]*)["']?\s*(<<-?)\s*(["']?)([A-Za-z_0-9]+)\4[ \t]*\n([\s\S]*?)\n\5(?=[\s)&|;]|$)/g;
  for (const match of command.matchAll(pattern)) {
    let file = mapPath(match[2]);
    if (!match[2].startsWith('/')) {
      // A relative path: the directory of the last `cd` before it in the command.
      const before = command.slice(0, match.index);
      const dirs = [...before.matchAll(/cd\s+(\/tmp\/catalog-[\w-]+|[^\s&;|]+)\s*(?:&&|;|\n)/g)];
      const dir = dirs.length ? dirs.at(-1)[1] : '';
      if (!dir.startsWith('/tmp/catalog-')) continue;
      file = path.join(mapPath(dir), match[2]);
    }
    out.push(`mkdir -p ${JSON.stringify(path.dirname(file))} && cat ${match[1]} ${JSON.stringify(file)} ${match[3]}${match[4] ? `'${match[5]}'` : match[5]}\n${match[6]}\n${match[5]}`);
  }
  return out;
};

const db = new DatabaseSync(dbFile, { readOnly: true });
const rows = mainOnly
  ? db.prepare('select p.id, p.session_id, p.time_created, p.data from part p where p.time_created between ? and ? and p.session_id = ? order by p.time_created, p.rowid').all(FROM, TO, MAIN)
  : db.prepare('select p.id, p.session_id, p.time_created, p.data from part p where p.time_created between ? and ? and (p.session_id = ? or p.session_id in (select id from session where parent_id = ?)) order by p.time_created, p.rowid').all(FROM, TO, MAIN, MAIN);
const log = fs.createWriteStream(path.join(scratch, 'replay.log'));
const stats = { rows: rows.length, write: 0, writeOther: 0, edit: 0, editFailed: 0, bashRun: 0, bashSkipped: 0, heredocs: 0, bashFailed: 0 };
const failures = new Map();
const note = (kind, text) => { const key = `${kind}: ${text}`; failures.set(key, (failures.get(key) ?? 0) + 1); };
const write = (file, content) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, content); };

for (const row of rows) {
  let part;
  try { part = JSON.parse(row.data); } catch { continue; }
  if (part.type !== 'tool' || !part.state || part.state.status === 'pending') continue;
  const input = part.state.input ?? {};
  const who = row.session_id === MAIN ? 'main' : 'agent';
  if (part.tool === 'Write') {
    if (!/^\/tmp\/catalog-/.test(input.file_path ?? '')) { stats.writeOther++; continue; }
    write(mapPath(input.file_path), String(input.content ?? '').replace(/\r\n/g, '\n'));
    stats.write++;
    log.write(`\n=== WRITE ${stamp(row.time_created)} ${mapPath(input.file_path)}\n`);
  } else if (part.tool === 'Edit' || part.tool === 'MultiEdit') {
    if (!/^\/tmp\/catalog-/.test(input.file_path ?? '')) { stats.writeOther++; continue; }
    const file = mapPath(input.file_path);
    if (!fs.existsSync(file)) { stats.editFailed++; note('edit: file missing', path.basename(file)); continue; }
    let text = fs.readFileSync(file, 'utf8');
    const edits = part.tool === 'MultiEdit' ? input.edits ?? [] : [input];
    let applied = 0;
    for (const edit of edits) {
      if (!text.includes(edit.old_string)) { note('edit: text not found', path.basename(file)); continue; }
      text = edit.replace_all ? text.split(edit.old_string).join(edit.new_string) : text.replace(edit.old_string, () => edit.new_string);
      applied++;
    }
    fs.writeFileSync(file, text);
    stats.edit += applied;
    log.write(`\n=== EDIT ${stamp(row.time_created)} ${file} (${applied} applied)\n`);
  } else if (part.tool === 'Bash') {
    const original = String(input.command ?? '');
    if (!/catalog-|clones\/animation-catalog/.test(original)) continue;
    const reason = SKIP.find(([pattern]) => pattern.test(skeleton(original)));
    if (reason) {
      for (const piece of heredocs(original)) {
        const result = run(piece, row.time_created);
        stats.heredocs++;
        if (result.status !== 0) { stats.bashFailed++; note('heredoc failed', String(result.stderr).split('\n')[0].slice(0, 120)); }
      }
      stats.bashSkipped++;
      log.write(`\n=== SKIPPED (${reason[1]}) ${stamp(row.time_created)} ${who}: ${original.split('\n')[0].slice(0, 200)}\n`);
      continue;
    }
    const result = run(mapText(original), row.time_created);
    stats.bashRun++;
    const out = `${result.stdout ?? ''}${result.stderr ?? ''}`;
    log.write(`\n=== RUN ${stamp(row.time_created)} ${who} exit ${result.status}: ${original.split('\n')[0].slice(0, 200)}\n${out.slice(0, 4000)}\n`);
    if (result.status !== 0) { stats.bashFailed++; note('command failed', `${result.status}: ${original.split('\n')[0].replace(/\s+/g, ' ').slice(0, 110)}`); }
  }
}
log.end();
console.log(JSON.stringify(stats));
console.log('failures, most frequent first:');
for (const [key, count] of [...failures].sort((a, b) => b[1] - a[1]).slice(0, 45)) console.log(String(count).padStart(5), key.slice(0, 220));
console.log(`full log: ${path.join(scratch, 'replay.log')}`);
