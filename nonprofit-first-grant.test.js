// The first grant, rounded and called approximate (Dec 7 2026, Will: "we should round, and say 'approximately
// $16,000', not 'first grant is typically $16,000'"). The backend words it in np_first_grants.text; the portal's funder
// page builds its own two sentences from the numbers, so they are checked here. Run: node nonprofit-first-grant.test.js
const fs = require('fs');
const vm = require('vm');
const html = fs.readFileSync(__dirname + '/nonprofit-portal.html', 'utf8');
const site = fs.readFileSync(__dirname + '/nonprofits.html', 'utf8');
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

const ctx = {};
vm.createContext(ctx);
vm.runInContext(html.match(/function round2\(n\) \{[\s\S]*?\n\}/)[0] + ';globalThis.r = round2;', ctx);
ok(ctx.r(16098) === 16000 && ctx.r(9876) === 9900 && ctx.r(37210) === 37000 && ctx.r(75) === 75, 'the portal rounds as the backend does');
ok(html.includes("rows.push(['First grant', 'Approximately ' + money(round2(first)) + ' to an organization it had not funded before'])"),
   'the funder summary says approximately, rounded');
ok(html.includes('`Approximately ${money(round2(fg.median))}${rng} to an organization it had not funded before') &&
   html.includes('`Organizations it has funded before: approximately ${money(round2(fg.repeat_median))}.`'),
   'the First Grants line and the repeat line too');
ok(!/Typically \$\{money\(fg\.median\)\}|'Typically ' \+ money\(first\)/.test(html), 'no first grant is called typical to the dollar');
ok(site.includes('first grants approximately $5,000') && !site.includes('first grants typically'), "the nonprofits page's sample line");
process.exit(fails ? 1 : 0);
