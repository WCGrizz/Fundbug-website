// A filing's answers as shown on a funder page (Nov 30 2026): filingSaid and deadlineSaid against
// filing_said_cases.json, a copy of fundbug/tests/filing_said_cases.json, which np_digest_rules' tests read; keep them
// the same. Runs without a browser:  node nonprofit-filing-said.test.js
const fs = require('fs');
const vm = require('vm');
const html = fs.readFileSync(__dirname + '/nonprofit-portal.html', 'utf8');
const cases = JSON.parse(fs.readFileSync(__dirname + '/filing_said_cases.json', 'utf8'));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const src = html.slice(html.indexOf('const FILING_EMPTY_RE'), html.indexOf('// A website section\'s text, readable'));
const ctx = {}; vm.createContext(ctx);
vm.runInContext(src + '\n;globalThis.__t = {filingSaid, deadlineSaid};', ctx);
const t = ctx.__t;
for (const [raw, want] of cases.answers) { const got = t.filingSaid(raw); ok(got === want, `answer ${raw.slice(0, 50)}` + (got === want ? '' : ` (got ${got})`)); }
for (const [raw, want] of cases.deadlines) { const got = t.deadlineSaid(raw); ok(got === want, `deadline ${raw.slice(0, 50)}` + (got === want ? '' : ` (got ${got})`)); }
process.exit(fails ? 1 : 0);
