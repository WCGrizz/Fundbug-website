// The Exclusion List (Dec 21 2026, Will: "we should build an 'exclusion list' function that users can add groups to"):
// its page beside the Tracker, a typed name that only suggests, and Library cards that follow the list at once.
// Runs without a browser:  node nonprofit-exclusions.test.js
const fs = require('fs');
const vm = require('vm');
const html = fs.readFileSync(__dirname + '/nonprofit-portal.html', 'utf8');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const grab = re => { const m = html.match(re); if (!m) throw new Error('not found: ' + re); return m[0]; };
const els = {};
const el = id => els[id] || (els[id] = {id, innerHTML: '', textContent: '', value: '', classList: {contains: () => false}});
const calls = [];
const ctx = {document: {getElementById: el}, MODE: 'account', RESULT: null, console, setTimeout, clearTimeout, encodeURIComponent,
  apiFetch: async (path, method, body) => { calls.push([method || 'GET', path, body]);
    if (path.startsWith('/api/nonprofit/exclusions/suggest')) return {items: [{funder_id: 'f1', name: 'LEE BANK FOUNDATION INC', place: 'Lee, MA'}]};
    if (path === '/api/nonprofit/exclusions' && !method) return {items: [{funder_id: 'f1', name: 'LEE BANK FOUNDATION INC', listing_id: 'g-lee'}]};
    return {ok: true}; },
  drawMatches: () => { ctx.drawn = (ctx.drawn || 0) + 1; }, alertLine: () => {}};
vm.createContext(ctx);
vm.runInContext([grab(/function escHtml\([\s\S]*?\n\}/), grab(/const KEEP_CAPS[\s\S]*?\nconst sentenceCase/).replace(/\nconst sentenceCase$/, ''),
  grab(/let EX_TIMER[\s\S]*?\nasync function loadShare/).replace(/\nasync function loadShare$/, ''),
  'globalThis.T = {loadExclusions, exSuggest, exAdd, exRemove, exCardButton, exMarkCards};'].join('\n'), ctx);
const T = ctx.T;

(async () => {
  ok(/\{path: 'tracker\/exclusions', page: 'exclusions', label: 'Exclusion List', load: \(\) => loadExclusions\(\)\}/.test(html), 'the page sits in the Tracker menu');
  ok(html.includes('<div class="page" id="page-exclusions">') && html.includes('<h1>Exclusion List</h1>'), 'the page exists, titled');

  await T.loadExclusions();
  ok(el('exList').innerHTML.includes('Lee Bank Foundation') && el('exList').innerHTML.includes("exRemove('f1')") && el('exList').innerHTML.includes('(1)'),
     'the list shows each funder, readable, with Remove');

  el('exQ').value = 'lee bank'; calls.length = 0;
  await T.exSuggest();
  ok(el('exSuggest').innerHTML.includes('Pick the one you mean') && el('exSuggest').innerHTML.includes('On Your List'), 'a typed name suggests; one already listed says so');
  ok(!calls.some(c => c[0] === 'POST'), 'suggesting never adds anything');
  el('exQ').value = 'le'; await T.exSuggest();
  ok(el('exSuggest').innerHTML === '', 'too short: no suggestions');

  ctx.RESULT = {shown: [{id: 'g-lee', kind: 'funder', funder_id: 'f1'}, {id: 'r', kind: 'opportunity', funder_id: 'f1'}, {id: 'x', kind: 'funder', funder_id: 'f2'}]};
  el('exQ').value = ''; calls.length = 0;
  await T.exAdd('f1');
  ok(calls.some(c => c[0] === 'POST' && c[1] === '/api/nonprofit/exclusions' && c[2].funder_id === 'f1'), 'Add sends the funder id picked');
  ok(ctx.RESULT.shown.map(m => m.exclusion).join() === 'funder,its_funder,' && ctx.drawn > 0, 'the Library cards follow at once');
  ok(T.exCardButton(ctx.RESULT.shown[0]).includes('Remove From Exclusion List') && T.exCardButton(ctx.RESULT.shown[2]) === '',
     'a listed funder card offers Remove; adding is Hide\'s first reason, so there is one button');
  ok(T.exCardButton(ctx.RESULT.shown[1]) === '', 'a program card has no button (its funder is what is listed)');
  await T.exRemove('f1');
  ok(calls.some(c => c[0] === 'DELETE' && c[1] === '/api/nonprofit/exclusions/f1') && ctx.RESULT.shown.every(m => !m.exclusion), 'Remove takes it off, cards too');

  ok(html.includes("m.exclusion === 'funder' ? '<span class=\"badge\">On Your Exclusion List</span>'") &&
     html.includes('Its Funder Is On Your Exclusion List') && /\$\{exCardButton\(m\)\}/.test(html), 'Library cards carry the badge and the button');
  console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
