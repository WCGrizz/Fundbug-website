// The share to first-time grantees names the years it was counted in, never the profile's three (Dec 3 2026, Will:
// "yes"; Beacon Bank's page said "In 2022 to 2024, 44%" for a share counted in 2024).  Run: node nonprofit-first-time-years.test.js
const fs = require('fs');
const vm = require('vm');
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const html = fs.readFileSync(__dirname + '/nonprofit-portal.html', 'utf8');
const m = html.match(/\nfunction givingSection\([\s\S]*?\n\}/);
const ctx = {window: {}, escHtml: s => String(s), money: n => '$' + n, shortMoney: n => '$' + n, line: (t, h) => `<h4>${t}</h4>${h}`,
             gpColumns: () => '', legend: () => '', givingChangeOf: () => null};
vm.createContext(ctx);
vm.runInContext(m[0] + ';globalThis.givingSection = givingSection;', ctx);
const p = {years: [2022, 2023, 2024], latest_years: [2022, 2023, 2024],
           by_year: {2022: {dollars: 1, grants: 1}, 2023: {dollars: 1, grants: 1}, 2024: {dollars: 1, grants: 466, first_time: 207, repeat: 259}},
           recent: {median: 2500, grants: 1660, first_time_share: 0.444, first_time_counted_in: [2024]}};
const out = ctx.givingSection(p);
ok(/In 2024, <strong>44%<\/strong>/.test(out), 'Openness To New Grantees names 2024, the year it was counted in');
ok(!/In 2022 to 2024, <strong>44%/.test(out), 'never the profile\'s three years');
ok(/to first-time grantees, 2024/.test(out), 'the tile names its year too');
ok(/median grant, 2022 to 2024/.test(out), 'the median keeps the profile\'s three years');
if (fails) { console.log(fails + ' failed'); process.exit(1); }
console.log('all passed');
