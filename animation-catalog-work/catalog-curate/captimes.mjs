// Prints the gate result and capture times of the given ids from their reports.
import fs from 'node:fs';
for (const id of process.argv.slice(2)) {
  try {
    const report = JSON.parse(fs.readFileSync(`/Users/billyribeiro/clones/animation-catalog/reports/${id}.json`, 'utf8'));
    console.log(id.padEnd(42), report.ok ? 'ok  ' : 'FAIL', report.verifiedAt.slice(11, 19), 'captured', JSON.stringify(report.capturedMs), report.ok ? '' : (report.problems ?? []).join(' | ').slice(0, 160));
  } catch {
    console.log(id.padEnd(42), 'no report');
  }
}
