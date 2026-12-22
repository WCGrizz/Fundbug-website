// Your History on a funder's page (Dec 22 2026, Will: "fix the portal line next"): a grant filed under a confirmed other
// name says which name.   node nonprofit-your-history.test.js
const fs = require('fs'), vm = require('vm');
const html = fs.readFileSync(__dirname + '/nonprofit-portal.html', 'utf8');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const a = html.indexOf('function yoursLine('), src = html.slice(a, html.indexOf('// ── tracker', a));
const ctx = {escHtml: s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'), money: n => '$' + Number(n).toLocaleString('en-US'),
             grantPurpose: p => p || '', sentenceCase: s => s};
vm.createContext(ctx); vm.runInContext(src + ';globalThis.__y = yoursLine;', ctx);
const y = ctx.__y;
ok(y([{amount: 3000, tax_year: 2021, purpose: 'Support'}]) === 'Grants to an organization with your name: <strong>$3,000</strong> in 2021 (Support).', 'its own name: as before');
const both = y([{amount: 3000, tax_year: 2021}, {amount: 500, tax_year: 2020, filed_as: 'Old <Name>'}]);
ok(both.startsWith('Grants to an organization with your name or one of your other names: '), 'another name: the lead says so');
ok(both.includes('$500</strong> in 2020, listed as Old &lt;Name>') && !both.includes('2021, listed'), 'only that grant names it, escaped');
ok(html.includes('y.innerHTML = yoursLine(r.yours);'), 'the funder page draws it');
process.exit(fails ? 1 : 0);
