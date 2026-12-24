// Dispatch queue for the small judges of stage 3 (strength chunks, pair and family verdicts of
// both rounds, second opinions on fillers): one line per job, first line is next.
//   node /tmp/catalog-curate3/queue3.mjs build <category>       adds pair and family jobs of a category (round 1)
//   node /tmp/catalog-curate3/queue3.mjs build-round2 <category> adds the round 2 pair and family jobs of a category
//   node /tmp/catalog-curate3/queue3.mjs build-confirm <category> adds second-opinion jobs on the fillers
//   node /tmp/catalog-curate3/queue3.mjs add-strength          adds every strength chunk with work left
//   node /tmp/catalog-curate3/queue3.mjs order                 one verdict chunk to every three strength chunks
//   node /tmp/catalog-curate3/queue3.mjs next [n=1]            prints the message(s) for the next n
//                                                                jobs and pops them
//   node /tmp/catalog-curate3/queue3.mjs                       shows the queue
import fs from 'node:fs';
import { execSync } from 'node:child_process';

const dir = '/tmp/catalog-curate3';
const file = `${dir}/queue3.txt`;
const [command, argument, countArg] = process.argv.slice(2);
const read = () => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter(Boolean) : []);
const write = (lines) => fs.writeFileSync(file, `${lines.join('\n')}\n`);
const done = (verdictFile) => (fs.existsSync(verdictFile) ? fs.readFileSync(verdictFile, 'utf8').split('\n').filter(Boolean).length : 0);
const chunks = (planPrefix) => fs.readdirSync(dir).filter((item) => new RegExp(`^${planPrefix}-\\d+\\.txt$`).test(item)).sort((a, b) => Number(/\d+/.exec(item)[0]) - Number(/\d+/.exec(b)[0]));
// The summaries of a chunk's patterns, as pairplan3.mjs writes them, for the plans that come without one.
const summariesOf = (category, idsFile, outFile) => {
  if (fs.existsSync(outFile) || !fs.existsSync(idsFile)) return;
  const summaries = new Map(fs.readFileSync(`${dir}/summaries-${category}.txt`, 'utf8').split('\n').map((line) => line.trim()).filter(Boolean).map((line) => [line.split(/\s+[—–]\s+/)[0].trim(), line]));
  const ids = fs.readFileSync(idsFile, 'utf8').split(/\s+/).filter(Boolean);
  fs.writeFileSync(outFile, ids.map((id) => summaries.get(id) ?? `${id} — (no summary)`).join('\n') + '\n');
};
const isVerdict = (line) => !line.startsWith('strength|');
const isStrength = (line) => line.startsWith('strength|');

if (command === 'build' || command === 'build-round2' || command === 'build-confirm') {
  const category = argument;
  if (!category) throw new Error('name a category');
  const lines = read().filter((line) => !(isVerdict(line) && line.split('|')[1] === category && ['pair', 'family', 'pair32', 'family32', 'confirm'].includes(line.split('|')[0])));
  const jobs = [];
  if (command === 'build-confirm') {
    for (const name of chunks(`confirm3-ids-${category}`)) {
      const k = /(\d+)\.txt$/.exec(name)[1];
      const planned = fs.readFileSync(`${dir}/${name}`, 'utf8').split(/\s+/).filter(Boolean).length;
      const verdict = `${dir}/confirm3-${category}-${k}.txt`;
      if (done(verdict) < planned) jobs.push(`confirm|${category}|${k}|${planned - done(verdict)}`);
    }
  } else {
    const round = command === 'build' ? '3' : '32';
    for (const [kind, plan, ids, verdictName] of [['pair', `pairplan${round}-${category}`, `pairplan${round}-ids`, `pairs-verdict${round}`], ['family', `famplan${round}-${category}`, `famplan${round}-ids`, `familyverdict${round}`]]) {
      for (const name of chunks(plan)) {
        const k = /(\d+)\.txt$/.exec(name)[1];
        const planned = fs.readFileSync(`${dir}/${name}`, 'utf8').split('\n').filter(Boolean).length;
        const verdict = `${dir}/${verdictName}-${category}-${k}.txt`;
        summariesOf(category, `${dir}/${ids}-${category}-${k}.txt`, `${dir}/${plan.replace(/^(pairplan|famplan)/, '$1')}-sum-${category}-${k}.txt`);
        if (done(verdict) < planned) jobs.push(`${kind}${round === '32' ? '32' : ''}|${category}|${k}|${planned - done(verdict)}`);
      }
    }
  }
  write([...lines, ...jobs]);
  console.log(`queue: ${jobs.length} jobs added for ${category} (${command}); ${lines.length} jobs were already queued`);
} else if (command === 'add-strength') {
  const out = execSync(`node ${dir}/chunkstate3.mjs 1000`, { encoding: 'utf8' });
  const resume = JSON.parse(fs.readFileSync(`${dir}/chunk3-resume.json`, 'utf8'));
  const running = new Set(fs.readFileSync(`${dir}/chunk3-running.txt`, 'utf8').split('\n').filter((line) => line.startsWith('agent_')));
  const lines = read().filter((line) => !line.startsWith('strength|'));
  const jobs = resume.filter((chunk) => !running.has(chunk.agent)).map((chunk) => `strength|${chunk.category}|${chunk.file}|${chunk.remaining}|${chunk.agent}`);
  write([...lines, ...jobs]);
  console.log(`queue: ${jobs.length} strength chunks added (${resume.length} with work left, ${[...running].length} marked running); ${lines.length} other jobs were already queued`);
} else if (command === 'order') {
  // Verdict chunks take turns between categories and kinds (the oldest chunk of each first),
  // with three strength chunks after every verdict chunk; what is left of either goes last.
  const lines = read();
  const verdicts = lines.filter(isVerdict);
  const strength = lines.filter(isStrength);
  const streams = new Map();
  for (const line of verdicts) {
    const key = line.split('|').slice(0, 2).join('|');
    if (!streams.has(key)) streams.set(key, []);
    streams.get(key).push(line);
  }
  const ordered = [];
  for (let round = 0; [...streams.values()].some((stream) => stream.length > round); round++) {
    const ready = [...streams.values()].filter((stream) => stream[round]).sort((a, b) => Number(a[round].split('|')[2]) - Number(b[round].split('|')[2]));
    for (const stream of ready) ordered.push(stream[round]);
  }
  const out = [];
  let j = 0;
  for (const job of ordered) {
    out.push(job);
    for (let k = 0; k < 3 && j < strength.length; k++) out.push(strength[j++]);
  }
  out.push(...strength.slice(j));
  write(out);
  console.log(`queue ordered: ${out.length} jobs, ${ordered.length} verdict chunks and ${strength.length} strength chunks, one verdict chunk to every three strength chunks`);
} else if (command === 'next') {
  const count = Number(countArg ?? argument ?? 1);
  const lines = read();
  const take = lines.slice(0, count);
  write(lines.slice(count));
  for (const job of take) {
    const [kind, category, a, b, c] = job.split('|');
    let message;
    if (['pair', 'pair32'].includes(kind)) {
      const round = kind === 'pair32' ? '32' : '3';
      message = `Read /tmp/catalog-curate3/PAIR${round === '32' ? '32' : '3'}-PROMPT.md first and follow it exactly: you are a read-only curator ruling on pairs of patterns. Category: ${category}. Summaries of your patterns: /tmp/catalog-curate3/pairplan${round}-sum-${category}-${a}.txt (full summaries of the category to grep when needed: /tmp/catalog-curate3/summaries-${category}.txt). Your pairs file (one pair per line): /tmp/catalog-curate3/pairplan${round}-${category}-${a}.txt. Your distinct ids file: /tmp/catalog-curate3/pairplan${round}-ids-${category}-${a}.txt. Your verdict file (create it, append as you go, one line per pair): /tmp/catalog-curate3/pairs-verdict${round}-${category}-${a}.txt. Your final message: the counts line only.`;
      console.log(`JOB pair round ${round === '32' ? '2' : '1'} ${category} ${a} (${b} pairs to judge)\n${message}\n`);
    } else if (['family', 'family32'].includes(kind)) {
      const round = kind === 'family32' ? '32' : '3';
      message = `Read /tmp/catalog-curate3/FAMILY${round === '32' ? '32' : '3'}-PROMPT.md first and follow it exactly: you are a read-only curator ruling on families of patterns. Category: ${category}. Summaries of your patterns: /tmp/catalog-curate3/famplan${round}-sum-${category}-${a}.txt (full summaries of the category to grep when needed: /tmp/catalog-curate3/summaries-${category}.txt). Your families file (one family per line): /tmp/catalog-curate3/famplan${round}-${category}-${a}.txt. Your distinct member ids file: /tmp/catalog-curate3/famplan${round}-ids-${category}-${a}.txt. Your verdict file (create it, append as you go, one line per family): /tmp/catalog-curate3/familyverdict${round}-${category}-${a}.txt. Your final message: the counts line only.`;
      console.log(`JOB family round ${round === '32' ? '2' : '1'} ${category} ${a} (${b} families to judge)\n${message}\n`);
    } else if (kind === 'confirm') {
      message = `Read /tmp/catalog-curate3/CONFIRM3-PROMPT.md first and follow it exactly: you are a read-only curator giving a second opinion on patterns. Category: ${category}. Your id list file: /tmp/catalog-curate3/confirm3-ids-${category}-${a}.txt. Your findings file (create it, append as you go): /tmp/catalog-curate3/confirm3-${category}-${a}.txt. The summaries of the category, one line per pattern: /tmp/catalog-curate3/summaries-${category}.txt. Your final message: the counts line only.`;
      console.log(`JOB second opinion ${category} ${a} (${b} ids to judge)\n${message}\n`);
    } else {
      const name = a.replace('/tmp/catalog-curate3/', '').replace('chunk3-', '').replace('.txt', '');
      const slice = name.replace(/-\d$/, '');
      message = `Carry on with your slice (${category}, id list ${a}): judge every id of your list that is not yet in your findings file /tmp/catalog-curate3/strength3-${slice}.txt, exactly as /tmp/catalog-curate3/JUDGE3-PROMPT.md says (append after each batch, never rewrite the file; families go to /tmp/catalog-curate3/families3-${slice}.txt). When your list is done, reply with the counts line only.`;
      console.log(`JOB strength ${name} (${b} ids left) -> SendMessage to ${c}\n${message}\n`);
    }
  }
  console.log(`${take.length} job(s) taken, ${Math.max(0, lines.length - count)} left in the queue`);
} else {
  const lines = read();
  console.log(lines.length ? lines.join('\n') : 'queue is empty');
}
