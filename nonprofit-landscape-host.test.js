// nonprofit-landscape.js runs on two pages: the nonprofit portal and the advisor portal (fundbug-advisor/np-side.js),
// which loads it from fundbug.net and supplies only apiFetch, escHtml, money, MODE, showPage and openListing. On Nov 10
// 2026 the advisor's landscape failed with "changePeriod is not defined": the file had come to lean on a helper only
// the portal page defines. This draws the real Berkshire landscape with nothing but those six names.
// Runs without a browser: node nonprofit-landscape-host.test.js
const fs = require('fs');
const vm = require('vm');
const path = require('path');
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const els = {};
const el = id => els[id] || (els[id] = {id, textContent: '', innerHTML: '', value: '', focus() {}, setSelectionRange() {}});
const ctx = {
  console, document: {getElementById: el}, window: {scrollTo() {}},
  // The six names a host supplies, as the advisor's np-side.js and advisor.html define them.
  apiFetch: async () => { throw new Error('no network in the test'); },
  escHtml: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c])),
  money: n => (n == null || n === '') ? '' : '$' + Number(n).toLocaleString('en-US'),
  MODE: 'account', showPage() {}, openListing() {},
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'nonprofit-landscape.js'), 'utf8'), ctx);
const file = path.join(__dirname, '..', 'fundbug', 'nonprofit', 'data', 'landscape_MA_25003.json');
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
for (const view of ['community', 'all']) {
  vm.runInContext(`LAND = ${JSON.stringify(data[view])}; LAND_VIEW = '${view}';`, ctx);
  let err = null;
  try { vm.runInContext('drawLandscape()', ctx); } catch (e) { err = e; }
  ok(!err, `the ${view} view draws with only the host's six names` + (err ? `  (${err.message})` : ''));
  ok(el('lBody').innerHTML.includes('Giving Change') || el('lBody').innerHTML.length > 1000, `the ${view} view has its funder table`);
}
// Nov 10 2026 (Will: "Funding Landscape should just show the top 50. they can search the library if they want to find a
// foundation"): no search box of its own, a link to the Library (each host maps showPage('matches') to its Library),
// and the file lists 50 funders a view at most.
for (const view of ['community', 'all']) {
  vm.runInContext(`LAND = ${JSON.stringify(data[view])}; LAND_VIEW = '${view}';`, ctx);
  vm.runInContext('drawLandscape()', ctx);
  const body = el('lBody').innerHTML;
  ok(!body.includes('id="lSearch"') && body.includes(`onclick="showPage('matches')"`) && body.includes('Search The Library'),
     `the ${view} view links to the Library instead of its own search`);
  ok(data[view].funders.length <= 50, `the ${view} view lists ${data[view].funders.length} funders (50 at most)`);
}
// Dec 28 2026: all three totals on both views, the largest community recipient named; nothing for a county without them.
const three = {all: {dollars: 300, grants: 3, grantees: 3}, direct: {dollars: 200, grants: 2, grantees: 2},
  community: {dollars: 100, grants: 1, grantees: 1, largest: {name: 'Museum & Science', dollars: 60}}};
for (const view of ['community', 'all']) {
  vm.runInContext(`LAND = ${JSON.stringify({...data[view], three_totals: three})}; LAND_VIEW = '${view}'; drawLandscape()`, ctx);
  const b = el('lBody').innerHTML, at = ['All Giving', 'Without Groups That Pass Money On', 'Community Organizations</b>'].map(w => b.indexOf(w));
  ok(at.every((i, n) => i > 0 && (!n || i > at[n - 1])) && ['$300', '$200', '$100'].every(d => b.includes(`tabular-nums">${d}</b>`)), `the ${view} view shows the three totals in order`);
  ok(b.includes('Museum &amp; Science received the most, $60'), `the ${view} view names the largest community recipient`);
}
vm.runInContext(`LAND = ${JSON.stringify({...data.all, three_totals: undefined})}; drawLandscape()`, ctx);
ok(!el('lBody').innerHTML.includes('Three Ways To Count'), 'a county built before the three totals shows no empty card');
console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
